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

const ADMIN_EMAIL = 'admin@example.test';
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

async function signGoogleToken(uid, email, provider = 'google.com') {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'ops-test-key', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({
    iss: 'https://securetoken.google.com/sphinx-fnd',
    aud: 'sphinx-fnd',
    sub: uid,
    email,
    email_verified: true,
    iat: now,
    auth_time: now,
    exp: now + 3600,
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

function req(path, { method = 'GET', body, cookie = '', headers = {}, host = 'https://spx.sphinxfnd.org' } = {}) {
  const h = new Headers(headers);
  if (cookie) h.set('Cookie', cookie);
  if (method !== 'GET' && !h.has('X-Portal-Request')) h.set('X-Portal-Request', '1');
  if (method !== 'GET' && !h.has('Origin')) h.set('Origin', new URL(host).origin);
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
    SPIF_SITE_DOMAIN: 'spx.sphinxfnd.org',
    PORTAL_ORIGIN: 'https://spx.sphinxfnd.org',
    PORTAL_ADMIN_DOMAIN: 'adm.sphinxfnd.org',
    FIREBASE_PROJECT_ID: 'sphinx-fnd',
    FIREBASE_WEB_API_KEY: 'test-firebase-key',
    BOOTSTRAP_ADMIN_EMAIL: ADMIN_EMAIL,
    BLOG_ADMIN_EMAIL: ADMIN_EMAIL,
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

async function bootstrapAdmin() {
  const token = 'A'.repeat(40);
  const now = Math.floor(Date.now() / 1000);
  await db.prepare("INSERT INTO admin_mfa_setup_tokens(token_hash,system,subject,expires_at,used_at,created_at) VALUES(?,'ico',?,?,NULL,?)")
    .bind(await sha256(token), ADMIN_EMAIL, now + 600, now).run();
  const idToken = await signGoogleToken('uid-admin', ADMIN_EMAIL);
  const start = await worker.fetch(req('/api/auth/bootstrap-admin', {
    method: 'POST',
    body: { setupToken: token },
    headers: { authorization: `Bearer ${idToken}` },
  }), env);
  assert.equal(start.status, 200);
  const startBody = await start.json();
  const cookie1 = mergeCookies('', start);
  const code = await totpCode(startBody.secret);
  const act = await worker.fetch(req('/api/auth/admin/mfa/enroll/activate', {
    method: 'POST',
    body: { code },
    cookie: cookie1,
  }), env);
  assert.equal(act.status, 200);
  const actBody = await act.json();
  return { cookie: mergeCookies(cookie1, act), secret: startBody.secret, csrfToken: actBody.csrfToken };
}

async function inviteInvestor(admin, email, name, spifVerified = true) {
  const invRes = await worker.fetch(req('/api/admin/investors', {
    method: 'POST',
    body: { email, name, country: 'US', investorType: 'Individual' },
    cookie: admin.cookie,
    headers: { 'X-CSRF-Token': admin.csrfToken },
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

test('migrations 0001-0008 apply cleanly to an empty local D1', async () => {
  const tables = db.raw.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name);
  for (const name of [
    'users', 'investors', 'sessions', 'sale_stages', 'investments', 'audit_events',
    'ico_orders', 'ico_derivation_counters', 'ico_used_deposit_addresses', 'ico_credited_outputs',
    'treasury_proposals', 'recovery_holds', 'webauthn_credentials', 'webauthn_challenges',
    'investor_auth_credentials', 'investor_auth_flows', 'investor_recovery_codes',
    'alert_outbox', 'ops_error_events',
  ]) {
    assert.ok(tables.includes(name), `missing table ${name}`);
  }
  const ks = await db.prepare("SELECT value_json FROM portal_config WHERE key='payment_kill_switch'").first();
  assert.deepEqual(JSON.parse(ks.value_json), { engaged: false, reason: '', updatedAt: null, updatedBy: null });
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

  const ksOn = await worker.fetch(req('/api/admin/ops/kill-switch', {
    method: 'POST',
    cookie: admin.cookie,
    headers: { 'X-CSRF-Token': admin.csrfToken },
    body: { engaged: true, reason: 'Routine emergency stop drill' },
  }), env);
  assert.equal(ksOn.status, 200);

  const blockedQuote = await worker.fetch(req('/api/quote', {
    method: 'POST',
    cookie: invACookie,
    body: { network: 'Bitcoin (Native SegWit)', asset: 'BTC', stageId: 'public', amount: '0.01' },
  }), env);
  assert.equal(blockedQuote.status, 503);
  assert.equal((await blockedQuote.json()).code, 'PAYMENT_KILL_SWITCH_ENGAGED');

  const ksOff = await worker.fetch(req('/api/admin/ops/kill-switch', {
    method: 'POST',
    cookie: admin.cookie,
    headers: { 'X-CSRF-Token': admin.csrfToken },
    body: { engaged: false, reason: 'Drill complete, resuming staging check' },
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

  const opsRes = await worker.fetch(req('/api/admin/ops/status', { cookie: admin.cookie }), env);
  assert.equal(opsRes.status, 200);
  const opsBody = await opsRes.json();
  assert.equal(opsBody.configOk, true);
  assert.equal(opsBody.alertProvider.emailReady, true);
  assert.equal(JSON.stringify(opsBody).includes(RESEND_TEST_KEY), false);
  assert.equal(JSON.stringify(opsBody).includes(PEPPER_TEST_VALUE), false);

  // Investor cannot access admin ops status
  const opsForbidden = await worker.fetch(req('/api/admin/ops/status', { cookie: invACookie }), env);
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
  const blogLogoutNoOrigin = await worker.fetch(new Request('https://spx.sphinxfnd.org/api/admin/blog/mfa/logout', {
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
