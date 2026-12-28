import {
  computeProgressiveLockoutSeconds,
  generatePassphrase128,
  generateRecoveryCodes80,
  hashPepperedSecret,
  isLikelyRecoveryCode,
  isValidPassphrase128,
  normalizePassphrase,
  normalizeRecoveryCodeInput,
  passphraseFingerprint,
  randomToken,
  resolvePepperConfig,
  verifyPepperedSecret,
} from './auth-crypto.js';
import {
  decryptSecret,
  encode32,
  encryptSecret,
  matchingCounter,
  otpauth,
  sha256,
} from './admin-mfa.js';
import { checkOpsRateLimit, enqueueAlert, sanitizeAuditDetails } from './ops.js';

export const INVESTOR_AUTH_FLOW_COOKIE = 'inv_auth_flow';
export const INVESTOR_SESSION_COOKIE = 'spx_session';
export const INVESTOR_SESSION_TTL_SECONDS = 30 * 60;
export const INVESTOR_FLOW_TTL_SECONDS = 20 * 60;
export const INVESTOR_AUTH_LEVEL = 'google_passphrase_mfa';
export const LOST_FACTOR_HOLD_MS = 48 * 60 * 60 * 1000;
const MAX_FLOW_ATTEMPTS = 5;
const TOTP_DOMAIN = 'SPHINX-INVESTOR-TOTP-V1';

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

function cookieValue(request, name) {
  return request.headers.get('Cookie')?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1);
}

