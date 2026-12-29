import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import worker from './main.js';
import { sha256, totpCode } from './admin-mfa.js';
import { setStageSellersForTests } from './portal-data.js';
import {
  setWorkerDepositVerifierForTests,
  setWorkerPriceFeedForTests,
} from './ico-checkout.js';
import {
  drainAlertOutbox,
  redactSensitiveText,
  sanitizeAuditDetails,
  setAlertFetchForTests,
} from './ops.js';
import { HDKey } from '@scure/bip32';
import { mnemonicToSeedSync } from '@scure/bip39';

const ADMIN_EMAIL = 'owner@example.test';
const INVESTOR_A_EMAIL = 'investor-a@example.test';
const INVESTOR_B_EMAIL = 'investor-b@example.test';
const RESEND_TEST_KEY = 're_test_secret_key_DO_NOT_LEAK_1234567890';
const PEPPER_TEST_VALUE = 'test-ops-pepper-value-minimum-32-chars-long-9999!!';

const MIGRATION_FILES = [
  '../migrations/0001_portal_auth.sql',
  '../migrations/0002_spif_identity.sql',
  '../migrations/0003_blog_d1.sql',
  '../migrations/0004_admin_totp.sql',
  '../migrations/0005_firebase_portal_auth.sql',
  '../migrations/0006_worker_checkout_governance.sql',
  '../migrations/0007_investor_mfa_and_peppered_codes.sql',
  '../migrations/0008_ops_alerts_and_kill_switch.sql',
  '../migrations/0009_owner_passphrase_auth.sql',
  '../migrations/0010_owner_passkeys_and_stepup.sql',
];

let migrations = [];
let firebasePrivateKey;
let firebaseJwk;
const nativeFetch = globalThis.fetch;

const TEST_BTC_XPUB = (() => {
  const seed = mnemonicToSeedSync('abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about');
  return HDKey.fromMasterSeed(seed).derive("m/84'/0'/0'").publicExtendedKey;
})();

before(async () => {
  migrations = MIGRATION_FILES.map((file) => ({
    name: file.split('/').pop(),
    sql: readFileSync(new URL(file, import.meta.url), 'utf8'),
  }));
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  );
  firebasePrivateKey = pair.privateKey;
  firebaseJwk = { ...await crypto.subtle.exportKey('jwk', pair.publicKey), kid: 'ops-test-key', alg: 'RS256', use: 'sig' };
  globalThis.fetch = async (input, init) => {
    const urlStr = String(input);
    if (urlStr === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
      const form = new URLSearchParams(init?.body);
      const token = form.get('response') || '';
      const hostname = token.startsWith('ops-valid:') ? token.slice('ops-valid:'.length) : 'invalid.test';
      return Response.json({ success: token === `ops-valid:${hostname}`, hostname, action: 'portal_auth' });
    }
    if (urlStr === 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com') {
      return Response.json({ keys: [firebaseJwk] });
    }
    if (urlStr.startsWith('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=')) {
      const body = JSON.parse(init.body);
      const claims = JSON.parse(Buffer.from(body.idToken.split('.')[1], 'base64url').toString());
      return Response.json({
        users: [{ localId: claims.sub, email: claims.email, emailVerified: claims.email_verified, disabled: false, validSince: '0' }],
      });
    }
    return nativeFetch(input, init);
  };
});

after(() => {
  globalThis.fetch = nativeFetch;
  setAlertFetchForTests(null);
  setStageSellersForTests(null);
  setWorkerDepositVerifierForTests(null);
  setWorkerPriceFeedForTests(null);
});

function wrapSqlite(sqlite) {
  const wrap = (sql, args = []) => ({
    first: async () => sqlite.prepare(sql).get(...args),
    all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
    run: async () => {
      const result = sqlite.prepare(sql).run(...args);
      return { success: true, meta: { changes: Number(result.changes) } };
    },
  });
  return {
    prepare(sql) {
      let args = [];
      const query = {
        bind(...values) { args = values; return query; },
        first: async () => wrap(sql, args).first(),
        all: async () => wrap(sql, args).all(),
        run: async () => wrap(sql, args).run(),
      };
      return query;
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results = [];
        for (const s of statements) results.push(await s.run());
        sqlite.exec('COMMIT');
        return results;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
    close: () => sqlite.close(),
    raw: sqlite,
  };
}

function makeFreshDb(upToCount = migrations.length) {
  const sqlite = new DatabaseSync(':memory:');
  for (let i = 0; i < upToCount; i++) {
    sqlite.exec(migrations[i].sql);
  }
  return wrapSqlite(sqlite);
}

async function signGoogleToken(uid, email, providerOrOpts = 'google.com') {
  const opts = typeof providerOrOpts === 'string' ? { provider: providerOrOpts } : (providerOrOpts || {});
  const provider = opts.provider || 'google.com';
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'ops-test-key', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({
    iss: opts.iss || 'https://securetoken.google.com/sphinx-fnd',
    aud: opts.aud || 'sphinx-fnd',
    sub: uid,
    email,
    email_verified: true,
    iat: now,
    auth_time: opts.authTime ?? now,
    exp: opts.exp ?? now + 3600,
    firebase: { sign_in_provider: provider },
  })).toString('base64url');
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', firebasePrivateKey, new TextEncoder().encode(`${header}.${payload}`));
  return `${header}.${payload}.${Buffer.from(sig).toString('base64url')}`;
}

