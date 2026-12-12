const SESSION_COOKIE = "spx_session";
const SESSION_TTL_SECONDS = 60 * 60 * 8;
const PBKDF2_ITERATIONS = 600_000;
const BLOG_ADMIN_HOST = "sphinxfnd.org";
const ACCESS_JWKS_CACHE_MS = 5 * 60 * 1000;
import { handlePortalData } from './portal-data.js';
import { handleBlogRequest } from './blog-data.js';
import { portalEnvironment } from './environment.js';

let accessJwksCache = { issuer: '', expiresAt: 0, keys: [] };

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
  return normalized === '/api/admin' || normalized.startsWith('/api/admin/') || normalized === '/api/auth/bootstrap-admin';
}

function decodeBase64Url(value) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('invalid base64url');
  const normalized = value.replaceAll('-', '+').replaceAll('_', '/');
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

function decodeJwtPart(value) {
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(decodeBase64Url(value)));
}

async function accessJwks(env, forceRefresh = false) {
  const issuer = typeof env.ACCESS_ISSUER === 'string' ? env.ACCESS_ISSUER : '';
  let issuerUrl;
  try { issuerUrl = new URL(issuer); } catch { return null; }
  if (issuerUrl.protocol !== 'https:' || issuerUrl.pathname !== '/' || issuerUrl.search || issuerUrl.hash || issuerUrl.username || issuerUrl.password) return null;
  const normalizedIssuer = issuerUrl.origin;
  if (!forceRefresh && accessJwksCache.issuer === normalizedIssuer && accessJwksCache.expiresAt > Date.now()) return accessJwksCache.keys;
  try {
    const response = await fetch(`${normalizedIssuer}/cdn-cgi/access/certs`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    });
    if (!response.ok) return null;
    const body = await response.json();
    if (!Array.isArray(body?.keys)) return null;
    const keys = body.keys.filter((key) => key?.kty === 'RSA' && key?.kid && key?.n && key?.e && (!key.alg || key.alg === 'RS256') && (!key.use || key.use === 'sig'));
    if (!keys.length) return null;
    accessJwksCache = { issuer: normalizedIssuer, expiresAt: Date.now() + ACCESS_JWKS_CACHE_MS, keys };
    return keys;
  } catch {
    return null;
  }
}

async function verifyAccessJwt(token, env, audienceNames = ['ACCESS_AUD']) {
  const issuer = typeof env.ACCESS_ISSUER === 'string' ? env.ACCESS_ISSUER.replace(/\/$/, '') : '';
  const audiences = audienceNames.map((name) => typeof env[name] === 'string' ? env[name].trim() : '').filter(Boolean);
  if (!issuer || !audiences.length || typeof token !== 'string' || token.length > 16_384) return false;
  const segments = token.split('.');
  if (segments.length !== 3) return false;
  let header;
  let claims;
  let signature;
  try {
    header = decodeJwtPart(segments[0]);
    claims = decodeJwtPart(segments[1]);
    signature = decodeBase64Url(segments[2]);
  } catch {
    return false;
  }
  if (header?.alg !== 'RS256' || typeof header.kid !== 'string' || claims?.iss !== issuer) return false;
  const tokenAudiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.some((audience) => tokenAudiences.includes(audience))) return false;
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(claims.exp) || claims.exp <= now || (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now))) return false;
  let keys = await accessJwks(env);
  let jwk = keys?.find((key) => key.kid === header.kid);
  if (!jwk) {
    keys = await accessJwks(env, true);
    jwk = keys?.find((key) => key.kid === header.kid);
  }
  if (!jwk) return false;
  try {
    const publicKey = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', publicKey, signature, new TextEncoder().encode(`${segments[0]}.${segments[1]}`));
  } catch {
    return false;
  }
}

