const SESSION_COOKIE = "spx_session";
import { handlePortalData } from './portal-data.js';
import { handleBlogRequest, verifyFirebaseIdentity, verifyFirebaseAccountStatus } from './blog-data.js';
import { portalEnvironment } from './environment.js';
import { clearMfaCookies, countActiveAdminRecoveryCodes, currentAdminSession, handleMfa, issueMfaChallenge, regenerateAdminRecoveryCodes, sha256 } from './admin-mfa.js';
import { handleInvestorAuthRoutes, INVESTOR_AUTH_FLOW_COOKIE, INVESTOR_AUTH_LEVEL, startInvestorLoginFlow } from './investor-auth.js';
import { drainAlertOutbox, getPaymentKillSwitch, recordErrorEvent, validateWorkerConfig } from './ops.js';
import { handleOwnerAuthRoutes, verifyOwnerLoginPassphrase } from './owner-auth.js';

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
    `SELECT u.id, u.email, u.name, u.role, u.investor_id AS investorId, u.firebase_uid AS firebaseUid, s.auth_level AS authLevel
       FROM sessions s JOIN users u ON u.id = s.user_id
       LEFT JOIN investor_auth_credentials c ON c.user_id = u.id AND c.enrolled_at IS NOT NULL
      WHERE s.token_hash = ? AND s.expires_at > ? AND u.disabled = 0 AND u.status = 'active'
        AND s.auth_level = ?
        AND (u.role != 'investor' OR c.user_id IS NOT NULL)`,
  ).bind(await digest(token), Math.floor(Date.now() / 1000), INVESTOR_AUTH_LEVEL).first();
  if (row) return row;
  const adminSessionToken = cookieValue(request, 'admin_mfa_session');
  if (!adminSessionToken) return null;
  return env.DB.prepare(`SELECT u.id,u.email,u.name,u.role,u.investor_id AS investorId,u.firebase_uid AS firebaseUid FROM admin_mfa_sessions m
    JOIN users u ON u.id=m.subject
    JOIN admin_mfa_credentials c ON c.system=m.system AND c.subject=m.subject
    WHERE m.token_hash=? AND m.system='ico' AND m.expires_at>? AND u.role='admin' AND u.disabled=0 AND u.status='active'
      AND c.passphrase_hash IS NOT NULL AND c.passphrase_set_at IS NOT NULL AND m.created_at>=c.passphrase_set_at
      AND (SELECT COUNT(*) FROM webauthn_credentials w WHERE w.user_id=m.subject)>=2`)
    .bind(await sha256(adminSessionToken), Math.floor(Date.now() / 1000)).first();
}

function bearerToken(request) {
  const value = request.headers.get('Authorization') || '';
  const match = /^Bearer ([A-Za-z0-9._-]{1,8192})$/.exec(value);
  return match?.[1] || '';
}

function isAllowedAdminIdentity(env, url, firebaseUid) {
  const portal = portalEnvironment(env);
  if (!portal || url.hostname.toLowerCase() !== portal.adminDomain || typeof firebaseUid !== 'string' || !firebaseUid.trim()) {
    return false;
  }
  const configured = typeof env.OWNER_FIREBASE_UIDS === 'string' ? env.OWNER_FIREBASE_UIDS : '';
  const allowed = configured.split(',').map((uid) => uid.trim()).filter(Boolean);
  return allowed.length > 0 && allowed.includes(firebaseUid);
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

async function verifyTurnstileRequest(request, env) {
  const secret = typeof env.TURNSTILE_SECRET_KEY === 'string' ? env.TURNSTILE_SECRET_KEY : '';
  if (!secret) return json({ error: 'Turnstile server verification is not configured.', code: 'TURNSTILE_NOT_CONFIGURED' }, 503);
  const token = request.headers.get('X-Turnstile-Token') || '';
  if (!token || token.length > 2048) return json({ error: 'Complete the Turnstile security check.', code: 'TURNSTILE_REQUIRED' }, 400);
  const url = new URL(request.url);
  const form = new URLSearchParams({ secret, response: token });
  const clientIp = request.headers.get('CF-Connecting-IP');
  if (clientIp) form.set('remoteip', clientIp);
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: form,
      signal: AbortSignal.timeout(5000),
    });
    const result = await response.json();
    if (!response.ok || result?.success !== true || result?.hostname !== url.hostname || result?.action !== 'portal_auth') {
      return json({ error: 'Turnstile verification failed. Complete the security check again.', code: 'TURNSTILE_REJECTED' }, 403);
    }
    return null;
  } catch {
    return json({ error: 'Turnstile verification is temporarily unavailable.', code: 'TURNSTILE_UNAVAILABLE' }, 503);
  }
}