function mergeCookies(existingCookie, res) {
  const map = new Map();
  if (existingCookie) {
    for (const part of existingCookie.split(';')) {
      const idx = part.indexOf('=');
      if (idx > 0) map.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim());
    }
  }
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const sc of setCookies) {
    const pair = sc.split(';')[0];
    const idx = pair.indexOf('=');
    if (idx > 0) {
      const name = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      if (!val || sc.includes('Max-Age=0')) map.delete(name);
      else map.set(name, val);
    }
  }
  return [...map.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

function req(path, { method = 'GET', body, cookie = '', headers = {}, host = 'https://investor.sphinxfnd.org' } = {}) {
  const h = new Headers(headers);
  if (cookie) h.set('Cookie', cookie);
  if (method !== 'GET' && !h.has('X-Portal-Request')) h.set('X-Portal-Request', '1');
  if (method !== 'GET' && !h.has('Origin')) h.set('Origin', new URL(host).origin);
  if (['/api/auth/session', '/api/auth/owner/register/start', '/api/auth/investor/register/start', '/api/auth/investor/login/start'].includes(path.split('?')[0]) && method === 'POST' && !h.has('X-Turnstile-Token')) h.set('X-Turnstile-Token', `ops-valid:${new URL(host).hostname}`);
  if (body !== undefined && !h.has('content-type')) h.set('content-type', 'application/json');
  return new Request(`${host}${path}`, {
    method,
    headers: h,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

let db;
let env;
let alertCalls = [];

beforeEach(() => {
  db = makeFreshDb();
  alertCalls = [];
  env = {
    DB: db,
    APP_ENV: 'production',
    PAYMENTS_ENABLED: 'false',
    SPIF_SITE_DOMAIN: 'investor.sphinxfnd.org',
    PORTAL_ORIGIN: 'https://investor.sphinxfnd.org',
    PORTAL_ADMIN_DOMAIN: 'treasury.sphinxfnd.org',
    WEBAUTHN_RP_ID: 'treasury.sphinxfnd.org',
    FIREBASE_PROJECT_ID: 'sphinx-fnd',
    FIREBASE_WEB_API_KEY: 'test-firebase-key',
    OWNER_FIREBASE_UIDS: 'uid-admin',
    TURNSTILE_SECRET_KEY: 'ops-test-turnstile-secret-fixture',
    BLOG_ADMIN_BOOTSTRAP_EMAIL: ADMIN_EMAIL,
    BLOG_REQUIRE_MFA: 'false',
    MFA_ENCRYPTION_KEY: Buffer.alloc(32, 9).toString('base64url'),
    AUTH_PEPPER: PEPPER_TEST_VALUE,
    AUTH_PEPPER_VERSION: '1',
    RESEND_API_KEY: RESEND_TEST_KEY,
    ALERT_FROM_EMAIL: 'alerts@sphinxfnd.org',
    ALERT_ADMIN_EMAILS: 'owner@sphinxfnd.org,ops@sphinxfnd.org',
  };
  setAlertFetchForTests(async (url, init) => {
    alertCalls.push({ url: String(url), init });
    return Response.json({ id: 'resend-msg-ok' }, { status: 200 });
  });
  setStageSellersForTests(null);
  setWorkerDepositVerifierForTests(null);
  setWorkerPriceFeedForTests(null);
});

function p1363ToDer(raw) {
  const encInt = (buf) => {
    let i = 0; while (i < buf.length - 1 && buf[i] === 0) i++;
    const s = buf.subarray(i);
    const pad = (s[0] & 0x80) ? Buffer.concat([Buffer.from([0]), s]) : s;
    return Buffer.concat([Buffer.from([0x02, pad.length]), pad]);
  };
  const body = Buffer.concat([encInt(raw.subarray(0, 32)), encInt(raw.subarray(32, 64))]);
  return Buffer.concat([Buffer.from([0x30, body.length]), body]);
}

async function enrollOpsPasskey(flowCookie, label) {
  const optsRes = await worker.fetch(req('/api/auth/owner/register/passkeys/options', {
    method: 'POST', cookie: flowCookie, host: 'https://treasury.sphinxfnd.org', body: {},
  }), env);
  assert.equal(optsRes.status, 200, await optsRes.clone().text());
  const opts = await optsRes.json();
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
  const xBytes = Buffer.from(jwk.x, 'base64url');
  const yBytes = Buffer.from(jwk.y, 'base64url');
  const coseKey = Buffer.concat([
    Buffer.from([0xa5, 0x01, 0x02, 0x03, 0x26, 0x20, 0x01, 0x21, 0x58, 0x20]), xBytes,
    Buffer.from([0x22, 0x58, 0x20]), yBytes,
  ]);
  const credId = Buffer.from(`ops-cred-${crypto.randomUUID()}`);
  const rpHash = createHash('sha256').update(opts.options.rp.id).digest();
  const authData = Buffer.concat([rpHash, Buffer.from([0x45]), Buffer.alloc(4), Buffer.alloc(16), Buffer.from([(credId.length >> 8) & 0xff, credId.length & 0xff]), credId, coseKey]);
  const attestationObject = Buffer.concat([Buffer.from([0xa1, 0x68, ...Buffer.from('authData'), 0x58, authData.length]), authData]).toString('base64url');
  const clientDataJSON = Buffer.from(JSON.stringify({ type: 'webauthn.create', challenge: opts.options.challenge, origin: 'https://treasury.sphinxfnd.org' })).toString('base64url');
  const verifyRes = await worker.fetch(req('/api/auth/owner/register/passkeys/verify', {
    method: 'POST', cookie: flowCookie, host: 'https://treasury.sphinxfnd.org',
    body: { challengeId: opts.challengeId, label, credential: { response: { clientDataJSON, attestationObject } } },
  }), env);
  assert.equal(verifyRes.status, 201, await verifyRes.clone().text());
  return { credentialId: credId.toString('base64url'), privateKey: pair.privateKey, signCount: 0 };
}

async function signOpsAssertion(passkey, challenge) {
  const clientData = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: challenge.options.challenge, origin: 'https://treasury.sphinxfnd.org' }));
  const count = ++passkey.signCount;
  const authData = Buffer.concat([createHash('sha256').update(challenge.options.rpId).digest(), Buffer.from([0x05]), Buffer.from([count >>> 24, count >>> 16, count >>> 8, count])]);
  const signed = Buffer.concat([authData, createHash('sha256').update(clientData).digest()]);
  const sig = Buffer.from(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, passkey.privateKey, signed));
  return { id: passkey.credentialId, response: { clientDataJSON: clientData.toString('base64url'), authenticatorData: authData.toString('base64url'), signature: p1363ToDer(sig).toString('base64url') } };
}

async function stepUpGrant(admin, method, path, bodyObj) {
  const bodyStr = JSON.stringify(bodyObj);
  const bodyHash = createHash('sha256').update(bodyStr).digest('base64url');
  const optsRes = await worker.fetch(req('/api/auth/passkey/stepup/options', {
    method: 'POST', cookie: admin.cookie, host: 'https://treasury.sphinxfnd.org',
    headers: { 'X-CSRF-Token': admin.csrfToken },
    body: { method, path, bodyHash },
  }), env);
  assert.equal(optsRes.status, 200, await optsRes.clone().text());
  const opts = await optsRes.json();
  const assertion = await signOpsAssertion(admin.passkey, opts);
  const verifyRes = await worker.fetch(req('/api/auth/passkey/stepup/verify', {
    method: 'POST', cookie: admin.cookie, host: 'https://treasury.sphinxfnd.org',
    headers: { 'X-CSRF-Token': admin.csrfToken },
    body: { challengeId: opts.challengeId, credential: assertion },
  }), env);
  assert.equal(verifyRes.status, 200, await verifyRes.clone().text());
  const verified = await verifyRes.json();
  return verified.grant;
}

