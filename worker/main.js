const SESSION_COOKIE = "spx_session";
import { handlePortalData } from './portal-data.js';
import { handleBlogRequest, verifyFirebaseIdentity, verifyFirebaseAccountStatus } from './blog-data.js';
import { portalEnvironment } from './environment.js';
import { allowSetupAttempt, clearMfaCookies, countActiveAdminRecoveryCodes, currentAdminSession, handleMfa, issueMfaChallenge, regenerateAdminRecoveryCodes, sha256, startEnrollmentResponse } from './admin-mfa.js';
import { handleInvestorAuthRoutes, INVESTOR_AUTH_FLOW_COOKIE, INVESTOR_AUTH_LEVEL, startInvestorLoginFlow } from './investor-auth.js';
import { drainAlertOutbox, getPaymentKillSwitch, recordErrorEvent, validateWorkerConfig } from './ops.js';

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}

async function readJsonRequest(request, maximumBytes = 16_384) {
  const contentLength = request.headers.get('content-length');
  if (contentLength !== null && (!/^\d+$/.test(contentLength) || Number(contentLength) > maximumBytes)) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maximumBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

function cookieValue(request, name) {
  return request.headers.get("Cookie")?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1);
}

function safeDecode(value) {
  try { return decodeURIComponent(value); }
  catch { return null; }
}

function safePrefixUrl(basePrefix, url) {
  const raw = url.pathname.startsWith('/') ? url.pathname : `/${url.pathname}`;
  const decoded = safeDecode(raw);
  if (!decoded || decoded.includes('\\') || decoded.includes('\0') || decoded.startsWith('//')) return null;
  if (decoded.split('/').some((segment) => segment === '..')) return null;
  const resolved = new URL(`${basePrefix}${raw}`, url);
  const resolvedDecoded = safeDecode(resolved.pathname);
  if (
    !resolvedDecoded ||
    resolvedDecoded.includes('\\') ||
    resolvedDecoded.includes('\0') ||
    resolvedDecoded.split('/').some((segment) => segment === '..') ||
    (resolvedDecoded !== basePrefix && !resolvedDecoded.startsWith(`${basePrefix}/`))
  ) {
    return null;
  }
  return resolved;
}

function normalizedPathname(pathname) {
  try { return decodeURIComponent(pathname).replaceAll('\\', '/').toLowerCase(); }
  catch { return pathname.toLowerCase(); }
}

function isAdminPage(pathname) {
  const normalized = normalizedPathname(pathname);
  return normalized === '/admin' || normalized.startsWith('/admin/') ||
    normalized === '/ico-portal/admin' || normalized.startsWith('/ico-portal/admin/');
}

function isAdminApi(pathname) {
  const normalized = normalizedPathname(pathname);
  return ((normalized === '/api/admin' || normalized.startsWith('/api/admin/'))
      && normalized !== '/api/admin/blog' && !normalized.startsWith('/api/admin/blog/'))
    ;
}

function base64(bytes) {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function digest(value) {
  return base64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
}

function clearInvestorFlowCookie() {
  return `${INVESTOR_AUTH_FLOW_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
}

function sameOrigin(request) {
  const secFetchSite = request.headers.get("Sec-Fetch-Site");
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

async function currentUser(request, env) {
  const rawToken = cookieValue(request, SESSION_COOKIE);
  const token = rawToken ? safeDecode(rawToken) : null;
  const row = token && await env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.role, u.investor_id AS investorId, s.auth_level AS authLevel
       FROM sessions s JOIN users u ON u.id = s.user_id
       LEFT JOIN investor_auth_credentials c ON c.user_id = u.id AND c.enrolled_at IS NOT NULL
      WHERE s.token_hash = ? AND s.expires_at > ? AND u.disabled = 0 AND u.status = 'active'
        AND s.auth_level = ?
        AND (u.role != 'investor' OR c.user_id IS NOT NULL)`,
  ).bind(await digest(token), Math.floor(Date.now() / 1000), INVESTOR_AUTH_LEVEL).first();
  if (row) return row;
  const adminSessionToken = cookieValue(request, 'admin_mfa_session');
  if (!adminSessionToken) return null;
  return env.DB.prepare(`SELECT u.id,u.email,u.name,u.role,u.investor_id AS investorId FROM admin_mfa_sessions m
    JOIN users u ON u.id=m.subject WHERE m.token_hash=? AND m.system='ico' AND m.expires_at>? AND u.role='admin' AND u.disabled=0 AND u.status='active'`)
    .bind(await sha256(adminSessionToken), Math.floor(Date.now() / 1000)).first();
}

