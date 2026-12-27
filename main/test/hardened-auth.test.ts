import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import express from 'express';

// Exercise OWNER_EMAIL override resistance right before loading the auth router module.
process.env.OWNER_EMAIL = 'hijacker@gmail.com';
process.env.FIREBASE_PROJECT_ID = 'sphinx-fnd';
process.env.SPHINX_AUTH_STORAGE = 'memory';

const { createHardenedAuthRouter, STRICT_OWNER_EMAIL } = await import(
  '../server/auth/hardenedAuthRoutes.js'
);
const { getAuthUser, getLostFactorHold } = await import('../server/auth/hardenedAuthStore.js');
const { createIcoRouter } = await import('../server/ico/icoRoutes.js');
const { computeHotpCode, TOTP_PERIOD_SECONDS } = await import('../server/auth/totp.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../.data');
const LEDGER_FILE = path.resolve(DATA_DIR, 'ico-ledger.json');

const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const KID = 'sphinx-test-kid-1';

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
});
const publicJwk = {
  ...(publicKey.export({ format: 'jwk' }) as crypto.JsonWebKey),
  kid: KID,
  alg: 'RS256',
  use: 'sig',
};

function base64UrlJson(obj: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
}

function signFirebaseToken(opts: {
  sub: string;
  email: string;
  name?: string;
  emailVerified?: boolean;
  signInProvider?: string;
  iss?: string;
  aud?: string;
  expOffsetSec?: number;
  iatOffsetSec?: number;
  kid?: string;
  signingKey?: crypto.KeyObject;
}): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlJson({
    alg: 'RS256',
    typ: 'JWT',
    kid: opts.kid ?? KID,
  });
  const payload = base64UrlJson({
    iss: opts.iss ?? 'https://securetoken.google.com/sphinx-fnd',
    aud: opts.aud ?? 'sphinx-fnd',
    auth_time: nowSec - 10,
    user_id: opts.sub,
    sub: opts.sub,
    iat: nowSec + (opts.iatOffsetSec ?? -5),
    exp: nowSec + (opts.expOffsetSec ?? 3600),
    email: opts.email,
    email_verified: opts.emailVerified ?? true,
    name: opts.name ?? opts.email.split('@')[0],
    firebase: {
      sign_in_provider: opts.signInProvider ?? 'google.com',
    },
  });
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${payload}`);
  signer.end();
  const signature = signer.sign(opts.signingKey ?? privateKey).toString('base64url');
  return `${header}.${payload}.${signature}`;
}

let server: http.Server;
let baseUrl = '';
const originalFetch = globalThis.fetch;
let hadLedgerBefore = false;
let priorLedgerContent: string | null = null;

before(async () => {
  if (fs.existsSync(LEDGER_FILE)) {
    hadLedgerBefore = true;
    priorLedgerContent = fs.readFileSync(LEDGER_FILE, 'utf8');
  }

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url === FIREBASE_JWKS_URL) {
      return new Response(JSON.stringify({ keys: [publicJwk] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return originalFetch(input, init);
  }) as typeof fetch;

  const app = express();
  app.use(express.json({ limit: '256kb' }));
  app.use('/api/auth/hardened', createHardenedAuthRouter());
  app.use('/api/ico', createIcoRouter());

  server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  globalThis.fetch = originalFetch;
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  if (hadLedgerBefore && priorLedgerContent !== null) {
    fs.writeFileSync(LEDGER_FILE, priorLedgerContent, 'utf8');
  } else {
    fs.rmSync(LEDGER_FILE, { force: true });
    if (fs.existsSync(DATA_DIR) && fs.readdirSync(DATA_DIR).length === 0) {
      fs.rmdirSync(DATA_DIR);
    }
  }
});

async function apiJson(
  route: string,
  options: {
    method?: string;
    idToken?: string;
    sessionToken?: string;
    cookie?: string;
    csrfToken?: string;
    origin?: string;
    body?: unknown;
  } = {}
): Promise<{ status: number; data: Record<string, unknown>; setCookies: string[] }> {
  const headers: Record<string, string> = {};
  if (options.idToken) headers['Authorization'] = `Bearer ${options.idToken}`;
  if (options.sessionToken) headers['X-Sphinx-Auth-Session'] = options.sessionToken;
  if (options.cookie) headers['Cookie'] = options.cookie;
  if (options.csrfToken) headers['X-CSRF-Token'] = options.csrfToken;
  if (options.origin) headers['Origin'] = options.origin;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await originalFetch(`${baseUrl}${route}`, {
    method: options.method ?? 'GET',
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const setCookies =
    typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, data, setCookies };
}

async function withAdvancedClock<T>(deltaMs: number, fn: () => Promise<T>): Promise<T> {
  const realNow = Date.now;
  Date.now = () => realNow() + deltaMs;
  try {
    return await fn();
  } finally {
    Date.now = realNow;
  }
}

test('STRICT_OWNER_EMAIL cannot be overridden by OWNER_EMAIL env var', () => {
  assert.equal(STRICT_OWNER_EMAIL, 'foundersphinx@gmail.com');
});

test('Unauthenticated, expired, unverified, wrong-audience, and forged tokens are rejected (401)', async () => {
  const noAuth = await apiJson('/api/auth/hardened/status');
  assert.equal(noAuth.status, 401);

  const expiredToken = signFirebaseToken({
    sub: 'expired-user',
    email: 'expired@example.com',
    expOffsetSec: -120,
  });
  assert.equal((await apiJson('/api/auth/hardened/status', { idToken: expiredToken })).status, 401);

  const unverifiedToken = signFirebaseToken({
    sub: 'unverified-owner',
    email: 'foundersphinx@gmail.com',
    emailVerified: false,
    signInProvider: 'google.com',
  });
  assert.equal((await apiJson('/api/auth/hardened/status', { idToken: unverifiedToken })).status, 401);

  const wrongAudToken = signFirebaseToken({
    sub: 'wrong-aud',
    email: 'foundersphinx@gmail.com',
    aud: 'other-project',
  });
  assert.equal((await apiJson('/api/auth/hardened/status', { idToken: wrongAudToken })).status, 401);

  const { privateKey: rogueKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const forgedToken = signFirebaseToken({
    sub: 'forged-owner',
    email: 'foundersphinx@gmail.com',
    signingKey: rogueKey,
  });
  assert.equal((await apiJson('/api/auth/hardened/status', { idToken: forgedToken })).status, 401);
});

test('Non-owner emails (including hijacker@gmail.com from env & sphinxfnd@gmail.com) are denied owner rights', async () => {
  for (const email of ['hijacker@gmail.com', 'sphinxfnd@gmail.com']) {
    const idToken = signFirebaseToken({
      sub: `uid-${email}`,
      email,
      signInProvider: 'google.com',
    });

    const statusRes = await apiJson('/api/auth/hardened/status', { idToken });
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.data.isOwner, false);

    // Complete full user registration to verify even an authenticated MFA session cannot access owner routes
    const p1 = await apiJson('/api/auth/hardened/register/passphrase', {
      method: 'POST',
      idToken,
      body: { wordlist: 'english' },
    });
    assert.equal(p1.status, 200);
    const p2 = await apiJson('/api/auth/hardened/register/totp-init', {
      method: 'POST',
      idToken,
      body: { challengeId: p1.data.challengeId, passphrase: p1.data.passphrase },
    });
    assert.equal(p2.status, 200);
    const code = computeHotpCode(String(p2.data.secret), Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
    const p3 = await apiJson('/api/auth/hardened/register/complete', {
      method: 'POST',
      idToken,
      body: { challengeId: p2.data.challengeId, code },
    });
    assert.equal(p3.status, 201);
    assert.equal(p3.data.isOwner, false);

    const sessionToken = String(p3.data.sessionToken);
    assert.equal(
      (await apiJson('/api/auth/hardened/owner/overview', { idToken, sessionToken })).status,
      403
    );
    assert.equal(
      (await apiJson('/api/ico/owner/overview', { idToken, sessionToken })).status,
      403
    );
  }
});

test('foundersphinx@gmail.com signed in via non-Google provider (password) is denied owner privileges', async () => {
  const passwordOwnerToken = signFirebaseToken({
    sub: 'uid-owner-password-provider',
    email: 'foundersphinx@gmail.com',
    signInProvider: 'password',
    emailVerified: true,
  });

  const statusRes = await apiJson('/api/auth/hardened/status', { idToken: passwordOwnerToken });
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.data.isOwner, false);

  const p1 = await apiJson('/api/auth/hardened/register/passphrase', {
    method: 'POST',
    idToken: passwordOwnerToken,
    body: { wordlist: 'english' },
  });
  const p2 = await apiJson('/api/auth/hardened/register/totp-init', {
    method: 'POST',
    idToken: passwordOwnerToken,
    body: { challengeId: p1.data.challengeId, passphrase: p1.data.passphrase },
  });
  const code = computeHotpCode(String(p2.data.secret), Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
  const p3 = await apiJson('/api/auth/hardened/register/complete', {
    method: 'POST',
    idToken: passwordOwnerToken,
    body: { challengeId: p2.data.challengeId, code },
  });
  assert.equal(p3.status, 201);
  assert.equal(p3.data.isOwner, false);

  const sessionToken = String(p3.data.sessionToken);
  assert.equal(
    (
      await apiJson('/api/auth/hardened/owner/overview', {
        idToken: passwordOwnerToken,
        sessionToken,
      })
    ).status,
    403
  );
  assert.equal(
    (
      await apiJson('/api/ico/owner/overview', {
        idToken: passwordOwnerToken,
        sessionToken,
      })
    ).status,
    403
  );
});

test('Regular user can register, bind key, logout, login via recovery code & TOTP, and enforce cross-user + lockout guards', async () => {
  const aliceToken = signFirebaseToken({
    sub: 'uid-alice',
    email: 'alice@example.com',
    signInProvider: 'google.com',
  });
  const bobToken = signFirebaseToken({
    sub: 'uid-bob',
    email: 'bob@example.com',
    signInProvider: 'google.com',
  });

  // Initial status: not enrolled, not owner
  const initialStatus = await apiJson('/api/auth/hardened/status', { idToken: aliceToken });
  assert.equal(initialStatus.status, 200);
  assert.equal(initialStatus.data.enrolled, false);
  assert.equal(initialStatus.data.sessionValid, false);
  assert.equal(initialStatus.data.isOwner, false);

  // ICO routes require unlocked MFA session
  const lockedIco = await apiJson('/api/ico/investor/overview', { idToken: aliceToken });
  assert.equal(lockedIco.status, 403);
  assert.equal(lockedIco.data.code, 'MFA_SESSION_REQUIRED');

  // Step 1: Passphrase
  const step1 = await apiJson('/api/auth/hardened/register/passphrase', {
    method: 'POST',
    idToken: aliceToken,
    body: { wordlist: 'english' },
  });
  assert.equal(step1.status, 200);
  const passphrase = String(step1.data.passphrase);
  assert.equal(passphrase.split(' ').length, 12);

  // Step 2: TOTP init
  const step2 = await apiJson('/api/auth/hardened/register/totp-init', {
    method: 'POST',
    idToken: aliceToken,
    body: { challengeId: step1.data.challengeId, passphrase },
  });
  assert.equal(step2.status, 200);
  const totpSecret = String(step2.data.secret);
  assert(String(step2.data.qrDataUrl).startsWith('data:image/png;base64,'));

  // Step 3a: Wrong TOTP keeps registration challenge retriable
  const badTotp = await apiJson('/api/auth/hardened/register/complete', {
    method: 'POST',
    idToken: aliceToken,
    body: { challengeId: step2.data.challengeId, code: '000000' },
  });
  assert.equal(badTotp.status, 400);

  // Step 3b: Valid TOTP completes registration & issues 12h user session + 10 recovery codes
  const regCode = computeHotpCode(totpSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
  const step3 = await apiJson('/api/auth/hardened/register/complete', {
    method: 'POST',
    idToken: aliceToken,
    body: { challengeId: step2.data.challengeId, code: regCode },
  });
  assert.equal(step3.status, 201);
  assert.equal(step3.data.isOwner, false);
  assert.equal(step3.data.sessionTtlMinutes, 720);
  const recoveryCodes = step3.data.recoveryCodes as string[];
  assert.equal(recoveryCodes.length, 10);
  const aliceSession1 = String(step3.data.sessionToken);
  const aliceCsrf1 = String(step3.data.csrfToken || '');
  assert(aliceCsrf1.length >= 16, 'Expected CSRF token from registration complete');

  // Verify HttpOnly, Secure, SameSite cookies are emitted
  const sessionSetCookie = step3.setCookies.find((c) => c.startsWith('sphinx_auth_session=')) || '';
  const csrfSetCookie = step3.setCookies.find((c) => c.startsWith('sphinx_auth_csrf=')) || '';
  assert(sessionSetCookie.includes('HttpOnly'), `Missing HttpOnly: ${sessionSetCookie}`);
  assert(sessionSetCookie.includes('Secure'), `Missing Secure: ${sessionSetCookie}`);
  assert(sessionSetCookie.includes('SameSite='), `Missing SameSite: ${sessionSetCookie}`);
  assert(!csrfSetCookie.includes('HttpOnly'), `CSRF cookie must be readable by JS: ${csrfSetCookie}`);

  // Verify Argon2id hashes stored (never plaintext)
  const storedAlice = getAuthUser('uid-alice');
  assert(storedAlice);
  assert(storedAlice.passphraseHash.startsWith('$argon2id$'), 'Passphrase must be hashed with Argon2id');
  assert(storedAlice.recoveryCodes.every((rc) => rc.hash.startsWith('$argon2id$')));

  // Verify CSRF protection on cookie-authenticated mutations
  const cookieHeader = [
    sessionSetCookie.split(';')[0],
    csrfSetCookie.split(';')[0],
  ].join('; ');
  const missingCsrf = await apiJson('/api/auth/hardened/logout', {
    method: 'POST',
    idToken: aliceToken,
    cookie: cookieHeader,
    body: {},
  });
  assert.equal(missingCsrf.status, 403);
  assert.equal(missingCsrf.data.code, 'CSRF_VALIDATION_FAILED');

  // Duplicate re-registration must return 409
  const dupReg = await apiJson('/api/auth/hardened/register/passphrase', {
    method: 'POST',
    idToken: aliceToken,
    body: { wordlist: 'english' },
  });
  assert.equal(dupReg.status, 409);

  // Cross-user hijacking attempt: Bob cannot use Alice's session token
  const bobHijack = await apiJson('/api/ico/investor/overview', {
    idToken: bobToken,
    sessionToken: aliceSession1,
  });
  assert.equal(bobHijack.status, 403);
  assert.equal(bobHijack.data.code, 'MFA_SESSION_REQUIRED');

  // Alice can access Investor ICO overview, but bind-key requires FRESH TOTP (missing/replayed rejected)
  const invOverview = await apiJson('/api/ico/investor/overview', {
    idToken: aliceToken,
    sessionToken: aliceSession1,
  });
  assert.equal(invOverview.status, 200);

  const bindNoTotp = await apiJson('/api/ico/investor/bind-key', {
    method: 'POST',
    idToken: aliceToken,
    sessionToken: aliceSession1,
    body: {
      spifAddress: `SPIF${'a'.repeat(64)}`,
      publicKeyHex: 'b'.repeat(64),
    },
  });
  assert.equal(bindNoTotp.status, 401);
  assert.equal(bindNoTotp.data.code, 'FRESH_TOTP_REQUIRED');

  await withAdvancedClock(35_000, async () => {
    const bindTotp = computeHotpCode(totpSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
    const bindRes = await apiJson('/api/ico/investor/bind-key', {
      method: 'POST',
      idToken: aliceToken,
      sessionToken: aliceSession1,
      body: {
        spifAddress: `SPIF${'a'.repeat(64)}`,
        publicKeyHex: 'b'.repeat(64),
        totpCode: bindTotp,
      },
    });
    assert.equal(bindRes.status, 200);
    assert.equal(bindRes.data.sphincsProofStatus, 'planned_not_live');
  });

  assert.equal(
    (
      await apiJson('/api/ico/owner/overview', {
        idToken: aliceToken,
        sessionToken: aliceSession1,
      })
    ).status,
    403
  );

  // Logout revokes Alice's session immediately
  const logoutRes = await apiJson('/api/auth/hardened/logout', {
    method: 'POST',
    idToken: aliceToken,
    sessionToken: aliceSession1,
    body: {},
  });
  assert.equal(logoutRes.status, 200);

  const afterLogoutStatus = await apiJson('/api/auth/hardened/status', {
    idToken: aliceToken,
    sessionToken: aliceSession1,
  });
  assert.equal(afterLogoutStatus.data.enrolled, true);
  assert.equal(afterLogoutStatus.data.sessionValid, false);

  // Replaying registration TOTP step during login is blocked
  const replayLogin = await apiJson('/api/auth/hardened/login/verify', {
    method: 'POST',
    idToken: aliceToken,
    body: { passphrase, code: regCode },
  });
  assert.equal(replayLogin.status, 401);

  // Login using Passphrase + single-use recovery code succeeds
  const recLogin = await apiJson('/api/auth/hardened/login/recovery', {
    method: 'POST',
    idToken: aliceToken,
    body: { passphrase, recoveryCode: recoveryCodes[0] },
  });
  assert.equal(recLogin.status, 200);
  assert.equal(recLogin.data.remainingRecoveryCodes, 9);
  assert.equal(recLogin.data.isOwner, false);
  const aliceSession2 = String(recLogin.data.sessionToken);

  // Reusing the same recovery code fails
  const recReuse = await apiJson('/api/auth/hardened/login/recovery', {
    method: 'POST',
    idToken: aliceToken,
    body: { passphrase, recoveryCode: recoveryCodes[0] },
  });
  assert.equal(recReuse.status, 401);

  // Verify unlocked access with recovered session
  assert.equal(
    (
      await apiJson('/api/ico/investor/overview', {
        idToken: aliceToken,
        sessionToken: aliceSession2,
      })
    ).status,
    200
  );

  // Login with Passphrase + next TOTP step (advance virtual clock by 60s so TOTP step > lastUsedTotpStep)
  await withAdvancedClock(65_000, async () => {
    const nextCode = computeHotpCode(totpSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
    const totpLogin = await apiJson('/api/auth/hardened/login/verify', {
      method: 'POST',
      idToken: aliceToken,
      body: { passphrase, code: nextCode },
    });
    assert.equal(totpLogin.status, 200);
    assert.equal(totpLogin.data.isOwner, false);
    assert(typeof totpLogin.data.sessionToken === 'string');

    // Verify 5 bad login attempts trigger temporary lockout (429)
    for (let i = 0; i < 5; i++) {
      await apiJson('/api/auth/hardened/login/verify', {
        method: 'POST',
        idToken: aliceToken,
        body: { passphrase: 'wrong wrong wrong wrong wrong wrong wrong wrong wrong wrong wrong wrong', code: '999999' },
      });
    }
    const lockedLogin = await apiJson('/api/auth/hardened/login/verify', {
      method: 'POST',
      idToken: aliceToken,
      body: { passphrase, code: nextCode },
    });
    assert.equal(lockedLogin.status, 429);
  });
});

test('Strict Owner (foundersphinx@gmail.com via Google Sign-In) can register, login, and manage Owner endpoints', async () => {
  const ownerToken = signFirebaseToken({
    sub: 'uid-strict-owner',
    email: '  FounderSphinx@gmail.com  ',
    signInProvider: 'google.com',
    emailVerified: true,
  });

  const statusBefore = await apiJson('/api/auth/hardened/status', { idToken: ownerToken });
  assert.equal(statusBefore.status, 200);
  assert.equal(statusBefore.data.isOwner, true);
  assert.equal(statusBefore.data.email, 'foundersphinx@gmail.com');
  assert.equal(statusBefore.data.sessionTtlMinutes, 120);

  // Even the owner cannot access owner routes before completing MFA registration & unlocking session
  assert.equal(
    (await apiJson('/api/auth/hardened/owner/overview', { idToken: ownerToken })).status,
    403
  );
  assert.equal(
    (await apiJson('/api/ico/owner/overview', { idToken: ownerToken })).status,
    403
  );

  // Owner 3-step registration (Passphrase + Google Authenticator link/QR + 8 Recovery Codes)
  const step1 = await apiJson('/api/auth/hardened/register/passphrase', {
    method: 'POST',
    idToken: ownerToken,
    body: { wordlist: 'english' },
  });
  assert.equal(step1.status, 200);
  const ownerPhrase = String(step1.data.passphrase);
  assert.equal(ownerPhrase.split(' ').length, 12);

  const step2 = await apiJson('/api/auth/hardened/register/totp-init', {
    method: 'POST',
    idToken: ownerToken,
    body: { challengeId: step1.data.challengeId, passphrase: ownerPhrase },
  });
  assert.equal(step2.status, 200);
  const ownerSecret = String(step2.data.secret);
  const ownerOtpAuthUrl = String(step2.data.otpauthUrl);
  assert(
    ownerOtpAuthUrl.startsWith('otpauth://totp/Sphinx%20Protocol%3Afoundersphinx%40gmail.com?secret='),
    `Expected Google Authenticator otpauth:// URI for owner, got: ${ownerOtpAuthUrl}`
  );
  assert(String(step2.data.qrDataUrl).startsWith('data:image/png;base64,'));

  const regCode = computeHotpCode(ownerSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
  const step3 = await apiJson('/api/auth/hardened/register/complete', {
    method: 'POST',
    idToken: ownerToken,
    body: { challengeId: step2.data.challengeId, code: regCode },
  });
  assert.equal(step3.status, 201);
  assert.equal(step3.data.isOwner, true);
  assert.equal(step3.data.sessionTtlMinutes, 120);
  const ownerRecoveryCodes = step3.data.recoveryCodes as string[];
  assert.equal(ownerRecoveryCodes.length, 10);
  const ownerSession = String(step3.data.sessionToken);

  // Mandatory owner passkey/hardware key check: non-passkey session is rejected with 403 OWNER_PASSKEY_REQUIRED
  delete process.env.OWNER_REQUIRE_PASSKEY;
  const blockedNoPasskey = await apiJson('/api/auth/hardened/owner/overview', {
    idToken: ownerToken,
    sessionToken: ownerSession,
  });
  assert.equal(blockedNoPasskey.status, 403);
  assert.equal(blockedNoPasskey.data.code, 'OWNER_PASSKEY_REQUIRED');

  const blockedIcoNoPasskey = await apiJson('/api/ico/owner/overview', {
    idToken: ownerToken,
    sessionToken: ownerSession,
  });
  assert.equal(blockedIcoNoPasskey.status, 403);
  assert.equal(blockedIcoNoPasskey.data.code, 'OWNER_PASSKEY_REQUIRED');

  // Scoped override solely to exercise owner ledger/batch admin APIs without WebAuthn authenticator in Node
  process.env.OWNER_REQUIRE_PASSKEY = 'false';
  try {
    const ownerAuthOverview = await apiJson('/api/auth/hardened/owner/overview', {
      idToken: ownerToken,
      sessionToken: ownerSession,
    });
    assert.equal(ownerAuthOverview.status, 200);
    assert.equal(ownerAuthOverview.data.ok, true);
    assert.equal(ownerAuthOverview.data.ownerEmail, 'foundersphinx@gmail.com');

    const ownerIcoOverview = await apiJson('/api/ico/owner/overview', {
      idToken: ownerToken,
      sessionToken: ownerSession,
    });
    assert.equal(ownerIcoOverview.status, 200);
    const ledger = ownerIcoOverview.data.investorLedger as Array<{ email: string }>;
    assert(ledger.some((entry) => entry.email === 'alice@example.com'));

    // Opening Angel batch with blank seller pools MUST be rejected (409 SELLER_POOLS_REQUIRED)
    const blankBatchUpdate = await apiJson('/api/ico/owner/batches/angel', {
      method: 'PATCH',
      idToken: ownerToken,
      sessionToken: ownerSession,
      body: { enabled: true, status: 'Open' },
    });
    assert.equal(blankBatchUpdate.status, 409);
    assert.equal(blankBatchUpdate.data.code, 'SELLER_POOLS_REQUIRED');

    // Test-only seller pool allocation allows opening Angel batch (production defaults stay blank)
    const batchUpdate = await apiJson('/api/ico/owner/batches/angel', {
      method: 'PATCH',
      idToken: ownerToken,
      sessionToken: ownerSession,
      body: {
        enabled: true,
        status: 'Open',
        capSpx: '30000000',
        sellerSources: [{ poolId: 'founder_lead', allocationSpx: '30000000' }],
      },
    });
    assert.equal(batchUpdate.status, 200);

    // Alice's session token CANNOT authenticate as owner even if sent with owner's Firebase token
    const nonOwnerToken = signFirebaseToken({
      sub: 'uid-alice',
      email: 'alice@example.com',
      signInProvider: 'google.com',
    });
    assert.equal(
      (
        await apiJson('/api/auth/hardened/owner/overview', {
          idToken: nonOwnerToken,
          sessionToken: ownerSession,
        })
      ).status,
      403
    );

    // Owner logout + login with single-use recovery code works just like users
    await apiJson('/api/auth/hardened/logout', {
      method: 'POST',
      idToken: ownerToken,
      sessionToken: ownerSession,
      body: {},
    });

    const ownerRecLogin = await apiJson('/api/auth/hardened/login/recovery', {
      method: 'POST',
      idToken: ownerToken,
      body: { passphrase: ownerPhrase, recoveryCode: ownerRecoveryCodes[0] },
    });
    assert.equal(ownerRecLogin.status, 200);
    assert.equal(ownerRecLogin.data.isOwner, true);
    assert.equal(ownerRecLogin.data.remainingRecoveryCodes, 9);
    let activeOwnerSession = String(ownerRecLogin.data.sessionToken);

    // Owner can rotate Google Authenticator (TOTP), regenerate recovery codes, and re-login with fresh TOTP
    await withAdvancedClock(65_000, async () => {
      const currentTotp = computeHotpCode(ownerSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
      const regenCodes = await apiJson('/api/auth/hardened/recovery-codes/regenerate', {
        method: 'POST',
        idToken: ownerToken,
        sessionToken: activeOwnerSession,
        body: { code: currentTotp },
      });
      assert.equal(regenCodes.status, 200);
      assert.equal((regenCodes.data.recoveryCodes as string[]).length, 10);
    });

    await withAdvancedClock(130_000, async () => {
      const currentTotp = computeHotpCode(ownerSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
      const rotStart = await apiJson('/api/auth/hardened/totp/rotate/start', {
        method: 'POST',
        idToken: ownerToken,
        sessionToken: activeOwnerSession,
        body: { passphrase: ownerPhrase, code: currentTotp },
      });
      assert.equal(rotStart.status, 200);
      const newOwnerSecret = String(rotStart.data.secret);
      assert(String(rotStart.data.otpauthUrl).startsWith('otpauth://totp/'));

      const newCode = computeHotpCode(newOwnerSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
      const rotConfirm = await apiJson('/api/auth/hardened/totp/rotate/confirm', {
        method: 'POST',
        idToken: ownerToken,
        sessionToken: activeOwnerSession,
        body: { challengeId: rotStart.data.challengeId, code: newCode },
      });
      assert.equal(rotConfirm.status, 200);
      activeOwnerSession = String(rotConfirm.data.sessionToken);

      await apiJson('/api/auth/hardened/logout', {
        method: 'POST',
        idToken: ownerToken,
        sessionToken: activeOwnerSession,
        body: {},
      });

      let reloggedOwnerSession = '';
      await withAdvancedClock(195_000, async () => {
        const nextCode = computeHotpCode(newOwnerSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
        const relogin = await apiJson('/api/auth/hardened/login/verify', {
          method: 'POST',
          idToken: ownerToken,
          body: { passphrase: ownerPhrase, code: nextCode },
        });
        assert.equal(relogin.status, 200);
        assert.equal(relogin.data.isOwner, true);
        assert.equal(relogin.data.sessionTtlMinutes, 120);
        reloggedOwnerSession = String(relogin.data.sessionToken);
      });
      activeOwnerSession = reloggedOwnerSession;
    });

    // 48-hour lost-all-factors hold: request -> blocked without approval -> owner approves -> 423 during 48h -> completes after 48h
    const victimToken = signFirebaseToken({
      sub: 'uid-lost-factors',
      email: 'lost@example.com',
      signInProvider: 'google.com',
    });
    const lp1 = await apiJson('/api/auth/hardened/register/passphrase', {
      method: 'POST',
      idToken: victimToken,
      body: { wordlist: 'english' },
    });
    const lp2 = await apiJson('/api/auth/hardened/register/totp-init', {
      method: 'POST',
      idToken: victimToken,
      body: { challengeId: lp1.data.challengeId, passphrase: lp1.data.passphrase },
    });
    const lCode = computeHotpCode(String(lp2.data.secret), Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
    const lp3 = await apiJson('/api/auth/hardened/register/complete', {
      method: 'POST',
      idToken: victimToken,
      body: { challengeId: lp2.data.challengeId, code: lCode },
    });
    assert.equal(lp3.status, 201);

    const reqHold = await apiJson('/api/auth/hardened/recover/lost-factors', {
      method: 'POST',
      idToken: victimToken,
      body: { reason: 'Lost phone and printed recovery sheet during travel' },
    });
    assert.equal(reqHold.status, 202);
    const holdId = String(reqHold.data.holdId);

    const noApproval = await apiJson('/api/auth/hardened/recover/lost-factors/complete', {
      method: 'POST',
      idToken: victimToken,
      body: { holdId },
    });
    assert.equal(noApproval.status, 403);
    assert.equal(noApproval.data.code, 'IDENTITY_REVIEW_REQUIRED');

    const ownerApprove = await apiJson(`/api/auth/hardened/owner/recoveries/${holdId}/approve`, {
      method: 'POST',
      idToken: ownerToken,
      sessionToken: activeOwnerSession,
      body: {},
    });
    assert.equal(ownerApprove.status, 200);

    const tooEarly = await apiJson('/api/auth/hardened/recover/lost-factors/complete', {
      method: 'POST',
      idToken: victimToken,
      body: { holdId },
    });
    assert.equal(tooEarly.status, 423);
    assert.equal(tooEarly.data.code, 'RECOVERY_HOLD_ACTIVE');

    const holdRecord = getLostFactorHold(holdId);
    assert(holdRecord);
    holdRecord.holdUntilMs = Date.now() - 1000;
    holdRecord.holdUntil = new Date(holdRecord.holdUntilMs).toISOString();

    const done = await apiJson('/api/auth/hardened/recover/lost-factors/complete', {
      method: 'POST',
      idToken: victimToken,
      body: { holdId },
    });
    assert.equal(done.status, 200);
    assert.equal(done.data.status, 're_enrollment_required');
  } finally {
    delete process.env.OWNER_REQUIRE_PASSKEY;
  }
});