function flowCookieHeader(token, maxAge = INVESTOR_FLOW_TTL_SECONDS) {
  return `${INVESTOR_AUTH_FLOW_COOKIE}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
}

function clearFlowCookieHeader() {
  return `${INVESTOR_AUTH_FLOW_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
}

function sessionCookieHeader(token, maxAge = INVESTOR_SESSION_TTL_SECONDS) {
  return `${INVESTOR_SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
}

async function digestSessionToken(token) {
  const result = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  let binary = '';
  for (const byte of new Uint8Array(result)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function responseWithSetCookies(data, status, setCookies) {
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const cookie of setCookies) headers.append('set-cookie', cookie);
  return new Response(JSON.stringify(data), { status, headers });
}

function requireCryptoEnv(env) {
  const pepper = resolvePepperConfig(env);
  if (!pepper.ok) {
    return json({ error: pepper.error, code: 'AUTH_PEPPER_NOT_CONFIGURED' }, 503);
  }
  const mfaKey = typeof env.MFA_ENCRYPTION_KEY === 'string' ? env.MFA_ENCRYPTION_KEY : '';
  if (!/^[A-Za-z0-9_-]{43}$/.test(mfaKey)) {
    return json({ error: 'Server MFA encryption key (MFA_ENCRYPTION_KEY) is not configured.', code: 'MFA_KEY_NOT_CONFIGURED' }, 503);
  }
  return null;
}

async function loadActiveFlow(request, env, expectedKind) {
  const raw = cookieValue(request, INVESTOR_AUTH_FLOW_COOKIE);
  if (!raw) return { response: json({ error: 'Sign-in flow expired or missing. Start again with Google Sign-In.', code: 'FLOW_MISSING' }, 401) };
  const tokenHash = await sha256(raw);
  const now = Math.floor(Date.now() / 1000);
  const flow = await env.DB.prepare(
    `SELECT * FROM investor_auth_flows WHERE token_hash=? AND kind=?`,
  ).bind(tokenHash, expectedKind).first();
  if (!flow || flow.consumed_at || flow.step === 'completed') {
    return { response: responseWithSetCookies({ error: 'This sign-in flow has already been used or expired. Start again.', code: 'FLOW_INVALID' }, 401, [clearFlowCookieHeader()]) };
  }
  if (flow.step === 'locked' || flow.attempts >= MAX_FLOW_ATTEMPTS) {
    return { response: responseWithSetCookies({ error: 'Too many invalid attempts. Please restart from Google Sign-In.', code: 'FLOW_LOCKED' }, 429, [clearFlowCookieHeader()]) };
  }
  if (flow.expires_at <= now) {
    return { response: responseWithSetCookies({ error: 'Sign-in flow expired. Start again with Google Sign-In.', code: 'FLOW_EXPIRED' }, 401, [clearFlowCookieHeader()]) };
  }
  return { flow, tokenHash, now };
}

async function recordFlowFailure(env, tokenHash, currentAttempts) {
  const nextAttempts = currentAttempts + 1;
  const lock = nextAttempts >= MAX_FLOW_ATTEMPTS;
  await env.DB.prepare(
    `UPDATE investor_auth_flows SET attempts=?, step=CASE WHEN ? THEN 'locked' ELSE step END WHERE token_hash=?`,
  ).bind(nextAttempts, lock ? 1 : 0, tokenHash).run();
  return lock;
}

async function recordCredentialFailure(env, userId, currentAttempts, now) {
  const nextAttempts = currentAttempts + 1;
  const lockSeconds = computeProgressiveLockoutSeconds(nextAttempts);
  const lockedUntil = lockSeconds > 0 ? now + lockSeconds : 0;
  const lockoutLevel = lockSeconds > 0 ? Math.max(1, nextAttempts - 4) : 0;
  await env.DB.prepare(
    `UPDATE investor_auth_credentials SET failed_attempts=?, lockout_level=?, locked_until=?, updated_at=? WHERE user_id=?`,
  ).bind(nextAttempts, lockoutLevel, lockedUntil, now, userId).run();
  return { lockSeconds, lockedUntil, failedAttempts: nextAttempts };
}

async function writeAuthAudit(env, userId, email, action, targetId, details) {
  await env.DB.prepare(
    `INSERT INTO audit_events (timestamp, actor_user_id, actor_email, action, target_id, details) VALUES (?, ?, ?, ?, ?, ?)`,
  ).bind(new Date().toISOString(), userId, email, action, targetId, sanitizeAuditDetails(details, 1000)).run();
}

async function prepareInvestorRecoveryStatements(env, userId, flowTokenHash, active, now) {
  const codes = generateRecoveryCodes80(10);
  const statements = await Promise.all(codes.map(async (code) => {
    const normalized = normalizeRecoveryCodeInput(code);
    const hashed = await hashPepperedSecret(env, {
      purpose: 'recovery_code',
      system: 'investor',
      subject: userId,
      secret: normalized,
    });
    return env.DB.prepare(
      `INSERT INTO investor_recovery_codes (code_hash, user_id, pepper_version, salt, flow_token_hash, active, used_at, revoked_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?)`,
    ).bind(hashed.hash, userId, hashed.pepperVersion, hashed.salt, flowTokenHash, active ? 1 : 0, now);
  }));
  return { codes, statements };
}

export async function isInvestorEnrolled(env, userId) {
  const row = await env.DB.prepare(
    'SELECT enrolled_at FROM investor_auth_credentials WHERE user_id=? AND enrolled_at IS NOT NULL',
  ).bind(userId).first();
  return Boolean(row?.enrolled_at);
}

export async function startInvestorLoginFlow(env, user) {
  const configErr = requireCryptoEnv(env);
  if (configErr) return configErr;

  const cred = await env.DB.prepare(
    'SELECT enrolled_at, locked_until, failed_attempts FROM investor_auth_credentials WHERE user_id=?',
  ).bind(user.id).first();
  if (!cred?.enrolled_at) {
    return json({
      error: 'Complete investor security registration (128-bit passphrase, Google Authenticator, and recovery codes) before signing in.',
      code: 'INVESTOR_ENROLLMENT_REQUIRED',
      enrollmentRequired: true,
    }, 403);
  }
  const now = Math.floor(Date.now() / 1000);
  if (cred.locked_until > now) {
    const retryAfterSeconds = cred.locked_until - now;
    return json({
      error: `Account temporarily locked due to repeated failed attempts. Try again in ${retryAfterSeconds}s.`,
      code: 'ACCOUNT_LOCKED',
      retryAfterSeconds,
    }, 429, { 'retry-after': String(retryAfterSeconds) });
  }

  const flowToken = randomToken(32);
  const flowHash = await sha256(flowToken);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM investor_auth_flows WHERE user_id=? AND kind='login' AND expires_at<=?").bind(user.id, now),
    env.DB.prepare(
      `INSERT INTO investor_auth_flows (token_hash, user_id, email, investor_id, kind, step, attempts, expires_at, created_at)
       VALUES (?, ?, ?, ?, 'login', 'passphrase_pending', 0, ?, ?)`,
    ).bind(flowHash, user.id, user.email, user.investorId, now + INVESTOR_FLOW_TTL_SECONDS, now),
  ]);

  return responseWithSetCookies({
    flowStep: 'passphrase_pending',
    passphraseRequired: true,
    mfaRequired: true,
    expiresIn: INVESTOR_FLOW_TTL_SECONDS,
    user: { id: user.id, email: user.email, name: user.name, role: user.role, investorId: user.investorId },
  }, 202, [flowCookieHeader(flowToken)]);
}

async function resolveAndBindInvestorUser(env, identity) {
  const user = await env.DB.prepare(
    `SELECT id, email, name, role, investor_id AS investorId, firebase_uid AS firebaseUid, status, disabled
       FROM users WHERE email=? COLLATE NOCASE`,
  ).bind(identity.email).first();
  if (!user || user.disabled || !['invited', 'active'].includes(user.status)) {
    return { response: json({ error: 'This verified Google account is not invited to the portal.' }, 403) };
  }
  if (user.role !== 'investor' || !user.investorId) {
    return { response: json({ error: 'Use the administrator sign-in portal for administrator accounts.' }, 403) };
  }
  if (user.firebaseUid && user.firebaseUid !== identity.uid) {
    return { response: json({ error: 'This email is already bound to another Google account.' }, 403) };
  }
  const uidOwner = await env.DB.prepare('SELECT id FROM users WHERE firebase_uid=?').bind(identity.uid).first();
  if (uidOwner && uidOwner.id !== user.id) {
    return { response: json({ error: 'This Google account is already bound to another portal user.' }, 403) };
  }
  if (!user.firebaseUid) {
    try {
      const bind = await env.DB.prepare(
        `UPDATE users SET firebase_uid=?, status='active'
          WHERE id=? AND email=? COLLATE NOCASE AND firebase_uid IS NULL AND disabled=0 AND status IN ('invited','active')`,
      ).bind(identity.uid, user.id, identity.email).run();
      if (!bind.meta?.changes) {
        return { response: json({ error: 'This account was concurrently linked. Sign in again.' }, 409) };
      }
    } catch (error) {
      if (String(error?.message).includes('UNIQUE')) {
        return { response: json({ error: 'This Google account is already bound to another portal user.' }, 403) };
      }
      throw error;
    }
  }
  return { user };
}

export async function handleInvestorAuthRoutes(request, env, url, { verifiedPortalIdentity, readJsonRequest, currentUser }) {
  const path = url.pathname;
  if (!path.startsWith('/api/auth/investor/')) return null;

  // ── REGISTRATION STEP 1: Google Sign-In -> issue 128-bit passphrase ONCE ──
  if (path === '/api/auth/investor/register/start' && request.method === 'POST') {
    const configErr = requireCryptoEnv(env);
    if (configErr) return configErr;
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (!await checkOpsRateLimit(env, `inv-reg-start:${ip}`, 15, 900)) {
      return json({ error: 'Too many registration attempts. Try again later.', code: 'RATE_LIMITED' }, 429);
    }
    const verified = await verifiedPortalIdentity(request, env, { googleOnly: true });
    if (verified.response) return verified.response;
    const resolved = await resolveAndBindInvestorUser(env, verified.identity);
    if (resolved.response) return resolved.response;
    const { user } = resolved;

    if (await isInvestorEnrolled(env, user.id)) {
      return json({ error: 'This investor account is already enrolled. Sign in with Google, your passphrase, and Google Authenticator.', code: 'ALREADY_ENROLLED' }, 409);
    }

    const passphrase = generatePassphrase128();
    const normalized = normalizePassphrase(passphrase);
    const fingerprint = await passphraseFingerprint(normalized);
    const hashed = await hashPepperedSecret(env, {
      purpose: 'passphrase',
      system: 'investor',
      subject: user.id,
      secret: normalized,
    });
    const flowToken = randomToken(32);
    const flowHash = await sha256(flowToken);
    const now = Math.floor(Date.now() / 1000);

    await env.DB.batch([
      env.DB.prepare("DELETE FROM investor_recovery_codes WHERE user_id=? AND active=0").bind(user.id),
      env.DB.prepare("DELETE FROM investor_auth_flows WHERE user_id=? AND kind='register'").bind(user.id),
      env.DB.prepare(
        `INSERT INTO investor_auth_flows (
           token_hash, user_id, email, investor_id, kind, step,
           passphrase_hash, passphrase_salt, passphrase_pepper_version,
           attempts, expires_at, created_at
         ) VALUES (?, ?, ?, ?, 'register', 'passphrase_issued', ?, ?, ?, 0, ?, ?)`,
      ).bind(flowHash, user.id, user.email, user.investorId, hashed.hash, hashed.salt, hashed.pepperVersion, now + INVESTOR_FLOW_TTL_SECONDS, now),
    ]);

    return responseWithSetCookies({
      flowStep: 'passphrase_issued',
      passphrase,
      passphraseFingerprint: fingerprint,
      email: user.email,
      expiresIn: INVESTOR_FLOW_TTL_SECONDS,
    }, 200, [flowCookieHeader(flowToken)]);
  }

  // ── REGISTRATION STEP 2: .txt download ack + server-checked passphrase re-entry -> issue TOTP QR ──
  if (path === '/api/auth/investor/register/passphrase/verify' && request.method === 'POST') {
    const configErr = requireCryptoEnv(env);
    if (configErr) return configErr;
    const loaded = await loadActiveFlow(request, env, 'register');
    if (loaded.response) return loaded.response;
    const { flow, tokenHash, now } = loaded;
    if (flow.step !== 'passphrase_issued') {
      return json({ error: 'Invalid registration step order. Passphrase has already been verified.', code: 'INVALID_FLOW_STEP' }, 409);
    }
    const body = await readJsonRequest(request);
    if (!body) return json({ error: 'Invalid request body.' }, 400);
    if (body.downloaded !== true) {
      return json({ error: 'Download your passphrase .txt backup file before continuing.', code: 'DOWNLOAD_CONFIRMATION_REQUIRED' }, 400);
    }
    const normalized = normalizePassphrase(body.passphrase);
    const validSyntax = isValidPassphrase128(normalized);
    const match = validSyntax
      ? await verifyPepperedSecret(env, {
          purpose: 'passphrase',
          system: 'investor',
          subject: flow.user_id,
          secret: normalized,
          salt: flow.passphrase_salt,
          storedHash: flow.passphrase_hash,
          storedPepperVersion: flow.passphrase_pepper_version,
        })
      : { ok: false };
    if (!match.ok) {
      const locked = await recordFlowFailure(env, tokenHash, flow.attempts);
      return locked
        ? responseWithSetCookies({ error: 'Too many invalid passphrase confirmation attempts. Restart registration.', code: 'FLOW_LOCKED' }, 429, [clearFlowCookieHeader()])
        : json({ error: 'Re-entered 12-word passphrase does not match. Enter all 12 words in exact order.', code: 'PASSPHRASE_MISMATCH' }, 400);
    }

    const secret = encode32(crypto.getRandomValues(new Uint8Array(20)));
    const secretCipher = await encryptSecret(secret, env, 'investor', flow.user_id, TOTP_DOMAIN);
    const updated = await env.DB.prepare(
      `UPDATE investor_auth_flows
          SET step='totp_pending', passphrase_downloaded_at=?, passphrase_verified_at=?, totp_secret_cipher=?, attempts=0
        WHERE token_hash=? AND kind='register' AND step='passphrase_issued'`,
    ).bind(now, now, secretCipher, tokenHash).run();
    if (!updated.meta?.changes) {
      return json({ error: 'Registration step was already completed concurrently.', code: 'INVALID_FLOW_STEP' }, 409);
    }

    return json({
      flowStep: 'totp_pending',
      secret,
      otpauthUrl: otpauth(secret, flow.email, 'Sphinx SPX Portal'),
      expiresIn: flow.expires_at - now,
    });
  }

  // ── REGISTRATION STEP 3: Verify 6-digit TOTP -> issue 10 × 80-bit recovery codes ONCE ──
  if (path === '/api/auth/investor/register/totp/verify' && request.method === 'POST') {
    const configErr = requireCryptoEnv(env);
    if (configErr) return configErr;
    const loaded = await loadActiveFlow(request, env, 'register');
    if (loaded.response) return loaded.response;
    const { flow, tokenHash, now } = loaded;
    if (flow.step !== 'totp_pending' || !flow.totp_secret_cipher) {
      return json({ error: 'Complete passphrase download and re-entry before verifying Google Authenticator.', code: 'INVALID_FLOW_STEP' }, 409);
    }
    const body = await readJsonRequest(request);
    if (!body) return json({ error: 'Invalid request body.' }, 400);
    const totpSecret = await decryptSecret(flow.totp_secret_cipher, env, 'investor', flow.user_id, TOTP_DOMAIN);
    const counter = await matchingCounter(totpSecret, String(body.code || '').trim(), now);
    if (counter === null) {
      const locked = await recordFlowFailure(env, tokenHash, flow.attempts);
      return locked
        ? responseWithSetCookies({ error: 'Too many invalid authenticator attempts. Restart registration.', code: 'FLOW_LOCKED' }, 429, [clearFlowCookieHeader()])
        : json({ error: 'Invalid 6-digit authenticator code.', code: 'INVALID_TOTP' }, 401);
    }

    const { codes, statements } = await prepareInvestorRecoveryStatements(env, flow.user_id, tokenHash, false, now);
    const advanced = await env.DB.batch([
      env.DB.prepare(
        `UPDATE investor_auth_flows
            SET step='codes_pending', totp_last_counter=?, codes_issued_at=?, attempts=0
          WHERE token_hash=? AND kind='register' AND step='totp_pending'`,
      ).bind(counter, now, tokenHash),
      env.DB.prepare(
        `DELETE FROM investor_recovery_codes WHERE user_id=? AND active=0 AND flow_token_hash<>?`,
      ).bind(flow.user_id, tokenHash),
      ...statements,
    ]);
    if (!advanced[0]?.meta?.changes) {
      return json({ error: 'Authenticator step was already completed concurrently.', code: 'INVALID_FLOW_STEP' }, 409);
    }
    return json({
      flowStep: 'codes_pending',
      recoveryCodes: codes,
      entropyBits: 80,
      expiresIn: flow.expires_at - now,
    });
  }

  // ── REGISTRATION STEP 4: Confirm recovery code .txt download -> finalize enrollment & issue session ──
  if (path === '/api/auth/investor/register/complete' && request.method === 'POST') {
    const configErr = requireCryptoEnv(env);
    if (configErr) return configErr;
    const loaded = await loadActiveFlow(request, env, 'register');
    if (loaded.response) return loaded.response;
    const { flow, tokenHash, now } = loaded;
    if (flow.step !== 'codes_pending') {
      return json({ error: 'Complete Google sign-in, passphrase verification, and Google Authenticator first.', code: 'INVALID_FLOW_STEP' }, 409);
    }
    const body = await readJsonRequest(request);
    if (!body || body.downloaded !== true || body.confirmed !== true) {
      return json({ error: 'Download and confirm your 10 single-use recovery codes (.txt) to complete registration.', code: 'DOWNLOAD_CONFIRMATION_REQUIRED' }, 400);
    }
    if (await isInvestorEnrolled(env, flow.user_id)) {
      return responseWithSetCookies({ error: 'This account is already enrolled.', code: 'ALREADY_ENROLLED' }, 409, [clearFlowCookieHeader()]);
    }

    const sessionToken = randomToken(32);
    const sessionHash = await digestSessionToken(sessionToken);
    const expires = now + INVESTOR_SESSION_TTL_SECONDS;
    const userRow = await env.DB.prepare('SELECT id, email, name, role, investor_id AS investorId FROM users WHERE id=? AND disabled=0 AND status=\'active\'').bind(flow.user_id).first();
    if (!userRow) return json({ error: 'Investor account is unavailable.' }, 403);

    const results = await env.DB.batch([
      env.DB.prepare(
        `UPDATE investor_auth_flows SET step='completed', consumed_at=? WHERE token_hash=? AND kind='register' AND step='codes_pending' AND consumed_at IS NULL`,
      ).bind(now, tokenHash),
      env.DB.prepare(
        `INSERT INTO investor_auth_credentials (
           user_id, passphrase_hash, passphrase_salt, passphrase_pepper_version,
           totp_secret_cipher, last_totp_counter, enrolled_at, codes_confirmed_at,
           failed_attempts, lockout_level, locked_until, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?)`,
      ).bind(
        flow.user_id,
        flow.passphrase_hash,
        flow.passphrase_salt,
        flow.passphrase_pepper_version,
        flow.totp_secret_cipher,
        flow.totp_last_counter,
        now,
        now,
        now,
      ),
      env.DB.prepare(
        `UPDATE investor_recovery_codes SET active=1 WHERE user_id=? AND flow_token_hash=? AND active=0`,
      ).bind(flow.user_id, tokenHash),
      env.DB.prepare('DELETE FROM sessions WHERE user_id=? OR expires_at<=?').bind(flow.user_id, now),
      env.DB.prepare(
        `INSERT INTO sessions (token_hash, user_id, expires_at, created_at, auth_level, auth_method)
         VALUES (?, ?, ?, ?, ?, 'registration')`,
      ).bind(sessionHash, flow.user_id, expires, now, INVESTOR_AUTH_LEVEL),
    ]);
    if (!results[0]?.meta?.changes) {
      return json({ error: 'Registration was already completed.', code: 'FLOW_INVALID' }, 409);
    }
    await writeAuthAudit(env, userRow.id, userRow.email, 'Investor Security Registration Completed', userRow.investorId, 'Completed Google Sign-In, 128-bit passphrase, Google Authenticator, and 10 × 80-bit recovery codes.');
    return responseWithSetCookies({
      ok: true,
      user: userRow,
      authLevel: INVESTOR_AUTH_LEVEL,
      authMethod: 'registration',
      recoveryCodesRemaining: 10,
    }, 201, [clearFlowCookieHeader(), sessionCookieHeader(sessionToken)]);
  }

  // ── LOGIN STEP 1: Google Sign-In -> start login flow (NO session cookie) ──
  if (path === '/api/auth/investor/login/start' && request.method === 'POST') {
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (!await checkOpsRateLimit(env, `inv-login-start:${ip}`, 30, 900)) {
      return json({ error: 'Too many sign-in attempts. Try again later.', code: 'RATE_LIMITED' }, 429);
    }
    const verified = await verifiedPortalIdentity(request, env, { googleOnly: true });
    if (verified.response) return verified.response;
    const resolved = await resolveAndBindInvestorUser(env, verified.identity);
    if (resolved.response) return resolved.response;
    return startInvestorLoginFlow(env, resolved.user);
  }

  // ── LOGIN STEP 2: Verify 128-bit passphrase (NO session cookie yet) ──
  if (path === '/api/auth/investor/login/passphrase' && request.method === 'POST') {
    const configErr = requireCryptoEnv(env);
    if (configErr) return configErr;
    const loaded = await loadActiveFlow(request, env, 'login');
    if (loaded.response) return loaded.response;
    const { flow, tokenHash, now } = loaded;
    if (flow.step !== 'passphrase_pending') {
      return json({ error: 'Invalid login step order.', code: 'INVALID_FLOW_STEP' }, 409);
    }
    const cred = await env.DB.prepare('SELECT * FROM investor_auth_credentials WHERE user_id=?').bind(flow.user_id).first();
    if (!cred?.enrolled_at) {
      return responseWithSetCookies({ error: 'Investor registration is incomplete.', code: 'INVESTOR_ENROLLMENT_REQUIRED' }, 403, [clearFlowCookieHeader()]);
    }
    if (cred.locked_until > now) {
      const wait = cred.locked_until - now;
      return responseWithSetCookies(
        { error: `Account temporarily locked. Try again in ${wait}s.`, code: 'ACCOUNT_LOCKED', retryAfterSeconds: wait },
        429,
        [clearFlowCookieHeader()],
      );
    }
    const body = await readJsonRequest(request);
    const normalized = normalizePassphrase(body?.passphrase);
    const validSyntax = isValidPassphrase128(normalized);
    const check = validSyntax
      ? await verifyPepperedSecret(env, {
          purpose: 'passphrase',
          system: 'investor',
          subject: flow.user_id,
          secret: normalized,
          salt: cred.passphrase_salt,
          storedHash: cred.passphrase_hash,
          storedPepperVersion: cred.passphrase_pepper_version,
        })
      : { ok: false, needsRehash: false };

    if (!check.ok) {
      const lock = await recordCredentialFailure(env, flow.user_id, cred.failed_attempts, now);
      await recordFlowFailure(env, tokenHash, flow.attempts);
      if (lock.lockSeconds > 0) {
        await writeAuthAudit(env, flow.user_id, flow.email, 'Investor Account Locked', flow.investor_id, `Progressive lockout triggered (${lock.lockSeconds}s) after failed passphrase attempt.`);
        await enqueueAlert(env, {
          eventType: 'investor_account_locked',
          severity: 'warning',
          subject: `[WARNING] Investor Account Locked (${flow.investor_id})`,
          payload: { investorId: flow.investor_id, email: flow.email, lockoutSeconds: lock.lockSeconds, factor: 'passphrase' },
          attemptNow: true,
        });
        return responseWithSetCookies(
          { error: `Too many failed attempts. Account temporarily locked for ${lock.lockSeconds}s.`, code: 'ACCOUNT_LOCKED', retryAfterSeconds: lock.lockSeconds },
          429,
          [clearFlowCookieHeader()],
        );
      }
      return json({ error: 'Invalid 128-bit recovery passphrase.', code: 'INVALID_PASSPHRASE' }, 401);
    }

    const statements = [
      env.DB.prepare(
        `UPDATE investor_auth_flows SET step='mfa_pending', passphrase_verified_at=?, attempts=0
          WHERE token_hash=? AND kind='login' AND step='passphrase_pending'`,
      ).bind(now, tokenHash),
    ];
    if (check.needsRehash) {
      const rehashed = await hashPepperedSecret(env, {
        purpose: 'passphrase',
        system: 'investor',
        subject: flow.user_id,
        secret: normalized,
      });
      statements.push(
        env.DB.prepare(
          `UPDATE investor_auth_credentials SET passphrase_hash=?, passphrase_salt=?, passphrase_pepper_version=?, updated_at=? WHERE user_id=?`,
        ).bind(rehashed.hash, rehashed.salt, rehashed.pepperVersion, now, flow.user_id),
      );
    }
    const batchRes = await env.DB.batch(statements);
    if (!batchRes[0]?.meta?.changes) {
      return json({ error: 'Passphrase step was already completed.', code: 'INVALID_FLOW_STEP' }, 409);
    }
    return json({ flowStep: 'mfa_pending', mfaRequired: true, expiresIn: flow.expires_at - now });
  }

  // ── LOGIN STEP 3: TOTP or single-use recovery code (replaces TOTP ONLY) -> issue session ──
  if (path === '/api/auth/investor/login/mfa' && request.method === 'POST') {
    const configErr = requireCryptoEnv(env);
    if (configErr) return configErr;
    const loaded = await loadActiveFlow(request, env, 'login');
    if (loaded.response) return loaded.response;
    const { flow, tokenHash, now } = loaded;
    if (flow.step !== 'mfa_pending') {
      return json({ error: 'Verify your Google sign-in and 128-bit passphrase before entering an authenticator or recovery code.', code: 'INVALID_FLOW_STEP' }, 409);
    }
    const cred = await env.DB.prepare('SELECT * FROM investor_auth_credentials WHERE user_id=?').bind(flow.user_id).first();
    if (!cred?.enrolled_at) {
      return responseWithSetCookies({ error: 'Investor registration is incomplete.', code: 'INVESTOR_ENROLLMENT_REQUIRED' }, 403, [clearFlowCookieHeader()]);
    }
    if (cred.locked_until > now) {
      const wait = cred.locked_until - now;
      return responseWithSetCookies(
        { error: `Account temporarily locked. Try again in ${wait}s.`, code: 'ACCOUNT_LOCKED', retryAfterSeconds: wait },
        429,
        [clearFlowCookieHeader()],
      );
    }
    const body = await readJsonRequest(request);
    const rawCode = typeof body?.code === 'string' ? body.code.trim() : '';
    const useRecovery = body?.mode === 'recovery' || (!/^\d{6}$/.test(rawCode) && isLikelyRecoveryCode(rawCode));

    let authMethod = null;
    let totpCounter = null;
    let consumedRecoveryHash = null;

    if (useRecovery) {
      const normalizedCode = normalizeRecoveryCodeInput(rawCode);
      if (normalizedCode.length === 16) {
        const candidates = await env.DB.prepare(
          `SELECT code_hash, salt, pepper_version FROM investor_recovery_codes
            WHERE user_id=? AND active=1 AND used_at IS NULL AND revoked_at IS NULL`,
        ).bind(flow.user_id).all();
        for (const row of candidates.results || []) {
          const check = await verifyPepperedSecret(env, {
            purpose: 'recovery_code',
            system: 'investor',
            subject: flow.user_id,
            secret: normalizedCode,
            salt: row.salt,
            storedHash: row.code_hash,
            storedPepperVersion: row.pepper_version,
          });
          if (check.ok) {
            const consumed = await env.DB.prepare(
              `UPDATE investor_recovery_codes SET used_at=?
                WHERE code_hash=? AND user_id=? AND active=1 AND used_at IS NULL AND revoked_at IS NULL`,
            ).bind(now, row.code_hash, flow.user_id).run();
            if (consumed.meta?.changes) {
              consumedRecoveryHash = row.code_hash;
              authMethod = 'recovery_code';
            }
            break;
          }
        }
      }
    } else {
      const secret = await decryptSecret(cred.totp_secret_cipher, env, 'investor', flow.user_id, TOTP_DOMAIN);
      const matched = await matchingCounter(secret, rawCode, now);
      if (matched !== null && matched > cred.last_totp_counter) {
        const updatedCounter = await env.DB.prepare(
          `UPDATE investor_auth_credentials SET last_totp_counter=? WHERE user_id=? AND last_totp_counter<?`,
        ).bind(matched, flow.user_id, matched).run();
        if (updatedCounter.meta?.changes) {
          totpCounter = matched;
          authMethod = 'totp';
        }
      }
    }

    if (!authMethod) {
      const lock = await recordCredentialFailure(env, flow.user_id, cred.failed_attempts, now);
      await recordFlowFailure(env, tokenHash, flow.attempts);
      if (lock.lockSeconds > 0) {
        await writeAuthAudit(env, flow.user_id, flow.email, 'Investor Account Locked', flow.investor_id, `Progressive lockout triggered (${lock.lockSeconds}s) after failed MFA attempt.`);
        await enqueueAlert(env, {
          eventType: 'investor_account_locked',
          severity: 'warning',
          subject: `[WARNING] Investor Account Locked (${flow.investor_id})`,
          payload: { investorId: flow.investor_id, email: flow.email, lockoutSeconds: lock.lockSeconds, factor: useRecovery ? 'recovery_code' : 'totp' },
          attemptNow: true,
        });
        return responseWithSetCookies(
          { error: `Too many failed attempts. Account temporarily locked for ${lock.lockSeconds}s.`, code: 'ACCOUNT_LOCKED', retryAfterSeconds: lock.lockSeconds },
          429,
          [clearFlowCookieHeader()],
        );
      }
      return json({ error: useRecovery ? 'Invalid or already used recovery code.' : 'Invalid or already used authenticator code.', code: 'INVALID_MFA' }, 401);
    }

    const sessionToken = randomToken(32);
    const sessionHash = await digestSessionToken(sessionToken);
    const expires = now + INVESTOR_SESSION_TTL_SECONDS;
    const userRow = await env.DB.prepare("SELECT id, email, name, role, investor_id AS investorId FROM users WHERE id=? AND disabled=0 AND status='active'").bind(flow.user_id).first();
    if (!userRow) return json({ error: 'Investor account is unavailable.' }, 403);

    const finalize = await env.DB.batch([
      env.DB.prepare(
        `UPDATE investor_auth_flows SET step='completed', consumed_at=? WHERE token_hash=? AND kind='login' AND step='mfa_pending' AND consumed_at IS NULL`,
      ).bind(now, tokenHash),
      env.DB.prepare(
        `UPDATE investor_auth_credentials SET failed_attempts=0, lockout_level=0, locked_until=0, updated_at=? WHERE user_id=?`,
      ).bind(now, flow.user_id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id=? OR expires_at<=?').bind(flow.user_id, now),
      env.DB.prepare(
        `INSERT INTO sessions (token_hash, user_id, expires_at, created_at, auth_level, auth_method)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).bind(sessionHash, flow.user_id, expires, now, INVESTOR_AUTH_LEVEL, authMethod),
    ]);
    if (!finalize[0]?.meta?.changes) {
      return json({ error: 'This login flow was already completed.', code: 'FLOW_INVALID' }, 409);
    }
    const remRow = await env.DB.prepare(
      'SELECT COUNT(*) AS count FROM investor_recovery_codes WHERE user_id=? AND active=1 AND used_at IS NULL AND revoked_at IS NULL',
    ).bind(flow.user_id).first();
    await writeAuthAudit(
      env,
      userRow.id,
      userRow.email,
      'Investor Sign-In Completed',
      userRow.investorId,
      `Authenticated via Google + passphrase + ${authMethod === 'recovery_code' ? 'single-use recovery code' : 'Google Authenticator TOTP'}${consumedRecoveryHash ? ' (code consumed)' : totpCounter !== null ? ` (step ${totpCounter})` : ''}.`,
    );
    return responseWithSetCookies({
      ok: true,
      user: userRow,
      authLevel: INVESTOR_AUTH_LEVEL,
      authMethod,
      recoveryCodesRemaining: Number(remRow?.count || 0),
    }, 200, [clearFlowCookieHeader(), sessionCookieHeader(sessionToken)]);
  }

  // ── Authenticated investor: regenerate 10 × 80-bit recovery codes with fresh TOTP ──
  if (path === '/api/auth/investor/recovery-codes/regenerate' && request.method === 'POST') {
    const configErr = requireCryptoEnv(env);
    if (configErr) return configErr;
    const user = await currentUser(request, env);
    if (!user || user.role !== 'investor') return json({ error: 'Authenticated investor session required.' }, 401);
    if (!await checkOpsRateLimit(env, `inv-regen-codes:${user.id}`, 8, 900)) {
      return json({ error: 'Too many recovery code requests. Try again later.', code: 'RATE_LIMITED' }, 429);
    }
    const body = await readJsonRequest(request);
    const cred = await env.DB.prepare('SELECT * FROM investor_auth_credentials WHERE user_id=?').bind(user.id).first();
    if (!cred?.enrolled_at) return json({ error: 'Investor enrollment required.' }, 403);
    const now = Math.floor(Date.now() / 1000);
    const secret = await decryptSecret(cred.totp_secret_cipher, env, 'investor', user.id, TOTP_DOMAIN);
    const matched = await matchingCounter(secret, String(body?.code || '').trim(), now);
    if (matched === null || matched <= cred.last_totp_counter) {
      return json({ error: 'Valid fresh 6-digit authenticator code required.' }, 401);
    }
    const updatedCounter = await env.DB.prepare(
      'UPDATE investor_auth_credentials SET last_totp_counter=?, updated_at=? WHERE user_id=? AND last_totp_counter<?',
    ).bind(matched, now, user.id, matched).run();
    if (!updatedCounter.meta?.changes) return json({ error: 'Authenticator code was already used.' }, 401);
    const { codes, statements } = await prepareInvestorRecoveryStatements(env, user.id, null, true, now);
    await env.DB.batch([
      env.DB.prepare('UPDATE investor_recovery_codes SET revoked_at=? WHERE user_id=? AND active=1 AND used_at IS NULL AND revoked_at IS NULL').bind(now, user.id),
      ...statements,
    ]);
    await writeAuthAudit(env, user.id, user.email, 'Investor Recovery Codes Regenerated', user.investorId, 'Revoked previous active codes and issued 10 new 80-bit peppered recovery codes.');
    return json({ ok: true, recoveryCodes: codes, entropyBits: 80 });
  }

  // ── 48-hour lost-factor recovery hold (fresh Google Sign-In required; NEVER bypasses auth) ──
  if (path === '/api/auth/investor/recovery-hold' && request.method === 'POST') {
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (!await checkOpsRateLimit(env, `inv-recovery-hold:${ip}`, 10, 900)) {
      return json({ error: 'Too many recovery-hold requests. Try again later.', code: 'RATE_LIMITED' }, 429);
    }
    const verified = await verifiedPortalIdentity(request, env, { googleOnly: true });
    if (verified.response) return verified.response;
    const resolved = await resolveAndBindInvestorUser(env, verified.identity);
    if (resolved.response) return resolved.response;
    const { user } = resolved;
    const body = await readJsonRequest(request);
    const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, 400) : '';
    if (reason.length < 5) return json({ error: 'Describe why you need a lost-factor recovery hold (at least 5 characters).' }, 400);
    const nowMs = Date.now();
    const holdId = `REC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const unlockAfterMs = nowMs + LOST_FACTOR_HOLD_MS;
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO recovery_holds (id, user_id, email, reason, status, requested_at_ms, unlock_after_ms)
         VALUES (?, ?, ?, ?, 'Held', ?, ?)`,
      ).bind(holdId, user.id, user.email, reason, nowMs, unlockAfterMs),
      env.DB.prepare(
        `INSERT INTO notifications (id, investor_id, recipient_role, title, message, category, created_at)
         VALUES (?, ?, 'admin', 'Investor 48-hour recovery hold', ?, 'security', ?)`,
      ).bind(`NTF-${crypto.randomUUID()}`, user.investorId, `${user.email} requested a lost-factor hold (${holdId}). Review before approving.`, new Date(nowMs).toISOString()),
    ]);
    await writeAuthAudit(env, user.id, user.email, 'Investor Lost-Factor Hold Started', holdId, `48-hour hold until ${new Date(unlockAfterMs).toISOString()}. No factors reset yet.`);
    await enqueueAlert(env, {
      eventType: 'recovery_hold_requested',
      severity: 'high',
      subject: `[HIGH] Investor 48h Recovery Hold Requested (${holdId})`,
      payload: { holdId, investorId: user.investorId, email: user.email, reason, unlockAfter: new Date(unlockAfterMs).toISOString() },
      attemptNow: true,
    });
    return json({ id: holdId, status: 'Held', unlockAfter: new Date(unlockAfterMs).toISOString() }, 201);
  }

  const holdCompleteMatch = path.match(/^\/api\/auth\/investor\/recovery-hold\/([^/]+)\/complete$/);
  if (holdCompleteMatch && request.method === 'POST') {
    const verified = await verifiedPortalIdentity(request, env, { googleOnly: true });
    if (verified.response) return verified.response;
    const resolved = await resolveAndBindInvestorUser(env, verified.identity);
    if (resolved.response) return resolved.response;
    const { user } = resolved;
    const hold = await env.DB.prepare('SELECT * FROM recovery_holds WHERE id=? AND user_id=?').bind(holdCompleteMatch[1], user.id).first();
    if (!hold) return json({ error: 'Recovery hold not found.' }, 404);
    if (hold.status === 'Completed' || hold.status === 'Cancelled') {
      return json({ error: `Recovery hold is already ${hold.status.toLowerCase()}.`, code: 'HOLD_CLOSED' }, 409);
    }
    const nowMs = Date.now();
    if (nowMs < hold.unlock_after_ms) {
      return json({ error: `48-hour recovery hold is still active until ${new Date(hold.unlock_after_ms).toISOString()}.`, code: 'RECOVERY_HOLD_ACTIVE' }, 409);
    }
    if (hold.status !== 'Approved') {
      return json({ error: 'Owner review and approval is required before completing this recovery hold.', code: 'OWNER_REVIEW_REQUIRED' }, 409);
    }
    const now = Math.floor(nowMs / 1000);
    const holdResults = await env.DB.batch([
      env.DB.prepare("UPDATE recovery_holds SET status='Completed', completed_at_ms=? WHERE id=? AND user_id=? AND status='Approved' AND unlock_after_ms<=?").bind(nowMs, hold.id, user.id, nowMs),
      env.DB.prepare("DELETE FROM sessions WHERE user_id=? AND EXISTS (SELECT 1 FROM recovery_holds WHERE id=? AND user_id=? AND status='Completed' AND completed_at_ms=?)").bind(user.id, hold.id, user.id, nowMs),
      env.DB.prepare("DELETE FROM investor_auth_flows WHERE user_id=? AND EXISTS (SELECT 1 FROM recovery_holds WHERE id=? AND user_id=? AND status='Completed' AND completed_at_ms=?)").bind(user.id, hold.id, user.id, nowMs),
      env.DB.prepare("UPDATE investor_recovery_codes SET revoked_at=? WHERE user_id=? AND used_at IS NULL AND revoked_at IS NULL AND EXISTS (SELECT 1 FROM recovery_holds WHERE id=? AND user_id=? AND status='Completed' AND completed_at_ms=?)").bind(now, user.id, hold.id, user.id, nowMs),
      env.DB.prepare("DELETE FROM investor_auth_credentials WHERE user_id=? AND EXISTS (SELECT 1 FROM recovery_holds WHERE id=? AND user_id=? AND status='Completed' AND completed_at_ms=?)").bind(user.id, hold.id, user.id, nowMs),
    ]);
    if (!holdResults[0]?.meta?.changes) {
      return json({ error: 'Recovery hold is no longer approved or was already completed.', code: 'HOLD_CLOSED' }, 409);
    }
    await writeAuthAudit(env, user.id, user.email, 'Investor Lost-Factor Hold Completed', hold.id, 'Cleared old sessions, MFA credentials, and recovery codes; investor must complete full 4-step re-enrollment.');
    await enqueueAlert(env, {
      eventType: 'recovery_hold_completed',
      severity: 'high',
      subject: `[HIGH] Investor Recovery Hold Completed (${hold.id})`,
      payload: { holdId: hold.id, investorId: user.investorId, email: user.email, completedAt: new Date(nowMs).toISOString() },
      attemptNow: true,
    });
    return responseWithSetCookies({
      ok: true,
      id: hold.id,
      status: 'Completed',
      reEnrollmentRequired: true,
    }, 200, [clearFlowCookieHeader()]);
  }

  return json({ error: 'Investor authentication endpoint not found.' }, 404);
}