function bearerToken(request) {
  const value = request.headers.get('Authorization') || '';
  const match = /^Bearer ([A-Za-z0-9._-]{1,8192})$/.exec(value);
  return match?.[1] || '';
}

const STRICT_ADMIN_EMAIL = 'foundersphinx@gmail.com';

function isTreasuryProposalApi(pathname) {
  const normalized = normalizedPathname(pathname);
  return normalized === '/api/admin/treasury/proposals' || normalized.startsWith('/api/admin/treasury/proposals/');
}

function isTreasuryApprover(env, email) {
  const normalized = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalized) return false;
  const raw = typeof env.TREASURY_APPROVER_EMAILS === 'string' ? env.TREASURY_APPROVER_EMAILS : '';
  return raw.split(',').map((e) => e.trim().toLowerCase()).includes(normalized);
}

function isAllowedAdminIdentity(env, url, email) {
  const normalized = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalized) return false;
  const configured = typeof env.BOOTSTRAP_ADMIN_EMAIL === 'string' ? env.BOOTSTRAP_ADMIN_EMAIL.trim().toLowerCase() : '';
  if (url.hostname.toLowerCase() === 'treasury.sphinxfnd.org') {
    return normalized === STRICT_ADMIN_EMAIL && (!configured || configured === STRICT_ADMIN_EMAIL);
  }
  return configured ? normalized === configured : normalized === STRICT_ADMIN_EMAIL;
}

async function verifiedPortalIdentity(request, env) {
  const idToken = bearerToken(request);
  if (!idToken) return { response: json({ error: 'A valid Firebase Google sign-in is required.' }, 401) };
  const identity = await verifyFirebaseIdentity(request, env, {
    providers: ['google.com'], maxAuthAgeSeconds: 10 * 60, requireMfa: false,
  });
  if (!identity || identity.failure) return { response: json({ error: 'Google sign-in is invalid, expired, or requires a fresh sign-in. Password tokens are rejected.', code: identity?.failure || 'invalid_identity' }, 401) };
  const account = await verifyFirebaseAccountStatus(identity, idToken, env);
  if (account.status !== 200) return { response: json({ error: account.error, code: account.code }, account.status) };
  return { identity, idToken };
}

