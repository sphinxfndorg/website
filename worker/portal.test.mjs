import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import worker from './main.js';
import { sha256, totpCode } from './admin-mfa.js';
import { setStageSellersForTests } from './portal-data.js';
import {
  deriveDepositAddressForNetwork,
  normalizeWatchOnlyXpub,
  resolveExpectedTokenContractForNetwork,
  setWorkerDepositVerifierForTests,
  setWorkerPriceFeedForTests,
  validateHttpsEndpoint,
} from './ico-checkout.js';
import { HDKey } from '@scure/bip32';
import { mnemonicToSeedSync } from '@scure/bip39';

const ADMIN_EMAIL = 'admin@example.test';
let migration;
let spifMigration;
let blogMigration;
let mfaMigration;
let firebaseAuthMigration;
let checkoutGovMigration;
let investorMfaMigration;
let opsAlertsMigration;
let firebasePrivateKey;
let firebaseJwk;
let firebaseAccountOverride = null;
let bootstrappedAdminSecret = '';
const investorAuthCreds = new Map();
const nativeFetch = globalThis.fetch;

before(async () => {
  migration = readFileSync(new URL('../migrations/0001_portal_auth.sql', import.meta.url), 'utf8');
  spifMigration = readFileSync(new URL('../migrations/0002_spif_identity.sql', import.meta.url), 'utf8');
  blogMigration = readFileSync(new URL('../migrations/0003_blog_d1.sql', import.meta.url), 'utf8');
  mfaMigration = readFileSync(new URL('../migrations/0004_admin_totp.sql', import.meta.url), 'utf8');
  firebaseAuthMigration = readFileSync(new URL('../migrations/0005_firebase_portal_auth.sql', import.meta.url), 'utf8');
  checkoutGovMigration = readFileSync(new URL('../migrations/0006_worker_checkout_governance.sql', import.meta.url), 'utf8');
  investorMfaMigration = readFileSync(new URL('../migrations/0007_investor_mfa_and_peppered_codes.sql', import.meta.url), 'utf8');
  opsAlertsMigration = readFileSync(new URL('../migrations/0008_ops_alerts_and_kill_switch.sql', import.meta.url), 'utf8');
  const firebasePair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  firebasePrivateKey = firebasePair.privateKey;
  firebaseJwk = { ...await crypto.subtle.exportKey('jwk', firebasePair.publicKey), kid: 'test-firebase-key', alg: 'RS256', use: 'sig' };
  globalThis.fetch = async (input, init) => {
    if (String(input) === 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com') return Response.json({ keys: [firebaseJwk] });
    if (String(input).startsWith('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=')) {
      if (firebaseAccountOverride instanceof Error) throw firebaseAccountOverride;
      if (firebaseAccountOverride) return Response.json(firebaseAccountOverride.body ?? firebaseAccountOverride, { status: firebaseAccountOverride.status ?? 200 });
      const requestBody = JSON.parse(init.body);
      const claims = JSON.parse(Buffer.from(requestBody.idToken.split('.')[1], 'base64url').toString());
      return Response.json({ users: [{ localId: claims.sub, email: claims.email, emailVerified: claims.email_verified, disabled: false, validSince: '0' }] });
    }
    return nativeFetch(input, init);
  };
});

after(() => { globalThis.fetch = nativeFetch; });

function makeDb() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(migration);
  sqlite.exec(spifMigration);
  sqlite.exec(blogMigration);
  sqlite.exec(mfaMigration);
  sqlite.exec(firebaseAuthMigration);
  sqlite.exec(checkoutGovMigration);
  sqlite.exec(investorMfaMigration);
  sqlite.exec(opsAlertsMigration);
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
        for (const statement of statements) results.push(await statement.run());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
    close: () => sqlite.close(),
    raw: sqlite,
  };
}