async function hasAdminAccess(request, env, audienceNames = ['ACCESS_AUD']) {
  const url = new URL(request.url);
  const portal = portalEnvironment(env);
  if (!portal) return false;
  const builtInHosts = portal.name === 'production' ? [portal.siteDomain, BLOG_ADMIN_HOST] : [portal.siteDomain];
  const allowedHosts = new Set([...builtInHosts, ...(String(env.ADMIN_ACCESS_HOSTS || '').split(/[\\s,]+/).filter(Boolean))]);
  if (url.protocol !== 'https:' || !allowedHosts.has(url.hostname)) return false;
  const candidates = [request.headers.get('Cf-Access-Jwt-Assertion'), cookieValue(request, 'CF_Authorization')].filter(Boolean);
  for (const candidate of candidates) {
    if (await verifyAccessJwt(candidate, env, audienceNames)) return true;
  }
  return false;
}

async function enforceAdminAccess(request, env, audienceNames = ['ACCESS_AUD']) {
  return await hasAdminAccess(request, env, audienceNames)
    ? null
    : json({ error: 'Cloudflare Access administrator authentication is required.' }, 403);
}

function base64(bytes) {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

async function digest(value) {
  return base64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

async function passwordHash(password, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ITERATIONS }, key, 256);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${base64(salt)}$${base64(bits)}`;
}

async function passwordMatches(password, stored) {
  const [algorithm, iterations, salt, expected] = (stored || "").split("$");
  if (algorithm !== "pbkdf2" || Number(iterations) !== PBKDF2_ITERATIONS) return false;
  const actual = await passwordHash(password, fromBase64(salt));
  return constantTimeEqual(actual, stored);
}

function constantTimeEqual(left, right) {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] || 0) ^ (b[i] || 0);
  return diff === 0;
}

function setSessionCookie(token) {
  return `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${SESSION_TTL_SECONDS}; HttpOnly; Secure; SameSite=Strict`;
}

function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
}

function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  return !origin || new URL(origin).origin === new URL(request.url).origin;
}

async function currentUser(request, env) {
  const token = cookieValue(request, SESSION_COOKIE);
  if (!token) return null;
  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.role, u.investor_id AS investorId
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > ? AND u.disabled = 0 AND u.status = 'active'`,
  ).bind(await digest(decodeURIComponent(token)), Math.floor(Date.now() / 1000)).first();
  return row || null;
}

