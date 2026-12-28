import {
  generatePassphrase128,
  generateRecoveryCodes80,
  hashPepperedSecret,
  isValidPassphrase128,
  normalizePassphrase,
  normalizeRecoveryCodeInput,
  randomToken,
  resolvePepperConfig,
  verifyPepperedSecret,
} from './auth-crypto.js';
import { checkOpsRateLimit, enqueueAlert } from './ops.js';
import { decryptSecret, encryptSecret, matchingCounter, otpauth, sha256 } from './admin-mfa.js';
import { createAdminSession } from './admin-mfa.js';
import { handleGovernanceRoutes, resolveRpIdAndOrigin } from './governance.js';

const COOKIE = 'owner_auth_flow';
const FLOW_TTL = 20 * 60;
const MAX_ATTEMPTS = 5;
const CODES_AAD = 'SPHINX-OWNER-RECOVERY-CODES-V1';
const OWNER_RECOVERY_HOLD_MS = 24 * 60 * 60 * 1000;

function isAllowedOwnerUid(env, uid) {
  if (typeof uid !== 'string' || !uid.trim()) return false;
  const allowlist = typeof env.OWNER_FIREBASE_UIDS === 'string' ? env.OWNER_FIREBASE_UIDS : '';
  return allowlist.split(',').map((value) => value.trim()).filter(Boolean).includes(uid);
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
}
function cookie(request) {
  return request.headers.get('Cookie')?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
}
function flowCookie(token) { return `${COOKIE}=${token}; Path=/; Max-Age=${FLOW_TTL}; HttpOnly; Secure; SameSite=Strict`; }
function clearCookie() { return `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`; }
function responseCookies(data, status, cookies) {
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const item of cookies) headers.append('set-cookie', item);
  return new Response(JSON.stringify(data), { status, headers });
}
function originValid(request) {
  try { return request.headers.get('Origin') === new URL(request.url).origin && request.headers.get('X-Portal-Request') === '1'; }
  catch { return false; }
}
function cryptoReady(env) {
  const pepper = resolvePepperConfig(env);
  if (!pepper.ok) return json({ error: pepper.error, code: 'AUTH_PEPPER_NOT_CONFIGURED' }, 503);
  if (!/^[A-Za-z0-9_-]{43}$/.test(String(env.MFA_ENCRYPTION_KEY || ''))) return json({ error: 'MFA encryption is not configured.', code: 'MFA_KEY_NOT_CONFIGURED' }, 503);
  return null;
}
async function loadFlow(request, env, { permitCodes = false } = {}) {
  const token = cookie(request);
  if (!token) return { response: json({ error: 'Owner setup flow expired. Continue with Google again.', code: 'FLOW_MISSING' }, 401) };
  const tokenHash = await sha256(token);
  const now = Math.floor(Date.now() / 1000);
  const flow = await env.DB.prepare('SELECT * FROM owner_auth_flows WHERE token_hash=?').bind(tokenHash).first();
  if (!flow || flow.expires_at <= now || flow.step === 'completed') return { response: responseCookies({ error: 'Owner setup flow expired. Continue with Google again.', code: 'FLOW_EXPIRED' }, 401, [clearCookie()]) };
  if (!isAllowedOwnerUid(env, flow.google_uid)) return { response: responseCookies({ error: 'Owner access is not authorized.', code: 'OWNER_NOT_ALLOWED' }, 403, [clearCookie()]) };
  if (flow.attempts >= MAX_ATTEMPTS || flow.step === 'locked') return { response: responseCookies({ error: 'Too many attempts. Continue with Google again.', code: 'FLOW_LOCKED' }, 429, [clearCookie()]) };
  if (!permitCodes && flow.step === 'codes_pending') return { response: json({ error: 'Confirm the recovery-code download to finish Owner registration.', code: 'RECOVERY_DOWNLOAD_REQUIRED' }, 409) };
  const owner = await env.DB.prepare("SELECT id,email,role,firebase_uid AS firebaseUid,status,disabled FROM users WHERE id=? AND firebase_uid=?")
    .bind(flow.subject, flow.google_uid).first();
  if (!owner || owner.role !== 'admin' || owner.disabled || owner.status !== 'active' || owner.email.toLowerCase() !== flow.email.toLowerCase()) {
    return { response: responseCookies({ error: 'Owner access is not authorized.', code: 'OWNER_NOT_ALLOWED' }, 403, [clearCookie()]) };
  }
  return { flow, tokenHash, now };
}
async function incrementAttempt(env, flow) {
  const attempts = flow.attempts + 1;
  await env.DB.prepare("UPDATE owner_auth_flows SET attempts=?,step=CASE WHEN ?>=? THEN 'locked' ELSE step END WHERE token_hash=?")
    .bind(attempts, attempts, MAX_ATTEMPTS, flow.token_hash).run();
  return attempts >= MAX_ATTEMPTS;
}
async function ownerUser(env, identity, allowed) {
  if (!allowed(identity.uid)) return { response: json({ error: 'This Google account is not on the Owner allowlist.' }, 403) };
  let user = await env.DB.prepare("SELECT id,email,name,role,investor_id AS investorId,firebase_uid AS firebaseUid,status,disabled FROM users WHERE firebase_uid=?")
    .bind(identity.uid).first();
  if (!user) {
    user = await env.DB.prepare("SELECT id,email,name,role,investor_id AS investorId,firebase_uid AS firebaseUid,status,disabled FROM users WHERE email=? COLLATE NOCASE")
      .bind(identity.email).first();
  }
  if (user) {
    if (user.role !== 'admin' || user.disabled || !['active', 'invited'].includes(user.status) || user.email.toLowerCase() !== identity.email.toLowerCase()) {
      return { response: json({ error: 'This account is not an active Owner account.' }, 403) };
    }
    if (user.firebaseUid && user.firebaseUid !== identity.uid) return { response: json({ error: 'This account is bound to another Google identity.' }, 403) };
    if (!user.firebaseUid) {
      const bind = await env.DB.prepare("UPDATE users SET firebase_uid=?,status='active' WHERE id=? AND firebase_uid IS NULL AND disabled=0 AND status IN ('invited','active')")
        .bind(identity.uid, user.id).run();
      if (!bind.meta?.changes) return { response: json({ error: 'This Owner account was concurrently linked. Sign in again.' }, 409) };
      user.firebaseUid = identity.uid;
    }
    return { user };
  }

  const existing = await env.DB.prepare("SELECT COUNT(*) AS count FROM users WHERE role='admin'").first();
  if (Number(existing?.count || 0) !== 0) return { response: json({ error: 'The Owner account is not provisioned. Existing Owner records were left unchanged.' }, 403) };
  const id = crypto.randomUUID();
  const now = Math.floor(Date.now() / 1000);
  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO admin_bootstrap_guard(id,bootstrapped_at) VALUES(1,?)').bind(new Date(now * 1000).toISOString()),
      env.DB.prepare("INSERT INTO users(id,email,name,role,firebase_uid,status,created_at) VALUES(?,?,?,'admin',?,'active',?)")
        .bind(id, identity.email, identity.name || identity.email, identity.uid, now),
    ]);
  } catch (error) {
    if (String(error?.message).includes('UNIQUE') || String(error?.message).includes('PRIMARY KEY')) return { response: json({ error: 'Owner registration is already in progress. Continue with Google again.' }, 409) };
    throw error;
  }
  return { user: { id, email: identity.email, name: identity.name || identity.email, role: 'admin', investorId: null, firebaseUid: identity.uid, status: 'active', disabled: 0 } };
}
async function issuePassphraseFlow(env, user, identity) {
  const phrase = generatePassphrase128();
  const hashed = await hashPepperedSecret(env, { purpose: 'passphrase', system: 'ico', subject: user.id, secret: normalizePassphrase(phrase) });
  const token = randomToken(32);
  const tokenHash = await sha256(token);
  const now = Math.floor(Date.now() / 1000);
  const credential = await env.DB.prepare("SELECT secret_cipher,enabled_at,last_counter FROM admin_mfa_credentials WHERE system='ico' AND subject=?")
    .bind(user.id).first();
  const codes = await env.DB.prepare("SELECT COUNT(*) AS count FROM admin_mfa_recovery_codes WHERE system='ico' AND subject=? AND active=1 AND used_at IS NULL AND revoked_at IS NULL")
    .bind(user.id).first();
  await env.DB.prepare('INSERT INTO owner_auth_flows(token_hash,subject,google_uid,email,step,passphrase_hash,passphrase_salt,passphrase_pepper_version,totp_secret_cipher,uses_existing_totp,totp_counter,recovery_codes_cipher,attempts,expires_at,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,NULL,0,?,?)')
    .bind(tokenHash, user.id, identity.uid, user.email, 'passphrase_issued', hashed.hash, hashed.salt, hashed.pepperVersion, credential?.enabled_at ? credential.secret_cipher : null, credential?.enabled_at ? 1 : 0, credential?.last_counter ?? -1, now + FLOW_TTL, now).run();
  return responseCookies({ flowStep: 'passphrase_issued', passphrase: phrase, email: user.email, expiresIn: FLOW_TTL }, 200, [flowCookie(token)]);
}
async function resumeOwnerFlow(request, env, user, identity) {
  const token = cookie(request);
  if (!token) return null;
  const tokenHash = await sha256(token);
  const now = Math.floor(Date.now() / 1000);
  const flow = await env.DB.prepare('SELECT * FROM owner_auth_flows WHERE token_hash=? AND subject=? AND google_uid=? AND expires_at>?')
    .bind(tokenHash, user.id, identity.uid, now).first();
  if (!flow || flow.step === 'passphrase_issued' || flow.step === 'locked') return null;
  if (flow.step === 'totp_pending') {
    if (flow.uses_existing_totp) return responseCookies({ flowStep: 'totp_pending', existingAuthenticator: true, email: flow.email, expiresIn: flow.expires_at - now }, 200, [flowCookie(token)]);
    const secret = await decryptSecret(flow.totp_secret_cipher, env, 'ico', flow.subject);
    return responseCookies({ flowStep: 'totp_pending', secret, otpauthUrl: otpauth(secret, flow.email, 'Sphinx Treasury'), email: flow.email, expiresIn: flow.expires_at - now }, 200, [flowCookie(token)]);
  }
  if (flow.step === 'codes_pending' && flow.recovery_codes_cipher) {
    if (flow.recovery_codes_confirmed_at) {
      const count = await env.DB.prepare('SELECT COUNT(*) AS count FROM webauthn_credentials WHERE user_id=?').bind(user.id).first();
      return responseCookies({ flowStep: 'passkeys_pending', enrolledPasskeys: Number(count?.count || 0), requiredPasskeys: 2, email: flow.email, expiresIn: flow.expires_at - now }, 200, [flowCookie(token)]);
    }
    const recoveryCodes = JSON.parse(await decryptSecret(flow.recovery_codes_cipher, env, 'ico', flow.subject, CODES_AAD));
    return responseCookies({ flowStep: 'codes_pending', recoveryCodes, email: flow.email, expiresIn: flow.expires_at - now }, 200, [flowCookie(token)]);
  }
  return null;
}

