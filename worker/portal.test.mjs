import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import worker from './main.js';

const BOOTSTRAP_TOKEN = 'test-only-bootstrap-secret-that-is-not-production';
const ADMIN_EMAIL = 'admin@example.test';
const ADMIN_PASSWORD = 'admin-test-password-with-15-chars';
const INVESTOR_PASSWORD = 'investor-test-password-with-15-chars';
let migration;
let spifMigration;
let blogMigration;
let accessPrivateKey;
let accessJwk;
let firebasePrivateKey;
let firebaseJwk;
const ACCESS_ISSUER = 'https://team-test.cloudflareaccess.com';
const ACCESS_AUD = 'portal-admin-ui-test-audience';
const ACCESS_API_AUD = 'portal-admin-api-test-audience';
const ACCESS_BOOTSTRAP_AUD = 'portal-bootstrap-test-audience';
const nativeFetch = globalThis.fetch;

before(async () => {
  migration = readFileSync(new URL('../migrations/0001_portal_auth.sql', import.meta.url), 'utf8');
  spifMigration = readFileSync(new URL('../migrations/0002_spif_identity.sql', import.meta.url), 'utf8');
  blogMigration = readFileSync(new URL('../migrations/0003_blog_d1.sql', import.meta.url), 'utf8');
  const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  accessPrivateKey = pair.privateKey;
  accessJwk = { ...await crypto.subtle.exportKey('jwk', pair.publicKey), kid: 'test-access-key', alg: 'RS256', use: 'sig' };
  const firebasePair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  firebasePrivateKey = firebasePair.privateKey;
  firebaseJwk = { ...await crypto.subtle.exportKey('jwk', firebasePair.publicKey), kid: 'test-firebase-key', alg: 'RS256', use: 'sig' };
  globalThis.fetch = async (input, init) => {
    if (String(input) === `${ACCESS_ISSUER}/cdn-cgi/access/certs`) return Response.json({ keys: [accessJwk] });
    if (String(input) === 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com') return Response.json({ keys: [firebaseJwk] });
    return nativeFetch(input, init);
  };
});

after(() => { globalThis.fetch = nativeFetch; });

function makeDb() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(migration);
  sqlite.exec(spifMigration);
  sqlite.exec(blogMigration);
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
  env = { DB: db, ADMIN_BOOTSTRAP_TOKEN: BOOTSTRAP_TOKEN, BOOTSTRAP_ADMIN_EMAIL: ADMIN_EMAIL, APP_ENV: 'production', SPIF_SITE_DOMAIN: 'spx.sphinxfnd.org', PORTAL_ORIGIN: 'https://spx.sphinxfnd.org', ACCESS_ISSUER, ACCESS_AUD, ACCESS_API_AUD, ACCESS_BOOTSTRAP_AUD };
  env.FIREBASE_PROJECT_ID = 'sphinx-fnd';
  env.BLOG_ADMIN_EMAIL = 'blog-admin@example.test';
});

async function accessJwt({ aud = ACCESS_AUD, iss = ACCESS_ISSUER, exp = Math.floor(Date.now() / 1000) + 300, nbf = Math.floor(Date.now() / 1000) - 1 } = {}) {
  const enc = (value) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');
  const encodedHeader = enc({ alg: 'RS256', typ: 'JWT', kid: 'test-access-key' });
  const encodedPayload = enc({ iss, aud: Array.isArray(aud) ? aud : [aud], sub: 'admin@example.test', iat: Math.floor(Date.now() / 1000), nbf, exp });
  const message = `${encodedHeader}.${encodedPayload}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', accessPrivateKey, new TextEncoder().encode(message));
  return `${message}.${Buffer.from(signature).toString('base64url')}`;
}

async function firebaseJwt({ uid = 'firebase-admin-uid', email = 'blog-admin@example.test', emailVerified = true } = {}) {
  const enc = (value) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');
  const header = enc({ alg: 'RS256', typ: 'JWT', kid: 'test-firebase-key' });
  const now = Math.floor(Date.now() / 1000);
  const claims = enc({ iss: 'https://securetoken.google.com/sphinx-fnd', aud: 'sphinx-fnd', sub: uid, email, email_verified: emailVerified, iat: now, auth_time: now, exp: now + 3600 });
  const input = `${header}.${claims}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', firebasePrivateKey, new TextEncoder().encode(input));
  return `Bearer ${input}.${Buffer.from(signature).toString('base64url')}`;
}