let db;
let env;
beforeEach(() => {
  db = makeDb();
  env = { DB: db, BOOTSTRAP_ADMIN_EMAIL: ADMIN_EMAIL, MFA_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64url'), APP_ENV: 'production', SPIF_SITE_DOMAIN: 'investor.sphinxfnd.org', PORTAL_ORIGIN: 'https://investor.sphinxfnd.org', PORTAL_ADMIN_DOMAIN: 'treasury.sphinxfnd.org' };
  env.FIREBASE_PROJECT_ID = 'sphinx-fnd';
  env.FIREBASE_WEB_API_KEY = 'test-firebase-web-api-key';
  env.AUTH_PEPPER = 'test-worker-secret-pepper-value-at-least-32-bytes-long!!';
  env.AUTH_PEPPER_VERSION = '1';
  env.BLOG_REQUIRE_MFA = 'false';
  firebaseAccountOverride = null;
  investorAuthCreds.clear();
});

async function firebaseJwt({ uid = 'firebase-admin-uid', email = ADMIN_EMAIL, emailVerified = true, iss = 'https://securetoken.google.com/sphinx-fnd', aud = 'sphinx-fnd', exp, authTime, iat, provider = 'google.com', secondFactor, mutateSignature = false } = {}) {
  const enc = (value) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');
  const header = enc({ alg: 'RS256', typ: 'JWT', kid: 'test-firebase-key' });
  const now = Math.floor(Date.now() / 1000);
  const firebase = { sign_in_provider: provider, ...(secondFactor ? { sign_in_second_factor: secondFactor } : {}) };
  const claims = enc({ iss, aud, sub: uid, email, email_verified: emailVerified, iat: iat ?? now, auth_time: authTime ?? now, exp: exp ?? now + 3600, firebase });
  const input = `${header}.${claims}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', firebasePrivateKey, new TextEncoder().encode(input));
  const encodedSignature = Buffer.from(signature).toString('base64url');
  return `Bearer ${input}.${mutateSignature ? `${encodedSignature[0] === 'A' ? 'B' : 'A'}${encodedSignature.slice(1)}` : encodedSignature}`;
}

function allowBlogAdmin(uid = 'firebase-admin-uid', email = ADMIN_EMAIL, label = 'Primary administrator') {
  db.raw.prepare(`INSERT INTO blog_admins(firebase_uid,email,label,added_by_uid,created_at,revoked_at) VALUES(?,?,?,?,?,NULL)`)
    .run(uid, email, label, uid, new Date().toISOString());
}

async function createBlogAdminMfaSession(uid = 'firebase-admin-uid', email = ADMIN_EMAIL) {
  allowBlogAdmin(uid, email);
  const setupToken = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
  db.raw.prepare(`INSERT INTO admin_mfa_setup_tokens(token_hash,system,subject,expires_at,used_at,created_at) VALUES(?,'blog',?,?,NULL,?)`)
    .run(await sha256(setupToken), uid, Math.floor(Date.now() / 1000) + 3600, Math.floor(Date.now() / 1000));
  const firebaseAuthorization = await firebaseJwt({ uid, email });
  const begin = await call('/api/admin/blog/mfa/enroll/start', { method: 'POST', host: 'sphinxfnd.org', authorization: firebaseAuthorization, body: { setupToken } });
  assert.equal(begin.response.status, 200, JSON.stringify(begin.value));
  const secret = begin.value.secret;
  const enrollCookie = begin.response.headers.get('set-cookie')?.match(/admin_mfa_enrollment=([^;,]+)/)?.[1];
  const activated = await call('/api/admin/blog/mfa/enroll/activate', { method: 'POST', host: 'sphinxfnd.org', cookie: `admin_mfa_enrollment=${enrollCookie}`, authorization: firebaseAuthorization, body: { code: await totpCode(secret) } });
  assert.equal(activated.response.status, 200, JSON.stringify(activated.value));
  const setCookie = activated.response.headers.get('set-cookie') || '';
  const session = setCookie.match(/admin_mfa_session=([^;,]+)/)?.[1];
  const csrf = setCookie.match(/admin_mfa_csrf=([^;,]+)/)?.[1];
  return { cookie: `admin_mfa_session=${session}; admin_mfa_csrf=${csrf}`, secret, recoveryCodes: activated.value.recoveryCodes };
}

async function call(path, { method = 'GET', body, cookie, bootstrap = false, ip = '192.0.2.10', host = 'investor.sphinxfnd.org', authorization } = {}) {
  const headers = new Headers({ origin: `https://${host}`, 'CF-Connecting-IP': ip });
  if (method !== 'GET') {
    headers.set('content-type', 'application/json');
    headers.set('X-Portal-Request', '1');
  }
  if (cookie) {
    headers.set('cookie', cookie);
    const csrf = cookie.match(/(?:^|;\s*)admin_mfa_csrf=([^;]+)/)?.[1];
    if (csrf) headers.set('X-CSRF-Token', decodeURIComponent(csrf));
  }
  if (bootstrap) headers.set('authorization', bootstrap);
  if (authorization) headers.set('authorization', authorization);
  const request = new Request(`https://${host}${path}`, {
    method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const response = await worker.fetch(request, env, {});
  const value = await response.json().catch(() => null);
  return { response, value };
}

function portalUid(email) { return `portal-${Buffer.from(email.toLowerCase()).toString('base64url')}`; }
async function portalAuthorization(email, options = {}) {
  return firebaseJwt({ uid: portalUid(email), email, provider: options.provider || 'password', ...options });
}
async function bootstrapAdmin() {
  const setupToken = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
  db.raw.prepare(`INSERT INTO admin_mfa_setup_tokens(token_hash,system,subject,expires_at,used_at,created_at) VALUES(?,'ico',?,?,NULL,?)`)
    .run(await sha256(setupToken), ADMIN_EMAIL, Math.floor(Date.now() / 1000) + 3600, Math.floor(Date.now() / 1000));
  const authorization = await portalAuthorization(ADMIN_EMAIL, { provider: 'google.com' });
  const result = await call('/api/auth/bootstrap-admin', { method: 'POST', authorization, body: { setupToken } });
  assert.equal(result.response.status, 200, JSON.stringify(result.value));
  bootstrappedAdminSecret = result.value.secret;
  const enrollmentCookie = result.response.headers.get('set-cookie')?.match(/admin_mfa_enrollment=([^;,]+)/)?.[1];
  const activation = await call('/api/auth/admin/mfa/enroll/activate', { method: 'POST', cookie: `admin_mfa_enrollment=${enrollmentCookie}`, body: { code: await totpCode(bootstrappedAdminSecret) } });
  assert.equal(activation.response.status, 200, JSON.stringify(activation.value));
}

async function login(email, _unusedPassword, ip = '192.0.2.10') {
  const lower = email.toLowerCase();
  const authorization = await portalAuthorization(email, { provider: 'google.com' });
  const result = await call('/api/auth/session', { method: 'POST', authorization, ip, body: {} });
  if (result.response.status === 202 && result.value?.mfaRequired && !result.value?.passphraseRequired) {
    const challenge = result.response.headers.get('set-cookie')?.match(/admin_mfa_challenge=([^;,]+)/)?.[1];
    const credential = db.raw.prepare("SELECT last_counter FROM admin_mfa_credentials WHERE system='ico' AND subject=(SELECT id FROM users WHERE email=?)").get(email);
    const nextCounter = Math.max(Math.floor(Date.now() / 30_000), credential.last_counter + 1);
    const verified = await call('/api/auth/admin/mfa/verify', { method: 'POST', cookie: `admin_mfa_challenge=${challenge}`, body: { code: await totpCode(bootstrappedAdminSecret, nextCounter * 30_000) } });
    assert.equal(verified.response.status, 200, JSON.stringify(verified.value));
    const setCookie = verified.response.headers.get('set-cookie') || '';
    const session = setCookie.match(/admin_mfa_session=([^;,]+)/)?.[1];
    const csrf = setCookie.match(/admin_mfa_csrf=([^;,]+)/)?.[1];
    return { ...verified, cookie: `admin_mfa_session=${session}; admin_mfa_csrf=${csrf}` };
  }
  if (result.response.status === 403 && result.value?.code === 'INVESTOR_ENROLLMENT_REQUIRED') {
    const s1 = await call('/api/auth/investor/register/start', { method: 'POST', authorization, ip, body: {} });
    assert.equal(s1.response.status, 200, JSON.stringify(s1.value));
    const flowCookie = s1.response.headers.get('set-cookie')?.match(/inv_auth_flow=([^;,]+)/)?.[1];
    const passphrase = s1.value.passphrase;
    const s2 = await call('/api/auth/investor/register/passphrase/verify', {
      method: 'POST', ip, cookie: `inv_auth_flow=${flowCookie}`, body: { passphrase, downloaded: true },
    });
    assert.equal(s2.response.status, 200, JSON.stringify(s2.value));
    const secret = s2.value.secret;
    const s3 = await call('/api/auth/investor/register/totp/verify', {
      method: 'POST', ip, cookie: `inv_auth_flow=${flowCookie}`, body: { code: await totpCode(secret) },
    });
    assert.equal(s3.response.status, 200, JSON.stringify(s3.value));
    const s4 = await call('/api/auth/investor/register/complete', {
      method: 'POST', ip, cookie: `inv_auth_flow=${flowCookie}`, body: { downloaded: true, confirmed: true },
    });
    assert.equal(s4.response.status, 201, JSON.stringify(s4.value));
    investorAuthCreds.set(lower, { passphrase, secret, recoveryCodes: s3.value.recoveryCodes });
    const sessionCookie = s4.response.headers.get('set-cookie')?.match(/spx_session=([^;,]+)/)?.[1];
    return { ...s4, cookie: `spx_session=${sessionCookie}` };
  }
  if (result.response.status === 202 && result.value?.passphraseRequired) {
    const saved = investorAuthCreds.get(lower);
    assert.ok(saved, `Missing cached test credentials for enrolled investor ${email}`);
    const flowCookie = result.response.headers.get('set-cookie')?.match(/inv_auth_flow=([^;,]+)/)?.[1];
    const s2 = await call('/api/auth/investor/login/passphrase', {
      method: 'POST', ip, cookie: `inv_auth_flow=${flowCookie}`, body: { passphrase: saved.passphrase },
    });
    assert.equal(s2.response.status, 200, JSON.stringify(s2.value));
    const credRow = db.raw.prepare('SELECT last_totp_counter FROM investor_auth_credentials WHERE user_id=(SELECT id FROM users WHERE email=? COLLATE NOCASE)').get(email);
    const nextCounter = Math.max(Math.floor(Date.now() / 30_000), (credRow?.last_totp_counter || 0) + 1);
    const s3 = await call('/api/auth/investor/login/mfa', {
      method: 'POST', ip, cookie: `inv_auth_flow=${flowCookie}`, body: { code: await totpCode(saved.secret, nextCounter * 30_000), mode: 'totp' },
    });
    assert.equal(s3.response.status, 200, JSON.stringify(s3.value));
    const sessionCookie = s3.response.headers.get('set-cookie')?.match(/spx_session=([^;,]+)/)?.[1];
    return { ...s3, cookie: `spx_session=${sessionCookie}` };
  }
  return { ...result, cookie: result.response.headers.get('set-cookie')?.split(';')[0] };
}

async function createInvite(adminCookie, name, email) {
  const result = await call('/api/admin/investors', { method: 'POST', cookie: adminCookie, body: { name, email } });
  assert.equal(result.response.status, 201, JSON.stringify(result.value));
  return result.value;
}

async function acceptInvite(inviteUrl) {
  const invitedEmail = new URL(inviteUrl).searchParams.get('email');
  return login(invitedEmail);
}

test('legacy Worker password login is removed; Firebase ID token is required', async () => {
  const legacy = await call('/api/auth/login', { method: 'POST', body: { email: ADMIN_EMAIL, password: 'anything' } });
  assert.equal(legacy.response.status, 404);
  const missing = await call('/api/auth/session', { method: 'POST', body: {} });
  assert.equal(missing.response.status, 401);
});

test('ICO lost-phone re-enrollment requires verified Firebase admin identity and a one-time D1 setup token', async () => {
  await bootstrapAdmin();
  const admin = db.raw.prepare("SELECT id FROM users WHERE email=?").get(ADMIN_EMAIL);
  db.raw.prepare("DELETE FROM admin_mfa_credentials WHERE system='ico' AND subject=?").run(admin.id);
  db.raw.prepare("DELETE FROM admin_mfa_sessions WHERE system='ico' AND subject=?").run(admin.id);
  const setupToken = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  db.raw.prepare(`INSERT INTO admin_mfa_setup_tokens(token_hash,system,subject,expires_at,used_at,created_at) VALUES(?,'ico',?,?,NULL,?)`)
    .run(await sha256(setupToken), admin.id, now + 3600, now);
  const authorization = await portalAuthorization(ADMIN_EMAIL, { provider: 'google.com' });
  const reset = await call('/api/auth/admin/mfa/enroll/start', { method: 'POST', authorization, body: { setupToken } });
  assert.equal(reset.response.status, 200, JSON.stringify(reset.value));
  const replay = await call('/api/auth/admin/mfa/enroll/start', { method: 'POST', authorization, body: { setupToken } });
  assert.equal(replay.response.status, 401);
  const enrollment = reset.response.headers.get('set-cookie')?.match(/admin_mfa_enrollment=([^;,]+)/)?.[1];
  const activation = await call('/api/auth/admin/mfa/enroll/activate', { method: 'POST', cookie: `admin_mfa_enrollment=${enrollment}`, body: { code: await totpCode(reset.value.secret) } });
  assert.equal(activation.response.status, 200);
  assert.equal(activation.value.recoveryCodes.length, 10);
});

test('public D1 blog API returns published content only', async () => {
  const now = new Date().toISOString();
  db.raw.prepare(`INSERT INTO blog_posts(slug,title,category,published_label,reading_time,author,author_uid,summary,content,status,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).run('approved-post','Approved blog post','Engineering','Technical Briefing','4 min read','Sphinx Team','author-1','A reviewed summary of sufficient length.','Reviewed public post content goes here.','published',now,now);
  db.raw.prepare(`INSERT INTO blog_posts(slug,title,category,published_label,reading_time,author,author_uid,summary,content,status,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).run('private-draft','Private draft','Engineering','Technical Briefing','4 min read','Sphinx Team','author-1','A private summary of sufficient length.','Draft contents that should stay private.','draft',now,now);
  const result = await call('/api/blog', { host: 'sphinxfnd.org' });
  assert.equal(result.response.status, 200);
  assert.deepEqual(result.value.posts.map((post) => post.slug), ['approved-post']);
});

test('blog admin page is public shell and API uses Firebase plus Worker TOTP sessions', async () => {
  const assetRequests = [];
  env.ASSETS = { fetch: async (request) => { assetRequests.push(new URL(request.url).pathname); return new Response('CMS shell'); } };
  const page = await worker.fetch(new Request('https://sphinxfnd.org/admin/blog'), env, {});
  assert.equal(page.status, 200);
  assert.deepEqual(assetRequests, ['/admin/blog']);
  const admin = await createBlogAdminMfaSession();
  const me = await call('/api/admin/blog/me', { host: 'sphinxfnd.org', cookie: admin.cookie, authorization: await firebaseJwt() });
  assert.equal(me.response.status, 200, JSON.stringify(me.value));
  assert.equal(me.value.user.role, 'admin');
});

test('Blog MFA setup tokens expire and can start enrollment only once', async () => {
  allowBlogAdmin();
  const authorization = await firebaseJwt();
  const now = Math.floor(Date.now() / 1000);
  const expiredToken = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
  db.raw.prepare(`INSERT INTO admin_mfa_setup_tokens(token_hash,system,subject,expires_at,used_at,created_at) VALUES(?,'blog','firebase-admin-uid',?,NULL,?)`)
    .run(await sha256(expiredToken), now - 1, now);
  const expired = await call('/api/admin/blog/mfa/enroll/start', { method: 'POST', host: 'sphinxfnd.org', authorization, body: { setupToken: expiredToken } });
  assert.equal(expired.response.status, 401);
  const oneTimeToken = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
  db.raw.prepare(`INSERT INTO admin_mfa_setup_tokens(token_hash,system,subject,expires_at,used_at,created_at) VALUES(?,'blog','firebase-admin-uid',?,NULL,?)`)
    .run(await sha256(oneTimeToken), now + 3600, now);
  const started = await call('/api/admin/blog/mfa/enroll/start', { method: 'POST', host: 'sphinxfnd.org', authorization, body: { setupToken: oneTimeToken } });
  assert.equal(started.response.status, 200);
  assert.equal(typeof started.value.secret, 'string');
  const reused = await call('/api/admin/blog/mfa/enroll/start', { method: 'POST', host: 'sphinxfnd.org', authorization, body: { setupToken: oneTimeToken } });
  assert.equal(reused.response.status, 401);
});

test('Blog admin read rejects missing and expired TOTP sessions', async () => {
  const admin = await createBlogAdminMfaSession();
  const identity = await firebaseJwt();
  const missing = await call('/api/admin/blog/me', { host: 'sphinxfnd.org', authorization: identity });
  assert.equal(missing.response.status, 401);
  const session = admin.cookie.match(/admin_mfa_session=([^;]+)/)?.[1];
  db.raw.prepare('UPDATE admin_mfa_sessions SET expires_at=? WHERE token_hash=?').run(Math.floor(Date.now() / 1000) - 1, await sha256(session));
  const expired = await call('/api/admin/blog/me', { host: 'sphinxfnd.org', cookie: admin.cookie, authorization: identity });
  assert.equal(expired.response.status, 401);
});

test('Blog TOTP rejects wrong and reused authenticator codes', async () => {
  const authorization = await firebaseJwt();
  const admin = await createBlogAdminMfaSession();
  const candidates = await Promise.all([-1, 0, 1].map((offset) => totpCode(admin.secret, (Math.floor(Date.now() / 30_000) + offset) * 30_000)));
  let wrongCode = '000000';
  while (candidates.includes(wrongCode)) wrongCode = String(Number(wrongCode) + 1).padStart(6, '0');
  const wrong = await call('/api/admin/blog/mfa/verify', { method: 'POST', host: 'sphinxfnd.org', authorization, body: { code: wrongCode } });
  assert.equal(wrong.response.status, 401);
  const credential = db.raw.prepare("SELECT last_counter FROM admin_mfa_credentials WHERE system='blog' AND subject='firebase-admin-uid'").get();
  const counter = Math.max(Math.floor(Date.now() / 30_000), credential.last_counter + 1);
  const code = await totpCode(admin.secret, counter * 30_000);
  const accepted = await call('/api/admin/blog/mfa/verify', { method: 'POST', host: 'sphinxfnd.org', authorization, body: { code } });
  assert.equal(accepted.response.status, 200, JSON.stringify(accepted.value));
  const replayed = await call('/api/admin/blog/mfa/verify', { method: 'POST', host: 'sphinxfnd.org', authorization, body: { code } });
  assert.equal(replayed.response.status, 401);
});

test('blog writes verify Firebase identity and sanitize with the shared HTML allowlist', async () => {
  const payload = { slug:'server-sanitized-post',title:'Server sanitized blog post',category:'Engineering',publishedLabel:'Technical Briefing',readingTime:'4 min read',author:'Sphinx Team',summary:'A summary long enough to satisfy server validation.',content:'<p onclick="alert(1)">Safe formatting</p><script>alert(1)</script><a href="javascript:alert(2)">unsafe link</a><a href="../guide">relative link</a>',status:'draft' };
  const admin = await createBlogAdminMfaSession();
  const noSession = await call('/api/admin/blog', { method:'POST', body:payload, host:'sphinxfnd.org', authorization:await firebaseJwt() });
  assert.equal(noSession.response.status, 401);
  const created = await call('/api/admin/blog', { method:'POST', body:payload, host:'sphinxfnd.org', cookie:admin.cookie, authorization:await firebaseJwt() });
  assert.equal(created.response.status, 201, JSON.stringify(created.value));
  assert.equal(created.value.post.content, '<p>Safe formatting</p><a>unsafe link</a><a href="../guide">relative link</a>');
  const read = await call('/api/admin/blog', { host:'sphinxfnd.org', cookie:admin.cookie, authorization:await firebaseJwt() });
  assert.equal(read.response.status, 200);
  assert.ok(read.value.posts.some((post) => post.slug === payload.slug));
});

test('blog admin rejects invalid Firebase signatures, issuer, audience, expiry, provider, email verification, and stale auth_time', async () => {
  allowBlogAdmin();
  const invalidCases = [
    ['signature', await firebaseJwt({ mutateSignature: true })],
    ['issuer', await firebaseJwt({ iss: 'https://securetoken.google.com/attacker' })],
    ['audience', await firebaseJwt({ aud: 'attacker-project' })],
    ['expiry', await firebaseJwt({ exp: Math.floor(Date.now() / 1000) - 1 })],
    ['provider', await firebaseJwt({ provider: 'password' })],
    ['unverified email', await firebaseJwt({ emailVerified: false })],
    ['old authentication', await firebaseJwt({ authTime: Math.floor(Date.now() / 1000) - 601 })],
  ];
  for (const [name, token] of invalidCases) {
    const result = await call('/api/admin/blog/mfa/verify', { method: 'POST', body: { code: '000000' }, host: 'sphinxfnd.org', authorization: token });
    assert.equal(result.response.status, 401, `${name}: ${JSON.stringify(result.value)}`);
  }
});

test('blog admin requires the Firebase second-factor claim when MFA enforcement is enabled', async () => {
  allowBlogAdmin();
  env.BLOG_REQUIRE_MFA = 'true';
  const firstFactorOnly = await call('/api/admin/blog/mfa/verify', { method: 'POST', body: { code: '000000' }, host: 'sphinxfnd.org', authorization: await firebaseJwt() });
  assert.equal(firstFactorOnly.response.status, 401);
  assert.equal(firstFactorOnly.value.code, 'mfa_required');
  const secondFactor = await call('/api/admin/blog/mfa/verify', { method: 'POST', body: { code: '000000' }, host: 'sphinxfnd.org', authorization: await firebaseJwt({ secondFactor: 'phone' }) });
  assert.equal(secondFactor.response.status, 403, JSON.stringify(secondFactor.value));
  assert.match(secondFactor.value.error, /enrollment/);
});

test('blog admin rejects revoked, disabled, mismatched, and unallowlisted Firebase accounts', async () => {
  allowBlogAdmin();
  const token = await firebaseJwt();
  firebaseAccountOverride = { body: { users: [{ localId: 'firebase-admin-uid', email: ADMIN_EMAIL, emailVerified: true, disabled: true, validSince: '0' }] } };
  const disabled = await call('/api/admin/blog/mfa/verify', { method: 'POST', body: { code: '000000' }, host: 'sphinxfnd.org', authorization: token });
  assert.equal(disabled.response.status, 401);

  firebaseAccountOverride = { body: { users: [{ localId: 'firebase-admin-uid', email: ADMIN_EMAIL, emailVerified: true, disabled: false, validSince: String(Math.floor(Date.now() / 1000) + 1) }] } };
  const revoked = await call('/api/admin/blog/mfa/verify', { method: 'POST', body: { code: '000000' }, host: 'sphinxfnd.org', authorization: token });
  assert.equal(revoked.response.status, 401);
  assert.equal(revoked.value.code, 'revoked_identity');

  firebaseAccountOverride = { body: { users: [{ localId: 'another-uid', email: ADMIN_EMAIL, emailVerified: true, disabled: false, validSince: '0' }] } };
  const mismatch = await call('/api/admin/blog/mfa/verify', { method: 'POST', body: { code: '000000' }, host: 'sphinxfnd.org', authorization: token });
  assert.equal(mismatch.response.status, 401);

  firebaseAccountOverride = null;
  db.raw.prepare('UPDATE blog_admins SET revoked_at=? WHERE firebase_uid=?').run(new Date().toISOString(), 'firebase-admin-uid');
  const noAllowlist = await call('/api/admin/blog/mfa/verify', { method: 'POST', body: { code: '000000' }, host: 'sphinxfnd.org', authorization: token });
  assert.equal(noAllowlist.response.status, 403);
});

test('blog admin fails closed when Firebase account status lookup is unavailable', async () => {
  allowBlogAdmin();
  firebaseAccountOverride = new Error('temporary Firebase outage');
  const result = await call('/api/admin/blog/mfa/verify', { method: 'POST', body: { code: '000000' }, host: 'sphinxfnd.org', authorization: await firebaseJwt() });
  assert.equal(result.response.status, 503);
  assert.equal(result.value.code, 'identity_check_unavailable');
  assert.doesNotMatch(JSON.stringify(result.value), /temporary Firebase outage/);
});

test('API responses carry the security header policy', async () => {
  const response = await worker.fetch(new Request('https://investor.sphinxfnd.org/api/auth/me'), env, {});
  assert.match(response.headers.get('content-security-policy'), /default-src 'self'/);
  assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(response.headers.get('strict-transport-security'), 'max-age=31536000');

  env.ASSETS = { fetch: async () => new Response('<!doctype html>') };
  const staticResponse = await worker.fetch(new Request('https://sphinxfnd.org/'), env, {});
  assert.match(staticResponse.headers.get('content-security-policy'), /script-src/);
  assert.equal(staticResponse.headers.get('x-content-type-options'), 'nosniff');
  const policy = staticResponse.headers.get('content-security-policy');
  assert.doesNotMatch(policy, /(?:https?:\/\/)?\*\./, 'CSP must not include broad host wildcards');
  assert.match(policy, /https:\/\/firebaseappcheck\.googleapis\.com/);
  assert.match(policy, /https:\/\/recaptchaenterprise\.googleapis\.com/);
  assert.match(policy, /https:\/\/www\.recaptcha\.net/);
  for (const filename of ['../fnd/index.html', '../wp/index.html']) {
    const html = readFileSync(new URL(filename, import.meta.url), 'utf8');
    for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (/\bsrc\s*=/.test(match[1]) || /\btype\s*=\s*["']application\/ld\+json["']/.test(match[1]) || !match[2].trim()) continue;
      const hash = createHash('sha256').update(match[2]).digest('base64');
      assert.ok(policy.includes(`'sha256-${hash}'`), `CSP must allow only the exact inline script hash in ${filename}`);
    }
    for (const match of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
      if (!match[1].trim()) continue;
      const hash = createHash('sha256').update(match[1]).digest('base64');
      assert.ok(policy.includes(`'sha256-${hash}'`), `CSP must allow only the exact inline style hash in ${filename}`);
    }
  }
});

test('database exceptions return a generic API error without SQL details', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');
  const originalPrepare = db.prepare.bind(db);
  db.prepare = () => { throw new Error('SQLITE_ERROR: secret SQL fragment'); };
  const originalConsoleError = console.error;
  console.error = () => {};
  try {
    const result = await call('/api/portal', { cookie: admin.cookie });
    assert.equal(result.response.status, 500);
    assert.equal(result.value.error, 'The portal service could not complete this request.');
    assert.doesNotMatch(JSON.stringify(result.value), /SQLITE_ERROR|secret SQL fragment/);
  } finally {
    console.error = originalConsoleError;
    db.prepare = originalPrepare;
  }
});

test('oversized authentication and portal JSON bodies are rejected', async () => {
  const oversizedLogin = await call('/api/auth/session', { method: 'POST', authorization: `Bearer ${'x'.repeat(9000)}`, body: {} });
  assert.equal(oversizedLogin.response.status, 401);

  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');
  const invite = await createInvite(admin.cookie, 'Large Body Investor', 'large-body@example.test');
  await acceptInvite(invite.inviteUrl);
  const investor = await login('large-body@example.test', '');
  const oversizedChallenge = await call('/api/investor/spif/challenge', {
    method: 'POST', cookie: investor.cookie, body: { address: 'A'.repeat(40_000) },
  });
  assert.equal(oversizedChallenge.response.status, 400);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS count FROM spif_link_challenges').get().count, 0);
});

test('SQL injection strings cannot bypass login, data scoping, search/sort, or ID validation', async () => {
  await bootstrapAdmin();
  const attack = "' OR 1=1 --";
  const wrongLogin = await login("x'OR'1'='1@example.test", '');
  assert.equal(wrongLogin.response.status, 403);
  const admin = await login(ADMIN_EMAIL, '');
  const invited = await createInvite(admin.cookie, 'Injection Target', 'target@example.test');
  await acceptInvite(invited.inviteUrl);
  const investorId = db.raw.prepare('SELECT id FROM investors WHERE email=?').get('target@example.test').id;
  const investor = await login('target@example.test', '');

  const scoped = await call(`/api/portal?search=${encodeURIComponent(attack)}&sort=${encodeURIComponent('id DESC; DROP TABLE users;--')}`, { cookie: investor.cookie });
  assert.equal(scoped.response.status, 200);
  assert.equal(scoped.value.investors.length, 1);
  assert.equal(scoped.value.investors[0].id, investorId);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS count FROM users').get().count, 2);

  const idAttack = await call(`/api/admin/investors/${encodeURIComponent(`${investorId}' OR 1=1 --`)}`, { cookie: admin.cookie });
  assert.ok([400, 404].includes(idAttack.response.status));
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS count FROM investors').get().count, 1);
});

test('SQL injection in payment fields fails validation and creates no investment', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');
  const invite = await createInvite(admin.cookie, 'Payment Injection', 'payment-injection@example.test');
  await acceptInvite(invite.inviteUrl);
  const investorId = db.raw.prepare('SELECT id FROM investors WHERE email=?').get('payment-injection@example.test').id;
  db.raw.prepare("UPDATE investors SET account_status='Verified',spif_status='verified',spif_address=? WHERE id=?")
    .run(`SPIF ${Array(16).fill('ABCD').join(' ')}`, investorId);
  const today = new Date().toISOString().slice(0, 10);
  db.raw.prepare("UPDATE sale_stages SET token_price='1',status='Active',enabled=1,min_investment_usdt='1',max_investment_usdt='100',token_allocation_cap='1000',start_date=?,end_date=? WHERE id='public'")
    .run(today, today);
  const treasury = { networks: { 'Ethereum (ERC-20)': { address: '0x' + '1'.repeat(40), contractAddress: '0x' + '2'.repeat(40), assetSymbol: 'USDT' } } };
  env.PAYMENTS_ENABLED = 'true';
  db.raw.prepare("UPDATE portal_config SET value_json=? WHERE key='treasury'").run(JSON.stringify(treasury));
  const investor = await login('payment-injection@example.test', '');
  const base = { stageId: 'public', chain: 'Ethereum (ERC-20)', asset: 'USDT', usdtAmount: '5',
    txHash: `0x${'a'.repeat(64)}`, senderWallet: `0x${'3'.repeat(40)}` };
  const attacks = [
    { ...base, stageId: "public' OR 1=1 --" },
    { ...base, chain: "Ethereum (ERC-20)' OR 1=1 --" },
    { ...base, asset: "USDT' OR 1=1 --" },
    { ...base, usdtAmount: "5' OR 1=1 --" },
    { ...base, txHash: "0x' OR 1=1; DROP TABLE investments;--" },
    { ...base, senderWallet: "0x' OR 1=1 --" },
  ];
  for (const body of attacks) {
    const payment = await call('/api/payments', { method: 'POST', cookie: investor.cookie, body });
    assert.equal(payment.response.status, 400, JSON.stringify({ body, result: payment.value }));
  }
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS count FROM investments').get().count, 0);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS count FROM sqlite_master WHERE type=? AND name=?').get('table', 'investments').count, 1);
});

test('ICO admin APIs reject requests until an MFA session is established', async () => {
  for (const path of ['/api/admin/config', '/api/admin/investors', '/api/admin/investments', '/api/portal']) {
    const missing = await call(path);
    assert.equal(missing.response.status, 401, `${path}: ${JSON.stringify(missing.value)}`);
  }
  const bootstrapWithoutTokens = await call('/api/auth/bootstrap-admin', { method: 'POST', body: { setupToken: '' } });
  assert.equal(bootstrapWithoutTokens.response.status, 401);
});

test('ICO TOTP rejects wrong, replayed, and expired-session attempts', async () => {
  await bootstrapAdmin();
  const loginResponse = await call('/api/auth/session', { method: 'POST', authorization: await portalAuthorization(ADMIN_EMAIL, { provider: 'google.com' }), body: {} });
  assert.equal(loginResponse.response.status, 202);
  const challenge = loginResponse.response.headers.get('set-cookie')?.match(/admin_mfa_challenge=([^;,]+)/)?.[1];
  const candidateCodes = await Promise.all([-1, 0, 1].map((offset) => totpCode(bootstrappedAdminSecret, (Math.floor(Date.now() / 30_000) + offset) * 30_000)));
  let wrongCode = '000000';
  while (candidateCodes.includes(wrongCode)) wrongCode = String(Number(wrongCode) + 1).padStart(6, '0');
  const wrong = await call('/api/auth/admin/mfa/verify', { method: 'POST', cookie: `admin_mfa_challenge=${challenge}`, body: { code: wrongCode } });
  assert.equal(wrong.response.status, 401);
  const credential = db.raw.prepare("SELECT last_counter FROM admin_mfa_credentials WHERE system='ico' AND subject=(SELECT id FROM users WHERE email=?)").get(ADMIN_EMAIL);
  const counter = Math.max(Math.floor(Date.now() / 30_000), credential.last_counter + 1);
  const code = await totpCode(bootstrappedAdminSecret, counter * 30_000);
  const accepted = await call('/api/auth/admin/mfa/verify', { method: 'POST', cookie: `admin_mfa_challenge=${challenge}`, body: { code } });
  assert.equal(accepted.response.status, 200, JSON.stringify(accepted.value));
  const replay = await call('/api/auth/admin/mfa/verify', { method: 'POST', cookie: `admin_mfa_challenge=${challenge}`, body: { code } });
  assert.equal(replay.response.status, 401);
  const second = await call('/api/auth/session', { method: 'POST', authorization: await portalAuthorization(ADMIN_EMAIL, { provider: 'google.com' }), body: {} });
  const secondChallenge = second.response.headers.get('set-cookie')?.match(/admin_mfa_challenge=([^;,]+)/)?.[1];
  const reused = await call('/api/auth/admin/mfa/verify', { method: 'POST', cookie: `admin_mfa_challenge=${secondChallenge}`, body: { code } });
  assert.equal(reused.response.status, 401);
  const session = accepted.response.headers.get('set-cookie')?.match(/admin_mfa_session=([^;,]+)/)?.[1];
  db.raw.prepare('UPDATE admin_mfa_sessions SET expires_at=? WHERE token_hash=?').run(Math.floor(Date.now() / 1000) - 1, await sha256(session));
  const expired = await call('/api/admin/config', { cookie: `admin_mfa_session=${session}` });
  assert.equal(expired.response.status, 401);
});

test('admin data routes require TOTP sessions and retain role checks', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');
  const withMfa = await call('/api/portal', { cookie: admin.cookie });
  assert.equal(withMfa.response.status, 200);
  const invite = await createInvite(admin.cookie, 'Role Check Investor', 'role-check@example.test');
  const accepted = await acceptInvite(invite.inviteUrl);
  assert.equal(accepted.response.status, 201);
  const investor = await login('role-check@example.test', '');
  const investorAdminRequest = await call('/api/admin/config', { cookie: investor.cookie });
  assert.equal(investorAdminRequest.response.status, 403);
});

test('invalid Firebase tokens cannot lock out an administrator account', async () => {
  await bootstrapAdmin();
  for (let attempt = 0; attempt < 20; attempt++) {
    const bad = await call('/api/auth/session', { method: 'POST', authorization: await portalAuthorization(ADMIN_EMAIL, { provider: 'emailLink' }), body: {}, ip: '203.0.113.8' });
    assert.equal(bad.response.status, 401);
  }
  const valid = await login(ADMIN_EMAIL, '');
  assert.equal(valid.response.status, 200);
});

test('the SPX subdomain serves the portal app at root and deep links', async () => {
  const assetPaths = [];
  env.ASSETS = { fetch: async (request) => { assetPaths.push(new URL(request.url).pathname); return new Response('portal app'); } };
  for (const path of ['/', '/login', '/register', '/invite/example-token', '/reset-password/example-token', '/ico-portal-assets/']) {
    const response = await worker.fetch(new Request(`https://investor.sphinxfnd.org${path}`), env, {});
    assert.equal(response.status, 200);
    assert.equal(await response.text(), 'portal app');
  }
  assert.deepEqual(assetPaths, Array(6).fill('/ico-portal-assets/'));
});

test('audit events are append-only', () => {
  db.raw.prepare("INSERT INTO audit_events (timestamp,actor_email,action,target_id,details) VALUES ('now','admin@example.test','test','target','entry')").run();
  assert.throws(() => db.raw.prepare("UPDATE audit_events SET details='changed' WHERE action='test'").run(), /append-only/);
  assert.throws(() => db.raw.prepare("DELETE FROM audit_events WHERE action='test'").run(), /append-only/);
});

test('D1 invitation allowlist binds the first verified Firebase UID and rejects uninvited or mismatched identities', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');
  const invite = await createInvite(admin.cookie, 'Bound Investor', 'bound@example.test');
  const uid = portalUid('bound@example.test');
  // Password provider tokens are strictly rejected on investor.sphinxfnd.org
  const pwRejected = await call('/api/auth/session', { method: 'POST', authorization: await portalAuthorization('bound@example.test', { provider: 'password' }), body: {} });
  assert.equal(pwRejected.response.status, 401);
  // First Google sign-in + full 4-step registration binds the verified Firebase UID and issues hardened session cookie
  const first = await login('bound@example.test');
  assert.equal(first.response.status, 201);
  const sessionCookie = first.response.headers.get('set-cookie') || '';
  assert.match(sessionCookie, /HttpOnly/);
  assert.match(sessionCookie, /Secure/);
  assert.match(sessionCookie, /SameSite=Strict/);
  assert.match(sessionCookie, /Max-Age=1800/);
  assert.equal(db.raw.prepare('SELECT firebase_uid FROM users WHERE email=?').get('bound@example.test').firebase_uid, uid);
  const mismatch = await call('/api/auth/session', { method: 'POST', authorization: await firebaseJwt({ uid: 'attacker-firebase-uid', email: 'bound@example.test', provider: 'google.com' }), body: {} });
  assert.equal(mismatch.response.status, 403);
  const uninvited = await call('/api/auth/session', { method: 'POST', authorization: await portalAuthorization('not-invited@example.test', { provider: 'google.com' }), body: {} });
  assert.equal(uninvited.response.status, 403);
  await createInvite(admin.cookie, 'Google Investor', 'google-investor@example.test');
  const googleInvestor = await call('/api/auth/session', { method: 'POST', authorization: await portalAuthorization('google-investor@example.test', { provider: 'google.com' }), body: {} });
  assert.equal(googleInvestor.response.status, 403);
  assert.equal(googleInvestor.value.code, 'INVESTOR_ENROLLMENT_REQUIRED');
  const disabledUserId = db.raw.prepare('SELECT id FROM users WHERE email=?').get('google-investor@example.test').id;
  db.raw.prepare('UPDATE users SET disabled=1,status=\'disabled\' WHERE id=?').run(disabledUserId);
  const disabledD1 = await call('/api/auth/session', { method: 'POST', authorization: await portalAuthorization('google-investor@example.test', { provider: 'google.com' }), body: {} });
  assert.equal(disabledD1.response.status, 403);
  assert.match(invite.inviteUrl, /register\?email=bound%40example.test$/);
});

