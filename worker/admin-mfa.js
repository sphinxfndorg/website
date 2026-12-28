import {
  generateRecoveryCodes80,
  hashPepperedSecret,
  normalizeRecoveryCodeInput,
  resolvePepperConfig,
  verifyPepperedSecret,
} from './auth-crypto.js';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const SESSION_SECONDS = 30 * 60;
const ENROLLMENT_SECONDS = 10 * 60;
const CHALLENGE_SECONDS = 5 * 60;

function b64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
function decode64(value) {
  const normalized = value.replaceAll('-', '+').replaceAll('_', '/');
  return Uint8Array.from(atob(normalized + '='.repeat((4 - normalized.length % 4) % 4)), (c) => c.charCodeAt(0));
}
export async function sha256(value) { return b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))); }
function timingSafeEqualString(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const encA = new TextEncoder().encode(a);
  const encB = new TextEncoder().encode(b);
  if (encA.length !== encB.length) return false;
  let diff = 0;
  for (let i = 0; i < encA.length; i++) diff |= encA[i] ^ encB[i];
  return diff === 0;
}
function randomToken(bytes = 32) { return b64url(crypto.getRandomValues(new Uint8Array(bytes))); }
export function encode32(bytes) {
  let bits = 0; let value = 0; let out = '';
  for (const byte of bytes) { value = (value << 8) | byte; bits += 8; while (bits >= 5) { out += BASE32[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}
function decode32(text) {
  let bits = 0; let value = 0; const out = [];
  for (const char of text.replace(/=+$/, '').toUpperCase()) {
    const digit = BASE32.indexOf(char); if (digit < 0) throw new Error('invalid base32');
    value = (value << 5) | digit; bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return new Uint8Array(out);
}
function encryptionKey(env) {
  const value = typeof env.MFA_ENCRYPTION_KEY === 'string' ? env.MFA_ENCRYPTION_KEY : '';
  if (!/^[A-Za-z0-9_-]{43}$/.test(value)) throw new Error('MFA encryption is not configured');
  const raw = decode64(value);
  if (raw.length !== 32) throw new Error('MFA encryption key must be 32 bytes');
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export async function encryptSecret(secret, env, system, subject, domainPrefix = 'SPHINX-ADMIN-TOTP-V1') {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await encryptionKey(env);
  const aad = new TextEncoder().encode(`${domainPrefix}\0${system}\0${subject}`);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, new TextEncoder().encode(secret));
  return `${b64url(iv)}.${b64url(new Uint8Array(cipher))}`;
}
export async function decryptSecret(value, env, system, subject, domainPrefix = 'SPHINX-ADMIN-TOTP-V1') {
  const [iv, cipher, ...extra] = value.split('.');
  if (!iv || !cipher || extra.length) throw new Error('invalid encrypted secret');
  const aad = new TextEncoder().encode(`${domainPrefix}\0${system}\0${subject}`);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode64(iv), additionalData: aad }, await encryptionKey(env), decode64(cipher));
  return new TextDecoder('utf-8', { fatal: true }).decode(plain);
}
async function totpAt(secret, counter) {
  const key = await crypto.subtle.importKey('raw', decode32(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const bytes = new Uint8Array(8); let value = BigInt(counter);
  for (let i = 7; i >= 0; i--) { bytes[i] = Number(value & 255n); value >>= 8n; }
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, bytes));
  const offset = mac[mac.length - 1] & 15;
  const binary = ((mac[offset] & 127) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
  return String(binary % 1_000_000).padStart(6, '0');
}
export async function totpCode(secret, timestamp = Date.now()) { return totpAt(secret, Math.floor(timestamp / 30_000)); }
export async function matchingCounter(secret, code, now = Math.floor(Date.now() / 1000)) {
  if (!/^\d{6}$/.test(code)) return null;
  const center = Math.floor(now / 30);
  for (const offset of [0, -1, 1]) { const counter = center + offset; if (counter >= 0 && timingSafeEqualString(await totpAt(secret, counter), code)) return counter; }
  return null;
}
function cookie(request, name) { return request.headers.get('Cookie')?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1); }
function cookieHeaders(session, csrf, ttl = SESSION_SECONDS) {
  return [
    `admin_mfa_session=${session}; Path=/; Max-Age=${ttl}; HttpOnly; Secure; SameSite=Strict`,
    `admin_mfa_csrf=${csrf}; Path=/; Max-Age=${ttl}; Secure; SameSite=Strict`,
  ];
}
export function clearMfaCookies() {
  return [
    'admin_mfa_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict',
    'admin_mfa_csrf=; Path=/; Max-Age=0; Secure; SameSite=Strict',
  ];
}
function json(data, status = 200, headers = {}) { return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } }); }
function responseWithCookies(data, status, cookies) {
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const item of cookies) headers.append('set-cookie', item);
  return new Response(JSON.stringify(data), { status, headers });
}
async function readBody(request) { try { const length = Number(request.headers.get('content-length') || 0); if (length > 4096) return null; const text = await request.text(); if (text.length > 4096) return null; const body = JSON.parse(text); return body && typeof body === 'object' && !Array.isArray(body) ? body : null; } catch { return null; } }
function originValid(request) {
  try {
    return request.headers.get('Origin') === new URL(request.url).origin && request.headers.get('X-Portal-Request') === '1';
  } catch {
    return false;
  }
}
async function enforceCsrf(request, row) {
  if (request.method === 'GET' || request.method === 'HEAD') return true;
  if (!originValid(request)) return false;
  const token = request.headers.get('X-CSRF-Token') || '';
  const cookieToken = cookie(request, 'admin_mfa_csrf') || '';
  return Boolean(token && timingSafeEqualString(cookieToken, token) && timingSafeEqualString(await sha256(token), row.csrf_hash));
}
async function sessionResponse(env, system, subject, email, role) {
  const session = randomToken(); const csrf = randomToken(24); const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare(`INSERT INTO admin_mfa_sessions(token_hash,csrf_hash,system,subject,email,role,expires_at,created_at) VALUES(?,?,?,?,?,?,?,?)`)
    .bind(await sha256(session), await sha256(csrf), system, subject, email, role, now + SESSION_SECONDS, now).run();
  return { cookies: cookieHeaders(session, csrf), csrfExpiresAt: now + SESSION_SECONDS };
}
export async function createAdminSession(env, system, subject, email, role) {
  return sessionResponse(env, system, subject, email, role);
}
export async function currentAdminSession(request, env, system) {
  const token = cookie(request, 'admin_mfa_session'); if (!token) return null;
  const row = await env.DB.prepare(`SELECT m.token_hash,m.csrf_hash,m.system,m.subject,m.email,m.role,m.expires_at FROM admin_mfa_sessions m
    LEFT JOIN admin_mfa_credentials c ON c.system=m.system AND c.subject=m.subject
    WHERE m.token_hash=? AND m.system=? AND m.expires_at>?
      AND (m.system!='ico' OR (c.passphrase_hash IS NOT NULL AND c.passphrase_set_at IS NOT NULL AND m.created_at>=c.passphrase_set_at
        AND (SELECT COUNT(*) FROM webauthn_credentials w WHERE w.user_id=m.subject)>=2))`)
    .bind(await sha256(token), system, Math.floor(Date.now() / 1000)).first();
  if (!row || !await enforceCsrf(request, row)) return null;
  return row;
}
async function checkRate(env, request, label, limit = 8) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown'; const key = await sha256(`${label}:${ip}`); const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare('SELECT attempts,window_started_at AS started,locked_until AS locked FROM admin_mfa_rate_limits WHERE key_hash=?').bind(key).first();
  if (row?.locked > now) return false;
  const started = row && now - row.started < 900 ? row.started : now; const attempts = started === row?.started ? row.attempts + 1 : 1;
  await env.DB.prepare(`INSERT INTO admin_mfa_rate_limits(key_hash,attempts,window_started_at,locked_until) VALUES(?,?,?,?) ON CONFLICT(key_hash) DO UPDATE SET attempts=excluded.attempts,window_started_at=excluded.window_started_at,locked_until=excluded.locked_until`)
    .bind(key, attempts, started, attempts >= limit ? now + 900 : 0).run();
  return attempts < limit;
}
export function otpauth(secret, label, issuer = 'Sphinx Foundation') { return `otpauth://totp/${encodeURIComponent(`${issuer}:${label}`)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`; }
export async function beginEnrollment(env, system, subject, label, setupToken, email = label, role = 'admin') {
  if (typeof setupToken !== 'string' || setupToken.length < 32 || setupToken.length > 128) return null;
  const hash = await sha256(setupToken); const now = Math.floor(Date.now() / 1000);
  const consumed = await env.DB.prepare(`UPDATE admin_mfa_setup_tokens SET used_at=? WHERE token_hash=? AND system=? AND subject=? AND used_at IS NULL AND expires_at>?`)
    .bind(now, hash, system, subject, now).run();
  if (!consumed.meta?.changes) return null;
  const secret = encode32(crypto.getRandomValues(new Uint8Array(20)));
  const enrollment = randomToken();
  await env.DB.prepare(`INSERT INTO admin_mfa_enrollments(token_hash,system,subject,email,role,secret_cipher,setup_token_hash,expires_at,created_at) VALUES(?,?,?,?,?,?,?,?,?)`)
    .bind(await sha256(enrollment), system, subject, email, role, await encryptSecret(secret, env, system, subject), hash, now + ENROLLMENT_SECONDS, now).run();
  return { enrollment, secret, otpauthUrl: otpauth(secret, label) };
}
export async function startEnrollmentResponse(env, system, subject, label, setupToken, email = label, role = 'admin') {
  const value = await beginEnrollment(env, system, subject, label, setupToken, email, role);
  if (!value) return json({ error: 'Enrollment setup token is invalid, expired, or already used.' }, 401);
  return responseWithCookies({ secret: value.secret, otpauthUrl: value.otpauthUrl, expiresIn: ENROLLMENT_SECONDS }, 200,
    [`admin_mfa_enrollment=${value.enrollment}; Path=/; Max-Age=${ENROLLMENT_SECONDS}; HttpOnly; Secure; SameSite=Strict`]);
}
async function prepareAdminRecoveryStatements(env, system, subject, now) {
  const codes = generateRecoveryCodes80(10);
  const insertStatements = await Promise.all(codes.map(async (code) => {
    const normalized = normalizeRecoveryCodeInput(code);
    const hashed = await hashPepperedSecret(env, { purpose: 'recovery_code', system, subject, secret: normalized });
    return env.DB.prepare(
      `INSERT INTO admin_mfa_recovery_codes(code_hash,system,subject,used_at,created_at,pepper_version,salt,revoked_at)
       VALUES(?,?,?,NULL,?,?,?,NULL)`,
    ).bind(hashed.hash, system, subject, now, hashed.pepperVersion, hashed.salt);
  }));
  return { codes, insertStatements };
}
async function activateEnrollment(env, request, system, subject, body) {
  const pepperCfg = resolvePepperConfig(env);
  if (!pepperCfg.ok) return json({ error: pepperCfg.error, code: 'AUTH_PEPPER_NOT_CONFIGURED' }, 503);
  if (!await checkRate(env, request, `enroll:${system}`)) return json({ error: 'Too many enrollment attempts. Request a new setup token later.' }, 429);
  const token = cookie(request, 'admin_mfa_enrollment'); if (!token) return json({ error: 'Enrollment expired; request a new setup token.' }, 401);
  const now = Math.floor(Date.now() / 1000); const hash = await sha256(token);
  const row = await env.DB.prepare(`SELECT * FROM admin_mfa_enrollments WHERE token_hash=? AND system=? AND subject=? AND expires_at>?`)
    .bind(hash, system, subject, now).first();
  if (!row) return json({ error: 'Enrollment expired or already used.' }, 401);
  const secret = await decryptSecret(row.secret_cipher, env, system, subject); const counter = await matchingCounter(secret, String(body.code || ''));
  if (counter === null) return json({ error: 'Invalid authenticator code.' }, 401);
  const consumed = await env.DB.prepare('DELETE FROM admin_mfa_enrollments WHERE token_hash=? AND system=? AND subject=? AND expires_at>?')
    .bind(hash, system, subject, now).run();
  if (!consumed.meta?.changes) return json({ error: 'Enrollment expired or already used.' }, 401);
  const email = row.email; const role = row.role;
  const { codes, insertStatements } = await prepareAdminRecoveryStatements(env, system, subject, now);
  const statements = [
    env.DB.prepare(`INSERT INTO admin_mfa_credentials(system,subject,secret_cipher,enabled_at,last_counter) VALUES(?,?,?,?,?) ON CONFLICT(system,subject) DO UPDATE SET secret_cipher=excluded.secret_cipher,enabled_at=excluded.enabled_at,last_counter=excluded.last_counter`)
      .bind(system, subject, row.secret_cipher, now, counter),
    env.DB.prepare('DELETE FROM admin_mfa_setup_tokens WHERE token_hash=? AND used_at IS NOT NULL').bind(row.setup_token_hash),
    env.DB.prepare('UPDATE admin_mfa_recovery_codes SET revoked_at=? WHERE system=? AND subject=? AND used_at IS NULL AND revoked_at IS NULL')
      .bind(now, system, subject),
    ...insertStatements,
  ];
  await env.DB.batch(statements);
  if (system === 'ico') {
    return responseWithCookies({ ok: true, recoveryCodes: codes }, 200,
      ['admin_mfa_enrollment=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict']);
  }
  const systemSession = await sessionResponse(env, system, subject, email, role);
  return responseWithCookies({ ok: true, recoveryCodes: codes, csrfToken: systemSession.cookies[1].split(';')[0].split('=').slice(1).join('=') }, 200,
    [...systemSession.cookies, 'admin_mfa_enrollment=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict']);
}
async function completeTotp(env, request, system, subject, email, role, code) {
  const row = await env.DB.prepare('SELECT secret_cipher,last_counter FROM admin_mfa_credentials WHERE system=? AND subject=? AND enabled_at IS NOT NULL').bind(system, subject).first();
  if (!row) return json({ error: 'Authenticator enrollment is required.' }, 403);
  const secret = await decryptSecret(row.secret_cipher, env, system, subject); const counter = await matchingCounter(secret, String(code || ''));
  if (counter === null || counter <= row.last_counter) return json({ error: 'Authenticator code is invalid or was already used.' }, 401);
  const updated = await env.DB.prepare('UPDATE admin_mfa_credentials SET last_counter=? WHERE system=? AND subject=? AND last_counter<?')
    .bind(counter, system, subject, counter).run();
  if (!updated.meta?.changes) return json({ error: 'Authenticator code was already used.' }, 401);
  const session = await sessionResponse(env, system, subject, email, role);
  return responseWithCookies({ ok: true, csrfToken: session.cookies[1].split(';')[0].split('=').slice(1).join('=') }, 200, session.cookies);
}
export async function handleMfa(request, env, url, context = {}) {
  const path = url.pathname; const body = await readBody(request);
  if (path === '/api/auth/admin/mfa/enroll/activate' && request.method === 'POST') {
    if (!originValid(request) || !body) return json({ error: 'Invalid request.' }, 400);
    const token = cookie(request, 'admin_mfa_enrollment');
    const enrollment = token && await env.DB.prepare('SELECT system,subject FROM admin_mfa_enrollments WHERE token_hash=? AND expires_at>?')
      .bind(await sha256(token), Math.floor(Date.now() / 1000)).first();
    if (!enrollment || !['ico','blog'].includes(enrollment.system)) return json({ error: 'Enrollment expired or already used.' }, 401);
    if (enrollment.system === 'ico' && !await context.ownerAllowed?.(enrollment.subject)) return json({ error: 'Owner access is not authorized.' }, 403);
    if (enrollment.system === 'blog' && context.firebaseIdentity?.uid !== enrollment.subject) return json({ error: 'Firebase identity does not match the enrollment.' }, 403);
    return activateEnrollment(env, request, enrollment.system, enrollment.subject, body);
  }
  if (path === '/api/auth/admin/mfa/verify' && request.method === 'POST') {
    if (!originValid(request) || !body || !cookie(request, 'admin_mfa_challenge')) return json({ error: 'MFA challenge is missing or expired.' }, 401);
    if (!await checkRate(env, request, 'totp:challenge')) return json({ error: 'Too many MFA attempts. Try again later.' }, 429);
    const challengeToken = cookie(request, 'admin_mfa_challenge'); const hash = await sha256(challengeToken); const now = Math.floor(Date.now() / 1000);
    const challenge = await env.DB.prepare('SELECT * FROM admin_mfa_challenges WHERE token_hash=? AND expires_at>? AND used_at IS NULL').bind(hash, now).first();
    if (!challenge) return json({ error: 'MFA challenge expired.' }, 401);
    if (challenge.system === 'ico' && !await context.ownerAllowed?.(challenge.subject)) return json({ error: 'Owner access is not authorized.' }, 403);
    if (challenge.system === 'ico' && !challenge.passphrase_verified_at) {
      return json({ error: 'Verify the Owner passphrase before the authenticator code.', code: 'PASSPHRASE_REQUIRED' }, 403);
    }
    if (challenge.system === 'ico' && challenge.totp_verified_at) {
      return json({ error: 'Owner authenticator step was already completed. Proceed to passkey verification.', code: 'TOTP_ALREADY_VERIFIED' }, 401);
    }
    const recovered = await useRecoveryCode(env, challenge.system, challenge.subject, body.code);
    if (challenge.system === 'ico') {
      let valid = recovered;
      if (!valid) {
        const credential = await env.DB.prepare("SELECT secret_cipher,last_counter FROM admin_mfa_credentials WHERE system='ico' AND subject=? AND enabled_at IS NOT NULL")
          .bind(challenge.subject).first();
        if (!credential) return json({ error: 'Owner Authenticator enrollment is required.' }, 403);
        const secret = await decryptSecret(credential.secret_cipher, env, 'ico', challenge.subject);
        const counter = await matchingCounter(secret, String(body.code || ''));
        if (counter !== null && counter > credential.last_counter) {
          const updated = await env.DB.prepare("UPDATE admin_mfa_credentials SET last_counter=? WHERE system='ico' AND subject=? AND last_counter<?")
            .bind(counter, challenge.subject, counter).run();
          valid = Boolean(updated.meta?.changes);
        }
      }
      if (!valid) return json({ error: 'Invalid or already used Owner authenticator/recovery code.' }, 401);
      const updated = await env.DB.prepare("UPDATE admin_mfa_challenges SET totp_verified_at=? WHERE token_hash=? AND system='ico' AND expires_at>? AND used_at IS NULL AND passphrase_verified_at IS NOT NULL AND totp_verified_at IS NULL")
        .bind(now, hash, now).run();
      if (!updated.meta?.changes) return json({ error: 'Owner sign-in challenge was already advanced or expired.' }, 409);
      return json({ ok: true, passkeyRequired: true });
    }
    const result = recovered
      ? await issueMfaSessionResponse(env, challenge.system, challenge.subject, challenge.email, challenge.role)
      : await completeTotp(env, request, challenge.system, challenge.subject, challenge.email, challenge.role, body.code);
    if (result.status === 200) {
      const consumed = await env.DB.prepare('UPDATE admin_mfa_challenges SET used_at=? WHERE token_hash=? AND expires_at>? AND used_at IS NULL').bind(now, hash, now).run();
      if (!consumed.meta?.changes) {
        const sessionCookie = result.headers.getSetCookie?.().find((c) => c.startsWith('admin_mfa_session='))
          || result.headers.get('set-cookie')?.split(',').find((c) => c.trim().startsWith('admin_mfa_session='));
        const issued = sessionCookie?.split(';')[0].split('=').slice(1).join('=');
        if (issued) {
          await env.DB.prepare('DELETE FROM admin_mfa_sessions WHERE token_hash=?').bind(await sha256(issued)).run();
        }
        return json({ error: 'MFA challenge was already used.' }, 401);
      }
      const value = await result.json(); const headers = new Headers(result.headers);
      headers.append('set-cookie', 'admin_mfa_challenge=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict');
      return new Response(JSON.stringify(value), { status: result.status, headers });
    }
    return result;
  }
  return null;
}
export async function verifyAdminCode(env, request, system, subject, email, role, code) {
  if (!await checkRate(env, request, `totp:${system}`)) return json({ error: 'Too many MFA attempts. Try again later.' }, 429);
  return completeTotp(env, request, system, subject, email, role, code);
}
export async function allowRecoveryAttempt(env, request, system) {
  return checkRate(env, request, `recovery:${system}`);
}
export async function allowSetupAttempt(env, request, system) {
  return checkRate(env, request, `setup:${system}`);
}
export async function issueMfaSessionResponse(env, system, subject, email, role) {
  const session = await sessionResponse(env, system, subject, email, role);
  return responseWithCookies({ ok: true, csrfToken: session.cookies[1].split(';')[0].split('=').slice(1).join('=') }, 200, session.cookies);
}
export async function issueMfaChallenge(env, system, subject, email, role) {
  const token = randomToken(); const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare('INSERT INTO admin_mfa_challenges(token_hash,system,subject,email,role,expires_at,used_at,created_at) VALUES(?,?,?,?,?,?,NULL,?)')
    .bind(await sha256(token), system, subject, email, role, now + CHALLENGE_SECONDS, now).run();
  return `admin_mfa_challenge=${token}; Path=/; Max-Age=${CHALLENGE_SECONDS}; HttpOnly; Secure; SameSite=Strict`;
}
export async function countActiveAdminRecoveryCodes(env, system, subject) {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS count FROM admin_mfa_recovery_codes
      WHERE system=? AND subject=? AND active=1 AND used_at IS NULL AND revoked_at IS NULL AND pepper_version IS NOT NULL AND salt IS NOT NULL`,
  ).bind(system, subject).first();
  return Number(row?.count || 0);
}

export async function regenerateAdminRecoveryCodes(env, request, system, subject) {
  const pepperCfg = resolvePepperConfig(env);
  if (!pepperCfg.ok) return json({ error: pepperCfg.error, code: 'AUTH_PEPPER_NOT_CONFIGURED' }, 503);
  if (!await checkRate(env, request, `regen-recovery:${system}`)) return json({ error: 'Too many recovery code requests. Try again later.' }, 429);
  const body = await readBody(request);
  if (!originValid(request) || !body) return json({ error: 'Invalid request.' }, 400);
  const cred = await env.DB.prepare('SELECT secret_cipher,last_counter FROM admin_mfa_credentials WHERE system=? AND subject=? AND enabled_at IS NOT NULL')
    .bind(system, subject).first();
  if (!cred) return json({ error: 'Authenticator enrollment is required.' }, 403);
  const secret = await decryptSecret(cred.secret_cipher, env, system, subject);
  const counter = await matchingCounter(secret, String(body.code || ''));
  if (counter === null || counter <= cred.last_counter) return json({ error: 'Valid fresh 6-digit authenticator code required.' }, 401);
  const updatedCounter = await env.DB.prepare('UPDATE admin_mfa_credentials SET last_counter=? WHERE system=? AND subject=? AND last_counter<?')
    .bind(counter, system, subject, counter).run();
  if (!updatedCounter.meta?.changes) return json({ error: 'Authenticator code was already used.' }, 401);
  const now = Math.floor(Date.now() / 1000);
  const { codes, insertStatements } = await prepareAdminRecoveryStatements(env, system, subject, now);
  await env.DB.batch([
    env.DB.prepare('UPDATE admin_mfa_recovery_codes SET revoked_at=? WHERE system=? AND subject=? AND used_at IS NULL AND revoked_at IS NULL')
      .bind(now, system, subject),
    ...insertStatements,
  ]);
  return json({ ok: true, recoveryCodes: codes, pepperVersion: pepperCfg.active.version, entropyBits: 80 });
}

export async function useRecoveryCode(env, system, subject, code) {
  const normalized = normalizeRecoveryCodeInput(code);
  if (!normalized || normalized.length !== 16) return false;
  const pepperCfg = resolvePepperConfig(env);
  if (!pepperCfg.ok) return false;
  // Strictly accept ONLY active, unused, unrevoked, peppered recovery codes (legacy unpeppered SHA-256 rows are rejected).
  const rows = await env.DB.prepare(
    `SELECT code_hash, pepper_version, salt FROM admin_mfa_recovery_codes
      WHERE system=? AND subject=? AND active=1 AND used_at IS NULL AND revoked_at IS NULL AND pepper_version IS NOT NULL AND salt IS NOT NULL`,
  ).bind(system, subject).all();
  const now = Math.floor(Date.now() / 1000);
  for (const row of rows.results || []) {
    const check = await verifyPepperedSecret(env, {
      purpose: 'recovery_code',
      system,
      subject,
      secret: normalized,
      salt: row.salt,
      storedHash: row.code_hash,
      storedPepperVersion: row.pepper_version,
    });
    if (check.ok) {
      const result = await env.DB.prepare(
        'UPDATE admin_mfa_recovery_codes SET used_at=? WHERE code_hash=? AND system=? AND subject=? AND active=1 AND used_at IS NULL AND revoked_at IS NULL',
      ).bind(now, row.code_hash, system, subject).run();
      return Boolean(result.meta?.changes);
    }
  }
  return false;
}