async function proxyGovernancePasskey(request, env, readJsonRequest, mappedPath, user) {
  const mappedUrl = new URL(request.url);
  mappedUrl.pathname = mappedPath;
  const method = request.method;
  const body = method === 'GET' || method === 'HEAD' ? undefined : await request.text();
  const forwarded = new Request(mappedUrl, { method, headers: request.headers, ...(body === undefined ? {} : { body }) });
  return handleGovernanceRoutes(forwarded, env, mappedUrl, user, readJsonRequest);
}

async function ownerFromMfaChallenge(request, env, allowedOwner, { requireTotp = true } = {}) {
  const token = request.headers.get('Cookie')?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith('admin_mfa_challenge='))?.slice('admin_mfa_challenge='.length);
  if (!token) return { response: json({ error: 'Owner Google sign-in challenge is missing or expired.', code: 'MFA_CHALLENGE_MISSING' }, 401) };
  const now = Math.floor(Date.now() / 1000);
  const tokenHash = await sha256(token);
  const challenge = await env.DB.prepare("SELECT * FROM admin_mfa_challenges WHERE token_hash=? AND system='ico' AND expires_at>? AND used_at IS NULL")
    .bind(tokenHash, now).first();
  if (!challenge || !challenge.passphrase_verified_at || (requireTotp && !challenge.totp_verified_at)) {
    return { response: json({ error: 'Complete Google, passphrase, and Authenticator verification first.', code: 'OWNER_FACTORS_REQUIRED' }, 403) };
  }
  const user = await env.DB.prepare("SELECT id,email,name,role,firebase_uid AS firebaseUid,status,disabled FROM users WHERE id=?")
    .bind(challenge.subject).first();
  if (!user || user.role !== 'admin' || user.disabled || user.status !== 'active' || user.email.toLowerCase() !== challenge.email.toLowerCase() || !allowedOwner(user.firebaseUid)) {
    return { response: json({ error: 'Owner access is not authorized.', code: 'OWNER_NOT_ALLOWED' }, 403) };
  }
  const pending = await env.DB.prepare("SELECT id,unlock_after_ms FROM owner_factor_recovery WHERE user_id=? AND status='held' AND unlock_after_ms>? ORDER BY requested_at_ms DESC LIMIT 1")
    .bind(user.id, Date.now()).first();
  if (pending) return { response: json({ error: 'Owner factor recovery is in its 24-hour hold.', code: 'OWNER_RECOVERY_HOLD_ACTIVE', unlockAfter: new Date(pending.unlock_after_ms).toISOString() }, 423) };
  return { user, challenge, tokenHash, now };
}