async function authApi(request, env, url) {
  if (!env.DB) return json({ error: "Portal database is not configured." }, 503);
  if (request.method !== "GET" && url.pathname !== "/api/auth/bootstrap-admin" &&
      (!sameOrigin(request) || request.headers.get("X-Portal-Request") !== "1")) {
    return json({ error: "Invalid request origin or missing CSRF header." }, 403);
  }

  if (url.pathname === "/api/auth/me" && request.method === "GET") {
    const user = await currentUser(request, env);
    if (user?.role === 'admin') {
      const denied = await enforceAdminAccess(request, env);
      if (denied) return denied;
    }
    return user ? json({ user }) : json({ user: null }, 401);
  }

  if (url.pathname === "/api/auth/logout" && request.method === "POST") {
    const user = await currentUser(request, env);
    if (user?.role === 'admin') {
      const denied = await enforceAdminAccess(request, env);
      if (denied) return denied;
    }
    const token = cookieValue(request, SESSION_COOKIE);
    if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await digest(decodeURIComponent(token))).run();
    return json({ ok: true }, 200, { "set-cookie": clearSessionCookie() });
  }

  if (url.pathname === '/api/auth/password/change' && request.method === 'POST') {
    const user = await currentUser(request, env);
    if (!user) return json({ error: 'Authentication required.' }, 401);
    if (user.role === 'admin') {
      const denied = await enforceAdminAccess(request, env);
      if (denied) return denied;
    }
    const body = await readJsonRequest(request);
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
    if (newPassword.length < 15 || newPassword.length > 256) return json({ error: 'Choose a password with at least 15 characters.' }, 400);
    const row = await env.DB.prepare("SELECT password_hash AS passwordHash FROM users WHERE id=? AND status='active'").bind(user.id).first();
    if (!row?.passwordHash || !await passwordMatches(currentPassword, row.passwordHash)) return json({ error: 'Current password is incorrect.' }, 401);
    const newHash = await passwordHash(newPassword);
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET password_hash=? WHERE id=?').bind(newHash, user.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(user.id),
    ]);
    return json({ ok: true }, 200, { 'set-cookie': `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict` });
  }

  if (url.pathname === "/api/auth/login" && request.method === "POST") {
    const body = await readJsonRequest(request);
    if (body === null) return json({ error: "Invalid request." }, 400);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: "Enter a valid email and password." }, 400);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (email.length > 254 || password.length > 256 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) {
      return json({ error: "Enter a valid email and password." }, 400);
    }
    const now = Math.floor(Date.now() / 1000);
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    // Rate limit only the source IP. Email-keyed locks let anyone who knows
    // an admin address deny that account service from unrelated networks.
    const rateKey = await digest(`login-ip:${ip}`);
    const limit = await env.DB.prepare("SELECT attempts, window_started_at AS windowStartedAt, locked_until AS lockedUntil FROM login_attempts WHERE key_hash = ?")
      .bind(rateKey).first();
    if (limit?.lockedUntil > now) return json({ error: "Too many sign-in attempts from this network. Try again later." }, 429, { "retry-after": String(limit.lockedUntil - now) });
    const user = await env.DB.prepare("SELECT id, email, name, role, investor_id AS investorId, password_hash AS passwordHash FROM users WHERE email = ? AND disabled = 0 AND status='active'")
      .bind(email).first();
    if (user?.role === 'admin') {
      const denied = await enforceAdminAccess(request, env);
      if (denied) return denied;
    }
    const storedHash = user?.passwordHash || await passwordHash("invalid-account-password", new Uint8Array(16));
    const valid = await passwordMatches(password, storedHash) && Boolean(user);
    if (!valid) {
      const withinWindow = limit && now - limit.windowStartedAt < 900;
      const attempts = withinWindow ? limit.attempts + 1 : 1;
      const lockedUntil = attempts >= 20 ? now + 900 : 0;
      await env.DB.prepare(`INSERT INTO login_attempts (key_hash, attempts, window_started_at, locked_until)
        VALUES (?, ?, ?, ?) ON CONFLICT(key_hash) DO UPDATE SET attempts = excluded.attempts,
        window_started_at = excluded.window_started_at, locked_until = excluded.locked_until`)
        .bind(rateKey, attempts, withinWindow ? limit.windowStartedAt : now, lockedUntil).run();
      await env.DB.prepare("DELETE FROM login_attempts WHERE window_started_at < ?").bind(now - 86_400).run();
      return json({ error: "Email or password is incorrect." }, 401);
    }
    await env.DB.prepare("DELETE FROM login_attempts WHERE key_hash = ?").bind(rateKey).run();
    const token = base64(crypto.getRandomValues(new Uint8Array(32))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
    const expires = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
    await env.DB.batch([
      env.DB.prepare("DELETE FROM sessions WHERE user_id = ? OR expires_at <= ?").bind(user.id, Math.floor(Date.now() / 1000)),
      env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
        .bind(await digest(token), user.id, expires, Math.floor(Date.now() / 1000)),
    ]);
    delete user.passwordHash;
    return json({ user }, 200, { "set-cookie": setSessionCookie(encodeURIComponent(token)) });
  }

  if (url.pathname === "/api/auth/bootstrap-admin" && request.method === "POST") {
    if (!env.ADMIN_BOOTSTRAP_TOKEN || !env.BOOTSTRAP_ADMIN_EMAIL) return json({ error: "Admin bootstrap is not configured." }, 503);
    const supplied = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    if (!supplied || !constantTimeEqual(await digest(supplied), await digest(env.ADMIN_BOOTSTRAP_TOKEN))) return json({ error: "Unauthorized." }, 401);
    const body = await readJsonRequest(request);
    if (body === null) return json({ error: "Invalid request." }, 400);
    const password = typeof body.password === "string" ? body.password : "";
    if (password.length < 15 || password.length > 256) return json({ error: "Choose a password with at least 15 characters." }, 400);
    const count = await env.DB.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'").first();
    if (count.count > 0) return json({ error: "An administrator is already provisioned." }, 409);
    const email = env.BOOTSTRAP_ADMIN_EMAIL.trim().toLowerCase();
    const id = crypto.randomUUID();
    try {
      await env.DB.batch([
        env.DB.prepare("INSERT INTO admin_bootstrap_guard (id,bootstrapped_at) VALUES (1,?)").bind(id),
        env.DB.prepare("INSERT INTO users (id, email, name, role, password_hash, status, created_at) VALUES (?, ?, ?, 'admin', ?, 'active', ?)")
          .bind(id, email, "Portal Administrator", await passwordHash(password), Math.floor(Date.now() / 1000)),
      ]);
    } catch (error) {
      if (String(error?.message).includes('UNIQUE') || String(error?.message).includes('PRIMARY KEY')) return json({ error: "The initial administrator is already provisioned." }, 409);
      throw error;
    }
    return json({ ok: true }, 201);
  }

  return null;
}