test('portal Firebase session rejects malformed claims, unsupported providers, disabled and revoked accounts', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');
  await createInvite(admin.cookie, 'Identity Test', 'identity@example.test');
  const badTokens = [
    await firebaseJwt({ email: 'identity@example.test', provider: 'password', mutateSignature: true }),
    await firebaseJwt({ email: 'identity@example.test', provider: 'password', iss: 'https://wrong-issuer.test' }),
    await firebaseJwt({ email: 'identity@example.test', provider: 'password', aud: 'wrong-project' }),
    await firebaseJwt({ email: 'identity@example.test', provider: 'password', exp: Math.floor(Date.now() / 1000) - 1 }),
    await firebaseJwt({ email: 'identity@example.test', provider: 'password', emailVerified: false }),
    await firebaseJwt({ email: 'identity@example.test', provider: 'phone' }),
  ];
  for (const authorization of badTokens) {
    assert.equal((await call('/api/auth/session', { method: 'POST', authorization, body: {} })).response.status, 401);
  }
  const identity = { uid: portalUid('identity@example.test'), email: 'identity@example.test', emailVerified: true, disabled: true, validSince: '0' };
  firebaseAccountOverride = { body: { users: [{ localId: identity.uid, email: identity.email, emailVerified: true, disabled: true, validSince: '0' }] } };
  const disabled = await call('/api/auth/session', { method: 'POST', authorization: await portalAuthorization(identity.email), body: {} });
  assert.equal(disabled.response.status, 401);
  firebaseAccountOverride = { body: { users: [{ localId: identity.uid, email: identity.email, emailVerified: true, disabled: false, validSince: String(Math.floor(Date.now() / 1000) + 5) }] } };
  const revoked = await call('/api/auth/session', { method: 'POST', authorization: await portalAuthorization(identity.email), body: {} });
  assert.equal(revoked.response.status, 401);
  firebaseAccountOverride = null;
  assert.equal(db.raw.prepare('SELECT firebase_uid FROM users WHERE email=?').get(identity.email).firebase_uid, null);
});

test('Worker password and reset-link API endpoints are removed', async () => {
  for (const [path, body] of [
    ['/api/auth/password/change', { currentPassword: 'old', newPassword: 'new' }],
    ['/api/auth/password-reset/accept', { token: 'x'.repeat(40), password: 'new' }],
    ['/api/auth/invites/accept', { token: 'x'.repeat(40), password: 'new' }],
  ]) assert.equal((await call(path, { method: 'POST', body })).response.status, 404);
});

test('investor cannot call an administrator endpoint', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');
  const invite = await createInvite(admin.cookie, 'Investor One', 'one@example.test');
  assert.equal((await acceptInvite(invite.inviteUrl)).response.status, 201);
  const investor = await login('one@example.test', '');
  const result = await call('/api/admin/config', { method: 'PUT', cookie: investor.cookie, body: { realPaymentsEnabled: false } });
  assert.equal(result.response.status, 403);
});

test('investor data response contains only that investor record', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');
  const firstInvite = await createInvite(admin.cookie, 'First Investor', 'first@example.test');
  const secondInvite = await createInvite(admin.cookie, 'Second Investor', 'second@example.test');
  await acceptInvite(firstInvite.inviteUrl);
  await acceptInvite(secondInvite.inviteUrl);
  const first = await login('first@example.test', '');
  const result = await call('/api/portal', { cookie: first.cookie });
  assert.equal(result.response.status, 200);
  assert.equal(result.value.investors.length, 1);
  assert.equal(result.value.investors[0].email, 'first@example.test');
});

test('SPIF challenge is single-use, expires, and stays unverified without the real verifier', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');
  const invite = await createInvite(admin.cookie, 'SPIF Investor', 'spif@example.test');
  await acceptInvite(invite.inviteUrl);
  const investor = await login('spif@example.test', '');
  const address = `SPIF ${Array(16).fill('ABCD').join(' ')}`;

  const issued = await call('/api/investor/spif/challenge', { method: 'POST', cookie: investor.cookie, body: { address } });
  assert.equal(issued.response.status, 201, JSON.stringify(issued.value));
  assert.equal(issued.value.proofVerificationAvailable, false);
  assert.match(issued.value.challenge, /^SPHINX:SPIF-OWNERSHIP:V1\nsite=investor\.sphinxfnd\.org\nchain_id=7331\n/);
  assert.match(issued.value.challenge, /\ninvestor_id=.+\nspif_address=SPIF /);
  assert.match(issued.value.challenge, /\nnonce=[A-Za-z0-9_-]{43}\nexpires_at=\d+$/);
  assert.equal(db.raw.prepare('SELECT spif_status FROM investors WHERE email=?').get('spif@example.test').spif_status, 'unverified');

  const proof = await call('/api/investor/spif/verify', {
    method: 'POST', cookie: investor.cookie,
    body: { challengeId: issued.value.challengeId, signature: 'not-a-real-signature', publicKey: 'not-a-real-public-key' },
  });
  assert.equal(proof.response.status, 503);
  assert.equal(db.raw.prepare('SELECT spif_status FROM investors WHERE email=?').get('spif@example.test').spif_status, 'unverified');
  assert.equal(db.raw.prepare('SELECT used_at FROM spif_link_challenges WHERE id=?').get(issued.value.challengeId).used_at, null);

  db.raw.prepare('UPDATE spif_link_challenges SET expires_at=0 WHERE id=?').run(issued.value.challengeId);
  const expired = await call('/api/investor/spif/verify', {
    method: 'POST', cookie: investor.cookie,
    body: { challengeId: issued.value.challengeId, signature: 'x', publicKey: 'y' },
  });
  assert.equal(expired.response.status, 409);
  assert.equal((await call('/api/claims', { cookie: investor.cookie })).response.status, 403);
});