export async function handleOwnerAuthRoutes(request, env, url, { verifiedPortalIdentity, readJsonRequest, allowedOwner }) {
  const path = url.pathname;
  if (!path.startsWith('/api/auth/owner/')) return null;
  const configError = cryptoReady(env);
  if (configError) return configError;

  if (path === '/api/auth/owner/register/start' && request.method === 'POST') {
    const verified = await verifiedPortalIdentity(request, env, { googleOnly: true });
    if (verified.response) return verified.response;
    if (!await checkOpsRateLimit(env, `owner-register:${request.headers.get('CF-Connecting-IP') || 'unknown'}`, 10, 900)) return json({ error: 'Too many Owner registration attempts. Try again later.' }, 429);
    const resolved = await ownerUser(env, verified.identity, allowedOwner);
    if (resolved.response) return resolved.response;
    const { user } = resolved;
    const recovery = await env.DB.prepare("SELECT unlock_after_ms FROM owner_factor_recovery WHERE user_id=? AND status='held' ORDER BY requested_at_ms DESC LIMIT 1").bind(user.id).first();
    if (recovery) return json({ error: 'Owner factor recovery must finish before registration can restart.', code: 'OWNER_RECOVERY_HOLD_ACTIVE', unlockAfter: new Date(recovery.unlock_after_ms).toISOString() }, 423);
    const credential = await env.DB.prepare("SELECT passphrase_hash,enabled_at FROM admin_mfa_credentials WHERE system='ico' AND subject=?").bind(user.id).first();
    if (credential?.passphrase_hash && credential.enabled_at) return json({ error: 'This Owner account is already registered. Sign in with Google, passphrase, and Authenticator.', code: 'ALREADY_ENROLLED' }, 409);
    const resumed = await resumeOwnerFlow(request, env, user, verified.identity);
    if (resumed) return resumed;
    return issuePassphraseFlow(env, user, verified.identity);
  }

  if (path === '/api/auth/owner/register/passphrase/verify' && request.method === 'POST') {
    if (!originValid(request)) return json({ error: 'Invalid request origin.' }, 403);
    const loaded = await loadFlow(request, env);
    if (loaded.response) return loaded.response;
    const { flow, now } = loaded;
    if (flow.step !== 'passphrase_issued') return json({ error: 'Passphrase is out of order for this Owner flow.', code: 'INVALID_FLOW_STEP' }, 409);
    const body = await readJsonRequest(request);
    if (!body || body.downloaded !== true) return json({ error: 'Download the passphrase .txt and confirm it is saved before continuing.' }, 400);
    const phrase = normalizePassphrase(body.passphrase);
    const ok = isValidPassphrase128(phrase) && (await verifyPepperedSecret(env, {
      purpose: 'passphrase', system: 'ico', subject: flow.subject, secret: phrase,
      salt: flow.passphrase_salt, storedHash: flow.passphrase_hash, storedPepperVersion: flow.passphrase_pepper_version,
    })).ok;
    if (!ok) {
      const locked = await incrementAttempt(env, flow);
      return locked ? responseCookies({ error: 'Too many passphrase attempts. Continue with Google again.' }, 429, [clearCookie()]) : json({ error: 'Passphrase does not match.' }, 401);
    }
    let cipher = flow.totp_secret_cipher;
    let secret;
    if (!flow.uses_existing_totp) {
      const raw = crypto.getRandomValues(new Uint8Array(20));
      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = 0; let value = 0; secret = '';
      for (const byte of raw) { value = (value << 8) | byte; bits += 8; while (bits >= 5) { secret += alphabet[(value >>> (bits - 5)) & 31]; bits -= 5; } }
      if (bits) secret += alphabet[(value << (5 - bits)) & 31];
      cipher = await encryptSecret(secret, env, 'ico', flow.subject);
    }
    await env.DB.prepare("UPDATE owner_auth_flows SET step='totp_pending',totp_secret_cipher=?,attempts=0 WHERE token_hash=? AND step='passphrase_issued'")
      .bind(cipher, flow.token_hash).run();
    if (flow.uses_existing_totp) return json({ flowStep: 'totp_pending', existingAuthenticator: true, expiresIn: flow.expires_at - now });
    return json({ flowStep: 'totp_pending', secret, otpauthUrl: otpauth(secret, flow.email, 'Sphinx Treasury'), expiresIn: flow.expires_at - now });
  }

  if (path === '/api/auth/owner/register/totp/verify' && request.method === 'POST') {
    if (!originValid(request)) return json({ error: 'Invalid request origin.' }, 403);
    const loaded = await loadFlow(request, env);
    if (loaded.response) return loaded.response;
    const { flow, now } = loaded;
    if (flow.step !== 'totp_pending' || !flow.totp_secret_cipher) return json({ error: 'Complete passphrase confirmation first.', code: 'INVALID_FLOW_STEP' }, 409);
    if (!await checkOpsRateLimit(env, `owner-totp:${flow.subject}:${request.headers.get('CF-Connecting-IP') || 'unknown'}`, 8, 900)) return json({ error: 'Too many authenticator attempts.' }, 429);
    const body = await readJsonRequest(request);
    if (!body) return json({ error: 'Invalid request.' }, 400);
    const secret = await decryptSecret(flow.totp_secret_cipher, env, 'ico', flow.subject);
    const counter = await matchingCounter(secret, String(body.code || ''), now);
    if (counter === null || (flow.uses_existing_totp && counter <= flow.totp_counter)) {
      const locked = await incrementAttempt(env, flow);
      return locked ? responseCookies({ error: 'Too many authenticator attempts. Continue with Google again.' }, 429, [clearCookie()]) : json({ error: 'Invalid or reused authenticator code.' }, 401);
    }
    const codes = generateRecoveryCodes80(10);
    const statements = await Promise.all(codes.map(async (code) => {
      const hashed = await hashPepperedSecret(env, { purpose: 'recovery_code', system: 'ico', subject: flow.subject, secret: normalizeRecoveryCodeInput(code) });
      return env.DB.prepare('INSERT INTO admin_mfa_recovery_codes(code_hash,system,subject,used_at,created_at,pepper_version,salt,revoked_at,active,flow_token_hash) VALUES(? ,\'ico\',?,?,?, ?,?,NULL,0,?)')
        .bind(hashed.hash, flow.subject, null, now, hashed.pepperVersion, hashed.salt, flow.token_hash);
    }));
    const codesCipher = await encryptSecret(JSON.stringify(codes), env, 'ico', flow.subject, CODES_AAD);
    await env.DB.batch([
      env.DB.prepare("UPDATE owner_auth_flows SET step='codes_pending',totp_counter=?,recovery_codes_cipher=?,attempts=0 WHERE token_hash=? AND step='totp_pending'")
        .bind(counter, codesCipher, flow.token_hash),
      ...(flow.uses_existing_totp ? [env.DB.prepare("UPDATE admin_mfa_recovery_codes SET revoked_at=? WHERE system='ico' AND subject=? AND active=1 AND used_at IS NULL AND revoked_at IS NULL").bind(now, flow.subject)] : []),
      ...statements,
    ]);
    return json({ flowStep: 'codes_pending', recoveryCodes: codes, expiresIn: flow.expires_at - now });
  }

  if (path === '/api/auth/owner/register/passkeys/options' && request.method === 'POST') {
    if (!originValid(request)) return json({ error: 'Invalid request origin.' }, 403);
    const loaded = await loadFlow(request, env, { permitCodes: true });
    if (loaded.response) return loaded.response;
    const { flow } = loaded;
    if (flow.step !== 'codes_pending' || !flow.recovery_codes_confirmed_at) return json({ error: 'Save and confirm recovery codes before enrolling passkeys.', code: 'RECOVERY_DOWNLOAD_REQUIRED' }, 409);
    const user = { id: flow.subject, email: flow.email, name: flow.email, role: 'admin' };
    return proxyGovernancePasskey(request, env, readJsonRequest, '/api/auth/passkey/register/options', user);
  }

  if (path === '/api/auth/owner/register/passkeys/verify' && request.method === 'POST') {
    if (!originValid(request)) return json({ error: 'Invalid request origin.' }, 403);
    const loaded = await loadFlow(request, env, { permitCodes: true });
    if (loaded.response) return loaded.response;
    const { flow } = loaded;
    if (flow.step !== 'codes_pending' || !flow.recovery_codes_confirmed_at) return json({ error: 'Save and confirm recovery codes before enrolling passkeys.', code: 'RECOVERY_DOWNLOAD_REQUIRED' }, 409);
    const user = { id: flow.subject, email: flow.email, name: flow.email, role: 'admin' };
    const result = await proxyGovernancePasskey(request, env, readJsonRequest, '/api/auth/passkey/register/verify', user);
    const value = await result.json().catch(() => ({}));
    if (!result.ok) return json(value, result.status);
    const row = await env.DB.prepare('SELECT COUNT(*) AS count FROM webauthn_credentials WHERE user_id=?').bind(flow.subject).first();
    return json({ ...value, enrolledPasskeys: Number(row?.count || 0), requiredPasskeys: 2 }, result.status);
  }

  if (path === '/api/auth/owner/register/complete' && request.method === 'POST') {
    if (!originValid(request)) return json({ error: 'Invalid request origin.' }, 403);
    const loaded = await loadFlow(request, env, { permitCodes: true });
    if (loaded.response) return loaded.response;
    const { flow, now } = loaded;
    if (flow.step !== 'codes_pending' || !flow.recovery_codes_cipher) return json({ error: 'Verify Google Authenticator before completing Owner registration.', code: 'INVALID_FLOW_STEP' }, 409);
    const body = await readJsonRequest(request);
    if (!flow.recovery_codes_confirmed_at) {
      if (!body || body.downloaded !== true || body.confirmed !== true) return json({ error: 'Download and confirm the single-use recovery-code .txt file.' }, 400);
      await env.DB.prepare('UPDATE owner_auth_flows SET recovery_codes_confirmed_at=? WHERE token_hash=? AND step=\'codes_pending\' AND recovery_codes_confirmed_at IS NULL')
        .bind(now, flow.token_hash).run();
    }
    const passkeyRow = await env.DB.prepare('SELECT COUNT(*) AS count FROM webauthn_credentials WHERE user_id=?').bind(flow.subject).first();
    if (Number(passkeyRow?.count || 0) < 2) return json({ registered: false, flowStep: 'passkeys_pending', enrolledPasskeys: Number(passkeyRow?.count || 0), requiredPasskeys: 2 });
    const credential = await env.DB.prepare("SELECT enabled_at,secret_cipher,last_counter,passphrase_hash FROM admin_mfa_credentials WHERE system='ico' AND subject=?").bind(flow.subject).first();
    if (credential?.passphrase_hash) return responseCookies({ error: 'This Owner account is already registered.', code: 'ALREADY_ENROLLED' }, 409, [clearCookie()]);
    const stmts = [];
    if (credential?.enabled_at && flow.uses_existing_totp) {
      stmts.push(env.DB.prepare("UPDATE admin_mfa_credentials SET passphrase_hash=?,passphrase_salt=?,passphrase_pepper_version=?,passphrase_set_at=?,last_counter=MAX(last_counter,?) WHERE system='ico' AND subject=? AND enabled_at IS NOT NULL AND passphrase_hash IS NULL")
        .bind(flow.passphrase_hash, flow.passphrase_salt, flow.passphrase_pepper_version, now, flow.totp_counter, flow.subject));
    } else {
      stmts.push(env.DB.prepare("INSERT INTO admin_mfa_credentials(system,subject,secret_cipher,enabled_at,last_counter,passphrase_hash,passphrase_salt,passphrase_pepper_version,passphrase_set_at) VALUES('ico',?,?,?,?,?,?,?,?) ON CONFLICT(system,subject) DO UPDATE SET secret_cipher=excluded.secret_cipher,enabled_at=excluded.enabled_at,last_counter=MAX(admin_mfa_credentials.last_counter,excluded.last_counter),passphrase_hash=excluded.passphrase_hash,passphrase_salt=excluded.passphrase_salt,passphrase_pepper_version=excluded.passphrase_pepper_version,passphrase_set_at=excluded.passphrase_set_at WHERE admin_mfa_credentials.passphrase_hash IS NULL")
        .bind(flow.subject, flow.totp_secret_cipher, now, flow.totp_counter, flow.passphrase_hash, flow.passphrase_salt, flow.passphrase_pepper_version, now));
    }
    stmts.push(env.DB.prepare("UPDATE admin_mfa_recovery_codes SET active=1 WHERE system='ico' AND subject=? AND flow_token_hash=? AND active=0")
      .bind(flow.subject, flow.token_hash));
    stmts.push(env.DB.prepare('DELETE FROM owner_auth_flows WHERE token_hash=?').bind(flow.token_hash));
    await env.DB.batch(stmts);
    return responseCookies({ registered: true, loginRequired: true }, 200, [clearCookie()]);
  }

  if (path === '/api/auth/owner/login/passkey/options' && request.method === 'POST') {
    if (!originValid(request)) return json({ error: 'Invalid request origin.' }, 403);
    const loaded = await ownerFromMfaChallenge(request, env, allowedOwner);
    if (loaded.response) return loaded.response;
    const rows = await env.DB.prepare('SELECT COUNT(*) AS count FROM webauthn_credentials WHERE user_id=?').bind(loaded.user.id).first();
    const enrolledPasskeys = Number(rows?.count || 0);
    const mappedPath = enrolledPasskeys < 2 ? '/api/auth/passkey/register/options' : '/api/auth/passkey/auth/options';
    const result = await proxyGovernancePasskey(request, env, readJsonRequest, mappedPath, loaded.user);
    const value = await result.json().catch(() => ({}));
    if (!result.ok) return json(value, result.status);
    const resolved = resolveRpIdAndOrigin(request, env);
    if (!resolved) return json({ error: 'WebAuthn is not configured for this exact Treasury host.', code: 'WEBAUTHN_ORIGIN_NOT_CONFIGURED' }, 503);
    await env.DB.prepare("INSERT INTO owner_passkey_challenges(id,user_id,purpose,challenge,rp_id,origin,action_method,action_path,action_body_hash,expires_at_ms,used_at_ms,created_at_ms) VALUES(?,?,'login',?,?,?,NULL,NULL,NULL,?,NULL,?)")
      .bind(value.challengeId, loaded.user.id, value.options.challenge, resolved.rpId, resolved.origin, Date.now() + 60_000, Date.now()).run();
    return json({ ...value, passkeyEnrollmentRequired: enrolledPasskeys < 2, enrolledPasskeys, requiredPasskeys: 2 });
  }

  if (path === '/api/auth/owner/login/passkey/verify' && request.method === 'POST') {
    if (!originValid(request)) return json({ error: 'Invalid request origin.' }, 403);
    const loaded = await ownerFromMfaChallenge(request, env, allowedOwner);
    if (loaded.response) return loaded.response;
    const body = await readJsonRequest(request.clone());
    const challengeId = typeof body?.challengeId === 'string' ? body.challengeId : '';
    const loginChallenge = challengeId && await env.DB.prepare("SELECT * FROM owner_passkey_challenges WHERE id=? AND user_id=? AND purpose='login' AND used_at_ms IS NULL AND expires_at_ms>?")
      .bind(challengeId, loaded.user.id, Date.now()).first();
    if (!loginChallenge) return json({ error: 'Owner passkey challenge is invalid, expired, or already used.', code: 'PASSKEY_CHALLENGE_INVALID' }, 409);
    const challenge = challengeId && await env.DB.prepare('SELECT purpose FROM webauthn_challenges WHERE id=? AND user_id=? AND used_at_ms IS NULL AND expires_at_ms>?')
      .bind(challengeId, loaded.user.id, Date.now()).first();
    if (!challenge || !['register', 'authenticate'].includes(challenge.purpose)) return json({ error: 'Owner passkey challenge is invalid or expired.', code: 'PASSKEY_CHALLENGE_INVALID' }, 409);
    const mappedPath = challenge.purpose === 'register' ? '/api/auth/passkey/register/verify' : '/api/auth/passkey/auth/verify';
    const result = await proxyGovernancePasskey(request, env, readJsonRequest, mappedPath, loaded.user);
    const value = await result.json().catch(() => ({}));
    if (!result.ok) return json(value, result.status);
    const consumedPasskeyChallenge = await env.DB.prepare("UPDATE owner_passkey_challenges SET used_at_ms=? WHERE id=? AND user_id=? AND purpose='login' AND used_at_ms IS NULL AND expires_at_ms>?")
      .bind(Date.now(), challengeId, loaded.user.id, Date.now()).run();
    if (!consumedPasskeyChallenge.meta?.changes) return json({ error: 'Owner passkey challenge was already used.', code: 'PASSKEY_CHALLENGE_CONSUMED' }, 409);
    const row = await env.DB.prepare('SELECT COUNT(*) AS count FROM webauthn_credentials WHERE user_id=?').bind(loaded.user.id).first();
    const enrolledPasskeys = Number(row?.count || 0);
    if (challenge.purpose === 'register' && enrolledPasskeys < 2) {
      return json({ ok: true, passkeyEnrollmentRequired: true, enrolledPasskeys, requiredPasskeys: 2 });
    }
    if (enrolledPasskeys < 2) return json({ error: 'Two distinct Owner passkeys are required before login.', code: 'PASSKEY_ENROLLMENT_REQUIRED' }, 403);

    if (challenge.purpose === 'register') {
      return json({ error: 'Two Owner passkeys are enrolled. Continue with Google sign-in to complete login.', code: 'PASSKEYS_ENROLLED' }, 409);
    }

    const session = await createAdminSession(env, 'ico', loaded.user.id, loaded.user.email, 'admin');
    const consumed = await env.DB.prepare("UPDATE admin_mfa_challenges SET used_at=? WHERE token_hash=? AND system='ico' AND expires_at>? AND used_at IS NULL AND passphrase_verified_at IS NOT NULL AND totp_verified_at IS NOT NULL")
      .bind(loaded.now, loaded.tokenHash, loaded.now).run();
    if (!consumed.meta?.changes) {
      const sessionCookie = session.cookies.find((item) => item.startsWith('admin_mfa_session='));
      const sessionToken = sessionCookie?.split(';')[0].slice('admin_mfa_session='.length);
      if (sessionToken) await env.DB.prepare('DELETE FROM admin_mfa_sessions WHERE token_hash=?').bind(await sha256(sessionToken)).run();
      return json({ error: 'Owner login challenge was already used or expired.', code: 'MFA_CHALLENGE_CONSUMED' }, 409);
    }
    const headers = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    for (const value of session.cookies) headers.append('set-cookie', value);
    headers.append('set-cookie', 'admin_mfa_challenge=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict');
    const csrfCookie = session.cookies.find((item) => item.startsWith('admin_mfa_csrf='))?.split(';')[0].split('=').slice(1).join('=') || '';
    return new Response(JSON.stringify({ ok: true, csrfToken: csrfCookie, user: { id: loaded.user.id, email: loaded.user.email, name: loaded.user.name, role: 'admin', investorId: null } }), { status: 200, headers });
  }

  if (path === '/api/auth/owner/recovery/request' && request.method === 'POST') {
    if (!originValid(request)) return json({ error: 'Invalid request origin.' }, 403);
    const verified = await verifiedPortalIdentity(request, env, { googleOnly: true });
    if (verified.response) return verified.response;
    const identity = verified.identity;
    if (!allowedOwner(identity.uid)) return json({ error: 'Owner access is not authorized.' }, 403);
    if (!await checkOpsRateLimit(env, `owner-factor-recovery:${identity.uid}`, 3, 3600)) return json({ error: 'Too many Owner recovery requests.' }, 429);
    const user = await env.DB.prepare("SELECT id,email FROM users WHERE firebase_uid=? AND role='admin' AND status='active' AND disabled=0")
      .bind(identity.uid).first();
    if (!user) return json({ error: 'Owner account is not provisioned.' }, 403);
    const active = await env.DB.prepare("SELECT id,unlock_after_ms FROM owner_factor_recovery WHERE user_id=? AND status='held' ORDER BY requested_at_ms DESC LIMIT 1").bind(user.id).first();
    if (active) return json({ id: active.id, status: 'held', holdHours: 24, unlockAfter: new Date(active.unlock_after_ms).toISOString() }, 200);
    const now = Date.now();
    const id = `OFR-${crypto.randomUUID()}`;
    const unlockAfter = now + OWNER_RECOVERY_HOLD_MS;
    await env.DB.batch([
      env.DB.prepare("INSERT INTO owner_factor_recovery(id,user_id,firebase_uid,status,requested_at_ms,unlock_after_ms,created_at_ms) VALUES(?,?,?,'held',?,?,?)")
        .bind(id, user.id, identity.uid, now, unlockAfter, now),
      env.DB.prepare('DELETE FROM admin_mfa_sessions WHERE system=\'ico\' AND subject=?').bind(user.id),
      env.DB.prepare('DELETE FROM admin_mfa_challenges WHERE system=\'ico\' AND subject=? AND used_at IS NULL').bind(user.id),
      env.DB.prepare('DELETE FROM webauthn_challenges WHERE user_id=?').bind(user.id),
      env.DB.prepare('DELETE FROM owner_passkey_challenges WHERE user_id=?').bind(user.id),
      env.DB.prepare('DELETE FROM owner_action_grants WHERE user_id=?').bind(user.id),
      env.DB.prepare('DELETE FROM owner_auth_flows WHERE subject=?').bind(user.id),
    ]);
    await enqueueAlert(env, { eventType: 'owner_factor_recovery_requested', severity: 'high', subject: '[HIGH] Treasury Owner factor recovery requested', payload: { recoveryId: id, ownerUserId: user.id, unlockAfter: new Date(unlockAfter).toISOString() }, attemptNow: true });
    return json({ id, status: 'held', holdHours: 24, unlockAfter: new Date(unlockAfter).toISOString() }, 201);
  }

  if (path === '/api/auth/owner/recovery/complete' && request.method === 'POST') {
    if (!originValid(request)) return json({ error: 'Invalid request origin.' }, 403);
    const verified = await verifiedPortalIdentity(request, env, { googleOnly: true });
    if (verified.response) return verified.response;
    const identity = verified.identity;
    if (!allowedOwner(identity.uid)) return json({ error: 'Owner access is not authorized.' }, 403);
    const body = await readJsonRequest(request);
    const id = typeof body?.id === 'string' ? body.id : '';
    const row = await env.DB.prepare("SELECT * FROM owner_factor_recovery WHERE id=? AND firebase_uid=? AND status='held'").bind(id, identity.uid).first();
    if (!row) return json({ error: 'Active Owner factor recovery not found.', code: 'OWNER_RECOVERY_NOT_FOUND' }, 404);
    const now = Date.now();
    if (now < row.unlock_after_ms) return json({ error: 'The 24-hour Owner recovery hold is still active.', code: 'OWNER_RECOVERY_HOLD_ACTIVE', unlockAfter: new Date(row.unlock_after_ms).toISOString() }, 409);
    const owner = await env.DB.prepare("SELECT id,email FROM users WHERE id=? AND firebase_uid=? AND role='admin' AND status='active' AND disabled=0")
      .bind(row.user_id, identity.uid).first();
    if (!owner) return json({ error: 'Owner account is not active.' }, 403);
    const statements = [
      env.DB.prepare("UPDATE owner_factor_recovery SET status='completed',completed_at_ms=? WHERE id=? AND status='held' AND unlock_after_ms<=?").bind(now, id, now),
      env.DB.prepare('DELETE FROM admin_mfa_sessions WHERE system=\'ico\' AND subject=?').bind(owner.id),
      env.DB.prepare('DELETE FROM admin_mfa_challenges WHERE system=\'ico\' AND subject=?').bind(owner.id),
      env.DB.prepare('DELETE FROM admin_mfa_credentials WHERE system=\'ico\' AND subject=?').bind(owner.id),
      env.DB.prepare("UPDATE admin_mfa_recovery_codes SET active=0,revoked_at=? WHERE system='ico' AND subject=? AND used_at IS NULL AND revoked_at IS NULL").bind(Math.floor(now / 1000), owner.id),
      env.DB.prepare('DELETE FROM webauthn_credentials WHERE user_id=?').bind(owner.id),
      env.DB.prepare('DELETE FROM webauthn_challenges WHERE user_id=?').bind(owner.id),
      env.DB.prepare('DELETE FROM owner_passkey_challenges WHERE user_id=?').bind(owner.id),
      env.DB.prepare('DELETE FROM owner_action_grants WHERE user_id=?').bind(owner.id),
      env.DB.prepare('DELETE FROM owner_auth_flows WHERE subject=?').bind(owner.id),
      env.DB.prepare("INSERT INTO audit_events(timestamp,actor_user_id,actor_email,action,target_id,details) VALUES(?,?,?,?,?,?)")
        .bind(new Date(now).toISOString(), owner.id, owner.email, 'Completed Owner Factor Recovery', id, 'Cleared Owner authentication factors after the 24-hour hold; account and business records retained.'),
    ];
    const results = await env.DB.batch(statements);
    if (!results[0]?.meta?.changes) return json({ error: 'Owner factor recovery was already completed.', code: 'OWNER_RECOVERY_CONSUMED' }, 409);
    await enqueueAlert(env, { eventType: 'owner_factor_recovery_completed', severity: 'high', subject: '[HIGH] Treasury Owner factor recovery completed', payload: { recoveryId: id, ownerUserId: owner.id, completedAt: new Date(now).toISOString() }, attemptNow: true });
    return json({ ok: true, reRegistrationRequired: true });
  }
  return null;
}