async function authApi(request, env, url) {
  if (!env.DB) return json({ error: "Portal database is not configured." }, 503);
  const portal = portalEnvironment(env);
  const adminHost = portal && url.hostname.toLowerCase() === portal.adminDomain;
  if (request.method !== "GET" && (!sameOrigin(request) || request.headers.get("X-Portal-Request") !== "1")) {
    return json({ error: "Invalid request origin or missing CSRF header." }, 403);
  }
  if (url.pathname === "/api/auth/me" && request.method === "GET") {
    const user = await currentUser(request, env);
    if (adminHost && user && (user.role !== 'admin' || !isAllowedAdminIdentity(env, url, user.email))) {
      return json({ error: 'This hostname is reserved for the authorized administrator account.' }, 403);
    }
    if (user?.role === 'admin') {
      if (!isAllowedAdminIdentity(env, url, user.email)) return json({ error: 'This account is not authorized for administrator access.' }, 403);
      const mfa = await currentAdminSession(request, env, 'ico');
      if (!mfa || mfa.subject !== user.id) return json({ error: 'Complete administrator TOTP verification.' }, 401);
      const recoveryCodesRemaining = await countActiveAdminRecoveryCodes(env, 'ico', user.id);
      return json({ user: { ...user, recoveryCodesRemaining, recoveryCodesRotationRequired: recoveryCodesRemaining === 0 } });
    }
    return user ? json({ user }) : json({ user: null }, 401);
  }
  if (url.pathname === "/api/auth/logout" && request.method === "POST") {
    const rawToken = cookieValue(request, SESSION_COOKIE);
    const token = rawToken ? safeDecode(rawToken) : null;
    if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await digest(token)).run();
    const rawFlow = cookieValue(request, INVESTOR_AUTH_FLOW_COOKIE);
    if (rawFlow) await env.DB.prepare("DELETE FROM investor_auth_flows WHERE token_hash = ?").bind(await sha256(rawFlow)).run();
    const mfa = await currentAdminSession(request, env, 'ico');
    if (mfa) await env.DB.prepare('DELETE FROM admin_mfa_sessions WHERE token_hash=?').bind(mfa.token_hash).run();
    const headers = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' });
    for (const value of [...clearMfaCookies(), clearSessionCookie(), clearInvestorFlowCookie()]) headers.append('set-cookie', value);
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
  }
  if (url.pathname.startsWith('/api/auth/investor/')) {
    return handleInvestorAuthRoutes(request, env, url, { verifiedPortalIdentity, readJsonRequest, currentUser });
  }
  if (url.pathname === '/api/auth/session' && request.method === 'POST') {
    const verified = await verifiedPortalIdentity(request, env);
    if (verified.response) return verified.response;
    const { identity } = verified;
    if (adminHost && !isAllowedAdminIdentity(env, url, identity.email)) {
      return json({ error: 'This hostname is reserved for the authorized administrator account.' }, 403);
    }
    const user = await env.DB.prepare(`SELECT id,email,name,role,investor_id AS investorId,firebase_uid AS firebaseUid,status,disabled
      FROM users WHERE email=? COLLATE NOCASE`).bind(identity.email).first();
    if (!user || user.disabled || !['invited','active'].includes(user.status)) return json({ error: 'This verified email is not invited to the portal.' }, 403);
    if (adminHost && user.role !== 'admin') return json({ error: 'This hostname is reserved for administrator sign-in.' }, 403);
    if (user.firebaseUid && user.firebaseUid !== identity.uid) return json({ error: 'This email is already bound to another Firebase account.' }, 403);
    const uidOwner = await env.DB.prepare('SELECT id FROM users WHERE firebase_uid=?').bind(identity.uid).first();
    if (uidOwner && uidOwner.id !== user.id) return json({ error: 'This Firebase account is already bound to another portal user.' }, 403);
    if (user.role === 'investor' && !user.investorId) return json({ error: 'Investor record is not configured.' }, 403);
    if (user.role === 'admin' && (identity.email !== user.email.toLowerCase() || !isAllowedAdminIdentity(env, url, identity.email))) {
      return json({ error: 'Administrator identity mismatch.' }, 403);
    }
    if (!user.firebaseUid) {
      let bind;
      try {
        bind = await env.DB.prepare(`UPDATE users SET firebase_uid=?,status='active' WHERE id=? AND email=? COLLATE NOCASE AND firebase_uid IS NULL AND disabled=0 AND status IN ('invited','active')`).bind(identity.uid, user.id, identity.email).run();
      } catch (error) {
        if (String(error?.message).includes('UNIQUE')) return json({ error: 'This Firebase account is already bound to another portal user.' }, 403);
        throw error;
      }
      if (!bind.meta?.changes) return json({ error: 'This account was concurrently linked. Sign in again.' }, 409);
    }
    if (user.role === 'admin') {
      const credential = await env.DB.prepare("SELECT enabled_at FROM admin_mfa_credentials WHERE system='ico' AND subject=?").bind(user.id).first();
      if (!credential?.enabled_at) return json({ error: 'Administrator TOTP enrollment is required.', code: 'mfa_enrollment_required' }, 403);
      const cookie = await issueMfaChallenge(env, 'ico', user.id, user.email, user.role);
      return json({ mfaRequired: true, user: { id: user.id, email: user.email, name: user.name, role: user.role, investorId: null } }, 202, { 'set-cookie': cookie });
    }
    // Investors must complete Google + 128-bit passphrase + TOTP (or single-use 80-bit recovery code replacing TOTP only).
    // Never issue spx_session directly from /api/auth/session.
    return startInvestorLoginFlow(env, user);
  }
  if (url.pathname === '/api/auth/admin/mfa/recovery-codes/regenerate' && request.method === 'POST') {
    const user = await currentUser(request, env);
    if (!user || user.role !== 'admin' || !isAllowedAdminIdentity(env, url, user.email)) {
      return json({ error: 'Authenticated administrator session required.' }, user ? 403 : 401);
    }
    const mfa = await currentAdminSession(request, env, 'ico');
    if (!mfa || mfa.subject !== user.id) return json({ error: 'Complete administrator TOTP verification.' }, 401);
    return regenerateAdminRecoveryCodes(env, request, 'ico', user.id);
  }
  if (url.pathname === '/api/auth/bootstrap-admin' && request.method === 'POST') {
    if (!env.BOOTSTRAP_ADMIN_EMAIL || !env.MFA_ENCRYPTION_KEY) return json({ error: 'Administrator bootstrap is not configured.' }, 503);
    if (!await allowSetupAttempt(env, request, 'ico-bootstrap')) return json({ error: 'Too many bootstrap attempts. Try again later.' }, 429);
    const verified = await verifiedPortalIdentity(request, env);
    if (verified.response) return verified.response;
    const { identity } = verified;
    const email = env.BOOTSTRAP_ADMIN_EMAIL.trim().toLowerCase();
    if (identity.email !== email || !isAllowedAdminIdentity(env, url, identity.email)) {
      return json({ error: 'This Firebase account is not the configured bootstrap administrator.' }, 403);
    }
    const body = await readJsonRequest(request);
    const setupToken = typeof body?.setupToken === 'string' ? body.setupToken : '';
    if (setupToken.length < 32 || setupToken.length > 128) return json({ error: 'A single-use administrator setup token is required.' }, 400);
    const setupHash = await sha256(setupToken), now = Math.floor(Date.now()/1000);
    const setup = await env.DB.prepare("SELECT 1 AS valid FROM admin_mfa_setup_tokens WHERE token_hash=? AND system='ico' AND subject=? AND used_at IS NULL AND expires_at>?").bind(setupHash,email,now).first();
    if (!setup) return json({ error: 'The setup token is invalid, expired, or already used.' }, 401);
    const count = await env.DB.prepare("SELECT COUNT(*) AS count FROM users WHERE role='admin'").first();
    if (count.count) return json({ error: 'An administrator is already provisioned.' }, 409);
    const id = crypto.randomUUID();
    try {
      await env.DB.batch([
        env.DB.prepare('INSERT INTO admin_bootstrap_guard(id,bootstrapped_at) VALUES(1,?)').bind(new Date(now*1000).toISOString()),
        env.DB.prepare("INSERT INTO users(id,email,name,role,firebase_uid,status,created_at) VALUES(?,?,?,'admin',?,'active',?)").bind(id,email,'Portal Administrator',identity.uid,now),
        env.DB.prepare('UPDATE admin_mfa_setup_tokens SET subject=? WHERE token_hash=? AND subject=? AND used_at IS NULL').bind(id,setupHash,email),
      ]);
    } catch (error) {
      if (String(error?.message).includes('UNIQUE') || String(error?.message).includes('PRIMARY KEY')) return json({ error: 'The initial administrator is already provisioned.' }, 409);
      throw error;
    }
    return startEnrollmentResponse(env,'ico',id,email,setupToken,email,'admin');
  }
  if (url.pathname === '/api/auth/admin/mfa/enroll/start' && request.method === 'POST') {
    if (!env.MFA_ENCRYPTION_KEY) return json({ error: 'Administrator MFA encryption is not configured.' }, 503);
    if (!await allowSetupAttempt(env, request, 'ico-reset')) return json({ error: 'Too many setup attempts. Try again later.' }, 429);
    const verified = await verifiedPortalIdentity(request, env);
    if (verified.response) return verified.response;
    const { identity } = verified;
    const user = await env.DB.prepare("SELECT id,email FROM users WHERE firebase_uid=? AND role='admin' AND disabled=0 AND status='active'").bind(identity.uid).first();
    if (!user || user.email.toLowerCase() !== identity.email || !isAllowedAdminIdentity(env, url, identity.email)) {
      return json({ error: 'An active D1 administrator account is required.' }, 403);
    }
    const credential = await env.DB.prepare("SELECT enabled_at FROM admin_mfa_credentials WHERE system='ico' AND subject=?").bind(user.id).first();
    if (credential?.enabled_at) return json({ error: 'An authenticator is already active. Use the documented lost-phone recovery procedure.' }, 409);
    const body = await readJsonRequest(request), setupToken = typeof body?.setupToken === 'string' ? body.setupToken : '';
    return startEnrollmentResponse(env,'ico',user.id,user.email,setupToken,user.email,'admin');
  }
  if (url.pathname.startsWith('/api/auth/password') || url.pathname.startsWith('/api/auth/invites/')) return json({ error: 'This password or invite-token endpoint has been removed. Use Firebase Authentication.' }, 404);
  return null;
}

