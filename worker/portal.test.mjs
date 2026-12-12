import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from './main.js';

const BOOTSTRAP_TOKEN = 'test-only-bootstrap-secret-that-is-not-production';
const ADMIN_EMAIL = 'admin@example.test';
const ADMIN_PASSWORD = 'admin-test-password-with-15-chars';
const INVESTOR_PASSWORD = 'investor-test-password-with-15-chars';
let migration;

before(() => { migration = readFileSync(new URL('../migrations/0001_portal_auth.sql', import.meta.url), 'utf8'); });

function makeDb() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(migration);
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
  env = { DB: db, ADMIN_BOOTSTRAP_TOKEN: BOOTSTRAP_TOKEN, BOOTSTRAP_ADMIN_EMAIL: ADMIN_EMAIL, PORTAL_ORIGIN: 'https://spx.sphinxfnd.org' };
});

async function call(path, { method = 'GET', body, cookie, bootstrap = false } = {}) {
  const headers = new Headers({ origin: 'https://portal.test' });
  if (method !== 'GET') {
    headers.set('content-type', 'application/json');
    headers.set('X-Portal-Request', '1');
  }
  if (cookie) headers.set('cookie', cookie);
  if (bootstrap) headers.set('authorization', `Bearer ${BOOTSTRAP_TOKEN}`);
  const request = new Request(`https://portal.test${path}`, {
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

async function login(email, password) {
  const result = await call('/api/auth/login', { method: 'POST', body: { email, password } });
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

test('the same chain and transaction hash cannot be submitted twice', async () => {
  await bootstrapAdmin();
  assert.equal(db.raw.prepare("SELECT value_json FROM portal_config WHERE key='real_payments_enabled'").get().value_json, 'false');
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  const today = new Date().toISOString().slice(0, 10);
  assert.equal((await call('/api/admin/stages', {
    method: 'PUT', cookie: admin.cookie,
    body: { id: 'public', name: 'Public', shortName: 'Public', tokenPrice: '0.5', status: 'Active', enabled: true, minInvestmentUsdt: '1', maxInvestmentUsdt: '10000', tokenAllocationCap: '1000000', startDate: '2020-01-01', endDate: '2099-12-31', description: '' },
  })).response.status, 200);
  const address = `0x${'a'.repeat(40)}`;
  const contract = `0x${'b'.repeat(40)}`;
  assert.equal((await call('/api/admin/config', {
    method: 'PUT', cookie: admin.cookie,
    body: { realPaymentsEnabled: true, treasury: { networks: { 'Ethereum (ERC-20)': { address, contractAddress: contract } } } },
  })).response.status, 200);
  const invite = await createInvite(admin.cookie, 'Verified Investor', 'verified@example.test');
  await acceptInvite(invite.inviteUrl);
  const investorId = db.raw.prepare('SELECT id FROM investors WHERE email=?').get('verified@example.test').id;
  assert.equal((await call(`/api/admin/investors/${investorId}`, { method: 'PATCH', cookie: admin.cookie, body: { accountStatus: 'Verified' } })).response.status, 200);
  const investor = await login('verified@example.test', INVESTOR_PASSWORD);
  const payment = { stageId: 'public', usdtAmount: '10', senderWallet: `0x${'c'.repeat(40)}`, txHash: `0x${'d'.repeat(64)}`, chain: 'Ethereum (ERC-20)', asset: 'USDT' };
  const first = await call('/api/payments', { method: 'POST', cookie: investor.cookie, body: payment });
  assert.equal(first.response.status, 201, JSON.stringify(first.value));
  const duplicate = await call('/api/payments', { method: 'POST', cookie: investor.cookie, body: { ...payment, txHash: payment.txHash.toUpperCase() } });
  assert.equal(duplicate.response.status, 409);
});