export async function verifyOwnerLoginPassphrase(request, env, readJsonRequest, allowedOwner) {
  if (!originValid(request)) return json({ error: 'Invalid request origin.' }, 403);
  const token = request.headers.get('Cookie')?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith('admin_mfa_challenge='))?.slice('admin_mfa_challenge='.length);
  if (!token) return json({ error: 'Google sign-in challenge is missing or expired.' }, 401);
  const tokenHash = await sha256(token);
  const now = Math.floor(Date.now() / 1000);
  const challenge = await env.DB.prepare("SELECT * FROM admin_mfa_challenges WHERE token_hash=? AND system='ico' AND expires_at>? AND used_at IS NULL")
    .bind(tokenHash, now).first();
  if (!challenge) return json({ error: 'Google sign-in challenge is missing or expired.' }, 401);
  if (!await checkOpsRateLimit(env, `owner-passphrase:${challenge.subject}:${request.headers.get('CF-Connecting-IP') || 'unknown'}`, 8, 900)) {
    return json({ error: 'Too many passphrase attempts. Try again later.' }, 429);
  }
  const body = await readJsonRequest(request);
  const phrase = normalizePassphrase(body?.passphrase);
  if (!isValidPassphrase128(phrase)) return json({ error: 'Enter the 12-word passphrase.' }, 400);
  const user = await env.DB.prepare("SELECT id,email,role,firebase_uid AS firebaseUid,disabled,status FROM users WHERE id=?")
    .bind(challenge.subject).first();
  if (!user || user.role !== 'admin' || user.disabled || user.status !== 'active' || user.email.toLowerCase() !== challenge.email.toLowerCase()) {
    return json({ error: 'Owner account is unavailable.' }, 403);
  }
  if (!allowedOwner?.(user.firebaseUid)) return json({ error: 'Owner access is not authorized.' }, 403);
  const credential = await env.DB.prepare("SELECT passphrase_hash,passphrase_salt,passphrase_pepper_version FROM admin_mfa_credentials WHERE system='ico' AND subject=? AND enabled_at IS NOT NULL")
    .bind(user.id).first();
  if (!credential?.passphrase_hash) return json({ error: 'Owner passphrase registration is required.' }, 403);
  const match = await verifyPepperedSecret(env, {
    purpose: 'passphrase', system: 'ico', subject: user.id, secret: phrase,
    salt: credential.passphrase_salt,
    storedHash: credential.passphrase_hash,
    storedPepperVersion: credential.passphrase_pepper_version,
  });
  if (!match.ok) return json({ error: 'Invalid Owner passphrase.' }, 401);
  const updated = await env.DB.prepare('UPDATE admin_mfa_challenges SET passphrase_verified_at=? WHERE token_hash=? AND system=\'ico\' AND expires_at>? AND used_at IS NULL AND passphrase_verified_at IS NULL')
    .bind(now, tokenHash, now).run();
  if (!updated.meta?.changes) return json({ error: 'Passphrase step was already completed or the sign-in challenge expired.' }, 409);
  return json({ ok: true, mfaRequired: true });
}