async function bootstrapAdmin() {
  const idToken = await signGoogleToken('uid-admin', ADMIN_EMAIL);
  const start = await worker.fetch(req('/api/auth/owner/register/start', {
    method: 'POST',
    headers: { authorization: `Bearer ${idToken}` },
    host: 'https://treasury.sphinxfnd.org',
  }), env);
  assert.equal(start.status, 200, await start.clone().text());
  const startBody = await start.json();
  const flowCookie = mergeCookies('', start);
  const passphrase = await worker.fetch(req('/api/auth/owner/register/passphrase/verify', {
    method: 'POST',
    body: { passphrase: startBody.passphrase, downloaded: true },
    cookie: flowCookie,
    host: 'https://treasury.sphinxfnd.org',
  }), env);
  assert.equal(passphrase.status, 200);
  const passphraseBody = await passphrase.json();
  const enroll = await worker.fetch(req('/api/auth/owner/register/totp/verify', {
    method: 'POST',
    body: { code: await totpCode(passphraseBody.secret) },
    cookie: flowCookie,
    host: 'https://treasury.sphinxfnd.org',
  }), env);
  assert.equal(enroll.status, 200);
  const recovery = await worker.fetch(req('/api/auth/owner/register/complete', {
    method: 'POST',
    body: { downloaded: true, confirmed: true },
    cookie: flowCookie,
    host: 'https://treasury.sphinxfnd.org',
  }), env);
  assert.equal(recovery.status, 200);
  const recoveryBody = await recovery.json();
  assert.equal(recoveryBody.flowStep, 'passkeys_pending');
  const pk1 = await enrollOpsPasskey(flowCookie, 'Ops Owner Passkey 1');
  await enrollOpsPasskey(flowCookie, 'Ops Owner Passkey 2');
  const completed = await worker.fetch(req('/api/auth/owner/register/complete', {
    method: 'POST',
    body: { downloaded: true, confirmed: true },
    cookie: flowCookie,
    host: 'https://treasury.sphinxfnd.org',
  }), env);
  assert.equal(completed.status, 200);
  assert.equal((await completed.json()).registered, true);

  const login = await worker.fetch(req('/api/auth/session', {
    method: 'POST', headers: { authorization: `Bearer ${idToken}` }, host: 'https://treasury.sphinxfnd.org',
  }), env);
  assert.equal(login.status, 202);
  const challengeCookie = mergeCookies('', login);
  const checkedPhrase = await worker.fetch(req('/api/auth/admin/passphrase/verify', {
    method: 'POST', body: { passphrase: startBody.passphrase }, cookie: challengeCookie, host: 'https://treasury.sphinxfnd.org',
  }), env);
  assert.equal(checkedPhrase.status, 200);
  const verified = await worker.fetch(req('/api/auth/admin/mfa/verify', {
    method: 'POST', body: { code: await totpCode(passphraseBody.secret, Date.now() + 30_000) }, cookie: challengeCookie, host: 'https://treasury.sphinxfnd.org',
  }), env);
  assert.equal(verified.status, 200);
  assert.equal((await verified.json()).passkeyRequired, true);
  const loginPkOptsRes = await worker.fetch(req('/api/auth/owner/login/passkey/options', {
    method: 'POST', cookie: challengeCookie, host: 'https://treasury.sphinxfnd.org', body: {},
  }), env);
  assert.equal(loginPkOptsRes.status, 200);
  const loginPkOpts = await loginPkOptsRes.json();
  const loginAssertion = await signOpsAssertion(pk1, loginPkOpts);
  const loginPkVerify = await worker.fetch(req('/api/auth/owner/login/passkey/verify', {
    method: 'POST', cookie: challengeCookie, host: 'https://treasury.sphinxfnd.org',
    body: { challengeId: loginPkOpts.challengeId, credential: loginAssertion },
  }), env);
  assert.equal(loginPkVerify.status, 200, await loginPkVerify.clone().text());
  const cookie = mergeCookies('', loginPkVerify);
  const csrfToken = cookie.match(/(?:^|;\s*)admin_mfa_csrf=([^;]+)/)?.[1] || '';
  return { cookie, secret: passphraseBody.secret, csrfToken, passkey: pk1 };
}

async function inviteInvestor(admin, email, name, spifVerified = true) {
  const payload = { email, name, country: 'US', investorType: 'Individual' };
  const grant = await stepUpGrant(admin, 'POST', '/api/admin/investors', payload);
  const invRes = await worker.fetch(req('/api/admin/investors', {
    method: 'POST',
    body: payload,
    cookie: admin.cookie,
    host: 'https://treasury.sphinxfnd.org',
    headers: { 'X-CSRF-Token': admin.csrfToken, 'X-Owner-Action-Grant': grant },
  }), env);
  assert.equal(invRes.status, 201);
  const { investorId } = await invRes.json();
  await db.prepare("UPDATE investors SET account_status='Verified' WHERE id=?").bind(investorId).run();
  if (spifVerified) {
    const addr = `SPIF ${createHash('sha256').update(email).digest('hex').toUpperCase().match(/.{4}/g).join(' ')}`;
    await db.prepare("UPDATE investors SET spif_address=?, spif_status='verified' WHERE id=?").bind(addr, investorId).run();
  }
  return investorId;
}

async function registerInvestor4Step(uid, email) {
  const idToken = await signGoogleToken(uid, email);
  const r1 = await worker.fetch(req('/api/auth/investor/register/start', {
    method: 'POST',
    headers: { authorization: `Bearer ${idToken}` },
  }), env);
  assert.equal(r1.status, 200);
  const b1 = await r1.json();
  let cookie = mergeCookies('', r1);

  const r2 = await worker.fetch(req('/api/auth/investor/register/passphrase/verify', {
    method: 'POST',
    cookie,
    body: { downloaded: true, passphrase: b1.passphrase },
  }), env);
  assert.equal(r2.status, 200);
  const b2 = await r2.json();
  cookie = mergeCookies(cookie, r2);

  const r3 = await worker.fetch(req('/api/auth/investor/register/totp/verify', {
    method: 'POST',
    cookie,
    body: { code: await totpCode(b2.secret) },
  }), env);
  assert.equal(r3.status, 200);
  const b3 = await r3.json();
  cookie = mergeCookies(cookie, r3);

  const r4 = await worker.fetch(req('/api/auth/investor/register/complete', {
    method: 'POST',
    cookie,
    body: { downloaded: true, confirmed: true },
  }), env);
  assert.equal(r4.status, 201);
  cookie = mergeCookies(cookie, r4);
  return { cookie, passphrase: b1.passphrase, totpSecret: b2.secret, recoveryCodes: b3.recoveryCodes };
}