async function authApi(request, env, url) {
  if (!env.DB) return json({ error: "Portal database is not configured." }, 503);
  const portal = portalEnvironment(env);
  const adminHost = portal && url.hostname.toLowerCase() === portal.adminDomain;
  if (request.method !== "GET" && (!sameOrigin(request) || request.headers.get("X-Portal-Request") !== "1")) {
    return json({ error: "Invalid request origin or missing CSRF header." }, 403);
  }
  if (request.method === 'POST' && (
    url.pathname === '/api/auth/session' ||
    url.pathname === '/api/auth/owner/register/start' ||
    url.pathname === '/api/auth/investor/register/start' ||
    url.pathname === '/api/auth/investor/login/start'
  )) {
    const turnstile = await verifyTurnstileRequest(request, env);
    if (turnstile) return turnstile;
  }
  if (url.pathname === "/api/auth/me" && request.method === "GET") {
    const user = await currentUser(request, env);
    if (adminHost && user && (user.role !== 'admin' || !isAllowedAdminIdentity(env, url, user.firebaseUid))) {
      return json({ error: 'This hostname is reserved for the authorized administrator account.' }, 403);
    }
    if (user?.role === 'admin') {
      if (!isAllowedAdminIdentity(env, url, user.firebaseUid)) return json({ error: 'This account is not authorized for administrator access.' }, 403);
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
  if (url.pathname.startsWith('/api/auth/owner/')) {
    if (!adminHost) return json({ error: 'Owner authentication is available only on the treasury hostname.' }, 404);
    return handleOwnerAuthRoutes(request, env, url, {
      verifiedPortalIdentity,
      readJsonRequest,
      allowedOwner: (uid) => isAllowedAdminIdentity(env, url, uid),
    });
  }
  if (url.pathname === '/api/auth/admin/passphrase/verify' && request.method === 'POST') {
    if (!adminHost) return json({ error: 'Owner authentication is available only on the treasury hostname.' }, 404);
    return verifyOwnerLoginPassphrase(request, env, readJsonRequest, (uid) => isAllowedAdminIdentity(env, url, uid));
  }
  if (url.pathname === '/api/auth/session' && request.method === 'POST') {
    const verified = await verifiedPortalIdentity(request, env);
    if (verified.response) return verified.response;
    const { identity } = verified;
    if (adminHost && !isAllowedAdminIdentity(env, url, identity.uid)) {
      return json({ error: 'This hostname is reserved for the authorized administrator account.' }, 403);
    }
    const user = await env.DB.prepare(`SELECT id,email,name,role,investor_id AS investorId,firebase_uid AS firebaseUid,status,disabled
      FROM users WHERE firebase_uid=?`).bind(identity.uid).first()
      || await env.DB.prepare(`SELECT id,email,name,role,investor_id AS investorId,firebase_uid AS firebaseUid,status,disabled
      FROM users WHERE email=? COLLATE NOCASE`).bind(identity.email).first();
    if (adminHost && !user && isAllowedAdminIdentity(env, url, identity.uid)) {
      return json({ error: 'Complete Owner security registration to create the allowlisted Owner account.', code: 'owner_registration_required' }, 403);
    }
    if (!user || user.disabled || !['invited','active'].includes(user.status)) return json({ error: 'This verified email is not invited to the portal.' }, 403);
    if (adminHost && user.role !== 'admin') return json({ error: 'This hostname is reserved for administrator sign-in.' }, 403);
    if (user.role === 'admin' && !adminHost) return json({ error: 'Administrator sign-in is available only on the treasury hostname.' }, 403);
    if (user.firebaseUid && user.firebaseUid !== identity.uid) return json({ error: 'This email is already bound to another Firebase account.' }, 403);
    const uidOwner = await env.DB.prepare('SELECT id FROM users WHERE firebase_uid=?').bind(identity.uid).first();
    if (uidOwner && uidOwner.id !== user.id) return json({ error: 'This Firebase account is already bound to another portal user.' }, 403);
    if (user.role === 'investor' && !user.investorId) return json({ error: 'Investor record is not configured.' }, 403);
    if (user.role === 'admin' && (identity.email.toLowerCase() !== user.email.toLowerCase() || identity.uid !== user.firebaseUid || !isAllowedAdminIdentity(env, url, identity.uid))) {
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
      const ownerRecovery = await env.DB.prepare("SELECT unlock_after_ms FROM owner_factor_recovery WHERE user_id=? AND status='held' ORDER BY requested_at_ms DESC LIMIT 1")
        .bind(user.id).first();
      if (ownerRecovery) return json({ error: 'Owner factor recovery is in its 24-hour hold.', code: 'OWNER_RECOVERY_HOLD_ACTIVE', unlockAfter: new Date(ownerRecovery.unlock_after_ms).toISOString() }, 423);
      const credential = await env.DB.prepare("SELECT enabled_at,passphrase_hash FROM admin_mfa_credentials WHERE system='ico' AND subject=?").bind(user.id).first();
      if (!credential?.enabled_at || !credential?.passphrase_hash) return json({ error: 'Complete Owner security registration before signing in.', code: 'owner_registration_required' }, 403);
      const cookie = await issueMfaChallenge(env, 'ico', user.id, user.email, user.role);
      return json({ passphraseRequired: true, mfaRequired: true, user: { id: user.id, email: user.email, name: user.name, role: user.role, investorId: null } }, 202, { 'set-cookie': cookie });
    }
    // Investors must complete Google + 128-bit passphrase + TOTP (or single-use 80-bit recovery code replacing TOTP only).
    // Never issue spx_session directly from /api/auth/session.
    return startInvestorLoginFlow(env, user);
  }
  if (url.pathname === '/api/auth/admin/mfa/recovery-codes/regenerate' && request.method === 'POST') {
    const user = await currentUser(request, env);
    if (!user || user.role !== 'admin' || !isAllowedAdminIdentity(env, url, user.firebaseUid)) {
      return json({ error: 'Authenticated administrator session required.' }, user ? 403 : 401);
    }
    const mfa = await currentAdminSession(request, env, 'ico');
    if (!mfa || mfa.subject !== user.id) return json({ error: 'Complete administrator TOTP verification.' }, 401);
    return regenerateAdminRecoveryCodes(env, request, 'ico', user.id);
  }
  if (url.pathname === '/api/auth/bootstrap-admin' && request.method === 'POST') {
    return json({ error: 'This legacy bootstrap endpoint has been removed. Use the Owner registration flow.' }, 404);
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
  const authDomainOrigin = (() => {
    const raw = typeof env.FIREBASE_AUTH_DOMAIN === 'string' ? env.FIREBASE_AUTH_DOMAIN.trim() : '';
    if (/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(raw)) return `https://${raw.toLowerCase()}`;
    return '';
  })();
  const connectSources = [
    "'self'", 'https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com',
    'https://firebaseinstallations.googleapis.com',
    'https://firebaseappcheck.googleapis.com', 'https://recaptchaenterprise.googleapis.com', 'https://www.google.com', 'https://www.recaptcha.net',
    'https://challenges.cloudflare.com',
    'https://www.googleapis.com', 'https://generativelanguage.googleapis.com', 'https://www.google-analytics.com',
    'https://region1.google-analytics.com', 'https://www.googletagmanager.com', ...configuredConnectOrigins,
  ].join(' ');
  const scriptSources = [
    "'self'", 'https://www.googletagmanager.com', 'https://www.gstatic.com',
    'https://apis.google.com', 'https://www.google.com', 'https://www.recaptcha.net', 'https://challenges.cloudflare.com', ...inlineHashes,
  ].join(' ');
  const frameSources = [
    "'self'", 'https://accounts.google.com', 'https://www.google.com', 'https://www.recaptcha.net',
    'https://challenges.cloudflare.com', 'https://sphinx-fnd.firebaseapp.com',
    ...(authDomainOrigin && authDomainOrigin !== 'https://sphinx-fnd.firebaseapp.com' ? [authDomainOrigin] : []),
  ].join(' ');
  headers.set('Content-Security-Policy', [
    "default-src 'self'",
    `script-src ${scriptSources}`,
    `style-src 'self' https://fonts.googleapis.com ${inlineStyleHashes.join(' ')}`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob: https://www.sphinxfnd.org https://investor.sphinxfnd.org",
    "font-src 'self' data: https://fonts.gstatic.com",
    `connect-src ${connectSources}`,
    `frame-src ${frameSources}`,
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

    // Never serve the site or APIs from a workers.dev hostname.
    if (url.hostname.toLowerCase().endsWith('.workers.dev')) {
      if (url.pathname.startsWith('/api/')) {
        return json({ error: 'Not found.' }, 404);
      }
      const target = new URL('https://sphinxfnd.org');
      target.pathname = url.pathname;
      target.search = url.search;
      return Response.redirect(target.toString(), 308);
    }

    const legacyHostRedirects = {
      'spx.sphinxfnd.org': 'investor.sphinxfnd.org',
      'adm.sphinxfnd.org': 'treasury.sphinxfnd.org',
      'spx-staging.sphinxfnd.org': 'investor-staging.sphinxfnd.org',
      'adm-staging.sphinxfnd.org': 'treasury-staging.sphinxfnd.org',
    };
    const redirectHost = legacyHostRedirects[url.hostname.toLowerCase()];
    if (redirectHost) {
      url.searchParams.delete('admin');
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
            missing: cfg.missing,
            paymentsEnabled: env.PAYMENTS_ENABLED === 'true',
            killSwitchEngaged: killSwitch.engaged,
          }, cfg.ok ? 200 : 503));
        }
        if (url.pathname === '/api/firebase-config' && request.method === 'GET') {
          const projectId = typeof env.FIREBASE_PROJECT_ID === 'string' ? env.FIREBASE_PROJECT_ID.trim() : '';
          const apiKey = typeof env.FIREBASE_WEB_API_KEY === 'string' ? env.FIREBASE_WEB_API_KEY.trim() : '';
          if (!projectId || !apiKey) return attachRequestId(json({ error: 'Firebase sign-in is not configured for this environment.' }, 503));
          return attachRequestId(json({
            projectId,
            apiKey,
            authDomain: env.FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
            appId: env.FIREBASE_APP_ID || undefined,
            storageBucket: env.FIREBASE_STORAGE_BUCKET || undefined,
            messagingSenderId: env.FIREBASE_MESSAGING_SENDER_ID || undefined,
            turnstileSiteKey: env.TURNSTILE_SITE_KEY || undefined,
            portalAuthEnabled: env.APP_ENV !== 'staging' || env.PORTAL_AUTH_ENABLED === 'true',
          }));
        }

        // Staging's Firebase project is configured separately. Keep its auth
        // and authenticated portal APIs closed until external allowlists and
        // staging-only Worker secrets are ready.
        const publicStagingRead = request.method === 'GET' && (
          url.pathname === '/api/health' ||
          url.pathname === '/api/blog' ||
          url.pathname.startsWith('/api/blog/') ||
          url.pathname === '/api/public/treasury'
        );
        if (env.APP_ENV === 'staging' && env.PORTAL_AUTH_ENABLED !== 'true' && url.pathname.startsWith('/api/') && !publicStagingRead) {
          return attachRequestId(json({
            code: 'PORTAL_AUTH_DISABLED',
            error: 'Portal authentication and protected APIs are disabled in this environment.',
          }, 503));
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
              missing: cfg.missing,
            }, 503));
          }
        }

        if (request.method === 'POST' && (url.pathname === '/api/auth/admin/mfa/enroll/activate' || url.pathname === '/api/auth/admin/mfa/verify')) {
          const mfaResponse = await handleMfa(request, env, url, {
            ownerAllowed: async (subject) => {
              const owner = await env.DB.prepare("SELECT firebase_uid AS firebaseUid FROM users WHERE id=? AND role='admin' AND disabled=0 AND status='active'").bind(subject).first();
              return Boolean(owner && isAllowedAdminIdentity(env, url, owner.firebaseUid));
            },
          });
          if (mfaResponse) return attachRequestId(mfaResponse);
        }
        const response = await authApi(request, env, url, ctx);
        if (response) return attachRequestId(response);
        const blogResponse = await handleBlogRequest(request, env, url);
        if (blogResponse) return attachRequestId(blogResponse);
        const user = await currentUser(request, env);
        const portal = portalEnvironment(env);
        if (portal && url.hostname.toLowerCase() === portal.adminDomain && (user?.role !== 'admin' || !isAllowedAdminIdentity(env, url, user.firebaseUid))) {
          return attachRequestId(json({ error: 'This hostname is reserved for the authorized administrator account.' }, user ? 403 : 401));
        }
        if (user?.role === 'admin') {
          if (!isAllowedAdminIdentity(env, url, user.firebaseUid)) return attachRequestId(json({ error: 'This account is not authorized for administrator access.' }, 403));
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
    const isSharedPortalAsset = (pathname) => {
      const decoded = safeDecode(pathname);
      if (!decoded || decoded.includes('\\') || decoded.includes('\0') || decoded.split('/').some((segment) => segment === '..')) {
        return false;
      }
      return (
        pathname === '/assets/sphinx-logo.jpg' ||
        pathname === '/assets/favicon.ico' ||
        pathname === '/assets/favicon.png' ||
        pathname === '/site.webmanifest' ||
        pathname.startsWith('/images/')
      );
    };
    if (portal && url.hostname.toLowerCase() === portal.adminDomain) {
      if (isSharedPortalAsset(url.pathname)) {
        return env.ASSETS.fetch(request);
      }
      if (url.pathname === '/' || url.pathname === '/index.html') {
        return Response.redirect(new URL('/login', url), 302);
      }
      if (url.pathname === '/register' || url.pathname.startsWith('/register/')) {
        return Response.redirect(new URL('/login', url), 302);
      }
      if (url.pathname === '/login' && url.searchParams.has('admin')) {
        url.searchParams.delete('admin');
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
    if (portal && url.hostname.toLowerCase() === portal.siteDomain && !url.pathname.startsWith("/ico-portal/")) {
      if (isSharedPortalAsset(url.pathname)) {
        return env.ASSETS.fetch(request);
      }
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