test('SPIF challenge uses only the site domain assigned to the Worker environment', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');
  const invite = await createInvite(admin.cookie, 'Staging SPIF Investor', 'staging-spif@example.test');
  await acceptInvite(invite.inviteUrl);
  const investor = await login('staging-spif@example.test', '');
  const investorId = db.raw.prepare('SELECT id FROM investors WHERE email=?').get('staging-spif@example.test').id;
  const address = `SPIF ${Array(16).fill('1234').join(' ')}`;

  env.APP_ENV = 'staging';
  env.SPIF_SITE_DOMAIN = 'investor-staging.sphinxfnd.org';
  env.PORTAL_ORIGIN = 'https://investor-staging.sphinxfnd.org';
  env.PORTAL_ADMIN_DOMAIN = 'treasury-staging.sphinxfnd.org';
  const staging = await call('/api/investor/spif/challenge', { method: 'POST', cookie: investor.cookie, body: { address }, host: 'investor-staging.sphinxfnd.org' });
  assert.equal(staging.response.status, 201, JSON.stringify(staging.value));
  assert.match(staging.value.challenge, /\nsite=investor-staging\.sphinxfnd\.org\n/);

  env.APP_ENV = 'production';
  env.SPIF_SITE_DOMAIN = 'investor-staging.sphinxfnd.org';
  env.PORTAL_ORIGIN = 'https://investor.sphinxfnd.org';
  env.PORTAL_ADMIN_DOMAIN = 'treasury.sphinxfnd.org';
  const invalidConfig = await call('/api/investor/spif/challenge', { method: 'POST', cookie: investor.cookie, body: { address }, host: 'investor.sphinxfnd.org' });
  assert.equal(invalidConfig.response.status, 503);
  assert.equal(db.raw.prepare('SELECT spif_address FROM investors WHERE id=?').get(investorId).spif_address, address);
});

test('one SPIF address cannot be linked to two investors', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');
  const firstInvite = await createInvite(admin.cookie, 'First SPIF Investor', 'spif-one@example.test');
  const secondInvite = await createInvite(admin.cookie, 'Second SPIF Investor', 'spif-two@example.test');
  await acceptInvite(firstInvite.inviteUrl); await acceptInvite(secondInvite.inviteUrl);
  const first = await login('spif-one@example.test', '');
  const second = await login('spif-two@example.test', '');
  const address = `SPIF ${Array(16).fill('1234').join(' ')}`;
  assert.equal((await call('/api/investor/spif/challenge', { method: 'POST', cookie: first.cookie, body: { address } })).response.status, 201);
  assert.equal((await call('/api/investor/spif/challenge', { method: 'POST', cookie: second.cookie, body: { address } })).response.status, 409);
});

test('SPX purchases are blocked until the investor has a verified SPIF address', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');
  const invite = await createInvite(admin.cookie, 'Unlinked Investor', 'unlinked@example.test');
  await acceptInvite(invite.inviteUrl);
  const investorId = db.raw.prepare('SELECT id FROM investors WHERE email=?').get('unlinked@example.test').id;
  assert.equal((await call(`/api/admin/investors/${investorId}`, { method: 'PATCH', cookie: admin.cookie, body: { accountStatus: 'Verified' } })).response.status, 200);
  env.PAYMENTS_ENABLED = 'true';
  const investor = await login('unlinked@example.test', '');
  const payment = await call('/api/payments', { method: 'POST', cookie: investor.cookie, body: {} });
  assert.equal(payment.response.status, 403);
  assert.match(payment.value.error, /verify your SPIF address/i);
});

test('payment submissions fail closed unless PAYMENTS_ENABLED is exactly the string true', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');
  const invite = await createInvite(admin.cookie, 'Payment Gate Investor', 'payment-gate@example.test');
  await acceptInvite(invite.inviteUrl);
  const investor = await login('payment-gate@example.test', '');

  for (const value of [undefined, '', 'false', 'TRUE', '1', true]) {
    if (value === undefined) delete env.PAYMENTS_ENABLED;
    else env.PAYMENTS_ENABLED = value;
    const portal = await call('/api/portal', { cookie: investor.cookie });
    assert.equal(portal.value.realPaymentsEnabled, false, `unexpected enabled state for ${String(value)}`);
    const payment = await call('/api/payments', { method: 'POST', cookie: investor.cookie, body: {} });
    assert.equal(payment.response.status, 403, `unexpected response for ${String(value)}`);
    assert.match(payment.value.error, /payments are closed/i);
  }

  env.PAYMENTS_ENABLED = 'true';
  const enabledPortal = await call('/api/portal', { cookie: investor.cookie });
  assert.equal(enabledPortal.value.realPaymentsEnabled, true);
  const passesPaymentGate = await call('/api/payments', { method: 'POST', cookie: investor.cookie, body: {} });
  assert.equal(passesPaymentGate.response.status, 403);
  assert.match(passesPaymentGate.value.error, /verify your SPIF address/i);
});

test('payment approvals are rejected while closed and allowed only when the server flag is exactly true', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');
  const invite = await createInvite(admin.cookie, 'Approval Gate Investor', 'approval-gate@example.test');
  await acceptInvite(invite.inviteUrl);
  const investorId = db.raw.prepare('SELECT id FROM investors WHERE email=?').get('approval-gate@example.test').id;
  const now = new Date().toISOString();
  db.raw.prepare(`INSERT INTO investments (id,investor_id,sale_stage_id,chain,asset,tx_hash,amount_usdt,
    amount_usdt_micros,token_price_snapshot,allocation_spx,allocation_units,payment_status,treasury_wallet,sender_wallet,submitted_at)
    VALUES ('approval-test',?,'public','Ethereum (ERC-20)','USDT',?,'1',1000000,'1','1','100000000','Pending','','',?)`)
    .run(investorId, `0x${'e'.repeat(64)}`, now);

  for (const value of [undefined, 'false', 'TRUE', '1']) {
    if (value === undefined) delete env.PAYMENTS_ENABLED;
    else env.PAYMENTS_ENABLED = value;
    const denied = await call('/api/admin/investments/approval-test/review', { method: 'POST', cookie: admin.cookie, body: { decision: 'Verified', note: 'Checked receipt.' } });
    assert.equal(denied.response.status, 403);
    assert.match(denied.value.error, /payments are closed/i);
    assert.equal(db.raw.prepare("SELECT payment_status FROM investments WHERE id='approval-test'").get().payment_status, 'Pending');
  }

  env.PAYMENTS_ENABLED = 'true';
  const approved = await call('/api/admin/investments/approval-test/review', { method: 'POST', cookie: admin.cookie, body: { decision: 'Verified', note: 'Checked receipt.' } });
  assert.equal(approved.response.status, 200, JSON.stringify(approved.value));
  assert.equal(db.raw.prepare("SELECT payment_status FROM investments WHERE id='approval-test'").get().payment_status, 'Verified');
});

test('D1 rejects duplicate chain and transaction hash even with case differences', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');
  const invite = await createInvite(admin.cookie, 'Hash Constraint Investor', 'hash@example.test');
  await acceptInvite(invite.inviteUrl);
  const investorId = db.raw.prepare('SELECT id FROM investors WHERE email=?').get('hash@example.test').id;
  const insert = db.raw.prepare(`INSERT INTO investments (id,investor_id,sale_stage_id,chain,asset,tx_hash,amount_usdt,
    amount_usdt_micros,token_price_snapshot,allocation_spx,allocation_units,payment_status,treasury_wallet,sender_wallet,submitted_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,'Pending',?,?,?)`);
  insert.run('one', investorId, 'public', 'Ethereum (ERC-20)', 'USDT', `0x${'d'.repeat(64)}`, '1', 1_000_000, '1', '1', '100000000', '', '', new Date().toISOString());
  assert.throws(() => insert.run('two', investorId, 'public', 'Ethereum (ERC-20)', 'USDT', `0X${'D'.repeat(64)}`, '1', 1_000_000, '1', '1', '100000000', '', '', new Date().toISOString()), /UNIQUE/);
});

test('foundation subdomain serves photos from /fnd/images with root fallback and root static assets', async () => {
  const seen = [];
  env.ASSETS = {
    fetch: async (input) => {
      const pathname = new URL(typeof input === 'string' || input instanceof URL ? input : input.url).pathname;
      seen.push(pathname);
      if (pathname === '/fnd/images/c-kusuma.jpg') {
        return new Response(new Uint8Array([0xff, 0xd8]), { status: 200, headers: { 'content-type': 'image/jpeg' } });
      }
      if (pathname === '/fnd/images/fallback.jpg') {
        return new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html' } });
      }
      if (pathname === '/images/fallback.jpg') {
        return new Response(new Uint8Array([0xff, 0xd8]), { status: 200, headers: { 'content-type': 'image/jpeg' } });
      }
      return new Response('ok', { status: 200, headers: { 'content-type': 'application/octet-stream' } });
    },
  };

  const primaryPhoto = await worker.fetch(new Request('https://foundation.sphinxfnd.org/images/c-kusuma.jpg'), env, {});
  assert.equal(primaryPhoto.headers.get('content-type'), 'image/jpeg');
  assert.deepEqual(seen, ['/fnd/images/c-kusuma.jpg']);

  seen.length = 0;
  const fallbackPhoto = await worker.fetch(new Request('https://foundation.sphinxfnd.org/images/fallback.jpg'), env, {});
  assert.equal(fallbackPhoto.headers.get('content-type'), 'image/jpeg');
  assert.deepEqual(seen, ['/fnd/images/fallback.jpg', '/images/fallback.jpg']);

  seen.length = 0;
  await worker.fetch(new Request('https://foundation.sphinxfnd.org/assets/favicon.png'), env, {});
  await worker.fetch(new Request('https://foundation.sphinxfnd.org/site.webmanifest'), env, {});
  assert.deepEqual(seen, ['/assets/favicon.png', '/site.webmanifest']);
});

test('treasury.sphinxfnd.org strictly accepts only foundersphinx@gmail.com via verified Google Sign-In', async () => {
  env.BOOTSTRAP_ADMIN_EMAIL = 'foundersphinx@gmail.com';
  const now = Math.floor(Date.now() / 1000);
  db.raw.prepare("INSERT INTO users(id,email,name,role,firebase_uid,status,created_at) VALUES(?,?,?,'admin',?,'active',?)")
    .run('legacy-admin-id', 'sphinxfnd@gmail.com', 'Legacy Admin', 'uid-legacy', now);
  db.raw.prepare("INSERT INTO users(id,email,name,role,firebase_uid,status,created_at) VALUES(?,?,?,'admin',?,'active',?)")
    .run('owner-admin-id', 'foundersphinx@gmail.com', 'Owner Admin', 'uid-owner', now);
  db.raw.prepare("INSERT INTO admin_mfa_credentials(system,subject,secret_cipher,enabled_at,last_counter) VALUES('ico',?,'cipher',?,0)")
    .run('owner-admin-id', now);

  const legacyAttempt = await call('/api/auth/session', {
    method: 'POST',
    host: 'treasury.sphinxfnd.org',
    authorization: await firebaseJwt({ uid: 'uid-legacy', email: 'sphinxfnd@gmail.com', provider: 'google.com' }),
    body: {},
  });
  assert.equal(legacyAttempt.response.status, 403);

  const passwordOwnerAttempt = await call('/api/auth/session', {
    method: 'POST',
    host: 'treasury.sphinxfnd.org',
    authorization: await firebaseJwt({ uid: 'uid-owner', email: 'foundersphinx@gmail.com', provider: 'password' }),
    body: {},
  });
  assert.equal(passwordOwnerAttempt.response.status, 401);

  const validOwnerAttempt = await call('/api/auth/session', {
    method: 'POST',
    host: 'treasury.sphinxfnd.org',
    authorization: await firebaseJwt({ uid: 'uid-owner', email: 'foundersphinx@gmail.com', provider: 'google.com' }),
    body: {},
  });
  assert.equal(validOwnerAttempt.response.status, 202, JSON.stringify(validOwnerAttempt.value));
  assert.equal(validOwnerAttempt.value.mfaRequired, true);
  assert.equal(validOwnerAttempt.value.user.email, 'foundersphinx@gmail.com');

  env.BOOTSTRAP_ADMIN_EMAIL = 'sphinxfnd@gmail.com';
  const overriddenAttempt = await call('/api/auth/session', {
    method: 'POST',
    host: 'treasury.sphinxfnd.org',
    authorization: await firebaseJwt({ uid: 'uid-legacy', email: 'sphinxfnd@gmail.com', provider: 'google.com' }),
    body: {},
  });
  assert.equal(overriddenAttempt.response.status, 403);
});