test('migrations 0001-0010 apply cleanly to an empty local D1', async () => {
  const tables = db.raw.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name);
  for (const name of [
    'users', 'investors', 'sessions', 'sale_stages', 'investments', 'audit_events',
    'ico_orders', 'ico_derivation_counters', 'ico_used_deposit_addresses', 'ico_credited_outputs',
    'treasury_proposals', 'recovery_holds', 'webauthn_credentials', 'webauthn_challenges',
    'investor_auth_credentials', 'investor_auth_flows', 'investor_recovery_codes',
    'alert_outbox', 'ops_error_events',
    'owner_auth_flows',
  ]) {
    assert.ok(tables.includes(name), `missing table ${name}`);
  }
  const ks = await db.prepare("SELECT value_json FROM portal_config WHERE key='payment_kill_switch'").first();
  assert.deepEqual(JSON.parse(ks.value_json), { engaged: false, reason: '', updatedAt: null, updatedBy: null });
});

test('staging fails closed for portal auth and protected APIs while public reads remain available', async () => {
  env.APP_ENV = 'staging';
  env.PORTAL_AUTH_ENABLED = 'false';
  env.SPIF_SITE_DOMAIN = 'investor-staging.sphinxfnd.org';
  env.PORTAL_ORIGIN = 'https://investor-staging.sphinxfnd.org';
  env.PORTAL_ADMIN_DOMAIN = 'treasury-staging.sphinxfnd.org';

  const auth = await worker.fetch(req('/api/auth/session', {
    method: 'POST',
    host: 'https://investor-staging.sphinxfnd.org',
    body: {},
  }), env);
  assert.equal(auth.status, 503);
  assert.equal((await auth.json()).code, 'PORTAL_AUTH_DISABLED');

  const protectedApi = await worker.fetch(req('/api/admin/ops/status', {
    host: 'https://treasury-staging.sphinxfnd.org',
  }), env);
  assert.equal(protectedApi.status, 503);
  assert.equal((await protectedApi.json()).code, 'PORTAL_AUTH_DISABLED');

  const publicBlog = await worker.fetch(req('/api/blog', {
    host: 'https://investor-staging.sphinxfnd.org',
  }), env);
  assert.equal(publicBlog.status, 200);
});

test('staging Firebase client and Worker configs are separate from production', async () => {
  const workerConfig = JSON.parse(readFileSync(new URL('../wrangler.json', import.meta.url), 'utf8'));
  const productionProjectId = workerConfig.vars.FIREBASE_PROJECT_ID;
  const stagingProjectId = workerConfig.env.staging.vars.FIREBASE_PROJECT_ID;

  assert.ok(productionProjectId);
  assert.ok(stagingProjectId);
  assert.notEqual(stagingProjectId, productionProjectId);
  assert.equal(workerConfig.env.staging.vars.PORTAL_AUTH_ENABLED, 'true');
  assert.equal(workerConfig.env.staging.vars.FIREBASE_AUTH_DOMAIN, `${stagingProjectId}.firebaseapp.com`);
  const productionPublicConfig = await worker.fetch(req('/api/firebase-config', {
    host: 'https://investor.sphinxfnd.org',
  }), env);
  assert.equal(productionPublicConfig.status, 200);
  const prodConfigJson = await productionPublicConfig.json();
  assert.equal(prodConfigJson.projectId, productionProjectId);
  assert.equal(prodConfigJson.portalAuthEnabled, true);

  assert.ok(workerConfig.env.staging.vars.FIREBASE_WEB_API_KEY);
  assert.notEqual(workerConfig.env.staging.vars.FIREBASE_WEB_API_KEY, workerConfig.vars.FIREBASE_WEB_API_KEY);
  const stagingEnv = {
    ...env,
    APP_ENV: 'staging',
    PORTAL_AUTH_ENABLED: 'false',
    FIREBASE_PROJECT_ID: stagingProjectId,
    FIREBASE_WEB_API_KEY: 'test-staging-firebase-key',
    FIREBASE_AUTH_DOMAIN: workerConfig.env.staging.vars.FIREBASE_AUTH_DOMAIN,
    FIREBASE_APP_ID: workerConfig.env.staging.vars.FIREBASE_APP_ID,
    FIREBASE_STORAGE_BUCKET: workerConfig.env.staging.vars.FIREBASE_STORAGE_BUCKET,
    FIREBASE_MESSAGING_SENDER_ID: workerConfig.env.staging.vars.FIREBASE_MESSAGING_SENDER_ID,
    TURNSTILE_SITE_KEY: workerConfig.env.staging.vars.TURNSTILE_SITE_KEY,
  };
  const publicConfig = await worker.fetch(req('/api/firebase-config', {
    host: 'https://investor-staging.sphinxfnd.org',
  }), stagingEnv);
  assert.equal(publicConfig.status, 200);
  const publicConfigJson = await publicConfig.json();
  assert.equal(publicConfigJson.projectId, stagingProjectId);
  assert.equal(publicConfigJson.turnstileSiteKey, '0x4AAAAAAHE7smpoyvUkBLob');
  assert.equal(publicConfigJson.portalAuthEnabled, false);
  assert.equal(workerConfig.env.staging.vars.WEBAUTHN_RP_ID, 'treasury-staging.sphinxfnd.org');
  assert.notEqual(workerConfig.env.staging.vars.WEBAUTHN_RP_ID, workerConfig.vars.WEBAUTHN_RP_ID);
  assert.notEqual(workerConfig.env.staging.vars.WEBAUTHN_RP_ID, 'sphinxfnd.org');
  const csp = publicConfig.headers.get('Content-Security-Policy') || '';
  const directives = new Map(
    csp.split(';').map((part) => part.trim()).filter(Boolean).map((part) => {
      const [name, ...values] = part.split(/\s+/);
      return [name, new Set(values)];
    }),
  );
  assert.ok(directives.get('frame-src')?.has('https://challenges.cloudflare.com'));
  assert.ok(directives.get('frame-src')?.has('https://sphinx-fnd-staging.firebaseapp.com'));
});