async function consumeAccountToken(request, env, purpose) {
  const key = `${purpose}:${request.headers.get('CF-Connecting-IP') || 'unknown'}`;
  const keyHash = await digest(key);
  const nowEpoch = Math.floor(Date.now() / 1000);
  const previous = await env.DB.prepare('SELECT attempts,window_started_at AS started,locked_until AS locked FROM login_attempts WHERE key_hash=?').bind(keyHash).first();
  if (previous?.locked > nowEpoch) return json({ error: 'Too many account-link attempts. Try again later.' }, 429, { 'retry-after': String(previous.locked - nowEpoch) });
  const body = await readJsonRequest(request);
  const token = typeof body?.token === 'string' ? body.token : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(token)) return json({ error: "This account link is invalid or expired." }, 400);
  if (password.length < 15 || password.length > 256) return json({ error: "Choose a password with at least 15 characters." }, 400);
  const now = Math.floor(Date.now() / 1000);
  const tokenHash = await digest(token);
  const existing = await env.DB.prepare(`SELECT l.user_id,u.role FROM token_links l JOIN users u ON u.id=l.user_id
    WHERE l.token_hash=? AND l.purpose=? AND l.used_at IS NULL AND l.expires_at>?`).bind(tokenHash, purpose, now).first();
  if (!existing) {
    const started = previous && nowEpoch - previous.started < 900 ? previous.started : nowEpoch;
    const attempts = started === previous?.started ? previous.attempts + 1 : 1;
    await env.DB.prepare(`INSERT INTO login_attempts (key_hash,attempts,window_started_at,locked_until) VALUES (?,?,?,?)
      ON CONFLICT(key_hash) DO UPDATE SET attempts=excluded.attempts,window_started_at=excluded.window_started_at,locked_until=excluded.locked_until`)
      .bind(keyHash, attempts, started, attempts >= 8 ? nowEpoch + 900 : 0).run();
    return json({ error: "This account link has already been used or has expired." }, 400);
  }
  if (existing.role === 'admin') {
    const denied = await enforceAdminAccess(request, env, ['ACCESS_API_AUD']);
    if (denied) return denied;
  }
  const marker = `${new Date().toISOString()}:${crypto.randomUUID()}`;
  const hash = await passwordHash(password);
  await env.DB.batch([
    env.DB.prepare("UPDATE token_links SET used_at=? WHERE token_hash=? AND purpose=? AND used_at IS NULL AND expires_at > ?")
      .bind(marker, tokenHash, purpose, now),
    env.DB.prepare(`UPDATE users SET password_hash=?,status='active' WHERE id=(
      SELECT user_id FROM token_links WHERE token_hash=? AND purpose=? AND used_at=?) AND status IN ('invited','active')`)
      .bind(hash, tokenHash, purpose, marker),
    env.DB.prepare("DELETE FROM sessions WHERE user_id=(SELECT user_id FROM token_links WHERE token_hash=? AND purpose=? AND used_at=?)")
      .bind(tokenHash, purpose, marker),
  ]);
  const consumed = await env.DB.prepare("SELECT user_id FROM token_links WHERE token_hash=? AND purpose=? AND used_at=?")
    .bind(tokenHash, purpose, marker).first();
  if (!consumed) return json({ error: "This account link has already been used or has expired." }, 400);
  await env.DB.prepare('DELETE FROM login_attempts WHERE key_hash=?').bind(keyHash).run();
  const user = await env.DB.prepare("SELECT id,email,name,role,investor_id AS investorId FROM users WHERE id=? AND status='active'")
    .bind(consumed.user_id).first();
  return json({ ok: true, user });
}

