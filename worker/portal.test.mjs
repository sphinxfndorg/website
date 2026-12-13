import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import worker from './main.js';
import { sha256, totpCode } from './admin-mfa.js';

const ADMIN_EMAIL = 'admin@example.test';
let migration;
let spifMigration;
let blogMigration;
let mfaMigration;
let firebaseAuthMigration;
let firebasePrivateKey;
let firebaseJwk;
let firebaseAccountOverride = null;
let bootstrappedAdminSecret = '';
const nativeFetch = globalThis.fetch;

before(async () => {
  migration = readFileSync(new URL('../migrations/0001_portal_auth.sql', import.meta.url), 'utf8');
  spifMigration = readFileSync(new URL('../migrations/0002_spif_identity.sql', import.meta.url), 'utf8');
  blogMigration = readFileSync(new URL('../migrations/0003_blog_d1.sql', import.meta.url), 'utf8');
  mfaMigration = readFileSync(new URL('../migrations/0004_admin_totp.sql', import.meta.url), 'utf8');
  firebaseAuthMigration = readFileSync(new URL('../migrations/0005_firebase_portal_auth.sql', import.meta.url), 'utf8');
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
  env = { DB: db, BOOTSTRAP_ADMIN_EMAIL: ADMIN_EMAIL, MFA_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64url'), APP_ENV: 'production', SPIF_SITE_DOMAIN: 'spx.sphinxfnd.org', PORTAL_ORIGIN: 'https://spx.sphinxfnd.org', PORTAL_ADMIN_DOMAIN: 'adm.sphinxfnd.org' };
  env.FIREBASE_PROJECT_ID = 'sphinx-fnd';
  env.FIREBASE_WEB_API_KEY = 'test-firebase-web-api-key';
  env.BLOG_REQUIRE_MFA = 'false';
  env.BLOG_ADMIN_EMAIL = 'blog-admin@example.test';
  firebaseAccountOverride = null;
});

async function firebaseJwt({ uid = 'firebase-admin-uid', email = 'blog-admin@example.test', emailVerified = true, iss = 'https://securetoken.google.com/sphinx-fnd', aud = 'sphinx-fnd', exp, authTime, iat, provider = 'google.com', secondFactor, mutateSignature = false } = {}) {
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

function allowBlogAdmin(uid = 'firebase-admin-uid', email = 'blog-admin@example.test', label = 'Primary administrator') {
  db.raw.prepare(`INSERT INTO blog_admins(firebase_uid,email,label,added_by_uid,created_at,revoked_at) VALUES(?,?,?,?,?,NULL)`)
    .run(uid, email, label, uid, new Date().toISOString());
}

async function createBlogAdminMfaSession(uid = 'firebase-admin-uid', email = 'blog-admin@example.test') {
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

async function call(path, { method = 'GET', body, cookie, bootstrap = false, ip = '192.0.2.10', host = 'spx.sphinxfnd.org', authorization } = {}) {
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
  const authorization = await portalAuthorization(email, { provider: email.toLowerCase() === ADMIN_EMAIL ? 'google.com' : 'password' });
  const result = await call('/api/auth/session', { method: 'POST', authorization, ip, body: {} });
  if (result.response.status === 202 && result.value?.mfaRequired) {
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
  firebaseAccountOverride = { body: { users: [{ localId: 'firebase-admin-uid', email: 'blog-admin@example.test', emailVerified: true, disabled: true, validSince: '0' }] } };
  const disabled = await call('/api/admin/blog/mfa/verify', { method: 'POST', body: { code: '000000' }, host: 'sphinxfnd.org', authorization: token });
  assert.equal(disabled.response.status, 401);

  firebaseAccountOverride = { body: { users: [{ localId: 'firebase-admin-uid', email: 'blog-admin@example.test', emailVerified: true, disabled: false, validSince: String(Math.floor(Date.now() / 1000) + 1) }] } };
  const revoked = await call('/api/admin/blog/mfa/verify', { method: 'POST', body: { code: '000000' }, host: 'sphinxfnd.org', authorization: token });
  assert.equal(revoked.response.status, 401);
  assert.equal(revoked.value.code, 'revoked_identity');

  firebaseAccountOverride = { body: { users: [{ localId: 'another-uid', email: 'blog-admin@example.test', emailVerified: true, disabled: false, validSince: '0' }] } };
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
  const response = await worker.fetch(new Request('https://spx.sphinxfnd.org/api/auth/me'), env, {});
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
  assert.equal(accepted.response.status, 200);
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
    const response = await worker.fetch(new Request(`https://spx.sphinxfnd.org${path}`), env, {});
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
  const first = await call('/api/auth/session', { method: 'POST', authorization: await portalAuthorization('bound@example.test'), body: {} });
  assert.equal(first.response.status, 200);
  const sessionCookie = first.response.headers.get('set-cookie') || '';
  assert.match(sessionCookie, /HttpOnly/);
  assert.match(sessionCookie, /Secure/);
  assert.match(sessionCookie, /SameSite=Strict/);
  assert.match(sessionCookie, /Max-Age=1800/);
  assert.equal(db.raw.prepare('SELECT firebase_uid FROM users WHERE email=?').get('bound@example.test').firebase_uid, uid);
  const mismatch = await call('/api/auth/session', { method: 'POST', authorization: await firebaseJwt({ uid: 'attacker-firebase-uid', email: 'bound@example.test', provider: 'password' }), body: {} });
  assert.equal(mismatch.response.status, 403);
  const uninvited = await call('/api/auth/session', { method: 'POST', authorization: await portalAuthorization('not-invited@example.test'), body: {} });
  assert.equal(uninvited.response.status, 403);
  await createInvite(admin.cookie, 'Google Investor', 'google-investor@example.test');
  const googleInvestor = await call('/api/auth/session', { method: 'POST', authorization: await portalAuthorization('google-investor@example.test', { provider: 'google.com' }), body: {} });
  assert.equal(googleInvestor.response.status, 200);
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
  assert.equal((await acceptInvite(invite.inviteUrl)).response.status, 200);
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
  assert.match(issued.value.challenge, /^SPHINX:SPIF-OWNERSHIP:V1\nsite=spx\.sphinxfnd\.org\nchain_id=7331\n/);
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
  env.SPIF_SITE_DOMAIN = 'spx-staging.sphinxfnd.org';
  env.PORTAL_ORIGIN = 'https://spx-staging.sphinxfnd.org';
  const staging = await call('/api/investor/spif/challenge', { method: 'POST', cookie: investor.cookie, body: { address }, host: 'spx-staging.sphinxfnd.org' });
  assert.equal(staging.response.status, 201, JSON.stringify(staging.value));
  assert.match(staging.value.challenge, /\nsite=spx-staging\.sphinxfnd\.org\n/);

  env.APP_ENV = 'production';
  env.SPIF_SITE_DOMAIN = 'spx-staging.sphinxfnd.org';
  const invalidConfig = await call('/api/investor/spif/challenge', { method: 'POST', cookie: investor.cookie, body: { address }, host: 'spx.sphinxfnd.org' });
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
