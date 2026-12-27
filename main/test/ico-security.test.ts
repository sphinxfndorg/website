import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { after, before, test } from 'node:test';
import express from 'express';

process.env.FIREBASE_PROJECT_ID = 'sphinx-fnd';
process.env.SPHINX_ICO_PERSIST = 'false';
process.env.SPHINX_AUTH_STORAGE = 'memory';
process.env.OWNER_REQUIRE_PASSKEY = 'false';
process.env.TREASURY_APPROVER_EMAILS = 'approver2@example.com';

const { createHardenedAuthRouter } = await import('../server/auth/hardenedAuthRoutes.js');
const { createIcoRouter } = await import('../server/ico/icoRoutes.js');
const { escapeCsvCell, getIcoState, resetIcoStoreForTests } = await import('../server/ico/icoStore.js');
const { computeHotpCode, TOTP_PERIOD_SECONDS } = await import('../server/auth/totp.js');

const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const KID = 'sphinx-ico-test-kid-1';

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

function signFirebaseToken(sub: string, email: string): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlJson({ alg: 'RS256', typ: 'JWT', kid: KID });
  const payload = base64UrlJson({
    iss: 'https://securetoken.google.com/sphinx-fnd',
    aud: 'sphinx-fnd',
    auth_time: nowSec - 10,
    user_id: sub,
    sub,
    iat: nowSec - 5,
    exp: nowSec + 3600,
    email,
    email_verified: true,
    name: email.split('@')[0],
    firebase: { sign_in_provider: 'google.com' },
  });
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${payload}`);
  signer.end();
  return `${header}.${payload}.${signer.sign(privateKey).toString('base64url')}`;
}

let server: http.Server;
let baseUrl = '';
const originalFetch = globalThis.fetch;

before(async () => {
  resetIcoStoreForTests();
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
});

async function apiJson(
  route: string,
  options: {
    method?: string;
    idToken?: string;
    sessionToken?: string;
    body?: unknown;
  } = {}
): Promise<{ status: number; data: Record<string, unknown>; text?: string }> {
  const headers: Record<string, string> = {};
  if (options.idToken) headers['Authorization'] = `Bearer ${options.idToken}`;
  if (options.sessionToken) headers['X-Sphinx-Auth-Session'] = options.sessionToken;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await originalFetch(`${baseUrl}${route}`, {
    method: options.method ?? 'GET',
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/csv')) {
    return { status: res.status, data: {}, text: await res.text() };
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, data };
}

async function enrollAndUnlock(sub: string, email: string) {
  const idToken = signFirebaseToken(sub, email);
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
  const totpSecret = String(p2.data.secret);
  const code = computeHotpCode(totpSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
  const p3 = await apiJson('/api/auth/hardened/register/complete', {
    method: 'POST',
    idToken,
    body: { challengeId: p2.data.challengeId, code },
  });
  assert.equal(p3.status, 201);
  return { idToken, sessionToken: String(p3.data.sessionToken), totpSecret };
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

test('CSV escaping neutralizes formula injection including leading whitespace', () => {
  assert.equal(escapeCsvCell('=1+1'), `"'=1+1"`);
  assert.equal(escapeCsvCell('  =CMD()'), `"'  =CMD()"`);
  assert.equal(escapeCsvCell('\t+SUM(A1:A2)'), `"'	+SUM(A1:A2)"`);
  assert.equal(escapeCsvCell('normal@example.com'), `"normal@example.com"`);
});

test('Full 3-batch ICO, active period, atomic rollback, replay protection, and mainnet claim lifecycle', async () => {
  const owner = await enrollAndUnlock('ico-owner-uid', 'foundersphinx@gmail.com');
  const inv1 = await enrollAndUnlock('ico-inv-1', 'investor1@example.com');
  const inv2 = await enrollAndUnlock('ico-inv-2', 'investor2@example.com');

  const today = new Date().toISOString().slice(0, 10);
  const futureStart = '2099-01-01';
  const futureEnd = '2099-02-01';
  const pastStart = '2020-01-01';
  const pastEnd = '2020-02-01';

  // 1. Investor cannot access owner endpoints
  assert.equal(
    (await apiJson('/api/ico/owner/batches/angel', {
      method: 'PATCH',
      idToken: inv1.idToken,
      sessionToken: inv1.sessionToken,
      body: { enabled: true, status: 'Open' },
    })).status,
    403
  );

  const approver2 = await enrollAndUnlock('ico-approver-2', 'approver2@example.com');

  // 2. Direct PUT /owner/treasury is disabled in favor of 2-approval 24-hour timelock
  const directTreasury = await apiJson('/api/ico/owner/treasury', {
    method: 'PUT',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: { wallets: { 'Ethereum (ERC-20)': '0x1111111111111111111111111111111111111111' } },
  });
  assert.equal(directTreasury.status, 409);
  assert.equal(directTreasury.data.code, 'TREASURY_TIMELOCK_REQUIRED');

  // Invalid proposal rejected atomically
  const badProposal = await apiJson('/api/ico/owner/treasury/proposals', {
    method: 'POST',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: {
      wallets: {
        'Ethereum (ERC-20)': '0x1111111111111111111111111111111111111111',
        'TRON (TRC-20)': 'INVALID-TRON-ADDR',
      },
    },
  });
  assert.equal(badProposal.status, 400);

  // Valid proposal -> self-approve rejected -> approver2 approves -> execute early 423 -> advance 24h -> execute 200
  const okProposal = await apiJson('/api/ico/owner/treasury/proposals', {
    method: 'POST',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: {
      wallets: {
        'Ethereum (ERC-20)': '0x1111111111111111111111111111111111111111',
        'TRON (TRC-20)': 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb',
      },
    },
  });
  assert.equal(okProposal.status, 201);
  const proposalId = String((okProposal.data.proposal as { id: string }).id);

  assert.equal(
    (await apiJson(`/api/ico/owner/treasury/proposals/${proposalId}/approve`, {
      method: 'POST',
      idToken: owner.idToken,
      sessionToken: owner.sessionToken,
      body: {},
    })).status,
    409
  );
  assert.equal(
    (await apiJson(`/api/ico/owner/treasury/proposals/${proposalId}/approve`, {
      method: 'POST',
      idToken: approver2.idToken,
      sessionToken: approver2.sessionToken,
      body: {},
    })).status,
    200
  );
  const earlyExec = await apiJson(`/api/ico/owner/treasury/proposals/${proposalId}/execute`, {
    method: 'POST',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: {},
  });
  assert.equal(earlyExec.status, 423);
  assert.equal(earlyExec.data.code, 'TREASURY_TIMELOCK_ACTIVE');

  const proposalRecord = getIcoState().treasuryProposals!.find((p) => p.id === proposalId)!;
  proposalRecord.executableAtMs = Date.now() - 1000;
  proposalRecord.executableAt = new Date(proposalRecord.executableAtMs).toISOString();
  const execOk = await apiJson(`/api/ico/owner/treasury/proposals/${proposalId}/execute`, {
    method: 'POST',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: {},
  });
  assert.equal(execOk.status, 200);

  // 3. Owner atomic batch update rejects invalid max < min without mutating price or enabled flag
  const badBatch = await apiJson('/api/ico/owner/batches/angel', {
    method: 'PATCH',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: { enabled: true, status: 'Open', priceUsdt: '0.99', minUsdt: '5000', maxUsdt: '100' },
  });
  assert.equal(badBatch.status, 400);
  const afterBadBatch = await apiJson('/api/ico/owner/overview', {
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
  });
  const batchesAfterBad = afterBadBatch.data.batches as Array<{ id: string; status: string; enabled: boolean; priceUsdt: string; capSpx: string }>;
  const angelAfterBad = batchesAfterBad.find((b) => b.id === 'angel')!;
  const privateAfterBad = batchesAfterBad.find((b) => b.id === 'private')!;
  const publicAfterBad = batchesAfterBad.find((b) => b.id === 'public')!;
  assert.equal(angelAfterBad.enabled, false);
  assert.equal(angelAfterBad.status, 'Draft');
  assert.equal(angelAfterBad.priceUsdt, '0.06');
  assert.equal(angelAfterBad.capSpx, '200000000');
  assert.equal(privateAfterBad.priceUsdt, '0.24');
  assert.equal(privateAfterBad.capSpx, '250000000');
  assert.equal(publicAfterBad.priceUsdt, '0.528');
  assert.equal(publicAfterBad.capSpx, '300000000');

  // 4. Reject invalid calendar dates and reversed active periods
  assert.equal(
    (await apiJson('/api/ico/owner/batches/angel', {
      method: 'PATCH',
      idToken: owner.idToken,
      sessionToken: owner.sessionToken,
      body: { startDate: '2026-02-31' },
    })).status,
    400
  );
  assert.equal(
    (await apiJson('/api/ico/owner/batches/angel', {
      method: 'PATCH',
      idToken: owner.idToken,
      sessionToken: owner.sessionToken,
      body: { startDate: '2026-06-10', endDate: '2026-06-01' },
    })).status,
    400
  );

  // 5. Bind SPIF + Public Key for investor 1 (fresh TOTP required); prevent duplicate binding by investor 2
  const spif1 = `SPIF${'1'.repeat(64)}`;
  const pub1 = '2'.repeat(64);
  await withAdvancedClock(35_000, async () => {
    const code1 = computeHotpCode(inv1.totpSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
    const bind1 = await apiJson('/api/ico/investor/bind-key', {
      method: 'POST',
      idToken: inv1.idToken,
      sessionToken: inv1.sessionToken,
      body: { spifAddress: spif1, publicKeyHex: pub1, totpCode: code1 },
    });
    assert.equal(bind1.status, 200);
    assert.equal(bind1.data.sphincsProofStatus, 'planned_not_live');

    const code2 = computeHotpCode(inv2.totpSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
    const dupBind = await apiJson('/api/ico/investor/bind-key', {
      method: 'POST',
      idToken: inv2.idToken,
      sessionToken: inv2.sessionToken,
      body: { spifAddress: spif1, publicKeyHex: '3'.repeat(64), totpCode: code2 },
    });
    assert.equal(dupBind.status, 409);
  });
  const inv1AfterBind = await apiJson('/api/ico/investor/overview', {
    idToken: inv1.idToken,
    sessionToken: inv1.sessionToken,
  });
  const fp1 = String((inv1AfterBind.data.keyBinding as { bindingFingerprint: string }).bindingFingerprint);

  // 6. Enforce active period: future & ended batches reject purchases (set price before opening)
  await apiJson('/api/ico/owner/batches/angel', {
    method: 'PATCH',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: { priceUsdt: '0.10', minUsdt: '100', maxUsdt: '10000' },
  });
  const blankOpenAttempt = await apiJson('/api/ico/owner/batches/angel', {
    method: 'PATCH',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: { enabled: true, status: 'Open', startDate: futureStart, endDate: futureEnd },
  });
  assert.equal(blankOpenAttempt.status, 409);
  assert.equal(blankOpenAttempt.data.code, 'SELLER_POOLS_REQUIRED');

  const openedWithTestPools = await apiJson('/api/ico/owner/batches/angel', {
    method: 'PATCH',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: {
      enabled: true,
      status: 'Open',
      capSpx: '30000000',
      sellerSources: [{ poolId: 'founder_lead', allocationSpx: '30000000' }],
      startDate: futureStart,
      endDate: futureEnd,
    },
  });
  assert.equal(openedWithTestPools.status, 200);
  const futureOrder = await apiJson('/api/ico/investor/orders', {
    method: 'POST',
    idToken: inv1.idToken,
    sessionToken: inv1.sessionToken,
    body: {
      batchId: 'angel',
      network: 'TRON (TRC-20)',
      senderWallet: 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb',
      txHash: 'a'.repeat(64),
      amountUsdt: '500',
    },
  });
  assert.equal(futureOrder.status, 400);

  await apiJson('/api/ico/owner/batches/angel', {
    method: 'PATCH',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: { startDate: pastStart, endDate: pastEnd },
  });
  const endedOrder = await apiJson('/api/ico/investor/orders', {
    method: 'POST',
    idToken: inv1.idToken,
    sessionToken: inv1.sessionToken,
    body: {
      batchId: 'angel',
      network: 'TRON (TRC-20)',
      senderWallet: 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb',
      txHash: 'a'.repeat(64),
      amountUsdt: '500',
    },
  });
  assert.equal(endedOrder.status, 400);

  // 7. Activate batch window today & submit order (verify server-authoritative math ignores client price/spx)
  await apiJson('/api/ico/owner/batches/angel', {
    method: 'PATCH',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: { startDate: today, endDate: '2099-12-31', priceUsdt: '0.10' },
  });
  const tronHashBare = 'a'.repeat(64);
  const order1 = await apiJson('/api/ico/investor/orders', {
    method: 'POST',
    idToken: inv1.idToken,
    sessionToken: inv1.sessionToken,
    body: {
      batchId: 'angel',
      network: 'TRON (TRC-20)',
      senderWallet: 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb',
      txHash: tronHashBare,
      amountUsdt: '500',
      priceUsdt: '0.0001',
      spxAllocation: '99999999',
    },
  });
  assert.equal(order1.status, 201);
  const order1Data = order1.data.order as { id: string; spxAllocation: string; priceUsdtSnapshot: string };
  assert.equal(order1Data.priceUsdtSnapshot, '0.1');
  assert.equal(order1Data.spxAllocation, '5000');

  // 8. TRON 0x-prefixed replay of the same txHash is rejected (409)
  const replayOrder = await apiJson('/api/ico/investor/orders', {
    method: 'POST',
    idToken: inv1.idToken,
    sessionToken: inv1.sessionToken,
    body: {
      batchId: 'angel',
      network: 'TRON (TRC-20)',
      senderWallet: 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb',
      txHash: `0x${tronHashBare}`,
      amountUsdt: '500',
    },
  });
  assert.equal(replayOrder.status, 409);

  // 9. Investor key binding is locked after order creation (even with fresh TOTP)
  await withAdvancedClock(70_000, async () => {
    const freshCode = computeHotpCode(inv1.totpSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
    assert.equal(
      (await apiJson('/api/ico/investor/bind-key', {
        method: 'POST',
        idToken: inv1.idToken,
        sessionToken: inv1.sessionToken,
        body: { spifAddress: `SPIF${'9'.repeat(64)}`, publicKeyHex: '8'.repeat(64), totpCode: freshCode },
      })).status,
      409
    );
  });

  // 10. Pre-mainnet claim is blocked even after owner verifies payment
  const verifyRes = await apiJson(`/api/ico/owner/orders/${order1Data.id}/review`, {
    method: 'POST',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: { decision: 'verify', note: 'Confirmed on TRON' },
  });
  assert.equal(verifyRes.status, 200);

  const preMainnetClaim = await apiJson('/api/ico/investor/claim', {
    method: 'POST',
    idToken: inv1.idToken,
    sessionToken: inv1.sessionToken,
    body: { bindingFingerprint: fp1 },
  });
  assert.equal(preMainnetClaim.status, 403);

  // 11. Cannot enable claims before mainnetLaunched is true
  assert.equal(
    (await apiJson('/api/ico/owner/mainnet', {
      method: 'PUT',
      idToken: owner.idToken,
      sessionToken: owner.sessionToken,
      body: { mainnetLaunched: false, claimEnabled: true },
    })).status,
    400
  );

  // 12. Launch mainnet & enable claims, request claim, block unlock while claim in flight, disburse & block duplicate claimTxHash
  assert.equal(
    (await apiJson('/api/ico/owner/mainnet', {
      method: 'PUT',
      idToken: owner.idToken,
      sessionToken: owner.sessionToken,
      body: { mainnetLaunched: true, claimEnabled: true, networkLabel: 'Sphinx Mainnet' },
    })).status,
    200
  );

  const claimRes = await apiJson('/api/ico/investor/claim', {
    method: 'POST',
    idToken: inv1.idToken,
    sessionToken: inv1.sessionToken,
    body: { bindingFingerprint: fp1 },
  });
  assert.equal(claimRes.status, 200);
  assert.equal(claimRes.data.claimedSpx, '5000');

  const ownerOverview = await apiJson('/api/ico/owner/overview', {
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
  });
  const ledger = ownerOverview.data.investorLedger as Array<{ uidHash: string; email: string }>;
  const inv1UidHash = ledger.find((r) => r.email === 'investor1@example.com')!.uidHash;
  assert.equal(
    (await apiJson(`/api/ico/owner/investors/${inv1UidHash}/unlock-key`, {
      method: 'POST',
      idToken: owner.idToken,
      sessionToken: owner.sessionToken,
      body: {},
    })).status,
    409
  );

  // Submit a second verified order and claim it to test duplicate claimTxHash rejection
  const order2 = await apiJson('/api/ico/investor/orders', {
    method: 'POST',
    idToken: inv1.idToken,
    sessionToken: inv1.sessionToken,
    body: {
      batchId: 'angel',
      network: 'Ethereum (ERC-20)',
      senderWallet: '0x2222222222222222222222222222222222222222',
      txHash: `0x${'b'.repeat(64)}`,
      amountUsdt: '250',
    },
  });
  assert.equal(order2.status, 201);
  const order2Id = (order2.data.order as { id: string }).id;
  await apiJson(`/api/ico/owner/orders/${order2Id}/review`, {
    method: 'POST',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: { decision: 'verify' },
  });
  await apiJson('/api/ico/investor/claim', {
    method: 'POST',
    idToken: inv1.idToken,
    sessionToken: inv1.sessionToken,
    body: { bindingFingerprint: fp1 },
  });

  const payoutTx = `0x${'c'.repeat(64)}`;
  assert.equal(
    (await apiJson(`/api/ico/owner/orders/${order1Data.id}/disburse`, {
      method: 'POST',
      idToken: owner.idToken,
      sessionToken: owner.sessionToken,
      body: { claimTxHash: payoutTx },
    })).status,
    200
  );
  // Duplicate claimTxHash (without 0x prefix) must be rejected (409)
  assert.equal(
    (await apiJson(`/api/ico/owner/orders/${order2Id}/disburse`, {
      method: 'POST',
      idToken: owner.idToken,
      sessionToken: owner.sessionToken,
      body: { claimTxHash: 'c'.repeat(64) },
    })).status,
    409
  );

  // CSV export works and requires owner
  const csvRes = await apiJson('/api/ico/owner/export/distribution.csv', {
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
  });
  assert.equal(csvRes.status, 200);
  assert(csvRes.text?.includes('investor1@example.com'));

  // Public real-time treasury snapshot works unauthenticated, reflects verified orders accurately, and exposes zero PII
  const pubTreasury = await apiJson('/api/ico/public/treasury');
  assert.equal(pubTreasury.status, 200);
  const serializedPub = JSON.stringify(pubTreasury.data);
  assert(!serializedPub.includes('investor1@example.com'));
  assert(!serializedPub.includes('ico-inv-1'));
  assert(!serializedPub.includes('0x2222222222222222222222222222222222222222'));
  assert(!serializedPub.includes('T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb'));

  const totals = pubTreasury.data.totals as {
    verifiedUsdEquivalent: string;
    verifiedSpxSold: string;
    verifiedOrderCount: number;
  };
  assert.equal(totals.verifiedUsdEquivalent, '750');
  assert.equal(totals.verifiedSpxSold, '7500');
  assert.equal(totals.verifiedOrderCount, 2);

  const assets = pubTreasury.data.assets as Array<{
    symbol: string;
    amount: string;
    percentOfTreasury: number;
    networks: Array<{ network: string; amount: string; orderCount: number }>;
  }>;
  const usdt = assets.find((a) => a.symbol === 'USDT')!;
  assert.equal(usdt.amount, '750');
  assert.equal(usdt.percentOfTreasury, 100);
  assert.equal(usdt.networks.find((n) => n.network === 'TRON (TRC-20)')?.amount, '500');
  assert.equal(usdt.networks.find((n) => n.network === 'Ethereum (ERC-20)')?.amount, '250');
  assert.equal(assets.find((a) => a.symbol === 'BTC')?.amount, '0');
  assert.equal(assets.find((a) => a.symbol === 'ETH')?.amount, '0');
  assert.equal(assets.find((a) => a.symbol === 'ZEC')?.amount, '0');
  assert.deepEqual(assets.map((a) => a.symbol), ['BTC', 'ETH', 'ZEC', 'USDT']);

  const stages = pubTreasury.data.stages as Array<{
    id: string;
    verifiedSpx: string;
    raisedUsdValue?: string;
    percentOfStageSold: number;
    percentOfTotalSale: number;
    sellers: Array<{ poolId: string; allocationSpx: string; soldSpx: string; percentOfBatch: number }>;
  }>;
  const angelStage = stages.find((s) => s.id === 'angel')!;
  assert.equal(angelStage.verifiedSpx, '7500');
  assert.equal(angelStage.raisedUsdValue, '750');
  assert.equal(angelStage.percentOfStageSold, 0.02);
  assert(angelStage.percentOfTotalSale >= 0);

  // Test-only seller pool assigned so angel could open; private & public stay blank
  assert.equal(angelStage.sellers.length, 1);
  assert.equal(angelStage.sellers[0].poolId, 'founder_lead');
  assert.deepEqual(stages.find((s) => s.id === 'private')!.sellers, []);
  assert.deepEqual(stages.find((s) => s.id === 'public')!.sellers, []);

  // Verify owner overview exposes sellerPoolCatalog, sellerPoolSummary, and rejects invalid seller updates
  const ownerOverviewLatest = await apiJson('/api/ico/owner/overview', {
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
  });
  assert.equal(ownerOverviewLatest.status, 200);
  assert.ok(ownerOverviewLatest.data.sellerPoolCatalog);
  const summaryRows = ownerOverviewLatest.data.sellerPoolSummary as Array<{ poolId: string; verifiedSoldSpx: string; committedToSalesSpx: string }>;
  assert.equal(summaryRows.find((r) => r.poolId === 'founder_lead')?.committedToSalesSpx, '30000000');
  assert.equal(summaryRows.find((r) => r.poolId === 'founder_lead')?.verifiedSoldSpx, '7500');

  // Reject forbidden pool (SPHINX Foundation is never sold in any round)
  assert.equal(
    (await apiJson('/api/ico/owner/batches/angel', {
      method: 'PATCH',
      idToken: owner.idToken,
      sessionToken: owner.sessionToken,
      body: {
        sellerSources: [
          { poolId: 'sphinx_foundation', allocationSpx: '30000000' },
        ],
      },
    })).status,
    400
  );

  // Reject duplicate pool IDs in a batch
  assert.equal(
    (await apiJson('/api/ico/owner/batches/angel', {
      method: 'PATCH',
      idToken: owner.idToken,
      sessionToken: owner.sessionToken,
      body: {
        sellerSources: [
          { poolId: 'founder_lead', allocationSpx: '15000000' },
          { poolId: 'founder_lead', allocationSpx: '15000000' },
        ],
      },
    })).status,
    400
  );

  // Reject sum !== capSpx
  assert.equal(
    (await apiJson('/api/ico/owner/batches/angel', {
      method: 'PATCH',
      idToken: owner.idToken,
      sessionToken: owner.sessionToken,
      body: {
        sellerSources: [
          { poolId: 'founder_lead', allocationSpx: '1000000' },
        ],
      },
    })).status,
    400
  );

  // Reject cross-batch Genesis ceiling overflow (Founder Lead max 30M across all batches)
  assert.equal(
    (await apiJson('/api/ico/owner/batches/private', {
      method: 'PATCH',
      idToken: owner.idToken,
      sessionToken: owner.sessionToken,
      body: {
        sellerSources: [
          { poolId: 'founder_lead', allocationSpx: '26000000' },
          { poolId: 'development_fund', allocationSpx: '44000000' },
        ],
      },
    })).status,
    400
  );

  // Valid custom seller breakdown update (respecting Batch 2's 150M development_fund ceiling) propagates cleanly with zero PII
  const customAngelUpdate = await apiJson('/api/ico/owner/batches/angel', {
    method: 'PATCH',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: {
      capSpx: '80000000',
      sellerSources: [
        { poolId: 'founder_lead', allocationSpx: '30000000' },
        { poolId: 'development_fund', allocationSpx: '50000000' },
      ],
    },
  });
  assert.equal(customAngelUpdate.status, 200);

  const updatedTreasury = await apiJson('/api/ico/public/treasury');
  assert.equal(updatedTreasury.status, 200);
  const updatedAngel = (updatedTreasury.data.stages as typeof stages).find((s) => s.id === 'angel')!;
  assert.equal(updatedAngel.sellers.length, 2);
  assert.equal(updatedAngel.sellers.find((s) => s.poolId === 'founder_lead')?.soldSpx, '2812.5');
  assert.equal(updatedAngel.sellers.find((s) => s.poolId === 'development_fund')?.soldSpx, '4687.5');
});