function securityHeaders(response, hostname, env) {
  const headers = new Headers(response.headers);
  const inlineHashes = [
    // Legacy foundation/whitepaper pages contain fixed inline scripts.
    "'sha256-5A6hyiK8H51+6Hr45DvJcE+C/htnHC1hZh5tJ6UmyPY='",
    "'sha256-aPRm6tK6zIdNN0SM7jxc7Sl8YOFbQw08NlbdyDu05Ow='",
    "'sha256-oSIfwRzvb7PZr/J5VOfQdlLSrDt2Yo5qrkZxx4miZMU='",
  ];
  const inlineStyleHashes = [
    "'sha256-YieU9cuDtoVwb8zTgpYJ//hhV6AXaiPWq6zNIkIfzS8='",
    "'sha256-bC+o80zUQf1CZ/voMUc6RqsmjWOflBh9zNDbEPB6lfA='",
    "'sha256-II6mvGGkSe/UjzwouJZivEOFY0IrHmpMI2DSNHQn764='",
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
    "img-src 'self' https://www.sphinxfnd.org https://spx.sphinxfnd.org",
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

async function handleRequest(request, env) {
    const url = new URL(request.url);

    if (isAdminPage(url.pathname) || isAdminApi(url.pathname)) {
      const audienceNames = url.pathname === '/api/auth/bootstrap-admin'
        ? ['ACCESS_BOOTSTRAP_AUD']
        : isAdminApi(url.pathname) ? ['ACCESS_API_AUD'] : ['ACCESS_AUD'];
      const denied = await enforceAdminAccess(request, env, audienceNames);
      if (denied) return denied;
    }

    if (url.pathname.startsWith("/api/")) {
      try {
        const response = await authApi(request, env, url);
        if (response) return response;
        const blogResponse = await handleBlogRequest(request, env, url);
        if (blogResponse) return blogResponse;
        if (url.pathname === '/api/auth/invites/accept' && request.method === 'POST') return await consumeAccountToken(request, env, 'invite');
        if (url.pathname === '/api/auth/password-reset/accept' && request.method === 'POST') return await consumeAccountToken(request, env, 'password_reset');
        const user = await currentUser(request, env);
        if (user?.role === 'admin') {
          const denied = await enforceAdminAccess(request, env, isAdminApi(url.pathname) ? ['ACCESS_API_AUD'] : ['ACCESS_AUD']);
          if (denied) return denied;
        }
        return await handlePortalData(request, env, url, user);
      } catch (error) {
        console.error("Portal API error", error);
        return json({ error: "The portal service could not complete this request." }, 500);
      }
    }

    if (url.hostname === "whitepaper.sphinxfnd.org") {
      const wpUrl = new URL("/wp" + url.pathname, url);
      return env.ASSETS.fetch(wpUrl);
    }

    if (url.hostname === "blocks.sphinxfnd.org") {
      const blocksUrl = new URL("/blocks" + url.pathname, url);
      return env.ASSETS.fetch(blocksUrl);
    }

    if (url.hostname === "foundation.sphinxfnd.org") {
      const foundationUrl = new URL("/fnd" + url.pathname, url);
      return env.ASSETS.fetch(foundationUrl);
    }

    const portal = portalEnvironment(env);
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
  async fetch(request, env) {
    const response = await handleRequest(request, env);
    return securityHeaders(response, new URL(request.url).hostname, env);
  },
};
