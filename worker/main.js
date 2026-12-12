const SESSION_COOKIE = "spx_session";
const SESSION_TTL_SECONDS = 60 * 60 * 8;
const PBKDF2_ITERATIONS = 600_000;
import { handlePortalData } from './portal-data.js';

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}

function cookieValue(request, name) {
  return request.headers.get("Cookie")?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1);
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
    return user ? json({ user }) : json({ user: null }, 401);
  }

  if (url.pathname === "/api/auth/logout" && request.method === "POST") {
    const token = cookieValue(request, SESSION_COOKIE);
    if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await digest(decodeURIComponent(token))).run();
    return json({ ok: true }, 200, { "set-cookie": clearSessionCookie() });
  }

  if (url.pathname === '/api/auth/password/change' && request.method === 'POST') {
    const user = await currentUser(request, env);
    if (!user) return json({ error: 'Authentication required.' }, 401);
    const body = await request.json().catch(() => null);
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
    let body;
    try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (email.length > 254 || password.length > 256 || !email || !password) return json({ error: "Enter a valid email and password." }, 400);
    const now = Math.floor(Date.now() / 1000);
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const rateKeys = [await digest(`login-ip:${ip}`), await digest(`login-email:${email}`)];
    const limits = await env.DB.prepare("SELECT key_hash, attempts, window_started_at AS windowStartedAt, locked_until AS lockedUntil FROM login_attempts WHERE key_hash IN (?, ?)")
      .bind(...rateKeys).all();
    const activeLock = limits.results.find((item) => item.lockedUntil > now);
    if (activeLock) return json({ error: "Too many sign-in attempts. Try again later." }, 429, { "retry-after": String(activeLock.lockedUntil - now) });
    const user = await env.DB.prepare("SELECT id, email, name, role, investor_id AS investorId, password_hash AS passwordHash FROM users WHERE email = ? AND disabled = 0 AND status='active'")
      .bind(email).first();
    const storedHash = user?.passwordHash || await passwordHash("invalid-account-password", new Uint8Array(16));
    const valid = await passwordMatches(password, storedHash) && Boolean(user);
    if (!valid) {
      const limitsByKey = new Map(limits.results.map((item) => [item.key_hash, item]));
      for (const [index, rateKey] of rateKeys.entries()) {
        const limit = limitsByKey.get(rateKey);
        const withinWindow = limit && now - limit.windowStartedAt < 900;
        const attempts = withinWindow ? limit.attempts + 1 : 1;
        const maximum = index === 0 ? 20 : 5;
        const lockedUntil = attempts >= maximum ? now + 900 : 0;
        await env.DB.prepare(`INSERT INTO login_attempts (key_hash, attempts, window_started_at, locked_until)
          VALUES (?, ?, ?, ?) ON CONFLICT(key_hash) DO UPDATE SET attempts = excluded.attempts,
          window_started_at = excluded.window_started_at, locked_until = excluded.locked_until`)
          .bind(rateKey, attempts, withinWindow ? limit.windowStartedAt : now, lockedUntil).run();
      }
      await env.DB.prepare("DELETE FROM login_attempts WHERE window_started_at < ?").bind(now - 86_400).run();
      return json({ error: "Email or password is incorrect." }, 401);
    }
    await env.DB.prepare("DELETE FROM login_attempts WHERE key_hash IN (?, ?)").bind(...rateKeys).run();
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
    let body;
    try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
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
  const body = await request.json().catch(() => null);
  const token = typeof body?.token === 'string' ? body.token : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(token)) return json({ error: "This account link is invalid or expired." }, 400);
  if (password.length < 15 || password.length > 256) return json({ error: "Choose a password with at least 15 characters." }, 400);
  const now = Math.floor(Date.now() / 1000);
  const tokenHash = await digest(token);
  const existing = await env.DB.prepare('SELECT user_id FROM token_links WHERE token_hash=? AND purpose=? AND used_at IS NULL AND expires_at>?').bind(tokenHash, purpose, now).first();
  if (!existing) {
    const started = previous && nowEpoch - previous.started < 900 ? previous.started : nowEpoch;
    const attempts = started === previous?.started ? previous.attempts + 1 : 1;
    await env.DB.prepare(`INSERT INTO login_attempts (key_hash,attempts,window_started_at,locked_until) VALUES (?,?,?,?)
      ON CONFLICT(key_hash) DO UPDATE SET attempts=excluded.attempts,window_started_at=excluded.window_started_at,locked_until=excluded.locked_until`)
      .bind(keyHash, attempts, started, attempts >= 8 ? nowEpoch + 900 : 0).run();
    return json({ error: "This account link has already been used or has expired." }, 400);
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
      try {
        const response = await authApi(request, env, url);
        if (response) return response;
        if (url.pathname === '/api/auth/invites/accept' && request.method === 'POST') return await consumeAccountToken(request, env, 'invite');
        if (url.pathname === '/api/auth/password-reset/accept' && request.method === 'POST') return await consumeAccountToken(request, env, 'password_reset');
        const user = await currentUser(request, env);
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

    // The asset directory is an internal Worker path, not a public portal URL.
    // Send direct visits to its directory URL to the supported login route.
    if (url.hostname === "spx.sphinxfnd.org" && /^\/ico-portal-assets\/?$/.test(url.pathname)) {
      return Response.redirect(new URL("/login", url), 302);
    }

    if (url.hostname === "spx.sphinxfnd.org" && !url.pathname.startsWith("/ico-portal/")) {
      url.pathname = "/ico-portal-assets/index.html";
      return env.ASSETS.fetch(new Request(url, request));
    }

    if (url.pathname === "/ico-portal" || url.pathname === "/ico-portal/") {
      url.pathname = "/ico-portal-assets/index.html";
      return env.ASSETS.fetch(new Request(url, request));
    }

    if (url.pathname.startsWith("/ico-portal/")) {
      const portalPath = url.pathname.slice("/ico-portal/".length);
      const isAsset = portalPath.startsWith("assets/") || portalPath.startsWith("src/");
      url.pathname = isAsset
        ? `/ico-portal-assets/${portalPath}`
        : "/ico-portal-assets/index.html";
      return env.ASSETS.fetch(new Request(url, request));
    }

    return env.ASSETS.fetch(request);
  }
};