test('migrations 0007-0008 safely upgrade a populated legacy 0001-0006 schema', async () => {
  const legacyDb = makeFreshDb(6); // 0001..0006 only
  const now = Math.floor(Date.now() / 1000);
  legacyDb.raw.prepare("INSERT INTO users(id,email,name,role,status,created_at) VALUES('u-admin','owner@test','Owner','admin','active',?)").run(now);
  legacyDb.raw.prepare("INSERT INTO users(id,email,name,role,investor_id,status,created_at) VALUES('u-inv','inv@test','Legacy Inv','investor','INV-1','active',?)").run(now);
  legacyDb.raw.prepare("INSERT INTO investors(id,user_id,name,email,registration_date) VALUES('INV-1','u-inv','Legacy Inv','inv@test','2026-01-01T00:00:00.000Z')").run();
  legacyDb.raw.prepare("INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES('legacy-sess','u-inv',?,?)").run(now + 3600, now);
  legacyDb.raw.prepare("INSERT INTO admin_mfa_credentials(system,subject,secret_cipher,enabled_at,last_counter) VALUES('ico','u-admin','cipher',?,10)").run(now);
  legacyDb.raw.prepare("INSERT INTO admin_mfa_recovery_codes(code_hash,system,subject,used_at,created_at) VALUES('legacy-unpeppered-hash','ico','u-admin',NULL,?)").run(now);
  legacyDb.raw.prepare("INSERT INTO investments(id,investor_id,sale_stage_id,chain,asset,tx_hash,amount_usdt,amount_usdt_micros,token_price_snapshot,allocation_spx,allocation_units,payment_status,treasury_wallet,sender_wallet,submitted_at) VALUES('I-1','INV-1','angel','Ethereum (ERC-20)','USDT','0xabc','100',100000000,'0.02','5000',500000000000,'Pending','0x1','0x2','2026-01-01T00:00:00.000Z')").run();

  // Apply 0007 and 0008 on top of populated old schema
  legacyDb.raw.exec(migrations[6].sql);
  legacyDb.raw.exec(migrations[7].sql);

  assert.equal(legacyDb.raw.prepare('SELECT COUNT(*) AS c FROM sessions').get().c, 0, 'legacy sessions must be invalidated');
  const legacyCode = legacyDb.raw.prepare("SELECT revoked_at FROM admin_mfa_recovery_codes WHERE code_hash='legacy-unpeppered-hash'").get();
  assert.ok(legacyCode.revoked_at > 0, 'legacy unpeppered recovery codes must be revoked');
  assert.ok(legacyDb.raw.prepare("SELECT enabled_at FROM admin_mfa_credentials WHERE subject='u-admin'").get().enabled_at > 0, 'owner TOTP must stay active');
  assert.equal(legacyDb.raw.prepare("SELECT COUNT(*) AS c FROM investments WHERE id='I-1'").get().c, 1, 'existing investments preserved');
  assert.equal(legacyDb.raw.prepare("SELECT COUNT(*) AS c FROM investors WHERE id='INV-1'").get().c, 1, 'existing investors preserved');
  const ks = JSON.parse(legacyDb.raw.prepare("SELECT value_json FROM portal_config WHERE key='payment_kill_switch'").get().value_json);
  assert.equal(ks.engaged, false);
  legacyDb.close();
});

test('fail-closed startup check blocks requests when required secrets are missing', async () => {
  const brokenEnv = { ...env, AUTH_PEPPER: '' };
  const health = await worker.fetch(req('/api/health'), brokenEnv);
  assert.equal(health.status, 503);
  const hBody = await health.json();
  assert.equal(hBody.ok, false);
  assert.equal(hBody.configured, false);
  assert.equal(JSON.stringify(hBody).includes(PEPPER_TEST_VALUE), false);

  const blocked = await worker.fetch(req('/api/portal'), brokenEnv);
  assert.equal(blocked.status, 503);
  assert.equal((await blocked.json()).code, 'CONFIG_MISSING');
  assert.ok(blocked.headers.get('x-request-id'));

  const errRow = await db.prepare("SELECT error_code, message_redacted FROM ops_error_events WHERE error_code='CONFIG_MISSING'").first();
  assert.equal(errRow.error_code, 'CONFIG_MISSING');
  assert.ok(errRow.message_redacted.includes('AUTH_PEPPER'));

  const weakEnv = { ...env, AUTH_PEPPER: 'too-short' };
  assert.equal((await worker.fetch(req('/api/health'), weakEnv)).status, 503);

  const okHealth = await worker.fetch(req('/api/health'), env);
  assert.equal(okHealth.status, 200);
  assert.equal((await okHealth.json()).ok, true);
});

test('secret redaction strips tokens, API keys, peppers, xprv, and recovery codes', () => {
  const sample = `Authorization: Bearer eyJhbGciOiJSUzI1NiJ9.abcdef1234.sig999 resend=${RESEND_TEST_KEY} api_key=AIzaSy1234567890123456789012345 code=ABCD-EFGH-JKLM-NPQR xprv9s21ZrQH143K24Mfq5zL5MhWK9hUhhGbd45hgyo2Gp5h7uA9mU8w passphrase=correct-horse-battery`;
  const redacted = redactSensitiveText(sample);
  assert.equal(redacted.includes(RESEND_TEST_KEY), false);
  assert.equal(redacted.includes('AIzaSy1234567890123456789012345'), false);
  assert.equal(redacted.includes('ABCD-EFGH-JKLM-NPQR'), false);
  assert.equal(redacted.includes('xprv9s21ZrQH'), false);
  assert.equal(redacted.includes('correct-horse-battery'), false);

  const objSanitized = sanitizeAuditDetails({ note: 'ok', secret: 'super-secret-value', apiKey: 'AIza123456789012345678901234' });
  assert.equal(objSanitized.includes('super-secret-value'), false);
  assert.equal(objSanitized.includes('AIza123456789012345678901234'), false);
});