test('foundersphinx@gmail.com can bootstrap Google Authenticator and recovery codes on treasury.sphinxfnd.org', async () => {
  env.BOOTSTRAP_ADMIN_EMAIL = 'foundersphinx@gmail.com';
  const now = Math.floor(Date.now() / 1000);
  const setupToken = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
  db.raw.prepare("INSERT INTO admin_mfa_setup_tokens(token_hash,system,subject,expires_at,used_at,created_at) VALUES(?,'ico',?,?,NULL,?)")
    .run(await sha256(setupToken), 'foundersphinx@gmail.com', now + 3600, now);

  const authHeader = await firebaseJwt({
    uid: 'uid-founder-bootstrap',
    email: 'foundersphinx@gmail.com',
    provider: 'google.com',
  });
  const start = await call('/api/auth/bootstrap-admin', {
    method: 'POST',
    host: 'treasury.sphinxfnd.org',
    authorization: authHeader,
    body: { setupToken },
  });
  assert.equal(start.response.status, 200, JSON.stringify(start.value));
  assert.match(start.value.otpauthUrl, /^otpauth:\/\/totp\//);
  assert.match(start.value.otpauthUrl, /foundersphinx%40gmail\.com/);

  const enrollmentCookie = start.response.headers.get('set-cookie')?.match(/admin_mfa_enrollment=([^;,]+)/)?.[1];
  assert.ok(enrollmentCookie);

  const activate = await call('/api/auth/admin/mfa/enroll/activate', {
    method: 'POST',
    host: 'treasury.sphinxfnd.org',
    cookie: `admin_mfa_enrollment=${enrollmentCookie}`,
    body: { code: await totpCode(start.value.secret) },
  });
  assert.equal(activate.response.status, 200, JSON.stringify(activate.value));
  assert.equal(activate.value.recoveryCodes.length, 10);

  const setCookie = activate.response.headers.get('set-cookie') || '';
  const session = setCookie.match(/admin_mfa_session=([^;,]+)/)?.[1];
  const csrf = setCookie.match(/admin_mfa_csrf=([^;,]+)/)?.[1];
  assert.ok(session && csrf);

  const me = await call('/api/auth/me', {
    host: 'treasury.sphinxfnd.org',
    cookie: `admin_mfa_session=${session}; admin_mfa_csrf=${csrf}`,
  });
  assert.equal(me.response.status, 200, JSON.stringify(me.value));
  assert.equal(me.value.user.email, 'foundersphinx@gmail.com');
  assert.equal(me.value.user.role, 'admin');
});

test('public treasury endpoint returns real-time ZEC, BTC, ETH, USDT totals and stage sales with zero PII', async () => {
  const now = Math.floor(Date.now() / 1000);
  db.raw.prepare(`UPDATE sale_stages SET token_price='0.10', status='Active', enabled=1, token_allocation_cap='200000000' WHERE id='angel'`).run();
  db.raw.prepare(`UPDATE sale_stages SET token_price='0.20', status='Upcoming', enabled=0, token_allocation_cap='250000000' WHERE id='private'`).run();
  db.raw.prepare(`UPDATE sale_stages SET token_price='0.30', status='Upcoming', enabled=0, token_allocation_cap='300000000' WHERE id='public'`).run();
  db.raw.prepare(`INSERT INTO users(id,email,name,role,investor_id,status,disabled,created_at) VALUES('u-pub','private-inv@example.test','Private Inv','investor','inv-pub','active',0,?)`).run(now);
  db.raw.prepare(`INSERT INTO investors(id,user_id,name,email,wallet_address,preferred_network,registration_date) VALUES('inv-pub','u-pub','Private Inv','private-inv@example.test','0x9999999999999999999999999999999999999999','Ethereum (ERC-20)',?)`).run(new Date().toISOString());

  db.raw.prepare(`INSERT INTO investments(id,investor_id,sale_stage_id,chain,asset,tx_hash,amount_usdt,amount_usdt_micros,token_price_snapshot,allocation_spx,allocation_units,payment_status,treasury_wallet,sender_wallet,submitted_at)
    VALUES('inv-1','inv-pub','angel','Ethereum (ERC-20)','USDT','0x1111111111111111111111111111111111111111111111111111111111111111','1500',1500000000,'0.10','15000',1500000000000,'Verified','0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','0x9999999999999999999999999999999999999999',?)`).run(new Date().toISOString());
  db.raw.prepare(`INSERT INTO investments(id,investor_id,sale_stage_id,chain,asset,tx_hash,amount_usdt,amount_usdt_micros,token_price_snapshot,allocation_spx,allocation_units,payment_status,treasury_wallet,sender_wallet,submitted_at)
    VALUES('inv-2','inv-pub','private','TRON (TRC-20)','USDT','2222222222222222222222222222222222222222222222222222222222222222','500',500000000,'0.20','2500.12345678',250012345678,'Verified','T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb','TVjsyZ7fYF3qLF6BQgPmTEZy1xrNNyVAAA',?)`).run(new Date().toISOString());
  db.raw.prepare(`INSERT INTO investments(id,investor_id,sale_stage_id,chain,asset,tx_hash,amount_usdt,amount_usdt_micros,token_price_snapshot,allocation_spx,allocation_units,payment_status,treasury_wallet,sender_wallet,submitted_at)
    VALUES('inv-3','inv-pub','angel','Bitcoin','BTC','3333333333333333333333333333333333333333333333333333333333333333','0.5',500000,'0.10','3000',300000000000,'Verified','bc1qexample','bc1qsender',?)`).run(new Date().toISOString());
  db.raw.prepare(`INSERT INTO investments(id,investor_id,sale_stage_id,chain,asset,tx_hash,amount_usdt,amount_usdt_micros,token_price_snapshot,allocation_spx,allocation_units,payment_status,treasury_wallet,sender_wallet,submitted_at)
    VALUES('inv-4','inv-pub','angel','Zcash','ZEC','4444444444444444444444444444444444444444444444444444444444444444','2.5',2500000,'0.10','2000',200000000000,'Verified','t1example','t1sender',?)`).run(new Date().toISOString());

  const res = await call('/api/public/treasury', { host: 'foundation.sphinxfnd.org' });
  assert.equal(res.response.status, 200, JSON.stringify(res.value));
  assert.equal(res.response.headers.get('cache-control'), 'no-store');

  const raw = JSON.stringify(res.value);
  assert.ok(!raw.includes('private-inv@example.test'));
  assert.ok(!raw.includes('0x9999999999999999999999999999999999999999'));
  assert.ok(!raw.includes('bc1qsender'));
  assert.ok(!raw.includes('t1sender'));

  assert.equal(res.value.totals.verifiedUsdEquivalent, '2500');
  assert.equal(res.value.totals.verifiedSpxSold, '22500.12345678');
  assert.equal(res.value.totals.totalSaleCapSpx, '750000000');
  assert.equal(res.value.totals.verifiedOrderCount, 4);

  assert.deepEqual(res.value.assets.map((a) => a.symbol), ['USDT', 'ETH', 'BTC', 'ZEC']);
  const usdt = res.value.assets.find((a) => a.symbol === 'USDT');
  const eth = res.value.assets.find((a) => a.symbol === 'ETH');
  const btc = res.value.assets.find((a) => a.symbol === 'BTC');
  const zec = res.value.assets.find((a) => a.symbol === 'ZEC');
  assert.equal(usdt.amount, '2000');
  assert.equal(usdt.percentOfTreasury, 80);
  assert.equal(eth.amount, '0');
  assert.equal(eth.percentOfTreasury, 0);
  assert.equal(btc.amount, '0.5');
  assert.equal(btc.percentOfTreasury, 12);
  assert.equal(zec.amount, '2.5');
  assert.equal(zec.percentOfTreasury, 8);
  assert.equal(usdt.networks.find((n) => n.network === 'Ethereum (ERC-20)').amount, '1500');
  assert.equal(usdt.networks.find((n) => n.network === 'TRON (TRC-20)').amount, '500');

  const angel = res.value.stages.find((s) => s.id === 'angel');
  const priv = res.value.stages.find((s) => s.id === 'private');
  assert.equal(angel.verifiedSpx, '20000');
  assert.equal(priv.verifiedSpx, '2500.12345678');
  assert.equal(angel.raisedUsdt, '2000');
  assert.equal(angel.raisedUsdValue, '2000');
  assert.equal(priv.raisedUsdt, '500');
  assert.equal(priv.raisedUsdValue, '500');
  assert.deepEqual(angel.sellers, []);
  assert.deepEqual(priv.sellers, []);
});

test('subdomain proxy blocks path traversal and malformed cookies/slugs never return 500', async () => {
  const seen = [];
  env.ASSETS = {
    fetch: async (input) => {
      seen.push(new URL(typeof input === 'string' || input instanceof URL ? input : input.url).pathname);
      return new Response('ok', { status: 200 });
    },
  };
  const traversal = await worker.fetch(new Request('https://foundation.sphinxfnd.org/..%2fadmin'), env, {});
  assert.equal(traversal.status, 404);
  const wpTraversal = await worker.fetch(new Request('https://whitepaper.sphinxfnd.org/%2e%2e%2fsecret'), env, {});
  assert.equal(wpTraversal.status, 404);
  const blocksBackslash = await worker.fetch(new Request('https://blocks.sphinxfnd.org/..%5csecret'), env, {});
  assert.equal(blocksBackslash.status, 404);
  const wpDoubleSlash = await worker.fetch(new Request('https://whitepaper.sphinxfnd.org//evil.example'), env, {});
  assert.equal(wpDoubleSlash.status, 404);
  assert.deepEqual(seen, []);

  const valid = await worker.fetch(new Request('https://foundation.sphinxfnd.org/about'), env, {});
  assert.equal(valid.status, 200);
  assert.deepEqual(seen, ['/fnd/about']);

  const badCookie = await call('/api/auth/me', { cookie: 'spx_session=%E0%A4%A' });
  assert.equal(badCookie.response.status, 401);

  const badSlug = await call('/api/blog/%E0%A4%A');
  assert.equal(badSlug.response.status, 404);
});

test('admin config rejects malformed treasury payloads and stages cannot shrink below reserved allocations', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');

  const badTreasury = await call('/api/admin/config', {
    method: 'PUT',
    cookie: admin.cookie,
    body: { treasury: { networks: { 'Ethereum (ERC-20)': null } } },
  });
  assert.equal(badTreasury.response.status, 400);

  const arrayTreasury = await call('/api/admin/config', {
    method: 'PUT',
    cookie: admin.cookie,
    body: { treasury: [] },
  });
  assert.equal(arrayTreasury.response.status, 400);

  const invite = await createInvite(admin.cookie, 'Cap Guard Investor', 'cap-guard@example.test');
  await acceptInvite(invite.inviteUrl);
  const investorId = db.raw.prepare('SELECT id FROM investors WHERE email=?').get('cap-guard@example.test').id;
  db.raw.prepare(`INSERT INTO investments(id,investor_id,sale_stage_id,chain,asset,tx_hash,amount_usdt,amount_usdt_micros,token_price_snapshot,allocation_spx,allocation_units,payment_status,treasury_wallet,sender_wallet,submitted_at)
    VALUES('cap-inv-1',?,'public','Ethereum (ERC-20)','USDT',?,'500',500000000,'0.5','1000','100000000000','Verified','0x1111111111111111111111111111111111111111','0x2222222222222222222222222222222222222222',?)`)
    .run(investorId, `0x${'c'.repeat(64)}`, new Date().toISOString());

  const blockedActivate = await call('/api/admin/stages', {
    method: 'PUT',
    cookie: admin.cookie,
    body: {
      id: 'public',
      status: 'Active',
      enabled: true,
      tokenPrice: '0.5',
      minInvestmentUsdt: '10',
      maxInvestmentUsdt: '10000',
      tokenAllocationCap: '10000',
      startDate: '2026-01-01',
      endDate: '2027-01-01',
    },
  });
  assert.equal(blockedActivate.response.status, 409);
  assert.equal(blockedActivate.value.code, 'SELLER_POOLS_REQUIRED');

  const shrinkCap = await call('/api/admin/stages', {
    method: 'PUT',
    cookie: admin.cookie,
    body: {
      id: 'public',
      status: 'Paused',
      enabled: false,
      tokenPrice: '0.5',
      minInvestmentUsdt: '10',
      maxInvestmentUsdt: '10000',
      tokenAllocationCap: '500',
      startDate: '2026-01-01',
      endDate: '2027-01-01',
    },
  });
  assert.equal(shrinkCap.response.status, 409);
  assert.match(shrinkCap.value.error, /cannot be lowered/i);
});

test('over-cap payment submission returns 409 without phantom notifications or audit events', async () => {
  env.PAYMENTS_ENABLED = 'true';
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');
  const invite = await createInvite(admin.cookie, 'Overcap Investor', 'overcap@example.test');
  const investor = await acceptInvite(invite.inviteUrl);
  const investorId = db.raw.prepare('SELECT id FROM investors WHERE email=?').get('overcap@example.test').id;
  db.raw.prepare("UPDATE investors SET account_status='Verified', spif_address=?, spif_status='verified' WHERE id=?")
    .run(`SPIF ${'A'.repeat(64)}`, investorId);

  const today = new Date().toISOString().slice(0, 10);
  // Direct wallet changes via /api/admin/config must fail closed (timelock required)
  const directTreasury = await call('/api/admin/config', {
    method: 'PUT',
    cookie: admin.cookie,
    body: {
      treasury: {
        networks: {
          'Ethereum (ERC-20)': {
            address: '0x1111111111111111111111111111111111111111',
            contractAddress: '0x2222222222222222222222222222222222222222',
          },
        },
      },
    },
  });
  assert.equal(directTreasury.response.status, 409);
  assert.equal(directTreasury.value.code, 'TREASURY_TIMELOCK_REQUIRED');

  // Seed treasury purely inside test DB to verify payment cap rejection logic
  db.raw.prepare("UPDATE portal_config SET value_json=? WHERE key='treasury'").run(JSON.stringify({
    networks: {
      'Ethereum (ERC-20)': {
        address: '0x1111111111111111111111111111111111111111',
        contractAddress: '0x2222222222222222222222222222222222222222',
        assetSymbol: 'USDT',
      },
    },
  }));
  // Production API must refuse activating a stage while seller pools are blank
  const blockedStage = await call('/api/admin/stages', {
    method: 'PUT',
    cookie: admin.cookie,
    body: {
      id: 'public',
      status: 'Active',
      enabled: true,
      tokenPrice: '1',
      minInvestmentUsdt: '1',
      maxInvestmentUsdt: '1000',
      tokenAllocationCap: '50',
      startDate: today,
      endDate: today,
    },
  });
  assert.equal(blockedStage.response.status, 409);
  assert.equal(blockedStage.value.code, 'SELLER_POOLS_REQUIRED');

  // Seed active stage purely inside test DB to verify payment cap rejection logic
  db.raw.prepare(`UPDATE sale_stages SET status='Active', enabled=1, token_price='1', min_investment_usdt='1',
    max_investment_usdt='1000', token_allocation_cap='50', start_date=?, end_date=? WHERE id='public'`)
    .run(today, today);

  const notificationsBefore = db.raw.prepare('SELECT COUNT(*) AS count FROM notifications').get().count;
  const auditsBefore = db.raw.prepare("SELECT COUNT(*) AS count FROM audit_events WHERE action='Submitted Payment'").get().count;

  const overcap = await call('/api/payments', {
    method: 'POST',
    cookie: investor.cookie,
    body: {
      stageId: 'public',
      chain: 'Ethereum (ERC-20)',
      asset: 'USDT',
      txHash: `0x${'f'.repeat(64)}`,
      senderWallet: '0x3333333333333333333333333333333333333333',
      usdtAmount: '100',
    },
  });
  assert.equal(overcap.response.status, 409);

  const notificationsAfter = db.raw.prepare('SELECT COUNT(*) AS count FROM notifications').get().count;
  const auditsAfter = db.raw.prepare("SELECT COUNT(*) AS count FROM audit_events WHERE action='Submitted Payment'").get().count;
  assert.equal(notificationsAfter, notificationsBefore);
  assert.equal(auditsAfter, auditsBefore);
});

test('unconfigured treasury shows "Not yet available" and rejects quotes and orders on Worker', async () => {
  env.PAYMENTS_ENABLED = 'false';
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, '');
  const invite = await createInvite(admin.cookie, 'Unavailable Investor', 'unavail@example.test');
  const investor = await acceptInvite(invite.inviteUrl);
  const investorId = db.raw.prepare('SELECT id FROM investors WHERE email=?').get('unavail@example.test').id;
  db.raw.prepare("UPDATE investors SET account_status='Verified', spif_address=?, spif_status='verified' WHERE id=?")
    .run(`SPIF ${'B'.repeat(64)}`, investorId);

  const pub = await call('/api/public/treasury');
  assert.equal(pub.response.status, 200);
  for (const asset of pub.value.assets) {
    assert.equal(asset.configured, false);
    assert.equal(asset.availabilityLabel, 'Not yet available');
    for (const net of asset.networks) {
      assert.equal(net.configured, false);
      assert.equal(net.availabilityLabel, 'Not yet available');
    }
  }

  const portal = await call('/api/portal', { cookie: investor.cookie });
  assert.equal(portal.response.status, 200);
  assert.equal(portal.value.realPaymentsEnabled, false);
  for (const net of Object.values(portal.value.treasuryConfig.networks)) {
    assert.equal(net.address, '');
    assert.equal(net.contractAddress, '');
    assert.equal(net.configured, false);
    assert.equal(net.availabilityLabel, 'Not yet available');
  }

  // With PAYMENTS_ENABLED=false, quotes and payments stay fail-closed (403)
  const closedQuote = await call('/api/investor/quote', {
    method: 'POST',
    cookie: investor.cookie,
    body: { chain: 'Ethereum (ERC-20)', asset: 'USDT' },
  });
  assert.equal(closedQuote.response.status, 403);
  assert.match(closedQuote.value.error, /not yet available/i);

  const closedOrder = await call('/api/payments', {
    method: 'POST',
    cookie: investor.cookie,
    body: {
      stageId: 'public',
      chain: 'Ethereum (ERC-20)',
      asset: 'USDT',
      txHash: `0x${'a'.repeat(64)}`,
      senderWallet: '0x3333333333333333333333333333333333333333',
      usdtAmount: '100',
    },
  });
  assert.equal(closedOrder.response.status, 403);

  // Even if PAYMENTS_ENABLED were toggled true with an active stage, blank treasury must reject quotes & orders (503)
  env.PAYMENTS_ENABLED = 'true';
  const today = new Date().toISOString().slice(0, 10);
  db.raw.prepare(`UPDATE sale_stages SET status='Active', enabled=1, token_price='1', min_investment_usdt='1',
    max_investment_usdt='1000', token_allocation_cap='500', start_date=?, end_date=? WHERE id='public'`)
    .run(today, today);

  for (const [chain, asset, txHash, senderWallet] of [
    ['Ethereum (ERC-20)', 'USDT', `0x${'b'.repeat(64)}`, '0x3333333333333333333333333333333333333333'],
    ['TRON (TRC-20)', 'USDT', 'c'.repeat(64), 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb'],
    ['Bitcoin (Native SegWit)', 'BTC', 'd'.repeat(64), 'bc1qexample'],
    ['Zcash (Transparent)', 'ZEC', 'e'.repeat(64), 't1example'],
    ['Ethereum (ETH)', 'ETH', `0x${'d'.repeat(64)}`, '0x3333333333333333333333333333333333333333'],
  ]) {
    const q = await call('/api/investor/quote', {
      method: 'POST',
      cookie: investor.cookie,
      body: { chain, asset },
    });
    assert.equal(q.response.status, 503, `Expected 503 quote for ${chain}`);
    assert.equal(q.value.code, 'TREASURY_NOT_CONFIGURED');
    assert.match(q.value.error, /not yet available/i);

    const p = await call('/api/payments', {
      method: 'POST',
      cookie: investor.cookie,
      body: { stageId: 'public', chain, asset, txHash, senderWallet, usdtAmount: '100' },
    });
    assert.equal(p.response.status, 503, `Expected 503 payment for ${chain}`);
    assert.equal(p.value.code, 'TREASURY_NOT_CONFIGURED');
    assert.match(p.value.error, /not yet available/i);
  }
});