function securityHeaders(response, hostname, env) {
  const headers = new Headers(response.headers);
  const inlineHashes = [
    // Legacy foundation/whitepaper pages contain fixed inline scripts.
    "'sha256-5A6hyiK8H51+6Hr45DvJcE+C/htnHC1hZh5tJ6UmyPY='",
    "'sha256-rfMa9ZuhavIxXzDLfoEWPhjVILJSxMdHY8gta89Z9oo='",
    "'sha256-oSIfwRzvb7PZr/J5VOfQdlLSrDt2Yo5qrkZxx4miZMU='",
  ];
  const inlineStyleHashes = [
    "'sha256-YieU9cuDtoVwb8zTgpYJ//hhV6AXaiPWq6zNIkIfzS8='",
    "'sha256-bC+o80zUQf1CZ/voMUc6RqsmjWOflBh9zNDbEPB6lfA='",
    "'sha256-EUrs2AWIm8R4tXHdBWfLFGcEYwJyYqfPj3LOf0tRmaY='",
    "'sha256-JIs+Evc4Qj+RGYZM7YU4QCzteJWCNCfMc/IIxS1kEeY='",
  ];
  const configuredConnectOrigins = String(env.CSP_CONNECT_ORIGINS || '').split(/[\s,]+/).filter(Boolean).flatMap((value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && url.origin === value.replace(/\/$/, '') && !url.username && !url.password
        ? [url.origin]
        : [];
    } catch {
      return [];
    }
  });
  const connectSources = [
    "'self'", 'https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com',
    'https://firebaseinstallations.googleapis.com',
    'https://firebaseappcheck.googleapis.com', 'https://recaptchaenterprise.googleapis.com', 'https://www.google.com', 'https://www.recaptcha.net',
    'https://www.googleapis.com', 'https://generativelanguage.googleapis.com', 'https://www.google-analytics.com',
    'https://region1.google-analytics.com', 'https://www.googletagmanager.com', ...configuredConnectOrigins,
  ].join(' ');
  const scriptSources = [
    "'self'", 'https://www.googletagmanager.com', 'https://www.gstatic.com',
    'https://apis.google.com', 'https://www.google.com', 'https://www.recaptcha.net', ...inlineHashes,
  ].join(' ');
  headers.set('Content-Security-Policy', [
    "default-src 'self'",
    `script-src ${scriptSources}`,
    `style-src 'self' https://fonts.googleapis.com ${inlineStyleHashes.join(' ')}`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob: https://www.sphinxfnd.org https://investor.sphinxfnd.org",
    "font-src 'self' data: https://fonts.gstatic.com",
    `connect-src ${connectSources}`,
    "frame-src 'self' https://accounts.google.com https://www.google.com https://www.recaptcha.net https://sphinx-fnd.firebaseapp.com",
    "form-action 'self'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    'object-src \'none\'',
    'upgrade-insecure-requests',
  ].join('; '));
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  if (hostname === 'sphinxfnd.org' || hostname.endsWith('.sphinxfnd.org')) {
    headers.set('Strict-Transport-Security', 'max-age=31536000');
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function handleRequest(request, env, ctx) {
    const url = new URL(request.url);

    const legacyHostRedirects = {
      'spx.sphinxfnd.org': 'investor.sphinxfnd.org',
      'adm.sphinxfnd.org': 'treasury.sphinxfnd.org',
      'spx-staging.sphinxfnd.org': 'investor-staging.sphinxfnd.org',
      'adm-staging.sphinxfnd.org': 'treasury-staging.sphinxfnd.org',
    };
    const redirectHost = legacyHostRedirects[url.hostname.toLowerCase()];
    if (redirectHost) {
      url.protocol = 'https:';
      url.hostname = redirectHost;
      url.port = '';
      return Response.redirect(url.toString(), 308);
    }

    if (url.pathname.startsWith("/api/")) {
      const requestId = request.headers.get('cf-ray') || crypto.randomUUID();
      const attachRequestId = (res) => {
        const headers = new Headers(res.headers);
        headers.set('X-Request-Id', requestId);
        return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
      };
      try {
        if (url.pathname === '/api/health' && request.method === 'GET') {
          const cfg = validateWorkerConfig(env, { requireCrypto: true });
          const killSwitch = await getPaymentKillSwitch(env);
          return attachRequestId(json({
            ok: cfg.ok,
            configured: cfg.ok,
            paymentsEnabled: env.PAYMENTS_ENABLED === 'true',
            killSwitchEngaged: killSwitch.engaged,
          }, cfg.ok ? 200 : 503));
        }

        const isPublicReadOnly = request.method === 'GET' && (
          url.pathname === '/api/blog' ||
          url.pathname.startsWith('/api/blog/') ||
          url.pathname === '/api/public/treasury'
        );
        const isLogout = request.method === 'POST' && url.pathname === '/api/auth/logout';
        if (!isPublicReadOnly && !isLogout) {
          const cfg = validateWorkerConfig(env, { requireCrypto: true });
          if (!cfg.ok) {
            await recordErrorEvent(env, {
              route: url.pathname,
              method: request.method,
              statusCode: 503,
              errorCode: 'CONFIG_MISSING',
              error: `Startup check failed closed; missing or invalid bindings/secrets: ${cfg.missing.join(', ')}`,
              requestId,
            });
            return attachRequestId(json({
              code: 'CONFIG_MISSING',
              error: 'Service configuration is incomplete. Required server secrets or bindings are missing.',
            }, 503));
          }
        }

        if (request.method === 'POST' && (url.pathname === '/api/auth/admin/mfa/enroll/activate' || url.pathname === '/api/auth/admin/mfa/verify')) {
          const mfaResponse = await handleMfa(request, env, url);
          if (mfaResponse) return attachRequestId(mfaResponse);
        }
        const response = await authApi(request, env, url, ctx);
        if (response) return attachRequestId(response);
        const blogResponse = await handleBlogRequest(request, env, url);
        if (blogResponse) return attachRequestId(blogResponse);
        const user = await currentUser(request, env);
        const portal = portalEnvironment(env);
        if (portal && url.hostname.toLowerCase() === portal.adminDomain && (user?.role !== 'admin' || !isAllowedAdminIdentity(env, url, user.email))) {
          return attachRequestId(json({ error: 'This hostname is reserved for the authorized administrator account.' }, user ? 403 : 401));
        }
        if (user?.role === 'admin' && (isAdminApi(url.pathname) || url.pathname === '/api/portal')) {
          const treasuryDelegateAllowed = isTreasuryProposalApi(url.pathname) && isTreasuryApprover(env, user.email);
          if (!isAllowedAdminIdentity(env, url, user.email) && !treasuryDelegateAllowed) return attachRequestId(json({ error: 'This account is not authorized for administrator access.' }, 403));
          const mfa = await currentAdminSession(request, env, 'ico');
          if (!mfa || mfa.subject !== user.id) return attachRequestId(json({ error: 'Administrator TOTP verification is required.' }, 401));
        }
        const portalResponse = await handlePortalData(request, env, url, user);
        return attachRequestId(portalResponse || json({ error: 'API endpoint not found.' }, 404));
      } catch (error) {
        await recordErrorEvent(env, {
          route: url.pathname,
          method: request.method,
          statusCode: 500,
          errorCode: 'UNHANDLED_API_ERROR',
          error,
          requestId,
        });
        return attachRequestId(json({ error: "The portal service could not complete this request." }, 500));
      }
    }

    if (url.hostname === "whitepaper.sphinxfnd.org") {
      const wpUrl = safePrefixUrl("/wp", url);
      if (!wpUrl) return new Response("Not Found", { status: 404 });
      return env.ASSETS.fetch(wpUrl);
    }

    if (url.hostname === "blocks.sphinxfnd.org") {
      const blocksUrl = safePrefixUrl("/blocks", url);
      if (!blocksUrl) return new Response("Not Found", { status: 404 });
      return env.ASSETS.fetch(blocksUrl);
    }

    if (url.hostname === "foundation.sphinxfnd.org") {
      if (url.pathname.startsWith("/assets/") || url.pathname === "/site.webmanifest") {
        return env.ASSETS.fetch(request);
      }
      const foundationUrl = safePrefixUrl("/fnd", url);
      if (!foundationUrl) return new Response("Not Found", { status: 404 });
      const foundationResponse = await env.ASSETS.fetch(foundationUrl);
      if (url.pathname.startsWith("/images/")) {
        const contentType = foundationResponse.headers.get("content-type") || "";
        if (!foundationResponse.ok || contentType.toLowerCase().includes("text/html")) {
          return env.ASSETS.fetch(request);
        }
      }
      return foundationResponse;
    }

    const portal = portalEnvironment(env);
    if (portal && url.hostname.toLowerCase() === portal.adminDomain) {
      if (url.pathname === '/' || url.pathname === '/index.html') {
        return Response.redirect(new URL('/login?admin=1', url), 302);
      }
      if (url.pathname === '/register' || url.pathname.startsWith('/register/')) {
        return Response.redirect(new URL('/login?admin=1', url), 302);
      }
      if (url.pathname === '/login' && url.searchParams.get('admin') !== '1') {
        url.searchParams.set('admin', '1');
        return Response.redirect(url, 302);
      }
      if (url.pathname.startsWith('/ico-portal/')) {
        const portalPath = url.pathname.slice('/ico-portal/'.length);
        const isAsset = portalPath.startsWith('assets/') || portalPath.startsWith('src/');
        url.pathname = isAsset
          ? `/ico-portal-assets/${portalPath}`
          : '/ico-portal-assets/';
      } else {
        url.pathname = '/ico-portal-assets/';
      }
      return env.ASSETS.fetch(new Request(url, request));
    }
    if (portal && url.hostname === portal.siteDomain && !url.pathname.startsWith("/ico-portal/")) {
      url.pathname = "/ico-portal-assets/";
      return env.ASSETS.fetch(new Request(url, request));
    }

    if (url.pathname === "/ico-portal" || url.pathname === "/ico-portal/") {
      url.pathname = "/ico-portal-assets/";
      return env.ASSETS.fetch(new Request(url, request));
    }

    if (url.pathname.startsWith("/ico-portal/")) {
      const portalPath = url.pathname.slice("/ico-portal/".length);
      const isAsset = portalPath.startsWith("assets/") || portalPath.startsWith("src/");
      url.pathname = isAsset
        ? `/ico-portal-assets/${portalPath}`
        : "/ico-portal-assets/";
      return env.ASSETS.fetch(new Request(url, request));
    }

    return env.ASSETS.fetch(request);
}

export default {
  async fetch(request, env, ctx) {
    const response = await handleRequest(request, env, ctx);
    return securityHeaders(response, new URL(request.url).hostname, env);
  },
  async scheduled(_event, env, ctx) {
    const job = drainAlertOutbox(env, { limit: 25 }).catch((error) =>
      recordErrorEvent(env, {
        route: 'cron/alert-outbox',
        method: 'CRON',
        statusCode: 500,
        errorCode: 'SCHEDULED_DRAIN_FAILED',
        error,
      }),
    );
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(job);
    else await job;
  },
};