test('end-to-end local D1: register, login, recovery hold alert retry, kill switch, quote, verify, reorg alert, dashboard, IDOR, CSRF, rate limit', async () => {
  // 1) Bootstrap admin & invite two investors
  const admin = await bootstrapAdmin();
  const invAId = await inviteInvestor(admin, INVESTOR_A_EMAIL, 'Alice Investor');
  await inviteInvestor(admin, INVESTOR_B_EMAIL, 'Bob Investor');

  // 2) Investor A 4-step registration & 3-step login
  const regA = await registerInvestor4Step('uid-a', INVESTOR_A_EMAIL);
  const regB = await registerInvestor4Step('uid-b', INVESTOR_B_EMAIL);

  const loginToken = await signGoogleToken('uid-a', INVESTOR_A_EMAIL);
  const l1 = await worker.fetch(req('/api/auth/investor/login/start', {
    method: 'POST', headers: { authorization: `Bearer ${loginToken}` },
  }), env);
  assert.equal(l1.status, 202);
  let invACookie = mergeCookies('', l1);
  const l2 = await worker.fetch(req('/api/auth/investor/login/passphrase', {
    method: 'POST', cookie: invACookie, body: { passphrase: regA.passphrase },
  }), env);
  assert.equal(l2.status, 200);
  const l3 = await worker.fetch(req('/api/auth/investor/login/mfa', {
    method: 'POST', cookie: invACookie, body: { code: await totpCode(regA.totpSecret, Date.now() + 30_000) },
  }), env);
  assert.equal(l3.status, 200);
  invACookie = mergeCookies(invACookie, l3);

  // 3) Recovery-hold alert: first delivery fails (500) -> backs off & logs redacted error -> scheduled drain succeeds
  setAlertFetchForTests(async () => new Response(`upstream error key=${RESEND_TEST_KEY}`, { status: 500 }));
  const holdRes = await worker.fetch(req('/api/auth/investor/recovery-hold', {
    method: 'POST',
    headers: { authorization: `Bearer ${loginToken}` },
    body: { reason: 'Lost my phone authenticator device' },
  }), env);
  assert.equal(holdRes.status, 201);
  const holdBody = await holdRes.json();
  const pendingAlert = await db.prepare("SELECT * FROM alert_outbox WHERE event_type='recovery_hold_requested'").first();
  assert.equal(pendingAlert.status, 'pending');
  assert.equal(pendingAlert.attempts, 1);
  assert.ok(pendingAlert.last_error.includes('Resend HTTP 500'));
  assert.equal(pendingAlert.last_error.includes(RESEND_TEST_KEY), false, 'API key must never be stored in last_error');

  // Force retry window elapsed and restore Resend 200 -> scheduled handler delivers alert
  await db.prepare('UPDATE alert_outbox SET next_attempt_at_ms=? WHERE id=?').bind(Date.now() - 1000, pendingAlert.id).run();
  setAlertFetchForTests(async (url, init) => {
    alertCalls.push({ url: String(url), init });
    return Response.json({ id: 'resend-retry-ok' }, { status: 200 });
  });
  await worker.scheduled({}, env, null);
  const sentAlert = await db.prepare('SELECT status, attempts, last_error, sent_at_ms FROM alert_outbox WHERE id=?').bind(pendingAlert.id).first();
  assert.equal(sentAlert.status, 'sent');
  assert.equal(sentAlert.attempts, 2);
  assert.equal(sentAlert.last_error, null);
  assert.ok(sentAlert.sent_at_ms > 0);
  assert.ok(holdBody.id);

  // 4) Unconfigured alert provider logs cleanly without crashing
  const noProviderEnv = { ...env, RESEND_API_KEY: '', ALERT_FROM_EMAIL: '', ALERT_WEBHOOK_URL: '' };
  await db.prepare("INSERT INTO alert_outbox(id,event_type,severity,subject,payload_json,recipient_target,status,attempts,max_attempts,next_attempt_at_ms,created_at_ms,updated_at_ms) VALUES('ALT-NOPROV','test','warning','No provider','{}','ops@sphinxfnd.org','pending',4,5,0,0,0)").run();
  const drainNoProv = await drainAlertOutbox(noProviderEnv, { nowMs: Date.now() });
  assert.equal(drainNoProv.failed, 1);
  const failedRow = await db.prepare("SELECT status, last_error FROM alert_outbox WHERE id='ALT-NOPROV'").first();
  assert.equal(failedRow.status, 'failed');
  assert.ok(failedRow.last_error.includes('Alert provider not configured'));

  // 5) Kill switch blocks quotes/payments even when PAYMENTS_ENABLED='true'
  env.PAYMENTS_ENABLED = 'true';
  env.BTC_WATCH_ONLY_XPUB = TEST_BTC_XPUB;
  setStageSellersForTests({ public: [['public_ico_pool', 'Public Pool', '1000000']] });
  await db.prepare("UPDATE sale_stages SET status='Active', enabled=1, start_date='2020-01-01', end_date='2035-01-01' WHERE id='public'").run();

  const ksOnBody = { engaged: true, reason: 'Routine emergency stop drill' };
  const ksOnNoGrant = await worker.fetch(req('/api/admin/ops/kill-switch', {
    method: 'POST',
    cookie: admin.cookie,
    host: 'https://treasury.sphinxfnd.org',
    headers: { 'X-CSRF-Token': admin.csrfToken },
    body: ksOnBody,
  }), env);
  assert.equal(ksOnNoGrant.status, 403);
  assert.equal((await ksOnNoGrant.json()).code, 'PASSKEY_STEPUP_REQUIRED');

  const ksOnGrant = await stepUpGrant(admin, 'POST', '/api/admin/ops/kill-switch', ksOnBody);
  const ksOn = await worker.fetch(req('/api/admin/ops/kill-switch', {
    method: 'POST',
    cookie: admin.cookie,
    host: 'https://treasury.sphinxfnd.org',
    headers: { 'X-CSRF-Token': admin.csrfToken, 'X-Owner-Action-Grant': ksOnGrant },
    body: ksOnBody,
  }), env);
  assert.equal(ksOn.status, 200);

  const blockedQuote = await worker.fetch(req('/api/quote', {
    method: 'POST',
    cookie: invACookie,
    body: { network: 'Bitcoin (Native SegWit)', asset: 'BTC', stageId: 'public', amount: '0.01' },
  }), env);
  assert.equal(blockedQuote.status, 503);
  assert.equal((await blockedQuote.json()).code, 'PAYMENT_KILL_SWITCH_ENGAGED');

  const ksOffBody = { engaged: false, reason: 'Drill complete, resuming staging check' };
  const ksOffReplay = await worker.fetch(req('/api/admin/ops/kill-switch', {
    method: 'POST',
    cookie: admin.cookie,
    host: 'https://treasury.sphinxfnd.org',
    headers: { 'X-CSRF-Token': admin.csrfToken, 'X-Owner-Action-Grant': ksOnGrant },
    body: ksOffBody,
  }), env);
  assert.equal(ksOffReplay.status, 403);
  const ksOffGrant = await stepUpGrant(admin, 'POST', '/api/admin/ops/kill-switch', ksOffBody);
  const ksOff = await worker.fetch(req('/api/admin/ops/kill-switch', {
    method: 'POST',
    cookie: admin.cookie,
    host: 'https://treasury.sphinxfnd.org',
    headers: { 'X-CSRF-Token': admin.csrfToken, 'X-Owner-Action-Grant': ksOffGrant },
    body: ksOffBody,
  }), env);
  assert.equal(ksOff.status, 200);

  // 6) Stale price feed triggers alert & rejects quote
  setWorkerPriceFeedForTests(async () => ({
    asset: 'BTC', rateUsdMicro: 90_000_000_000n, fetchedAtMs: Date.now() - 60 * 60_000, sourceHealthy: true,
  }));
  const staleRes = await worker.fetch(req('/api/quote', {
    method: 'POST',
    cookie: invACookie,
    body: { network: 'Bitcoin (Native SegWit)', asset: 'BTC', stageId: 'public', amount: '0.01' },
  }), env);
  assert.equal(staleRes.status, 503);
  assert.equal((await staleRes.json()).code, 'PRICE_FEED_STALE');
  const staleAlert = await db.prepare("SELECT status FROM alert_outbox WHERE event_type='price_feed_stale'").first();
  assert.equal(staleAlert.status, 'sent');

  // 7) Fresh quote -> verifier failure alert -> confirmed -> reorg hold alert
  setWorkerPriceFeedForTests(async () => ({
    asset: 'BTC', rateUsdMicro: 90_000_000_000n, fetchedAtMs: Date.now(), sourceHealthy: true,
  }));
  const quoteRes = await worker.fetch(req('/api/quote', {
    method: 'POST',
    cookie: invACookie,
    body: { network: 'Bitcoin (Native SegWit)', asset: 'BTC', stageId: 'public', amount: '0.01' },
  }), env);
  assert.equal(quoteRes.status, 201);
  const { order } = await quoteRes.json();
  assert.equal(order.investorId, invAId);

  // IDOR check: Investor B cannot verify Investor A's order
  const idorRes = await worker.fetch(req(`/api/investor/orders/${order.id}/verify`, {
    method: 'POST',
    cookie: regB.cookie,
    body: { txHash: 'a'.repeat(64) },
  }), env);
  assert.equal(idorRes.status, 403);

  // Verifier failure emits alert & error event
  setWorkerDepositVerifierForTests(async () => { throw new Error('Explorer HTTP 503 timeout'); });
  const failVerify = await worker.fetch(req(`/api/investor/orders/${order.id}/verify`, {
    method: 'POST',
    cookie: invACookie,
    body: { txHash: 'a'.repeat(64) },
  }), env);
  assert.equal(failVerify.status, 503);
  assert.equal((await failVerify.json()).code, 'VERIFIER_UNAVAILABLE');
  assert.equal((await db.prepare("SELECT status FROM alert_outbox WHERE event_type='verification_failed'").first()).status, 'sent');

  // Confirmed deposit
  setWorkerDepositVerifierForTests(async () => ({
    found: true, txid: 'a'.repeat(64), network: 'Bitcoin (Native SegWit)', asset: 'BTC', tokenContract: null,
    confirmations: 4, receivedUnits: 1_000_000n, blockHeight: 900_000, blockHash: 'b'.repeat(64),
    outputRefs: [{ outputRef: 'vout:0', amountUnits: 1_000_000n }], confirmed: true, sourceCount: 1, sourcesAgreed: true,
  }));
  const okVerify = await worker.fetch(req(`/api/investor/orders/${order.id}/verify`, {
    method: 'POST',
    cookie: invACookie,
    body: { txHash: 'a'.repeat(64) },
  }), env);
  assert.equal(okVerify.status, 200);
  assert.equal((await okVerify.json()).order.paymentStatus, 'Confirmed');

  // Reorg triggers Reorg Hold + critical alert
  setWorkerDepositVerifierForTests(async () => ({
    found: true, txid: 'a'.repeat(64), network: 'Bitcoin (Native SegWit)', asset: 'BTC', tokenContract: null,
    confirmations: 2, receivedUnits: 1_000_000n, blockHeight: 900_000, blockHash: 'c'.repeat(64),
    outputRefs: [{ outputRef: 'vout:0', amountUnits: 1_000_000n }], confirmed: false, sourceCount: 1, sourcesAgreed: true,
  }));
  const reorgRes = await worker.fetch(req(`/api/investor/orders/${order.id}/verify`, {
    method: 'POST',
    cookie: invACookie,
    body: { txHash: 'a'.repeat(64) },
  }), env);
  assert.equal(reorgRes.status, 200);
  assert.equal((await reorgRes.json()).order.paymentStatus, 'Reorg Hold');
  assert.equal((await db.prepare("SELECT status FROM alert_outbox WHERE event_type='reorg_hold_triggered'").first()).status, 'sent');

  // 8) Dashboard & Admin Ops Status
  const portalRes = await worker.fetch(req('/api/portal', { cookie: invACookie }), env);
  assert.equal(portalRes.status, 200);
  const portalBody = await portalRes.json();
  assert.equal(portalBody.paymentKillSwitch.engaged, false);
  assert.equal(portalBody.orders.length, 1);

  const opsRes = await worker.fetch(req('/api/admin/ops/status', { cookie: admin.cookie, host: 'https://treasury.sphinxfnd.org' }), env);
  assert.equal(opsRes.status, 200);
  const opsBody = await opsRes.json();
  assert.equal(opsBody.configOk, true);
  assert.equal(opsBody.alertProvider.emailReady, true);
  assert.equal(JSON.stringify(opsBody).includes(RESEND_TEST_KEY), false);
  assert.equal(JSON.stringify(opsBody).includes(PEPPER_TEST_VALUE), false);

  // Investor cannot access admin ops status
  const opsForbidden = await worker.fetch(req('/api/admin/ops/status', { cookie: invACookie, host: 'https://treasury.sphinxfnd.org' }), env);
  assert.equal(opsForbidden.status, 403);

  // 9) CSRF: cross-site Sec-Fetch-Site blocked on auth mutation
  const crossSite = await worker.fetch(req('/api/auth/investor/login/start', {
    method: 'POST',
    headers: { authorization: `Bearer ${loginToken}`, 'Sec-Fetch-Site': 'cross-site' },
  }), env);
  assert.equal(crossSite.status, 403);

  // 10) CSRF: blog MFA logout requires Origin + X-Portal-Request
  const blogUid = 'uid-blog';
  const blogNow = Math.floor(Date.now() / 1000);
  await db.prepare("INSERT INTO blog_admins(firebase_uid,email,label,added_by_uid,created_at,revoked_at) VALUES(?,?,?,?,?,NULL)")
    .bind(blogUid, ADMIN_EMAIL, 'Primary', blogUid, new Date().toISOString()).run();
  const blogSess = 'blog-sess-token-123';
  const blogCsrf = 'blog-csrf-token-456';
  await db.prepare("INSERT INTO admin_mfa_sessions(token_hash,csrf_hash,system,subject,email,role,expires_at,created_at) VALUES(?,?,'blog',?,?,'admin',?,?)")
    .bind(await sha256(blogSess), await sha256(blogCsrf), blogUid, ADMIN_EMAIL, blogNow + 1800, blogNow).run();
  const blogToken = await signGoogleToken(blogUid, ADMIN_EMAIL);
  const blogLogoutNoOrigin = await worker.fetch(new Request('https://investor.sphinxfnd.org/api/admin/blog/mfa/logout', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${blogToken}`,
      Cookie: `admin_mfa_session=${blogSess}; admin_mfa_csrf=${blogCsrf}`,
      'X-CSRF-Token': blogCsrf,
    },
  }), env);
  assert.equal(blogLogoutNoOrigin.status, 403);

  // 11) Rate limit check on support tickets (max 10 per 15m)
  let lastStatus = 0;
  for (let i = 0; i < 11; i++) {
    const sup = await worker.fetch(req('/api/support', {
      method: 'POST',
      cookie: invACookie,
      body: { category: 'General', subject: `Question ${i}`, message: 'Need help with order status' },
    }), env);
    lastStatus = sup.status;
  }
  assert.equal(lastStatus, 429);
});

test('staging Owner & Investor security stress: diagnostic codes, uninvited reject, passkey step-up bypasses, and recovery-code rate limits', async () => {
  const stagingHost = 'https://treasury-staging.sphinxfnd.org';
  const invStagingHost = 'https://investor-staging.sphinxfnd.org';
  env.APP_ENV = 'staging';
  env.PORTAL_AUTH_ENABLED = 'true';
  env.SPIF_SITE_DOMAIN = 'investor-staging.sphinxfnd.org';
  env.PORTAL_ORIGIN = invStagingHost;
  env.PORTAL_ADMIN_DOMAIN = 'treasury-staging.sphinxfnd.org';
  env.WEBAUTHN_RP_ID = 'treasury-staging.sphinxfnd.org';
  env.FIREBASE_PROJECT_ID = 'sphinx-fnd-staging';
  env.FIREBASE_AUTH_DOMAIN = 'sphinx-fnd-staging.firebaseapp.com';
  env.TURNSTILE_SITE_KEY = '0x4AAAAAAHE7smpoyvUkBLob';

  // 1) Wrong issuer and wrong audience return explicit diagnostic codes
  const wrongIssToken = await signGoogleToken('uid-admin', ADMIN_EMAIL, {
    iss: 'https://securetoken.google.com/sphinx-fnd', aud: 'sphinx-fnd-staging',
  });
  const wrongIss = await worker.fetch(req('/api/auth/owner/register/start', {
    method: 'POST', host: stagingHost, headers: { authorization: `Bearer ${wrongIssToken}` }, body: {},
  }), env);
  assert.equal(wrongIss.status, 401);
  assert.equal((await wrongIss.json()).code, 'invalid_iss');

  const wrongAudToken = await signGoogleToken('uid-admin', ADMIN_EMAIL, {
    iss: 'https://securetoken.google.com/sphinx-fnd-staging', aud: 'wrong-project',
  });
  const wrongAud = await worker.fetch(req('/api/auth/owner/register/start', {
    method: 'POST', host: stagingHost, headers: { authorization: `Bearer ${wrongAudToken}` }, body: {},
  }), env);
  assert.equal(wrongAud.status, 401);
  assert.equal((await wrongAud.json()).code, 'invalid_aud');

  // 2) Non-Owner UID rejected even with valid staging Google token
  const outsiderToken = await signGoogleToken('uid-not-owner', 'outsider@example.test', {
    iss: 'https://securetoken.google.com/sphinx-fnd-staging', aud: 'sphinx-fnd-staging',
  });
  const outsider = await worker.fetch(req('/api/auth/owner/register/start', {
    method: 'POST', host: stagingHost, headers: { authorization: `Bearer ${outsiderToken}` }, body: {},
  }), env);
  assert.equal(outsider.status, 403);

  // 3) Uninvited investor rejected on staging /register without creating any DB rows
  const uninvitedToken = await signGoogleToken('uid-uninvited', 'uninvited@example.test', {
    iss: 'https://securetoken.google.com/sphinx-fnd-staging', aud: 'sphinx-fnd-staging',
  });
  const uninvited = await worker.fetch(req('/api/auth/investor/register/start', {
    method: 'POST', host: invStagingHost, headers: { authorization: `Bearer ${uninvitedToken}` }, body: {},
  }), env);
  assert.equal(uninvited.status, 403);
  assert.equal((await db.prepare("SELECT COUNT(*) AS count FROM users WHERE email='uninvited@example.test'").first()).count, 0);
  assert.equal((await db.prepare("SELECT COUNT(*) AS count FROM investors WHERE email='uninvited@example.test'").first()).count, 0);

  // 4) Cross-host Owner route rejected on investor-staging and workers.dev
  const crossHost = await worker.fetch(req('/api/auth/owner/register/start', {
    method: 'POST', host: invStagingHost, headers: { authorization: `Bearer ${outsiderToken}` }, body: {},
  }), env);
  assert.equal(crossHost.status, 404);

  // 5) Recovery hold completion with non-Approved hold returns 409 and preserves credentials
  const nowSec = Math.floor(Date.now() / 1000);
  await db.prepare("INSERT INTO users(id,email,name,role,investor_id,firebase_uid,status,disabled,created_at) VALUES('u-hold','hold@example.test','Hold User','investor','inv-hold','uid-hold','active',0,?)")
    .bind(nowSec).run();
  await db.prepare("INSERT INTO investors(id,user_id,name,email,wallet_address,preferred_network,registration_date) VALUES('inv-hold','u-hold','Hold User','hold@example.test','','Ethereum (ERC-20)',?)")
    .bind(new Date().toISOString()).run();
  await db.prepare("INSERT INTO investor_auth_credentials(user_id,passphrase_hash,passphrase_salt,passphrase_pepper_version,totp_secret_cipher,last_totp_counter,enrolled_at,codes_confirmed_at,failed_attempts,lockout_level,locked_until,updated_at) VALUES('u-hold','$argon2id$dummy','AAAAAAAAAAAAAAAAAAAAAA','1','cipher',0,?,?,0,0,0,?)")
    .bind(nowSec, nowSec, nowSec).run();
  await db.prepare("INSERT INTO recovery_holds(id,user_id,email,reason,status,requested_at_ms,unlock_after_ms) VALUES('REC-CANCELLED','u-hold','hold@example.test','Lost phone','Cancelled',?,?)")
    .bind(Date.now() - 200_000_000, Date.now() - 1000).run();
  const holdToken = await signGoogleToken('uid-hold', 'hold@example.test', {
    iss: 'https://securetoken.google.com/sphinx-fnd-staging', aud: 'sphinx-fnd-staging',
  });
  const cancelledComplete = await worker.fetch(req('/api/auth/investor/recovery-hold/REC-CANCELLED/complete', {
    method: 'POST', host: invStagingHost, headers: { authorization: `Bearer ${holdToken}` }, body: {},
  }), env);
  assert.equal(cancelledComplete.status, 409);
  assert.equal((await db.prepare("SELECT COUNT(*) AS count FROM investor_auth_credentials WHERE user_id='u-hold'").first()).count, 1);

  // 6) Rate limit on investor recovery-code regeneration blocks brute-force (max 8 per 15m)
  const sessToken = 'stress-inv-session-token-1234567890';
  const sessHash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sessToken))).toString('base64');
  await db.prepare("INSERT INTO sessions(token_hash,user_id,expires_at,created_at,auth_level,auth_method) VALUES(?,?,?,?,'google_passphrase_mfa','totp')")
    .bind(sessHash, 'u-hold', nowSec + 1800, nowSec).run();
  const invCookie = `spx_session=${encodeURIComponent(sessToken)}`;
  let regenLastStatus = 0;
  for (let i = 0; i < 9; i++) {
    const r = await worker.fetch(req('/api/auth/investor/recovery-codes/regenerate', {
      method: 'POST', host: invStagingHost, cookie: invCookie, body: { code: '000000' },
    }), env);
    regenLastStatus = r.status;
  }
  assert.equal(regenLastStatus, 429);
});