// ---------------------------------------------------------------------------
// Watch-only multi-asset checkout + Governance + WebAuthn passkey tests
// ---------------------------------------------------------------------------

function makeTestXpubs() {
  // Deterministic test-only BIP-39 mnemonic (never used in production)
  const testMnemonic = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
  const seed = mnemonicToSeedSync(testMnemonic);
  const root = HDKey.fromMasterSeed(seed);
  const account = root.derive("m/84'/0'/0'");
  return {
    xpub: account.publicExtendedKey,
    xprv: account.privateExtendedKey,
  };
}

async function setupCheckoutInvestor(email = 'checkout@example.test') {
  const admin = await login(ADMIN_EMAIL, '');
  const invite = await createInvite(admin.cookie, 'Checkout Investor', email);
  const investor = await acceptInvite(invite.inviteUrl);
  const investorId = db.raw.prepare('SELECT id FROM investors WHERE email=?').get(email).id;
  db.raw.prepare("UPDATE investors SET account_status='Verified', spif_address=?, spif_status='verified' WHERE id=?")
    .run(`SPIF ${crypto.randomUUID().replaceAll('-', '').padEnd(64, 'A').slice(0, 64).toUpperCase()}`, investorId);
  return { admin, investor, investorId };
}

test('watch-only checkout assigns monotonic unique indices, enforces blank seller pools, all 8 routes, and concurrent stage caps', async () => {
  const { xpub, xprv } = makeTestXpubs();
  assert.throws(() => normalizeWatchOnlyXpub(xprv), /private keys are strictly forbidden/i);

  await bootstrapAdmin();
  const { investor } = await setupCheckoutInvestor('multi@example.test');
  const today = new Date().toISOString().slice(0, 10);
  db.raw.prepare(`UPDATE sale_stages SET status='Active', enabled=1, token_price='0.10', min_investment_usdt='1',
    max_investment_usdt='100000', token_allocation_cap='3000', start_date=?, end_date=? WHERE id='public'`)
    .run(today, today);

  env.PAYMENTS_ENABLED = 'true';
  env.BTC_WATCH_ONLY_XPUB = xpub;
  env.ZEC_WATCH_ONLY_XPUB = xpub;
  env.EVM_WATCH_ONLY_XPUB = xpub;
  env.TRON_WATCH_ONLY_XPUB = xpub;

  setWorkerPriceFeedForTests(async (asset) => {
    const rates = {
      BTC: 100_000_000_000n, // $100,000
      ETH: 2_000_000_000n,   // $2,000
      ZEC: 50_000_000n,      // $50
      USDT: 1_000_000n,      // $1
    };
    return { asset, rateUsdMicro: rates[asset], fetchedAtMs: Date.now(), sourceHealthy: true, source: 'test' };
  });

  try {
    // 1. Blank seller pools must still reject quotes even when xpubs and PAYMENTS_ENABLED=true are set
    const blocked = await call('/api/investor/quote', {
      method: 'POST', cookie: investor.cookie,
      body: { stageId: 'public', network: 'Bitcoin (Native SegWit)', asset: 'BTC', amount: '0.001' },
    });
    assert.equal(blocked.response.status, 409);
    assert.equal(blocked.value.code, 'SELLER_POOLS_REQUIRED');

    // 2. Enable test-only seller pools for quote/checkout verification
    setStageSellersForTests({ public: [['public_ico_pool', 'Test Pool', '3000']] });

    // Stale price feed fails closed with 503
    setWorkerPriceFeedForTests(async (asset) => ({
      asset, rateUsdMicro: 100_000_000_000n, fetchedAtMs: Date.now() - 6 * 60 * 1000, sourceHealthy: true,
    }));
    const stale = await call('/api/investor/quote', {
      method: 'POST', cookie: investor.cookie,
      body: { stageId: 'public', network: 'Bitcoin (Native SegWit)', asset: 'BTC', amount: '0.001' },
    });
    assert.equal(stale.response.status, 503);
    assert.equal(stale.value.code, 'PRICE_FEED_STALE');

    // Restore fresh price feed
    setWorkerPriceFeedForTests(async (asset) => ({
      asset,
      rateUsdMicro: { BTC: 100_000_000_000n, ETH: 2_000_000_000n, ZEC: 50_000_000n, USDT: 1_000_000n }[asset],
      fetchedAtMs: Date.now(),
      sourceHealthy: true,
    }));

    // 3. Verify all 8 routes derive valid distinct addresses (incl. BSC 18-decimal USDT)
    const routes = [
      ['Bitcoin (Native SegWit)', 'BTC', '0.0001', /^bc1q/],        // $10 -> 100 SPX
      ['Zcash (Transparent)', 'ZEC', '0.2', /^t1/],                  // $10 -> 100 SPX
      ['Ethereum (ETH)', 'ETH', '0.005', /^0x[0-9a-f]{40}$/],        // $10 -> 100 SPX
      ['Ethereum (ERC-20)', 'USDT', '10', /^0x[0-9a-f]{40}$/],       // $10 -> 100 SPX
      ['Arbitrum One', 'USDT', '10', /^0x[0-9a-f]{40}$/],            // $10 -> 100 SPX
      ['BNB Smart Chain (BEP-20)', 'USDT', '10.123456789', /^0x[0-9a-f]{40}$/], // 18 decimals!
      ['Polygon (POS)', 'USDT', '10', /^0x[0-9a-f]{40}$/],           // $10 -> 100 SPX
      ['TRON (TRC-20)', 'USDT', '10', /^T[1-9A-HJ-NP-Za-km-z]{33}$/], // $10 -> 100 SPX
    ];
    const seenAddrs = new Set();
    for (const [network, asset, amount, pattern] of routes) {
      const res = await call('/api/investor/quote', {
        method: 'POST', cookie: investor.cookie,
        body: { stageId: 'public', network, asset, amount },
      });
      assert.equal(res.response.status, 201, `${network}: ${JSON.stringify(res.value)}`);
      assert.match(res.value.order.depositAddress, pattern);
      assert.ok(!seenAddrs.has(res.value.order.depositAddress.toLowerCase()), 'Address must never be reused');
      seenAddrs.add(res.value.order.depositAddress.toLowerCase());
      if (network === 'BNB Smart Chain (BEP-20)') {
        assert.equal(res.value.order.assetDecimals, 18);
      }
    }

    // 4. Concurrent BTC quotes assign strictly monotonic indices & enforce remaining cap atomically
    // Remaining cap = 3000 - (7*100 + 101.23456789) = ~2198.76543211 SPX
    // Each 0.001 BTC quote = $100 = 1000 SPX -> only 2 can succeed concurrently out of 5!
    const concurrent = await Promise.all(
      Array.from({ length: 5 }, () => call('/api/investor/quote', {
        method: 'POST', cookie: investor.cookie,
        body: { stageId: 'public', network: 'Bitcoin (Native SegWit)', asset: 'BTC', amount: '0.001' },
      })),
    );
    const createdOrders = concurrent.filter((r) => r.response.status === 201);
    const rejectedOrders = concurrent.filter((r) => r.response.status === 409 && r.value.code === 'STAGE_CAP_EXCEEDED');
    assert.equal(createdOrders.length, 2, `Expected exactly 2 quotes under cap, got ${createdOrders.length}`);
    assert.equal(rejectedOrders.length, 3);
    const btcIndices = createdOrders.map((r) => Number(r.value.order.derivationPath.split('/').pop()));
    assert.equal(new Set(btcIndices).size, 2, 'Concurrent quotes must receive strictly unique indices');
  } finally {
    setStageSellersForTests(null);
    setWorkerPriceFeedForTests(null);
  }
});

test('verify enforces single credit per output, quote lock expiry, confirmations, and reorg hold revocation', async () => {
  const { xpub } = makeTestXpubs();
  await bootstrapAdmin();
  const { investor } = await setupCheckoutInvestor('verify@example.test');
  const today = new Date().toISOString().slice(0, 10);
  db.raw.prepare(`UPDATE sale_stages SET status='Active', enabled=1, token_price='0.10', min_investment_usdt='1',
    max_investment_usdt='10000', token_allocation_cap='50000', start_date=?, end_date=? WHERE id='public'`)
    .run(today, today);

  env.PAYMENTS_ENABLED = 'true';
  env.BTC_WATCH_ONLY_XPUB = xpub;
  env.ZEC_WATCH_ONLY_XPUB = xpub;
  setStageSellersForTests({ public: [['public_ico_pool', 'Test Pool', '50000']] });
  setWorkerPriceFeedForTests(async (asset) => ({
    asset,
    rateUsdMicro: asset === 'BTC' ? 100_000_000_000n : 50_000_000n,
    fetchedAtMs: Date.now(),
    sourceHealthy: true,
  }));

  try {
    const q1 = await call('/api/investor/quote', {
      method: 'POST', cookie: investor.cookie,
      body: { stageId: 'public', network: 'Bitcoin (Native SegWit)', asset: 'BTC', amount: '0.001' },
    });
    const q2 = await call('/api/investor/quote', {
      method: 'POST', cookie: investor.cookie,
      body: { stageId: 'public', network: 'Bitcoin (Native SegWit)', asset: 'BTC', amount: '0.001' },
    });
    const qLate = await call('/api/investor/quote', {
      method: 'POST', cookie: investor.cookie,
      body: { stageId: 'public', network: 'Bitcoin (Native SegWit)', asset: 'BTC', amount: '0.001' },
    });
    const qZec = await call('/api/investor/quote', {
      method: 'POST', cookie: investor.cookie,
      body: { stageId: 'public', network: 'Zcash (Transparent)', asset: 'ZEC', amount: '2' },
    });
    assert.equal(q1.response.status, 201);
    assert.equal(q2.response.status, 201);
    assert.equal(qLate.response.status, 201);
    assert.equal(qZec.response.status, 201);

    const txid1 = '1'.repeat(64);
    // Below minConfirmations -> Pending Verification
    setWorkerDepositVerifierForTests(async (p) => ({
      found: true, txid: p.txid, network: p.network, asset: p.asset, tokenContract: null,
      confirmations: 1, receivedUnits: 100_000n, blockHeight: 900_000, blockHash: 'a'.repeat(64),
      outputRefs: [{ outputRef: 'vout:0', amountUnits: 100_000n }], confirmed: false, sourceCount: 1, sourcesAgreed: true,
    }));
    const pending = await call(`/api/investor/orders/${q1.value.order.id}/verify`, {
      method: 'POST', cookie: investor.cookie, body: { txHash: txid1 },
    });
    assert.equal(pending.response.status, 200);
    assert.equal(pending.value.order.paymentStatus, 'Pending Verification');

    // Reaches 3 confirmations -> Confirmed + credited
    setWorkerDepositVerifierForTests(async (p) => ({
      found: true, txid: p.txid, network: p.network, asset: p.asset, tokenContract: null,
      confirmations: 3, receivedUnits: 100_000n, blockHeight: 900_000, blockHash: 'a'.repeat(64),
      outputRefs: [{ outputRef: 'vout:0', amountUnits: 100_000n }], confirmed: true, sourceCount: 1, sourcesAgreed: true,
    }));
    const confirmed = await call(`/api/investor/orders/${q1.value.order.id}/verify`, {
      method: 'POST', cookie: investor.cookie, body: { txHash: txid1 },
    });
    assert.equal(confirmed.response.status, 200);
    assert.equal(confirmed.value.order.paymentStatus, 'Confirmed');
    assert.equal(confirmed.value.order.creditedSpx, '1000');

    // Replay same (network, txHash, vout:0) on q2 -> strictly blocked (409 OUTPUT_ALREADY_CREDITED)
    const replay = await call(`/api/investor/orders/${q2.value.order.id}/verify`, {
      method: 'POST', cookie: investor.cookie, body: { txHash: txid1 },
    });
    assert.equal(replay.response.status, 409);
    assert.equal(replay.value.code, 'OUTPUT_ALREADY_CREDITED');

    // Block hash change on q1 -> Reorg Hold + revokes credit + marks output revoked
    setWorkerDepositVerifierForTests(async (p) => ({
      found: true, txid: p.txid, network: p.network, asset: p.asset, tokenContract: null,
      confirmations: 3, receivedUnits: 100_000n, blockHeight: 900_000, blockHash: 'b'.repeat(64),
      outputRefs: [{ outputRef: 'vout:0', amountUnits: 100_000n }], confirmed: true, sourceCount: 1, sourcesAgreed: true,
    }));
    const reorg = await call(`/api/investor/orders/${q1.value.order.id}/verify`, {
      method: 'POST', cookie: investor.cookie, body: { txHash: txid1 },
    });
    assert.equal(reorg.response.status, 200);
    assert.equal(reorg.value.order.paymentStatus, 'Reorg Hold');
    assert.equal(reorg.value.order.creditedSpx, '0');
    const outRow = db.raw.prepare('SELECT status FROM ico_credited_outputs WHERE order_id=?').get(q1.value.order.id);
    assert.equal(outRow.status, 'revoked');

    // Late transfer after 15-minute quote lock expires -> Expired with refund flagged
    db.raw.prepare('UPDATE ico_orders SET quote_expires_at_ms=? WHERE id=?').run(Date.now() - 1000, qLate.value.order.id);
    setWorkerDepositVerifierForTests(async (p) => ({
      found: true, txid: p.txid, network: p.network, asset: p.asset, tokenContract: null,
      confirmations: 5, receivedUnits: 100_000n, blockHeight: 900_010, blockHash: 'c'.repeat(64),
      outputRefs: [{ outputRef: 'vout:1', amountUnits: 100_000n }], confirmed: true, sourceCount: 1, sourcesAgreed: true,
    }));
    const late = await call(`/api/investor/orders/${qLate.value.order.id}/verify`, {
      method: 'POST', cookie: investor.cookie, body: { txHash: '2'.repeat(64) },
    });
    assert.equal(late.response.status, 200);
    assert.equal(late.value.order.paymentStatus, 'Expired');
    assert.equal(late.value.order.settlementOutcome, 'late_transfer');
    assert.equal(late.value.order.refundAmount, '0.001');

    // ZEC dual-source disagreement holds order
    setWorkerDepositVerifierForTests(async (p) => ({
      found: true, txid: p.txid, network: p.network, asset: p.asset, tokenContract: null,
      confirmations: 12, receivedUnits: 200_000_000n, blockHeight: 2_500_000, blockHash: 'd'.repeat(64),
      outputRefs: [{ outputRef: 'vout:0', amountUnits: 200_000_000n }], confirmed: false, sourceCount: 1, sourcesAgreed: false,
    }));
    const zecHold = await call(`/api/investor/orders/${qZec.value.order.id}/verify`, {
      method: 'POST', cookie: investor.cookie, body: { txHash: '3'.repeat(64) },
    });
    assert.equal(zecHold.response.status, 200);
    assert.equal(zecHold.value.order.paymentStatus, 'Pending Verification');
    assert.equal(zecHold.value.order.creditedSpx, '0');
  } finally {
    setStageSellersForTests(null);
    setWorkerPriceFeedForTests(null);
    setWorkerDepositVerifierForTests(null);
  }
});