async function call(path, { method = 'GET', body, cookie, accessCookie, bootstrap = false, access = true, aud, iss, exp, ip = '192.0.2.10', host = 'spx.sphinxfnd.org', authorization } = {}) {
  const headers = new Headers({ origin: `https://${host}`, 'CF-Connecting-IP': ip });
  if (method !== 'GET') {
    headers.set('content-type', 'application/json');
    headers.set('X-Portal-Request', '1');
  }
  if (cookie) headers.set('cookie', cookie);
  if (accessCookie) headers.set('cookie', `${cookie ? `${cookie}; ` : ''}CF_Authorization=${accessCookie}`);
  if (bootstrap) headers.set('authorization', `Bearer ${BOOTSTRAP_TOKEN}`);
  if (authorization) headers.set('authorization', authorization);
  const effectiveAud = aud || (path === '/api/auth/bootstrap-admin' ? ACCESS_BOOTSTRAP_AUD : path.startsWith('/api/admin') ? ACCESS_API_AUD : ACCESS_AUD);
  if (access) headers.set('Cf-Access-Jwt-Assertion', await accessJwt({ aud: effectiveAud, ...(iss === undefined ? {} : { iss }), ...(exp === undefined ? {} : { exp }) }));
  const request = new Request(`https://${host}${path}`, {
    method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const response = await worker.fetch(request, env, {});
  const value = await response.json().catch(() => null);
  return { response, value };
}

async function bootstrapAdmin() {
  const result = await call('/api/auth/bootstrap-admin', { method: 'POST', bootstrap: true, body: { password: ADMIN_PASSWORD } });
  assert.equal(result.response.status, 201);
}

async function login(email, password, ip = '192.0.2.10') {
  const result = await call('/api/auth/login', { method: 'POST', body: { email, password }, ip });
  return { ...result, cookie: result.response.headers.get('set-cookie')?.split(';')[0] };
}

async function createInvite(adminCookie, name, email) {
  const result = await call('/api/admin/investors', { method: 'POST', cookie: adminCookie, body: { name, email } });
  assert.equal(result.response.status, 201, JSON.stringify(result.value));
  return result.value;
}

async function acceptInvite(inviteUrl, password = INVESTOR_PASSWORD) {
  const token = inviteUrl.split('/').at(-1);
  return call('/api/auth/invites/accept', { method: 'POST', body: { token, password } });
}

test('wrong password is rejected and does not create a session', async () => {
  await bootstrapAdmin();
  const result = await login(ADMIN_EMAIL, 'wrong-password-value');
  assert.equal(result.response.status, 401);
  assert.equal(result.cookie, undefined);
});

test('public D1 blog API returns published content only', async () => {
  const now = new Date().toISOString();
  db.raw.prepare(`INSERT INTO blog_posts(slug,title,category,published_label,reading_time,author,author_uid,summary,content,status,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).run('approved-post','Approved blog post','Engineering','Technical Briefing','4 min read','Sphinx Team','author-1','A reviewed summary of sufficient length.','Reviewed public post content goes here.','published',now,now);
  db.raw.prepare(`INSERT INTO blog_posts(slug,title,category,published_label,reading_time,author,author_uid,summary,content,status,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).run('private-draft','Private draft','Engineering','Technical Briefing','4 min read','Sphinx Team','author-1','A private summary of sufficient length.','Draft contents that should stay private.','draft',now,now);
  const result = await call('/api/blog', { access: false, host: 'sphinxfnd.org' });
  assert.equal(result.response.status, 200);
  assert.deepEqual(result.value.posts.map((post) => post.slug), ['approved-post']);
});

test('blog writes require Access and sanitize with the shared HTML allowlist', async () => {
  const payload = { slug:'server-sanitized-post',title:'Server sanitized blog post',category:'Engineering',publishedLabel:'Technical Briefing',readingTime:'4 min read',author:'Sphinx Team',summary:'A summary long enough to satisfy server validation.',content:'<p onclick="alert(1)">Safe formatting</p><script>alert(1)</script><a href="javascript:alert(2)">unsafe link</a><a href="../guide">relative link</a>',status:'draft' };
  const noAccess = await call('/api/admin/blog', { method:'POST', body:payload, host:'sphinxfnd.org', access:false, authorization:await firebaseJwt({email:'blog-admin@example.test'}) });
  assert.equal(noAccess.response.status, 403);
  const noRole = await call('/api/admin/blog', { method:'POST', body:payload, host:'sphinxfnd.org', authorization:await firebaseJwt({email:'investor@example.test'}) });
  assert.equal(noRole.response.status, 403);
  const created = await call('/api/admin/blog', { method:'POST', body:payload, host:'sphinxfnd.org', authorization:await firebaseJwt({email:'blog-admin@example.test'}) });
  assert.equal(created.response.status, 201, JSON.stringify(created.value));
  assert.equal(created.value.post.content, '<p>Safe formatting</p><a>unsafe link</a><a href="../guide">relative link</a>');
  const read = await call('/api/admin/blog', { host:'sphinxfnd.org', authorization:await firebaseJwt({email:'blog-admin@example.test'}) });
  assert.equal(read.response.status, 200);
  assert.ok(read.value.posts.some((post) => post.slug === payload.slug));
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
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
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
  const oversizedLogin = await call('/api/auth/login', {
    method: 'POST', body: { email: `${'a'.repeat(20_000)}@example.test`, password: ADMIN_PASSWORD },
  });
  assert.equal(oversizedLogin.response.status, 400);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS count FROM login_attempts').get().count, 0);

  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  const invite = await createInvite(admin.cookie, 'Large Body Investor', 'large-body@example.test');
  await acceptInvite(invite.inviteUrl);
  const investor = await login('large-body@example.test', INVESTOR_PASSWORD);
  const oversizedChallenge = await call('/api/investor/spif/challenge', {
    method: 'POST', cookie: investor.cookie, body: { address: 'A'.repeat(40_000) },
  });
  assert.equal(oversizedChallenge.response.status, 400);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS count FROM spif_link_challenges').get().count, 0);
});

test('SQL injection strings cannot bypass login, data scoping, search/sort, or ID validation', async () => {
  await bootstrapAdmin();
  const attack = "' OR 1=1 --";
  const wrongLogin = await login("x'OR'1'='1@example.test", ADMIN_PASSWORD);
  assert.equal(wrongLogin.response.status, 401);
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  const invited = await createInvite(admin.cookie, 'Injection Target', 'target@example.test');
  await acceptInvite(invited.inviteUrl);
  const investorId = db.raw.prepare('SELECT id FROM investors WHERE email=?').get('target@example.test').id;
  const investor = await login('target@example.test', INVESTOR_PASSWORD);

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
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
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
  const investor = await login('payment-injection@example.test', INVESTOR_PASSWORD);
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

test('admin pages and APIs reject missing, invalid, expired, and preview-host Access tokens', async () => {
  const missing = await worker.fetch(new Request('https://spx.sphinxfnd.org/admin'), env, {});
  assert.equal(missing.status, 403);
  const encodedAdmin = await worker.fetch(new Request('https://spx.sphinxfnd.org/%61dmin/investors'), env, {});
  assert.equal(encodedAdmin.status, 403);
  const caseVariant = await worker.fetch(new Request('https://spx.sphinxfnd.org/ADMIN/investors'), env, {});
  assert.equal(caseVariant.status, 403);
  const wrongAudience = await call('/api/admin/config', { aud: 'not-this-application' });
  assert.equal(wrongAudience.response.status, 403);
  const wrongIssuer = await call('/admin', { iss: 'https://attacker.cloudflareaccess.com' });
  assert.equal(wrongIssuer.response.status, 403);
  const expired = await call('/admin', { exp: Math.floor(Date.now() / 1000) - 1 });
  assert.equal(expired.response.status, 403);
  const preview = await worker.fetch(new Request('https://website-preview.example.workers.dev/api/admin/config', {
    headers: { 'Cf-Access-Jwt-Assertion': await accessJwt() },
  }), env, {});
  assert.equal(preview.status, 403);
  const invalidSignature = await accessJwt();
  const tokenParts = invalidSignature.split('.');
  const alteredFirstCharacter = tokenParts[2][0] === 'A' ? 'B' : 'A';
  tokenParts[2] = `${alteredFirstCharacter}${tokenParts[2].slice(1)}`;
  const invalid = await worker.fetch(new Request('https://spx.sphinxfnd.org/admin', {
    headers: { 'Cf-Access-Jwt-Assertion': tokenParts.join('.') },
  }), env, {});
  assert.equal(invalid.status, 403);
});

test('admin data routes validate Access JWT cookies and retain the admin role check', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  const withoutAccess = await call('/api/portal', { cookie: admin.cookie, access: false });
  assert.equal(withoutAccess.response.status, 403);
  const withAccessCookie = await call('/api/portal', { cookie: admin.cookie, access: false, accessCookie: await accessJwt() });
  assert.equal(withAccessCookie.response.status, 200);
  const invite = await createInvite(admin.cookie, 'Role Check Investor', 'role-check@example.test');
  const accepted = await acceptInvite(invite.inviteUrl);
  assert.equal(accepted.response.status, 200);
  const investor = await login('role-check@example.test', INVESTOR_PASSWORD);
  const investorAdminRequest = await call('/api/admin/config', { cookie: investor.cookie });
  assert.equal(investorAdminRequest.response.status, 403);
});

test('failed login attempts from one network cannot lock the admin account elsewhere', async () => {
  await bootstrapAdmin();
  for (let attempt = 0; attempt < 20; attempt++) {
    const failed = await login(ADMIN_EMAIL, 'wrong-password-value', '203.0.113.8');
    assert.equal(failed.response.status, 401);
  }
  const attackerLimited = await login(ADMIN_EMAIL, 'wrong-password-value', '203.0.113.8');
  assert.equal(attackerLimited.response.status, 429);
  const legitimate = await login(ADMIN_EMAIL, ADMIN_PASSWORD, '198.51.100.9');
  assert.equal(legitimate.response.status, 200);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS count FROM login_attempts').get().count, 1);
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

test('invite links expire and are single-use', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  const expired = await createInvite(admin.cookie, 'Expired Investor', 'expired@example.test');
  assert.match(expired.inviteUrl, /^https:\/\/spx\.sphinxfnd\.org\/invite\//);
  db.raw.prepare('UPDATE token_links SET expires_at=0 WHERE user_id=?').run(db.raw.prepare('SELECT id FROM users WHERE email=?').get('expired@example.test').id);
  const expiredResult = await acceptInvite(expired.inviteUrl);
  assert.equal(expiredResult.response.status, 400);

  const active = await createInvite(admin.cookie, 'Single Use Investor', 'single@example.test');
  assert.equal((await acceptInvite(active.inviteUrl)).response.status, 200);
  assert.equal((await acceptInvite(active.inviteUrl)).response.status, 400);
});

test('password reset links expire, are single-use, and revoke existing sessions', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  const invite = await createInvite(admin.cookie, 'Reset Investor', 'reset@example.test');
  await acceptInvite(invite.inviteUrl);
  const investor = await login('reset@example.test', INVESTOR_PASSWORD);
  const investorId = db.raw.prepare('SELECT id FROM investors WHERE email=?').get('reset@example.test').id;

  const expired = await call(`/api/admin/investors/${investorId}/reset-link`, { method: 'POST', cookie: admin.cookie });
  assert.equal(expired.response.status, 201);
  assert.match(expired.value.resetUrl, /^https:\/\/spx\.sphinxfnd\.org\/reset-password\//);
  db.raw.prepare("UPDATE token_links SET expires_at=0 WHERE purpose='password_reset'").run();
  const expiredToken = expired.value.resetUrl.split('/').at(-1);
  assert.equal((await call('/api/auth/password-reset/accept', { method: 'POST', body: { token: expiredToken, password: 'replacement-password-with-15-chars' } })).response.status, 400);

  const active = await call(`/api/admin/investors/${investorId}/reset-link`, { method: 'POST', cookie: admin.cookie });
  const token = active.value.resetUrl.split('/').at(-1);
  const accepted = await call('/api/auth/password-reset/accept', { method: 'POST', body: { token, password: 'replacement-password-with-15-chars' } });
  assert.equal(accepted.response.status, 200);
  assert.equal((await call('/api/auth/me', { cookie: investor.cookie })).response.status, 401);
  assert.equal((await call('/api/auth/password-reset/accept', { method: 'POST', body: { token, password: 'another-replacement-password' } })).response.status, 400);
  assert.equal((await login('reset@example.test', 'replacement-password-with-15-chars')).response.status, 200);
});

test('investor cannot call an administrator endpoint', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  const invite = await createInvite(admin.cookie, 'Investor One', 'one@example.test');
  assert.equal((await acceptInvite(invite.inviteUrl)).response.status, 200);
  const investor = await login('one@example.test', INVESTOR_PASSWORD);
  const result = await call('/api/admin/config', { method: 'PUT', cookie: investor.cookie, body: { realPaymentsEnabled: false } });
  assert.equal(result.response.status, 403);
});

test('investor data response contains only that investor record', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  const firstInvite = await createInvite(admin.cookie, 'First Investor', 'first@example.test');
  const secondInvite = await createInvite(admin.cookie, 'Second Investor', 'second@example.test');
  await acceptInvite(firstInvite.inviteUrl);
  await acceptInvite(secondInvite.inviteUrl);
  const first = await login('first@example.test', INVESTOR_PASSWORD);
  const result = await call('/api/portal', { cookie: first.cookie });
  assert.equal(result.response.status, 200);
  assert.equal(result.value.investors.length, 1);
  assert.equal(result.value.investors[0].email, 'first@example.test');
});

test('SPIF challenge is single-use, expires, and stays unverified without the real verifier', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  const invite = await createInvite(admin.cookie, 'SPIF Investor', 'spif@example.test');
  await acceptInvite(invite.inviteUrl);
  const investor = await login('spif@example.test', INVESTOR_PASSWORD);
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
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  const invite = await createInvite(admin.cookie, 'Staging SPIF Investor', 'staging-spif@example.test');
  await acceptInvite(invite.inviteUrl);
  const investor = await login('staging-spif@example.test', INVESTOR_PASSWORD);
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
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  const firstInvite = await createInvite(admin.cookie, 'First SPIF Investor', 'spif-one@example.test');
  const secondInvite = await createInvite(admin.cookie, 'Second SPIF Investor', 'spif-two@example.test');
  await acceptInvite(firstInvite.inviteUrl); await acceptInvite(secondInvite.inviteUrl);
  const first = await login('spif-one@example.test', INVESTOR_PASSWORD);
  const second = await login('spif-two@example.test', INVESTOR_PASSWORD);
  const address = `SPIF ${Array(16).fill('1234').join(' ')}`;
  assert.equal((await call('/api/investor/spif/challenge', { method: 'POST', cookie: first.cookie, body: { address } })).response.status, 201);
  assert.equal((await call('/api/investor/spif/challenge', { method: 'POST', cookie: second.cookie, body: { address } })).response.status, 409);
});

test('SPX purchases are blocked until the investor has a verified SPIF address', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  const invite = await createInvite(admin.cookie, 'Unlinked Investor', 'unlinked@example.test');
  await acceptInvite(invite.inviteUrl);
  const investorId = db.raw.prepare('SELECT id FROM investors WHERE email=?').get('unlinked@example.test').id;
  assert.equal((await call(`/api/admin/investors/${investorId}`, { method: 'PATCH', cookie: admin.cookie, body: { accountStatus: 'Verified' } })).response.status, 200);
  env.PAYMENTS_ENABLED = 'true';
  const investor = await login('unlinked@example.test', INVESTOR_PASSWORD);
  const payment = await call('/api/payments', { method: 'POST', cookie: investor.cookie, body: {} });
  assert.equal(payment.response.status, 403);
  assert.match(payment.value.error, /verify your SPIF address/i);
});

test('payment submissions fail closed unless PAYMENTS_ENABLED is exactly the string true', async () => {
  await bootstrapAdmin();
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  const invite = await createInvite(admin.cookie, 'Payment Gate Investor', 'payment-gate@example.test');
  await acceptInvite(invite.inviteUrl);
  const investor = await login('payment-gate@example.test', INVESTOR_PASSWORD);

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
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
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
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  const invite = await createInvite(admin.cookie, 'Hash Constraint Investor', 'hash@example.test');
  await acceptInvite(invite.inviteUrl);
  const investorId = db.raw.prepare('SELECT id FROM investors WHERE email=?').get('hash@example.test').id;
  const insert = db.raw.prepare(`INSERT INTO investments (id,investor_id,sale_stage_id,chain,asset,tx_hash,amount_usdt,
    amount_usdt_micros,token_price_snapshot,allocation_spx,allocation_units,payment_status,treasury_wallet,sender_wallet,submitted_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,'Pending',?,?,?)`);
  insert.run('one', investorId, 'public', 'Ethereum (ERC-20)', 'USDT', `0x${'d'.repeat(64)}`, '1', 1_000_000, '1', '1', '100000000', '', '', new Date().toISOString());
  assert.throws(() => insert.run('two', investorId, 'public', 'Ethereum (ERC-20)', 'USDT', `0X${'D'.repeat(64)}`, '1', 1_000_000, '1', '1', '100000000', '', '', new Date().toISOString()), /UNIQUE/);
});