test('two-approval 24-hour treasury timelock, 48-hour recovery hold, and ES256 WebAuthn passkey enforcement', async () => {
  const { xpub, xprv } = makeTestXpubs();
  await bootstrapAdmin();
  const admin1 = await login(ADMIN_EMAIL, '');

  // Create a second admin user with active TOTP MFA session directly in D1 for distinct approver testing
  const admin2Email = 'approver2@example.test';
  const admin2Id = 'admin-2-test';
  const nowSec = Math.floor(Date.now() / 1000);
  db.raw.prepare("INSERT INTO users (id, email, name, role, firebase_uid, status, disabled, created_at) VALUES (?, ?, 'Approver 2', 'admin', 'uid-admin-2', 'active', 0, ?)")
    .run(admin2Id, admin2Email, nowSec);
  const admin2Token = 'admin2-mfa-tok';
  const admin2Csrf = 'admin2-csrf-tok';
  db.raw.prepare("INSERT INTO admin_mfa_sessions (token_hash, csrf_hash, system, subject, email, role, expires_at, created_at) VALUES (?, ?, 'ico', ?, ?, 'admin', ?, ?)")
    .run(await sha256(admin2Token), await sha256(admin2Csrf), admin2Id, admin2Email, nowSec + 1800, nowSec);
  const admin2Cookie = `admin_mfa_session=${admin2Token}; admin_mfa_csrf=${admin2Csrf}`;

  // Fails closed without 2 distinct approvers configured
  const noApprovers = await call('/api/admin/treasury/proposals', {
    method: 'POST', cookie: admin1.cookie,
    body: { summary: 'Set BTC watch-only xpub', payload: { btcWatchXpub: xpub } },
  });
  assert.equal(noApprovers.response.status, 503);
  assert.equal(noApprovers.value.code, 'TREASURY_APPROVERS_UNCONFIGURED');

  env.TREASURY_APPROVER_EMAILS = `${ADMIN_EMAIL},${admin2Email}`;

  // Rejects xprv inside proposal
  const badXprv = await call('/api/admin/treasury/proposals', {
    method: 'POST', cookie: admin1.cookie,
    body: { summary: 'Attempt xprv upload', payload: { btcWatchXpub: xprv } },
  });
  assert.equal(badXprv.response.status, 400);

  // Valid proposal starts at 1/2 approvals
  const prop = await call('/api/admin/treasury/proposals', {
    method: 'POST', cookie: admin1.cookie,
    body: { summary: 'Set BTC watch-only xpub', payload: { btcWatchXpub: xpub } },
  });
  assert.equal(prop.response.status, 201, JSON.stringify(prop.value));
  const propId = prop.value.id;

  // Self-approval blocked
  const selfApprove = await call(`/api/admin/treasury/proposals/${propId}/approve`, {
    method: 'POST', cookie: admin1.cookie, body: {},
  });
  assert.equal(selfApprove.response.status, 409);
  assert.equal(selfApprove.value.code, 'DISTINCT_APPROVER_REQUIRED');

  // Second distinct approver moves status to Ready
  const secondApprove = await call(`/api/admin/treasury/proposals/${propId}/approve`, {
    method: 'POST', cookie: admin2Cookie, body: {},
  });
  assert.equal(secondApprove.response.status, 200);
  assert.equal(secondApprove.value.status, 'Ready');

  // Execution blocked before 24 hours elapse
  const tooEarly = await call(`/api/admin/treasury/proposals/${propId}/execute`, {
    method: 'POST', cookie: admin1.cookie, body: {},
  });
  assert.equal(tooEarly.response.status, 409);
  assert.equal(tooEarly.value.code, 'TIMELOCK_ACTIVE');

  // Test ES256 WebAuthn passkey registration, enforcement, and assertion
  env.OWNER_REQUIRE_PASSKEY = 'true';
  const blockedNoPasskey = await call(`/api/admin/treasury/proposals/${propId}/execute`, {
    method: 'POST', cookie: admin1.cookie, body: {},
  });
  assert.equal(blockedNoPasskey.response.status, 403);
  assert.equal(blockedNoPasskey.value.code, 'PASSKEY_ENROLLMENT_REQUIRED');

  const keyPair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const xBytes = Buffer.from(jwk.x, 'base64url');
  const yBytes = Buffer.from(jwk.y, 'base64url');
  const regOpts = await call('/api/auth/passkey/register/options', { method: 'POST', cookie: admin1.cookie, body: {} });
  assert.equal(regOpts.response.status, 200);

  // Build minimal CBOR COSE ES256 key & attestationObject
  const coseKey = Buffer.concat([
    Buffer.from([0xa5, 0x01, 0x02, 0x03, 0x26, 0x20, 0x01, 0x21, 0x58, 0x20]), xBytes,
    Buffer.from([0x22, 0x58, 0x20]), yBytes,
  ]);
  const credId = Buffer.from('test-cred-id-0001');
  const rpHash = createHash('sha256').update('investor.sphinxfnd.org').digest();
  const flags = Buffer.from([0x45]); // UP | UV | AT
  const signCount0 = Buffer.alloc(4);
  const aaguid = Buffer.alloc(16);
  const credLen = Buffer.from([(credId.length >> 8) & 0xff, credId.length & 0xff]);
  const authData = Buffer.concat([rpHash, flags, signCount0, aaguid, credLen, credId, coseKey]);
  const attPrefix = Buffer.from([0xa1, 0x68, ...Buffer.from('authData'), 0x58, authData.length]);
  const attestationObject = Buffer.concat([attPrefix, authData]).toString('base64url');
  const regClientData = Buffer.from(JSON.stringify({
    type: 'webauthn.create', challenge: regOpts.value.options.challenge, origin: 'https://investor.sphinxfnd.org',
  })).toString('base64url');

  const regVerify = await call('/api/auth/passkey/register/verify', {
    method: 'POST', cookie: admin1.cookie,
    body: { challengeId: regOpts.value.challengeId, label: 'Test YubiKey', credential: { response: { clientDataJSON: regClientData, attestationObject } } },
  });
  assert.equal(regVerify.response.status, 201, JSON.stringify(regVerify.value));

  // Helper to convert P1363 64-byte ECDSA sig to DER for WebAuthn assertion payload
  const p1363ToDer = (raw) => {
    const encInt = (buf) => {
      let i = 0; while (i < buf.length - 1 && buf[i] === 0) i++;
      const s = buf.subarray(i);
      const pad = (s[0] & 0x80) ? Buffer.concat([Buffer.from([0]), s]) : s;
      return Buffer.concat([Buffer.from([0x02, pad.length]), pad]);
    };
    const body = Buffer.concat([encInt(raw.subarray(0, 32)), encInt(raw.subarray(32, 64))]);
    return Buffer.concat([Buffer.from([0x30, body.length]), body]);
  };

  // Sign WebAuthn assertion with signCount = 1
  const authOpts = await call('/api/auth/passkey/auth/options', { method: 'POST', cookie: admin1.cookie, body: {} });
  assert.equal(authOpts.response.status, 200);
  const authClientDataBytes = Buffer.from(JSON.stringify({
    type: 'webauthn.get', challenge: authOpts.value.options.challenge, origin: 'https://investor.sphinxfnd.org',
  }));
  const authCount1 = Buffer.from([0, 0, 0, 1]);
  const getAuthData = Buffer.concat([rpHash, Buffer.from([0x05]), authCount1]); // UP | UV
  const signedData = Buffer.concat([getAuthData, createHash('sha256').update(authClientDataBytes).digest()]);
  const rawSig = Buffer.from(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keyPair.privateKey, signedData));
  const authVerify = await call('/api/auth/passkey/auth/verify', {
    method: 'POST', cookie: admin1.cookie,
    body: {
      challengeId: authOpts.value.challengeId,
      credential: {
        id: credId.toString('base64url'),
        response: {
          clientDataJSON: authClientDataBytes.toString('base64url'),
          authenticatorData: getAuthData.toString('base64url'),
          signature: p1363ToDer(rawSig).toString('base64url'),
        },
      },
    },
  });
  assert.equal(authVerify.response.status, 200, JSON.stringify(authVerify.value));

  // Fast-forward 24h timelock and execute proposal
  db.raw.prepare('UPDATE treasury_proposals SET execute_after_ms=? WHERE id=?').run(Date.now() - 1000, propId);
  const exec = await call(`/api/admin/treasury/proposals/${propId}/execute`, {
    method: 'POST', cookie: admin1.cookie, body: {},
  });
  assert.equal(exec.response.status, 200, JSON.stringify(exec.value));
  const storedCfg = JSON.parse(db.raw.prepare("SELECT value_json FROM portal_config WHERE key='treasury'").get().value_json);
  assert.equal(storedCfg.btcWatchXpub, xpub);

  // Public portal response reports configured without exposing raw xpub
  const portal = await call('/api/portal', { cookie: admin1.cookie });
  assert.equal(portal.value.treasuryConfig.xpubConfigured.btc_p2wpkh, true);
  assert.equal(portal.value.treasuryConfig.btcWatchXpub, undefined);

  // 48-hour recovery hold lifecycle
  const holdReq = await call('/api/auth/recovery-hold', {
    method: 'POST', cookie: admin1.cookie, body: { reason: 'Lost hardware security key' },
  });
  assert.equal(holdReq.response.status, 201);
  const holdId = holdReq.value.id;

  const earlyComplete = await call(`/api/auth/recovery-hold/${holdId}/complete`, {
    method: 'POST', cookie: admin1.cookie, body: {},
  });
  assert.equal(earlyComplete.response.status, 409);
  assert.equal(earlyComplete.value.code, 'RECOVERY_HOLD_ACTIVE');

  db.raw.prepare('UPDATE recovery_holds SET unlock_after_ms=? WHERE id=?').run(Date.now() - 1000, holdId);
  const unapprovedComplete = await call(`/api/auth/recovery-hold/${holdId}/complete`, {
    method: 'POST', cookie: admin1.cookie, body: {},
  });
  assert.equal(unapprovedComplete.response.status, 409);
  assert.equal(unapprovedComplete.value.code, 'OWNER_REVIEW_REQUIRED');

  const ownerApprove = await call(`/api/admin/recovery-holds/${holdId}/approve`, {
    method: 'POST', cookie: admin1.cookie, body: {},
  });
  assert.equal(ownerApprove.response.status, 200);
  const doneHold = await call(`/api/auth/recovery-hold/${holdId}/complete`, {
    method: 'POST', cookie: admin1.cookie, body: {},
  });
  assert.equal(doneHold.response.status, 200);
  assert.equal(doneHold.value.status, 'Completed');
});

test('Worker verifier SSRF guards, testnet contract enforcement, and deterministic HD address derivation', () => {
  const { xpub } = makeTestXpubs();
  assert.match(deriveDepositAddressForNetwork('Bitcoin (Native SegWit)', xpub, 0).address, /^bc1q/);
  assert.match(deriveDepositAddressForNetwork('Zcash (Transparent)', xpub, 0).address, /^t1/);
  assert.match(deriveDepositAddressForNetwork('Ethereum (ETH)', xpub, 0).address, /^0x[0-9a-f]{40}$/);
  assert.match(deriveDepositAddressForNetwork('TRON (TRC-20)', xpub, 0).address, /^T[1-9A-HJ-NP-Za-km-z]{33}$/);

  assert.throws(() => validateHttpsEndpoint('http://rpc.example.com', 'RPC'), /HTTPS/);
  assert.throws(() => validateHttpsEndpoint('https://127.0.0.1/rpc', 'RPC'), /public HTTPS/);
  assert.throws(() => validateHttpsEndpoint('https://169.254.169.254/latest', 'RPC'), /public HTTPS/);
  assert.throws(() => validateHttpsEndpoint('https://user:pass@rpc.example.com', 'RPC'), /credentials/);
  assert.throws(
    () => resolveExpectedTokenContractForNetwork('Ethereum (ERC-20)', '0xdAC17F958D2ee523a2206206994597C13D831ec7', { ICO_NETWORK_MODE: 'testnet' }),
    /TESTNET_TOKEN_CONTRACT_REQUIRED/,
  );
  assert.equal(
    resolveExpectedTokenContractForNetwork('Ethereum (ERC-20)', '0xdAC17F958D2ee523a2206206994597C13D831ec7', {
      ICO_NETWORK_MODE: 'testnet',
      ETH_USDT_TESTNET_CONTRACT: '0x1111111111111111111111111111111111111111',
    }),
    '0x1111111111111111111111111111111111111111',
  );
});

test('Investor & Admin auth: Google-only, 4-step registration, 3-step login, peppered HMAC rotation, 80-bit codes, step-order enforcement, legacy blocking, lockout, and 48h hold', async () => {
  env.BOOTSTRAP_ADMIN_EMAIL = 'foundersphinx@gmail.com';
  const now = Math.floor(Date.now() / 1000);
  const recoveryAlphabet = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}(-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}){3}$/;

  // Seed invited investor
  db.raw.prepare("INSERT INTO users(id,email,name,role,investor_id,status,disabled,created_at) VALUES('u-inv-strict','strict@example.test','Strict Investor','investor','inv-strict','invited',0,?)")
    .run(now);
  db.raw.prepare("INSERT INTO investors(id,user_id,name,email,wallet_address,preferred_network,registration_date) VALUES('inv-strict','u-inv-strict','Strict Investor','strict@example.test','0x1234567890123456789012345678901234567890','Ethereum (ERC-20)',?)")
    .run(new Date().toISOString());

  // 1) Password tokens rejected everywhere on BOTH investor.sphinxfnd.org and treasury.sphinxfnd.org
  const pwInvToken = await firebaseJwt({ uid: 'uid-pw-inv', email: 'strict@example.test', provider: 'password' });
  for (const path of ['/api/auth/session', '/api/auth/investor/register/start', '/api/auth/investor/login/start']) {
    const r = await call(path, { method: 'POST', authorization: pwInvToken, body: {} });
    assert.equal(r.response.status, 401, `Expected password token rejected on ${path}`);
  }
  const pwHold = await call('/api/auth/investor/recovery-hold', {
    method: 'POST', authorization: pwInvToken, body: { reason: 'Lost phone and codes' },
  });
  assert.equal(pwHold.response.status, 401);

  // 2) Legacy session (auth_level='legacy') & unenrolled investor blocked from EVERY investor route
  const legacyRaw = 'legacy-pre-upgrade-session-token';
  const legacyHash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(legacyRaw))).toString('base64');
  db.raw.prepare("UPDATE users SET status='active', firebase_uid='uid-strict-google' WHERE id='u-inv-strict'").run();
  db.raw.prepare("INSERT INTO sessions(token_hash,user_id,expires_at,created_at,auth_level,auth_method) VALUES(?,?,?,?, 'legacy', 'legacy')")
    .run(legacyHash, 'u-inv-strict', now + 3600, now);
  const legacyCookie = `spx_session=${legacyRaw}`;
  for (const [method, path, body] of [
    ['GET', '/api/auth/me'],
    ['GET', '/api/portal'],
    ['GET', '/api/investor/orders'],
    ['POST', '/api/investor/orders/ORD-1/verify', { txHash: 'a'.repeat(64) }],
    ['POST', '/api/quote', { stageId: 'public', network: 'Bitcoin (Native SegWit)', asset: 'BTC', amount: '0.001' }],
    ['POST', '/api/payments', { stageId: 'public', chain: 'Ethereum (ERC-20)', asset: 'USDT', txHash: `0x${'a'.repeat(64)}`, senderWallet: '0x1234567890123456789012345678901234567890', usdtAmount: '100' }],
    ['POST', '/api/investor/spif/challenge', { spifAddress: `SPIF ${'A'.repeat(64)}` }],
    ['POST', '/api/investor/spif/verify', { challengeId: 'c1', signature: 'sig', publicKey: 'pk' }],
    ['PATCH', '/api/investor/profile', { name: 'Hijack' }],
    ['GET', '/api/claims'],
    ['POST', '/api/support', { subject: 'Help', message: 'Test' }],
  ]) {
    const res = await call(path, { method, cookie: legacyCookie, body });
    assert.equal(res.response.status, 401, `Legacy session must be rejected on ${method} ${path}`);
  }

  // Even if a session row has auth_level='google_passphrase_mfa', an unenrolled investor MUST still be rejected!
  const spoofRaw = 'spoof-enrolled-less-token';
  const spoofHash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(spoofRaw))).toString('base64');
  db.raw.prepare("INSERT INTO sessions(token_hash,user_id,expires_at,created_at,auth_level,auth_method) VALUES(?,?,?,?, 'google_passphrase_mfa', 'registration')")
    .run(spoofHash, 'u-inv-strict', now + 3600, now);
  const spoofMe = await call('/api/auth/me', { cookie: `spx_session=${spoofRaw}` });
  assert.equal(spoofMe.response.status, 401);
  db.raw.prepare('DELETE FROM sessions WHERE user_id=?').run('u-inv-strict');

  // 3) Fail closed if AUTH_PEPPER is missing
  const googleInvToken = await firebaseJwt({ uid: 'uid-strict-google', email: 'strict@example.test', provider: 'google.com' });
  const savedPepper = env.AUTH_PEPPER;
  delete env.AUTH_PEPPER;
  const noPepper = await call('/api/auth/investor/register/start', { method: 'POST', authorization: googleInvToken, body: {} });
  assert.equal(noPepper.response.status, 503);
  assert.equal(noPepper.value.code, 'CONFIG_MISSING');
  env.AUTH_PEPPER = savedPepper;

  // 4) Skipped step before register/start rejected
  const skipStart = await call('/api/auth/investor/register/passphrase/verify', { method: 'POST', body: { passphrase: 'a', downloaded: true } });
  assert.equal(skipStart.response.status, 401);

  // 5) Registration Step 1: Google Sign-In -> 128-bit passphrase shown ONCE (no spx_session issued)
  const regStart = await call('/api/auth/investor/register/start', { method: 'POST', authorization: googleInvToken, body: {} });
  assert.equal(regStart.response.status, 200, JSON.stringify(regStart.value));
  assert.equal(regStart.response.headers.get('set-cookie')?.includes('spx_session='), false);
  const regCookie = `inv_auth_flow=${regStart.response.headers.get('set-cookie')?.match(/inv_auth_flow=([^;,]+)/)?.[1]}`;
  const passphrase = regStart.value.passphrase;
  assert.equal(passphrase.trim().split(/\s+/).length, 12);

  // Plaintext passphrase must NOT appear in D1
  const flowRow = db.raw.prepare("SELECT passphrase_hash, passphrase_salt, passphrase_pepper_version FROM investor_auth_flows WHERE user_id='u-inv-strict'").get();
  assert.equal(flowRow.passphrase_pepper_version, '1');
  assert.ok(flowRow.passphrase_salt.length >= 16);
  assert.ok(!flowRow.passphrase_hash.includes(passphrase.split(' ')[0]));

  // Out-of-order steps rejected
  assert.equal((await call('/api/auth/investor/register/totp/verify', { method: 'POST', cookie: regCookie, body: { code: '123456' } })).response.status, 409);
  assert.equal((await call('/api/auth/investor/register/complete', { method: 'POST', cookie: regCookie, body: { downloaded: true, confirmed: true } })).response.status, 409);

  // Missing download confirmation rejected
  assert.equal((await call('/api/auth/investor/register/passphrase/verify', { method: 'POST', cookie: regCookie, body: { passphrase, downloaded: false } })).response.status, 400);
  // Wrong passphrase re-entry rejected
  assert.equal((await call('/api/auth/investor/register/passphrase/verify', { method: 'POST', cookie: regCookie, body: { passphrase: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about', downloaded: true } })).response.status, 400);

  // 6) Registration Step 2: valid re-entry + download ack -> TOTP secret (still no spx_session)
  const regPass = await call('/api/auth/investor/register/passphrase/verify', { method: 'POST', cookie: regCookie, body: { passphrase, downloaded: true } });
  assert.equal(regPass.response.status, 200, JSON.stringify(regPass.value));
  assert.equal(Boolean(regPass.response.headers.get('set-cookie')?.includes('spx_session=')), false);
  const invTotpSecret = regPass.value.secret;
  // Repeat Step 2 rejected
  assert.equal((await call('/api/auth/investor/register/passphrase/verify', { method: 'POST', cookie: regCookie, body: { passphrase, downloaded: true } })).response.status, 409);
  // Skip Step 3 rejected
  assert.equal((await call('/api/auth/investor/register/complete', { method: 'POST', cookie: regCookie, body: { downloaded: true, confirmed: true } })).response.status, 409);

  // 7) Registration Step 3: valid 6-digit TOTP -> 10 × 80-bit recovery codes (still no spx_session)
  const regTotp = await call('/api/auth/investor/register/totp/verify', { method: 'POST', cookie: regCookie, body: { code: await totpCode(invTotpSecret) } });
  assert.equal(regTotp.response.status, 200, JSON.stringify(regTotp.value));
  assert.equal(regTotp.value.entropyBits, 80);
  assert.equal(regTotp.value.recoveryCodes.length, 10);
  assert.equal(new Set(regTotp.value.recoveryCodes).size, 10);
  for (const code of regTotp.value.recoveryCodes) assert.match(code, recoveryAlphabet);
  const invCodes = regTotp.value.recoveryCodes;
  // Repeat Step 3 rejected
  assert.equal((await call('/api/auth/investor/register/totp/verify', { method: 'POST', cookie: regCookie, body: { code: await totpCode(invTotpSecret) } })).response.status, 409);
  // Missing confirmation rejected
  assert.equal((await call('/api/auth/investor/register/complete', { method: 'POST', cookie: regCookie, body: { downloaded: true, confirmed: false } })).response.status, 400);

  // 8) Registration Step 4: confirm recovery codes -> issue spx_session with auth_level='google_passphrase_mfa'
  const regDone = await call('/api/auth/investor/register/complete', { method: 'POST', cookie: regCookie, body: { downloaded: true, confirmed: true } });
  assert.equal(regDone.response.status, 201, JSON.stringify(regDone.value));
  assert.equal(regDone.value.authLevel, 'google_passphrase_mfa');
  const regSessionCookie = `spx_session=${regDone.response.headers.get('set-cookie')?.match(/spx_session=([^;,]+)/)?.[1]}`;
  assert.equal((await call('/api/auth/me', { cookie: regSessionCookie })).response.status, 200);
  // Repeat Step 4 rejected
  assert.equal((await call('/api/auth/investor/register/complete', { method: 'POST', cookie: regCookie, body: { downloaded: true, confirmed: true } })).response.status, 401);
  // Re-register already enrolled account rejected (409)
  assert.equal((await call('/api/auth/investor/register/start', { method: 'POST', authorization: googleInvToken, body: {} })).response.status, 409);

  // 9) Login out-of-order: recovery code CANNOT bypass passphrase step or substitute for passphrase
  const login1 = await call('/api/auth/investor/login/start', { method: 'POST', authorization: googleInvToken, body: {} });
  assert.equal(login1.response.status, 202);
  assert.equal(login1.response.headers.get('set-cookie')?.includes('spx_session='), false);
  const loginCookie = `inv_auth_flow=${login1.response.headers.get('set-cookie')?.match(/inv_auth_flow=([^;,]+)/)?.[1]}`;
  assert.equal((await call('/api/auth/investor/login/mfa', { method: 'POST', cookie: loginCookie, body: { code: invCodes[0], mode: 'recovery' } })).response.status, 409);
  assert.equal((await call('/api/auth/investor/login/passphrase', { method: 'POST', cookie: loginCookie, body: { passphrase: invCodes[0] } })).response.status, 401);

  // 10) Pepper version rotation: login with pepper v1 while active is v2 -> succeeds & auto-rehashes passphrase to v2!
  env.AUTH_PEPPER_PREVIOUS = savedPepper;
  env.AUTH_PEPPER_PREVIOUS_VERSION = '1';
  env.AUTH_PEPPER = 'rotated-secret-pepper-version-2-at-least-32-bytes-long!!';
  env.AUTH_PEPPER_VERSION = '2';

  const passOk = await call('/api/auth/investor/login/passphrase', { method: 'POST', cookie: loginCookie, body: { passphrase } });
  assert.equal(passOk.response.status, 200, JSON.stringify(passOk.value));
  assert.equal(Boolean(passOk.response.headers.get('set-cookie')?.includes('spx_session=')), false);
  const rehashedRow = db.raw.prepare("SELECT passphrase_pepper_version FROM investor_auth_credentials WHERE user_id='u-inv-strict'").get();
  assert.equal(rehashedRow.passphrase_pepper_version, '2');

  // Use recovery code once to replace TOTP ONLY -> succeeds, then replay fails!
  const mfaRec = await call('/api/auth/investor/login/mfa', { method: 'POST', cookie: loginCookie, body: { code: invCodes[0], mode: 'recovery' } });
  assert.equal(mfaRec.response.status, 200, JSON.stringify(mfaRec.value));
  assert.equal(mfaRec.value.authMethod, 'recovery_code');
  assert.equal(mfaRec.value.recoveryCodesRemaining, 9);

  // Attempt replay of SAME recovery code on a new login flow
  const login2 = await call('/api/auth/investor/login/start', { method: 'POST', authorization: googleInvToken, body: {} });
  const loginCookie2 = `inv_auth_flow=${login2.response.headers.get('set-cookie')?.match(/inv_auth_flow=([^;,]+)/)?.[1]}`;
  assert.equal((await call('/api/auth/investor/login/passphrase', { method: 'POST', cookie: loginCookie2, body: { passphrase } })).response.status, 200);
  const replayRec = await call('/api/auth/investor/login/mfa', { method: 'POST', cookie: loginCookie2, body: { code: invCodes[0], mode: 'recovery' } });
  assert.equal(replayRec.response.status, 401);

  // TOTP replay protection: same 30s counter cannot be reused
  const credAfter = db.raw.prepare("SELECT last_totp_counter FROM investor_auth_credentials WHERE user_id='u-inv-strict'").get();
  const usedCounterCode = await totpCode(invTotpSecret, credAfter.last_totp_counter * 30_000);
  assert.equal((await call('/api/auth/investor/login/mfa', { method: 'POST', cookie: loginCookie2, body: { code: usedCounterCode, mode: 'totp' } })).response.status, 401);

  // 11) Progressive lockout persisted in D1 (5th failed attempt locks account for 60s)
  db.raw.prepare("UPDATE investor_auth_credentials SET failed_attempts=4, locked_until=0 WHERE user_id='u-inv-strict'").run();
  const loginLock = await call('/api/auth/investor/login/start', { method: 'POST', authorization: googleInvToken, body: {} });
  const lockCookie = `inv_auth_flow=${loginLock.response.headers.get('set-cookie')?.match(/inv_auth_flow=([^;,]+)/)?.[1]}`;
  const triggerLock = await call('/api/auth/investor/login/passphrase', { method: 'POST', cookie: lockCookie, body: { passphrase: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about' } });
  assert.equal(triggerLock.response.status, 429);
  assert.equal(triggerLock.value.code, 'ACCOUNT_LOCKED');
  assert.equal((await call('/api/auth/investor/login/start', { method: 'POST', authorization: googleInvToken, body: {} })).response.status, 429);

  // 12) Admin 80-bit peppered recovery codes + safe revocation of legacy unpeppered codes without locking out owner
  const setupToken = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
  db.raw.prepare("INSERT INTO admin_mfa_setup_tokens(token_hash,system,subject,expires_at,used_at,created_at) VALUES(?,'ico',?,?,NULL,?)")
    .run(await sha256(setupToken), 'foundersphinx@gmail.com', now + 3600, now);
  const googleAdminToken = await firebaseJwt({ uid: 'uid-founder-audit', email: 'foundersphinx@gmail.com', provider: 'google.com' });
  const admStart = await call('/api/auth/bootstrap-admin', { method: 'POST', host: 'treasury.sphinxfnd.org', authorization: googleAdminToken, body: { setupToken } });
  assert.equal(admStart.response.status, 200);
  const admEnrollCookie = `admin_mfa_enrollment=${admStart.response.headers.get('set-cookie')?.match(/admin_mfa_enrollment=([^;,]+)/)?.[1]}`;
  const admAct = await call('/api/auth/admin/mfa/enroll/activate', { method: 'POST', host: 'treasury.sphinxfnd.org', cookie: admEnrollCookie, body: { code: await totpCode(admStart.value.secret) } });
  assert.equal(admAct.response.status, 200);
  assert.equal(admAct.value.recoveryCodes.length, 10);
  for (const code of admAct.value.recoveryCodes) assert.match(code, recoveryAlphabet);
  const admSessionCookie = `admin_mfa_session=${admAct.response.headers.get('set-cookie')?.match(/admin_mfa_session=([^;,]+)/)?.[1]}; admin_mfa_csrf=${admAct.response.headers.get('set-cookie')?.match(/admin_mfa_csrf=([^;,]+)/)?.[1]}`;

  // Simulate pre-existing legacy unpeppered admin recovery code row: MUST be rejected while TOTP still works
  const admRow = db.raw.prepare("SELECT id FROM users WHERE email='foundersphinx@gmail.com'").get();
  const legacyCodeHash = await sha256(`ico:${admRow.id}:LEGACY123456`);
  db.raw.prepare("INSERT INTO admin_mfa_recovery_codes(code_hash,system,subject,used_at,created_at,pepper_version,salt,revoked_at) VALUES(?,'ico',?,NULL,?,NULL,NULL,NULL)")
    .run(legacyCodeHash, admRow.id, now);
  const admChall = await call('/api/auth/session', { method: 'POST', host: 'treasury.sphinxfnd.org', authorization: googleAdminToken, body: {} });
  const admChallCookie = `admin_mfa_challenge=${admChall.response.headers.get('set-cookie')?.match(/admin_mfa_challenge=([^;,]+)/)?.[1]}`;
  assert.equal((await call('/api/auth/admin/mfa/verify', { method: 'POST', host: 'treasury.sphinxfnd.org', cookie: admChallCookie, body: { code: 'LEGACY123456' } })).response.status, 401);

  // Admin can regenerate 10 fresh 80-bit codes using a fresh TOTP code (owner NOT locked out)
  const admCred = db.raw.prepare("SELECT last_counter FROM admin_mfa_credentials WHERE system='ico' AND subject=?").get(admRow.id);
  const regenCounter = Math.max(Math.floor(Date.now() / 30_000), admCred.last_counter + 1);
  const regen = await call('/api/auth/admin/mfa/recovery-codes/regenerate', {
    method: 'POST', host: 'treasury.sphinxfnd.org', cookie: admSessionCookie,
    body: { code: await totpCode(admStart.value.secret, regenCounter * 30_000) },
  });
  assert.equal(regen.response.status, 200, JSON.stringify(regen.value));
  assert.equal(regen.value.entropyBits, 80);
  assert.equal(regen.value.recoveryCodes.length, 10);
  for (const code of regen.value.recoveryCodes) assert.match(code, recoveryAlphabet);

  // 13) Investor 48-hour lost-factor recovery hold: requires 48h + owner approval, then clears credentials forcing full re-enrollment
  const holdReq = await call('/api/auth/investor/recovery-hold', { method: 'POST', authorization: googleInvToken, body: { reason: 'Lost phone and recovery codes' } });
  assert.equal(holdReq.response.status, 201);
  const holdId = holdReq.value.id;
  assert.equal((await call(`/api/auth/investor/recovery-hold/${holdId}/complete`, { method: 'POST', authorization: googleInvToken, body: {} })).response.status, 409);
  db.raw.prepare('UPDATE recovery_holds SET unlock_after_ms=? WHERE id=?').run(Date.now() - 1000, holdId);
  assert.equal((await call(`/api/auth/investor/recovery-hold/${holdId}/complete`, { method: 'POST', authorization: googleInvToken, body: {} })).response.status, 409);
  assert.equal((await call(`/api/admin/recovery-holds/${holdId}/approve`, { method: 'POST', host: 'treasury.sphinxfnd.org', cookie: admSessionCookie, body: {} })).response.status, 200);
  const holdDone = await call(`/api/auth/investor/recovery-hold/${holdId}/complete`, { method: 'POST', authorization: googleInvToken, body: {} });
  assert.equal(holdDone.response.status, 200);
  assert.equal(holdDone.value.reEnrollmentRequired, true);
  // After completion, investor MUST complete full 4-step registration again!
  const postHoldLogin = await call('/api/auth/session', { method: 'POST', authorization: googleInvToken, body: {} });
  assert.equal(postHoldLogin.response.status, 403);
  assert.equal(postHoldLogin.value.code, 'INVESTOR_ENROLLMENT_REQUIRED');
});

