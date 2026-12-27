import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import express from 'express';

process.env.FIREBASE_PROJECT_ID = 'sphinx-fnd';
process.env.SPHINX_ICO_PERSIST = 'true';
process.env.SPHINX_AUTH_STORAGE = 'memory';
process.env.OWNER_REQUIRE_PASSKEY = 'false';
process.env.TREASURY_APPROVER_EMAILS = 'approver2@example.com';

const { HDKey } = await import('@scure/bip32');
const { createHardenedAuthRouter } = await import('../server/auth/hardenedAuthRoutes.js');
const { getAuthUser } = await import('../server/auth/hardenedAuthStore.js');
const { encryptDataKey, decryptDataKey } = await import('../server/crypto/keyWrapper.js');
const { createIcoRouter } = await import('../server/ico/icoRoutes.js');
const {
  computeSpxAllocationScaled,
  formatDecimalScaled,
  parseDecimalScaled,
  resetIcoStoreForTests,
  reloadIcoStateFromDiskForTests,
  getIcoState,
} = await import('../server/ico/icoStore.js');
const {
  normalizeWatchOnlyXpub,
  setBtcPriceFeedForTests,
  setBtcVerifierForTests,
} = await import('../server/ico/btcWatcher.js');
const { computeHotpCode, TOTP_PERIOD_SECONDS } = await import('../server/auth/totp.js');
const {
  ASSET_NETWORK_CONFIGS,
  ZEC_ADDRESS_GAP_LIMIT,
  verifyTokenContractForOrder,
} = await import('../server/ico/assetConfig.js');
const {
  deriveDepositAddressForNetwork,
  reconcileDualSourceZecCheck,
  setAssetPriceFeedForTests,
  setDepositVerifierForTests,
} = await import('../server/ico/depositWatcher.js');
const {
  BATCH_PRICE_USD_MICRO,
  MAX_PRICE_FEED_AGE_MS,
  QUOTE_LOCK_TTL_MS,
  SATS_PER_BTC,
  SPX_UNITS_PER_SPX,
  computeSpxUnitsFromAsset,
  computeSpxUnitsFromSats,
  createLockedAssetQuote,
  createLockedBtcQuote,
  evaluateBtcSettlement,
  evaluateMultiAssetSettlement,
  formatSpxUnits,
} = await import('../server/ico/quoteMath.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../.data');
const LEDGER_FILE = path.resolve(DATA_DIR, 'ico-ledger.json');

const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const KID = 'sphinx-stress-kid-1';

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const publicJwk = {
  ...(publicKey.export({ format: 'jwk' }) as crypto.JsonWebKey),
  kid: KID,
  alg: 'RS256',
  use: 'sig',
};

function base64UrlJson(obj: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
}

function signFirebaseToken(sub: string, email: string, signInProvider = 'google.com'): string {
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
    firebase: { sign_in_provider: signInProvider },
  });
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${payload}`);
  signer.end();
  return `${header}.${payload}.${signer.sign(privateKey).toString('base64url')}`;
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
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  globalThis.fetch = originalFetch;
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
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
  options: { method?: string; idToken?: string; sessionToken?: string; body?: unknown } = {}
): Promise<{ status: number; data: Record<string, unknown> }> {
  const headers: Record<string, string> = {};
  if (options.idToken) headers['Authorization'] = `Bearer ${options.idToken}`;
  if (options.sessionToken) headers['X-Sphinx-Auth-Session'] = options.sessionToken;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await originalFetch(`${baseUrl}${route}`, {
    method: options.method ?? 'GET',
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, data };
}

async function enrollFull(sub: string, email: string) {
  const idToken = signFirebaseToken(sub, email);
  const p1 = await apiJson('/api/auth/hardened/register/passphrase', {
    method: 'POST',
    idToken,
    body: { wordlist: 'english' },
  });
  assert.equal(p1.status, 200);
  const passphrase = String(p1.data.passphrase);
  const p2 = await apiJson('/api/auth/hardened/register/totp-init', {
    method: 'POST',
    idToken,
    body: { challengeId: p1.data.challengeId, passphrase },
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
  return {
    idToken,
    sessionToken: String(p3.data.sessionToken),
    passphrase,
    totpSecret,
    recoveryCodes: p3.data.recoveryCodes as string[],
  };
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

test('A2/A3/A4/F: Skipped registration steps, wrong passphrase re-entry, encryption at rest, and hash-only storage', async () => {
  const idToken = signFirebaseToken('stress-skip-uid', 'skipper@example.com');

  // Cannot complete registration without starting passphrase or TOTP
  assert.equal(
    (await apiJson('/api/auth/hardened/register/totp-init', {
      method: 'POST',
      idToken,
      body: { challengeId: 'nonexistent', passphrase: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about' },
    })).status,
    400
  );
  assert.equal(
    (await apiJson('/api/auth/hardened/register/complete', {
      method: 'POST',
      idToken,
      body: { challengeId: 'nonexistent', code: '123456' },
    })).status,
    400
  );

  // Google alone grants zero access to ICO routes
  assert.equal((await apiJson('/api/ico/investor/overview', { idToken })).status, 403);

  // Step 1: Passphrase generated (12 words, 128-bit entropy)
  const p1 = await apiJson('/api/auth/hardened/register/passphrase', {
    method: 'POST',
    idToken,
    body: { wordlist: 'english' },
  });
  assert.equal(p1.status, 200);
  const passphrase = String(p1.data.passphrase);
  assert.equal(passphrase.split(' ').length, 12);

  // Missing or wrong passphrase re-entry MUST be rejected while preserving retryable challenge
  const missingReentry = await apiJson('/api/auth/hardened/register/totp-init', {
    method: 'POST',
    idToken,
    body: { challengeId: p1.data.challengeId },
  });
  assert.equal(missingReentry.status, 400);

  const wrongReentry = await apiJson('/api/auth/hardened/register/totp-init', {
    method: 'POST',
    idToken,
    body: {
      challengeId: p1.data.challengeId,
      passphrase: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
    },
  });
  assert.equal(wrongReentry.status, 400);

  // Account is STILL not enrolled
  const midStatus = await apiJson('/api/auth/hardened/status', { idToken });
  assert.equal(midStatus.data.enrolled, false);

  // Exact re-entry succeeds
  const p2 = await apiJson('/api/auth/hardened/register/totp-init', {
    method: 'POST',
    idToken,
    body: { challengeId: p1.data.challengeId, passphrase },
  });
  assert.equal(p2.status, 200);

  const secret = String(p2.data.secret);
  const code = computeHotpCode(secret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
  const p3 = await apiJson('/api/auth/hardened/register/complete', {
    method: 'POST',
    idToken,
    body: { challengeId: p2.data.challengeId, code },
  });
  assert.equal(p3.status, 201);
  const recoveryCodes = p3.data.recoveryCodes as string[];
  assert.equal(recoveryCodes.length, 10);

  // Inspect stored auth record: NO plaintext passphrase, NO plaintext TOTP secret, NO plaintext recovery codes
  const stored = getAuthUser('stress-skip-uid');
  assert(stored);
  assert(!stored.passphraseHash.includes(passphrase.split(' ')[0]));
  assert(stored.totpSecretWrapped.startsWith('v1:'));
  assert(!stored.totpSecretWrapped.includes(secret));
  for (const rc of recoveryCodes) {
    assert(stored.recoveryCodes.every((r) => !r.hash.includes(rc.replace(/-/g, ''))));
  }

  // Tampered AES-256-GCM ciphertext fails closed
  const wrapped = encryptDataKey('JBSWY3DPEHPK3PXP');
  assert.equal(decryptDataKey(wrapped), 'JBSWY3DPEHPK3PXP');
  const tamperedParts = wrapped.split(':');
  const ctBuf = Buffer.from(tamperedParts[3], 'base64url');
  ctBuf[0] ^= 0xff;
  tamperedParts[3] = ctBuf.toString('base64url');
  assert.throws(() => decryptDataKey(tamperedParts.join(':')));
});

test('F: Parallel MFA enrollment allows exactly 1 winner out of 10 simultaneous requests', async () => {
  const idToken = signFirebaseToken('stress-parallel-mfa', 'parallel-mfa@example.com');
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

  const results = await Promise.all(
    Array.from({ length: 10 }, () =>
      apiJson('/api/auth/hardened/register/complete', {
        method: 'POST',
        idToken,
        body: { challengeId: p2.data.challengeId, code },
      })
    )
  );
  const createdCount = results.filter((r) => r.status === 201).length;
  const rejectedCount = results.filter((r) => r.status === 400 || r.status === 409).length;
  assert.equal(createdCount, 1);
  assert.equal(rejectedCount, 9);
});

test('B: Recovery code replaces TOTP only, progressive lockout after 5 failures, and session rotation', async () => {
  const user = await enrollFull('stress-login-uid', 'login-stress@example.com');

  // Recovery code WITHOUT valid passphrase MUST fail
  const badPhraseRec = await apiJson('/api/auth/hardened/login/recovery', {
    method: 'POST',
    idToken: user.idToken,
    body: {
      passphrase: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
      recoveryCode: user.recoveryCodes[0],
    },
  });
  assert.equal(badPhraseRec.status, 401);

  // Recovery code WITH valid passphrase works once, then replay fails
  const okRec = await apiJson('/api/auth/hardened/login/recovery', {
    method: 'POST',
    idToken: user.idToken,
    body: { passphrase: user.passphrase, recoveryCode: user.recoveryCodes[0] },
  });
  assert.equal(okRec.status, 200);
  assert.equal(okRec.data.remainingRecoveryCodes, 9);
  const oldSession = String(okRec.data.sessionToken);

  const replayRec = await apiJson('/api/auth/hardened/login/recovery', {
    method: 'POST',
    idToken: user.idToken,
    body: { passphrase: user.passphrase, recoveryCode: user.recoveryCodes[0] },
  });
  assert.equal(replayRec.status, 401);

  // Security settings require fresh TOTP (missing/invalid fails)
  assert.equal(
    (await apiJson('/api/auth/hardened/recovery-codes/regenerate', {
      method: 'POST',
      idToken: user.idToken,
      sessionToken: oldSession,
      body: { code: '000000' },
    })).status,
    401
  );

  // Rotating passphrase invalidates previous session immediately
  await withAdvancedClock(65_000, async () => {
    const freshTotp = computeHotpCode(user.totpSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
    const rotStart = await apiJson('/api/auth/hardened/passphrase/rotate/start', {
      method: 'POST',
      idToken: user.idToken,
      sessionToken: oldSession,
      body: { code: freshTotp },
    });
    assert.equal(rotStart.status, 200);
    const rotConfirm = await apiJson('/api/auth/hardened/passphrase/rotate/confirm', {
      method: 'POST',
      idToken: user.idToken,
      sessionToken: oldSession,
      body: { challengeId: rotStart.data.challengeId },
    });
    assert.equal(rotConfirm.status, 200);
    assert.notEqual(rotConfirm.data.sessionToken, oldSession);

    // Old session is revoked immediately
    assert.equal(
      (await apiJson('/api/ico/investor/overview', {
        idToken: user.idToken,
        sessionToken: oldSession,
      })).status,
      403
    );

    // Progressive lockout after 5 failures -> 429
    for (let i = 0; i < 5; i++) {
      await apiJson('/api/auth/hardened/login/verify', {
        method: 'POST',
        idToken: user.idToken,
        body: { passphrase: 'wrong wrong wrong wrong wrong wrong wrong wrong wrong wrong wrong wrong', code: '123456' },
      });
    }
    const locked = await apiJson('/api/auth/hardened/login/verify', {
      method: 'POST',
      idToken: user.idToken,
      body: { passphrase: String(rotStart.data.passphrase), code: freshTotp },
    });
    assert.equal(locked.status, 429);
  });
});

test('C/F: Single Open batch rule, locked price after open, concurrent last-allocation buys, duplicate txHash, and server restart persistence', async () => {
  resetIcoStoreForTests();
  const owner = await enrollFull('stress-owner-uid', 'foundersphinx@gmail.com');
  const approver2 = await enrollFull('stress-approver2-uid', 'approver2@example.com');
  const today = new Date().toISOString().slice(0, 10);

  // Configure treasury wallet via 2-approval 24-hour timelock
  const prop = await apiJson('/api/ico/owner/treasury/proposals', {
    method: 'POST',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: {
      wallets: {
        'Ethereum (ERC-20)': '0x1111111111111111111111111111111111111111',
      },
    },
  });
  assert.equal(prop.status, 201);
  const propId = String((prop.data.proposal as { id: string }).id);
  assert.equal(
    (await apiJson(`/api/ico/owner/treasury/proposals/${propId}/approve`, {
      method: 'POST',
      idToken: approver2.idToken,
      sessionToken: approver2.sessionToken,
      body: {},
    })).status,
    200
  );
  const propRecord1 = getIcoState().treasuryProposals!.find((p) => p.id === propId)!;
  propRecord1.executableAtMs = Date.now() - 1000;
  propRecord1.executableAt = new Date(propRecord1.executableAtMs).toISOString();
  assert.equal(
    (await apiJson(`/api/ico/owner/treasury/proposals/${propId}/execute`, {
      method: 'POST',
      idToken: owner.idToken,
      sessionToken: owner.sessionToken,
      body: {},
    })).status,
    200
  );

  // Open Batch 1 (Angel) with cap 10,000 SPX and price $0.10 to test last-allocation race
  const openAngel = await apiJson('/api/ico/owner/batches/angel', {
    method: 'PATCH',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: {
      enabled: true,
      status: 'Open',
      priceUsdt: '0.10',
      capSpx: '10000',
      minUsdt: '100',
      maxUsdt: '10000',
      startDate: today,
      endDate: '2099-12-31',
      sellerSources: [{ poolId: 'founder_lead', allocationSpx: '10000' }],
    },
  });
  assert.equal(openAngel.status, 200);

  // Only one Open batch at a time: opening Private while Angel is Open MUST return 409
  const openPrivateConflict = await apiJson('/api/ico/owner/batches/private', {
    method: 'PATCH',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: { enabled: true, status: 'Open' },
  });
  assert.equal(openPrivateConflict.status, 409);

  // Price is locked once a batch opens -> changing price returns 409 (both while Open and when Paused)
  const priceChangeOpen = await apiJson('/api/ico/owner/batches/angel', {
    method: 'PATCH',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: { priceUsdt: '0.20' },
  });
  assert.equal(priceChangeOpen.status, 409);

  await apiJson('/api/ico/owner/batches/angel', {
    method: 'PATCH',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: { status: 'Paused' },
  });
  const priceChangePaused = await apiJson('/api/ico/owner/batches/angel', {
    method: 'PATCH',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: { priceUsdt: '0.20' },
  });
  assert.equal(priceChangePaused.status, 409);

  await apiJson('/api/ico/owner/batches/angel', {
    method: 'PATCH',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: { status: 'Open' },
  });

  // Enroll 20 investors and bind unique SPIF keys with fresh TOTP
  const buyers = await Promise.all(
    Array.from({ length: 20 }, (_, i) => enrollFull(`buyer-${i}`, `buyer${i}@example.com`))
  );
  await withAdvancedClock(35_000, async () => {
    for (let i = 0; i < buyers.length; i++) {
      const hex = i.toString(16).padStart(2, '0');
      const totpCode = computeHotpCode(buyers[i].totpSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
      const bRes = await apiJson('/api/ico/investor/bind-key', {
        method: 'POST',
        idToken: buyers[i].idToken,
        sessionToken: buyers[i].sessionToken,
        body: {
          spifAddress: `SPIF${hex.repeat(32)}`,
          publicKeyHex: `${hex.repeat(32)}`,
          totpCode,
        },
      });
      assert.equal(bRes.status, 200);
    }
  });

  // Concurrent buys for the ENTIRE last 10,000 SPX allocation (1000 USDT @ $0.10 = 10,000 SPX)
  const raceResults = await Promise.all(
    buyers.map((buyer, i) =>
      apiJson('/api/ico/investor/orders', {
        method: 'POST',
        idToken: buyer.idToken,
        sessionToken: buyer.sessionToken,
        body: {
          batchId: 'angel',
          network: 'Ethereum (ERC-20)',
          senderWallet: `0x${(i + 1).toString(16).padStart(40, '0')}`,
          txHash: `0x${(i + 1).toString(16).padStart(64, '0')}`,
          amountUsdt: '1000',
        },
      })
    )
  );
  const winners = raceResults.filter((r) => r.status === 201);
  const losers = raceResults.filter((r) => r.status === 409);
  assert.equal(winners.length, 1);
  assert.equal(losers.length, 19);
  const winningOrderId = String((winners[0].data.order as { id: string }).id);

  // Server restart mid-order: reload ledger from disk and verify order + priceLocked survive
  assert(fs.existsSync(LEDGER_FILE), 'Expected ledger file to be persisted on disk');
  reloadIcoStateFromDiskForTests();
  const afterRestart = getIcoState();
  assert(afterRestart.orders.some((o) => o.id === winningOrderId));
  assert.equal(afterRestart.batches.find((b) => b.id === 'angel')?.priceLocked, true);
  assert.equal(afterRestart.auditEvents.length > 0, true);

  // IDOR check: non-winning buyer cannot see winner's order in their overview
  const winnerIdx = raceResults.findIndex((r) => r.status === 201);
  const otherIdx = winnerIdx === 0 ? 1 : 0;
  const otherOverview = await apiJson('/api/ico/investor/overview', {
    idToken: buyers[otherIdx].idToken,
    sessionToken: buyers[otherIdx].sessionToken,
  });
  assert.equal((otherOverview.data.orders as unknown[]).length, 0);

  // Concurrent duplicate/replayed payment hash test (10 parallel submissions of same txHash with mixed case)
  await apiJson('/api/ico/owner/batches/angel', {
    method: 'PATCH',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: { status: 'Paused' },
  });
  const blankPrivateOpen = await apiJson('/api/ico/owner/batches/private', {
    method: 'PATCH',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: {
      enabled: true,
      status: 'Open',
      minUsdt: '100',
      startDate: today,
      endDate: '2099-12-31',
    },
  });
  assert.equal(blankPrivateOpen.status, 409);
  assert.equal(blankPrivateOpen.data.code, 'SELLER_POOLS_REQUIRED');

  const openedPrivate = await apiJson('/api/ico/owner/batches/private', {
    method: 'PATCH',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: {
      enabled: true,
      status: 'Open',
      minUsdt: '100',
      capSpx: '250000000',
      sellerSources: [
        { poolId: 'development_fund', allocationSpx: '200000000' },
        { poolId: 'contributors', allocationSpx: '50000000' },
      ],
      startDate: today,
      endDate: '2099-12-31',
    },
  });
  assert.equal(openedPrivate.status, 200);
  const sharedHash = `0x${'d'.repeat(64)}`;
  const replayRace = await Promise.all(
    Array.from({ length: 10 }, (_, idx) =>
      apiJson('/api/ico/investor/orders', {
        method: 'POST',
        idToken: buyers[idx].idToken,
        sessionToken: buyers[idx].sessionToken,
        body: {
          batchId: 'private',
          network: 'Ethereum (ERC-20)',
          senderWallet: `0x${(idx + 1).toString(16).padStart(40, '0')}`,
          txHash: idx % 2 === 0 ? sharedHash : `0x${'D'.repeat(64)}`,
          amountUsdt: '100',
        },
      })
    )
  );
  assert.equal(replayRace.filter((r) => r.status === 201).length, 1);
  assert.equal(replayRace.filter((r) => r.status === 409).length, 9);
});

test('D/F: BigInt 8-decimal BTC/SPX purchase math ($49,800 exact vectors), 15m quote lock, stale feed, reorg, underpaid/overpaid, and cap excess refund', () => {
  const btcUsdMicro = 49_800_000_000n; // $49,800.000000
  const oneBtc = SATS_PER_BTC; // 100_000_000 sats

  const b1 = computeSpxUnitsFromSats(oneBtc, btcUsdMicro, BATCH_PRICE_USD_MICRO.batch1);
  const b2 = computeSpxUnitsFromSats(oneBtc, btcUsdMicro, BATCH_PRICE_USD_MICRO.batch2);
  const b3 = computeSpxUnitsFromSats(oneBtc, btcUsdMicro, BATCH_PRICE_USD_MICRO.batch3);

  assert.equal(formatSpxUnits(b1), '830000');
  assert.equal(formatSpxUnits(b2), '207500');
  assert.equal(formatSpxUnits(b3), '94318.18181818');

  // Stale & unhealthy price feeds fail closed
  const now = 1_700_000_000_000;
  assert.throws(
    () =>
      createLockedBtcQuote({
        batch: 'batch1',
        expectedSats: oneBtc,
        feed: { btcUsdMicro, fetchedAtMs: now - MAX_PRICE_FEED_AGE_MS - 1, sourceHealthy: true },
        nowMs: now,
      }),
    /PRICE_FEED_STALE/
  );
  assert.throws(
    () =>
      createLockedBtcQuote({
        batch: 'batch1',
        expectedSats: oneBtc,
        feed: { btcUsdMicro, fetchedAtMs: now, sourceHealthy: false },
        nowMs: now,
      }),
    /PRICE_FEED_STALE/
  );

  // Valid 15-minute quote lock
  const quote = createLockedBtcQuote({
    batch: 'batch1',
    expectedSats: oneBtc,
    feed: { btcUsdMicro, fetchedAtMs: now, sourceHealthy: true },
    nowMs: now,
  });
  assert.equal(quote.expiresAtMs - quote.createdAtMs, QUOTE_LOCK_TTL_MS);

  // Pending (< 3 confirmations) & Chain reorg (previouslyConfirmed true -> < 3 confs)
  assert.equal(
    evaluateBtcSettlement({
      quote,
      receivedSats: oneBtc,
      txFirstSeenAtMs: now + 60_000,
      confirmations: 2,
      previouslyConfirmed: false,
      remainingBatchCapSpxUnits: 1_000_000n * SPX_UNITS_PER_SPX,
    }).status,
    'pending_confirmations'
  );
  const reorg = evaluateBtcSettlement({
    quote,
    receivedSats: oneBtc,
    txFirstSeenAtMs: now + 60_000,
    confirmations: 1,
    previouslyConfirmed: true,
    remainingBatchCapSpxUnits: 1_000_000n * SPX_UNITS_PER_SPX,
  });
  assert.equal(reorg.status, 'reorg_revoked');
  assert.equal(reorg.creditSpxUnits, 0n);

  // Late transfer (> 15m)
  const late = evaluateBtcSettlement({
    quote,
    receivedSats: oneBtc,
    txFirstSeenAtMs: quote.expiresAtMs + 1,
    confirmations: 3,
    previouslyConfirmed: false,
    remainingBatchCapSpxUnits: 1_000_000n * SPX_UNITS_PER_SPX,
  });
  assert.equal(late.status, 'late_transfer');
  assert.equal(late.refundSats, oneBtc);

  // Underpaid
  const under = evaluateBtcSettlement({
    quote,
    receivedSats: oneBtc - 1n,
    txFirstSeenAtMs: now + 1000,
    confirmations: 3,
    previouslyConfirmed: false,
    remainingBatchCapSpxUnits: 1_000_000n * SPX_UNITS_PER_SPX,
  });
  assert.equal(under.status, 'underpaid');
  assert.equal(under.creditSpxUnits, 0n);
  assert.equal(under.refundSats, oneBtc - 1n);

  // Overpaid
  const over = evaluateBtcSettlement({
    quote,
    receivedSats: oneBtc + 50_000n,
    txFirstSeenAtMs: now + 1000,
    confirmations: 3,
    previouslyConfirmed: false,
    remainingBatchCapSpxUnits: 1_000_000n * SPX_UNITS_PER_SPX,
  });
  assert.equal(over.status, 'confirmed_overpaid_refund_excess');
  assert.equal(formatSpxUnits(over.creditSpxUnits), '830000');
  assert.equal(over.refundSats, 50_000n);

  // Over-cap partial fill (only 500,000 SPX left; never rolls into Batch 2 price)
  const capRemaining = 500_000n * SPX_UNITS_PER_SPX;
  const partial = evaluateBtcSettlement({
    quote,
    receivedSats: oneBtc,
    txFirstSeenAtMs: now + 1000,
    confirmations: 3,
    previouslyConfirmed: false,
    remainingBatchCapSpxUnits: capRemaining,
  });
  assert.equal(partial.status, 'confirmed_cap_partial_fill_refund_excess');
  assert.equal(partial.creditSpxUnits, capRemaining);
  assert(partial.refundSats > 0n);

  // Exact 1,000 USDT 8-decimal math across Batch 1 ($0.06), Batch 2 ($0.24), Batch 3 ($0.528)
  const thousandUsdt = parseDecimalScaled('1000')!;
  assert.equal(formatDecimalScaled(computeSpxAllocationScaled(thousandUsdt, parseDecimalScaled('0.06')!)!), '16666.66666666');
  assert.equal(formatDecimalScaled(computeSpxAllocationScaled(thousandUsdt, parseDecimalScaled('0.24')!)!), '4166.66666666');
  assert.equal(formatDecimalScaled(computeSpxAllocationScaled(thousandUsdt, parseDecimalScaled('0.528')!)!), '1893.93939393');
});

test('D/F: Live BTC checkout derives unique watch-only bc1q addresses, rejects xprv, verifies >=3 confs, handles reorg/dup/overpaid/late/stale', async () => {
  resetIcoStoreForTests();
  const seed = crypto.createHash('sha256').update('sphinx-watch-only-test-seed').digest();
  const root = HDKey.fromMasterSeed(seed);
  const testXpub = root.publicExtendedKey;
  const testXprv = root.privateExtendedKey;

  // Strictly reject extended private keys
  assert.throws(() => normalizeWatchOnlyXpub(testXprv));
  assert.equal(normalizeWatchOnlyXpub(testXpub).hrp, 'bc');

  const owner = await enrollFull('btc-owner', 'foundersphinx@gmail.com');
  const approver2 = await enrollFull('btc-approver2', 'approver2@example.com');
  const alice = await enrollFull('btc-alice', 'btc-alice@example.com');
  const bob = await enrollFull('btc-bob', 'btc-bob@example.com');
  const today = new Date().toISOString().slice(0, 10);

  // Propose watch-only xpub via 2-approval 24h timelock
  const prop = await apiJson('/api/ico/owner/treasury/proposals', {
    method: 'POST',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: { btcWatchXpub: testXpub, reason: 'Enable watch-only BTC checkout' },
  });
  assert.equal(prop.status, 201);
  const propId = String((prop.data.proposal as { id: string }).id);
  assert.equal(
    (await apiJson(`/api/ico/owner/treasury/proposals/${propId}/approve`, {
      method: 'POST',
      idToken: approver2.idToken,
      sessionToken: approver2.sessionToken,
      body: {},
    })).status,
    200
  );
  const propRecord2 = getIcoState().treasuryProposals!.find((p) => p.id === propId)!;
  propRecord2.executableAtMs = Date.now() - 1000;
  propRecord2.executableAt = new Date(propRecord2.executableAtMs).toISOString();
  assert.equal(
    (await apiJson(`/api/ico/owner/treasury/proposals/${propId}/execute`, {
      method: 'POST',
      idToken: owner.idToken,
      sessionToken: owner.sessionToken,
      body: {},
    })).status,
    200
  );

  // Open Batch 1 at $0.06 with 1,000,000 SPX cap to test over-cap partial fill too
  assert.equal(
    (await apiJson('/api/ico/owner/batches/angel', {
      method: 'PATCH',
      idToken: owner.idToken,
      sessionToken: owner.sessionToken,
      body: {
        enabled: true,
        status: 'Open',
        priceUsdt: '0.06',
        capSpx: '1000000',
        startDate: today,
        endDate: '2099-12-31',
        sellerSources: [{ poolId: 'founder_lead', allocationSpx: '1000000' }],
      },
    })).status,
    200
  );

  await withAdvancedClock(35_000, async () => {
    const c1 = computeHotpCode(alice.totpSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
    assert.equal(
      (await apiJson('/api/ico/investor/bind-key', {
        method: 'POST',
        idToken: alice.idToken,
        sessionToken: alice.sessionToken,
        body: { spifAddress: `SPIF${'a'.repeat(64)}`, publicKeyHex: 'a'.repeat(64), totpCode: c1 },
      })).status,
      200
    );
    const c2 = computeHotpCode(bob.totpSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
    assert.equal(
      (await apiJson('/api/ico/investor/bind-key', {
        method: 'POST',
        idToken: bob.idToken,
        sessionToken: bob.sessionToken,
        body: { spifAddress: `SPIF${'b'.repeat(64)}`, publicKeyHex: 'b'.repeat(64), totpCode: c2 },
      })).status,
      200
    );
  });

  try {
    // Stale feed fails closed (503)
    setBtcPriceFeedForTests(async () => ({
      btcUsdMicro: 49_800_000_000n,
      fetchedAtMs: Date.now() - MAX_PRICE_FEED_AGE_MS - 10_000,
      sourceHealthy: true,
    }));
    const staleQuote = await apiJson('/api/ico/investor/btc-quote', {
      method: 'POST',
      idToken: alice.idToken,
      sessionToken: alice.sessionToken,
      body: { batchId: 'angel', expectedSats: SATS_PER_BTC.toString() },
    });
    assert.equal(staleQuote.status, 503);

    // Live feed at $49,800 (example rate)
    setBtcPriceFeedForTests(async () => ({
      btcUsdMicro: 49_800_000_000n,
      fetchedAtMs: Date.now(),
      sourceHealthy: true,
    }));

    const q1 = await apiJson('/api/ico/investor/btc-quote', {
      method: 'POST',
      idToken: alice.idToken,
      sessionToken: alice.sessionToken,
      body: { batchId: 'angel', expectedSats: SATS_PER_BTC.toString() },
    });
    assert.equal(q1.status, 201);
    const order1 = q1.data.order as { id: string; treasuryWallet: string; spxAllocation: string; btcDerivationPath: string };
    assert(order1.treasuryWallet.startsWith('bc1q'));
    assert.equal(order1.spxAllocation, '830000');

    const q2 = await apiJson('/api/ico/investor/btc-quote', {
      method: 'POST',
      idToken: bob.idToken,
      sessionToken: bob.sessionToken,
      body: { batchId: 'angel', expectedSats: '50000000' }, // 0.5 BTC = 415,000 quoted; only 170,000 cap left!
    });
    assert.equal(q2.status, 201);
    const order2 = q2.data.order as { id: string; treasuryWallet: string; spxAllocation: string };
    assert(order2.treasuryWallet.startsWith('bc1q'));
    assert.notEqual(order1.treasuryWallet, order2.treasuryWallet);
    assert.equal(order2.spxAllocation, '170000'); // Reserved capped to remaining batch cap

    const txid1 = '1'.repeat(64);
    const txid2 = '2'.repeat(64);

    // 2 confirmations -> pending_confirmations
    setBtcVerifierForTests(async ({ txid }) => ({
      found: true,
      txid,
      confirmations: 2,
      receivedSats: SATS_PER_BTC,
      blockHeight: 900_000,
      confirmed: false,
    }));
    const vPend = await apiJson(`/api/ico/investor/btc-orders/${order1.id}/verify`, {
      method: 'POST',
      idToken: alice.idToken,
      sessionToken: alice.sessionToken,
      body: { txid: txid1 },
    });
    assert.equal(vPend.status, 200);
    assert.equal(vPend.data.outcome, 'pending_confirmations');

    // 3 confirmations with overpayment (+25,000 sats) -> confirmed exact 830000 SPX + excess refund flagged
    setBtcVerifierForTests(async ({ txid }) => ({
      found: true,
      txid,
      confirmations: 3,
      receivedSats: SATS_PER_BTC + 25_000n,
      blockHeight: 900_000,
      confirmed: true,
    }));
    const vConf = await apiJson(`/api/ico/investor/btc-orders/${order1.id}/verify`, {
      method: 'POST',
      idToken: alice.idToken,
      sessionToken: alice.sessionToken,
      body: { txid: txid1 },
    });
    assert.equal(vConf.status, 200);
    assert.equal(vConf.data.outcome, 'confirmed_overpaid_refund_excess');
    assert.equal((vConf.data.order as { spxAllocation: string; refundSats: string }).spxAllocation, '830000');
    assert.equal((vConf.data.order as { refundSats: string }).refundSats, '25000');

    // Duplicate txid across another order MUST return 409
    const vDup = await apiJson(`/api/ico/investor/btc-orders/${order2.id}/verify`, {
      method: 'POST',
      idToken: bob.idToken,
      sessionToken: bob.sessionToken,
      body: { txid: txid1 },
    });
    assert.equal(vDup.status, 409);

    // Chain reorg drops confirmations back to 1 -> reorg_revoked
    setBtcVerifierForTests(async ({ txid }) => ({
      found: true,
      txid,
      confirmations: 1,
      receivedSats: SATS_PER_BTC + 25_000n,
      blockHeight: 900_001,
      confirmed: false,
    }));
    const vReorg = await apiJson(`/api/ico/investor/btc-orders/${order1.id}/verify`, {
      method: 'POST',
      idToken: alice.idToken,
      sessionToken: alice.sessionToken,
      body: { txid: txid1 },
    });
    assert.equal(vReorg.status, 200);
    assert.equal(vReorg.data.outcome, 'reorg_revoked');

    // Late transfer after 15m TTL -> rejected + refund flagged
    setBtcVerifierForTests(async ({ txid }) => ({
      found: true,
      txid,
      confirmations: 3,
      receivedSats: 50_000_000n,
      blockHeight: 900_005,
      confirmed: true,
    }));
    await withAdvancedClock(16 * 60_000, async () => {
      const vLate = await apiJson(`/api/ico/investor/btc-orders/${order2.id}/verify`, {
        method: 'POST',
        idToken: bob.idToken,
        sessionToken: bob.sessionToken,
        body: { txid: txid2 },
      });
      assert.equal(vLate.status, 200);
      assert.equal(vLate.data.outcome, 'late_transfer');
    });
  } finally {
    setBtcPriceFeedForTests(null);
    setBtcVerifierForTests(null);
  }
});

test('Multi-asset BigInt math: exact ETH ($1,600), ZEC ($800), BTC ($49,800), USDT (1,000), and BSC USDT 18 decimals', () => {
  // 1 BTC at $49,800 (example only)
  const oneBtc = SATS_PER_BTC;
  const btcRate = 49_800_000_000n;
  assert.equal(formatSpxUnits(computeSpxUnitsFromSats(oneBtc, btcRate, BATCH_PRICE_USD_MICRO.batch1)), '830000');
  assert.equal(formatSpxUnits(computeSpxUnitsFromSats(oneBtc, btcRate, BATCH_PRICE_USD_MICRO.batch2)), '207500');
  assert.equal(formatSpxUnits(computeSpxUnitsFromSats(oneBtc, btcRate, BATCH_PRICE_USD_MICRO.batch3)), '94318.18181818');

  // 1 ETH (18 decimals) at $1,600 (example only)
  const oneEth = 10n ** 18n;
  const ethRate = 1_600_000_000n;
  assert.equal(formatSpxUnits(computeSpxUnitsFromAsset(oneEth, ethRate, 18, BATCH_PRICE_USD_MICRO.batch1)), '26666.66666666');
  assert.equal(formatSpxUnits(computeSpxUnitsFromAsset(oneEth, ethRate, 18, BATCH_PRICE_USD_MICRO.batch2)), '6666.66666666');
  assert.equal(formatSpxUnits(computeSpxUnitsFromAsset(oneEth, ethRate, 18, BATCH_PRICE_USD_MICRO.batch3)), '3030.3030303');

  // 1 ZEC (8 decimals) at $800 (example only)
  const oneZec = 10n ** 8n;
  const zecRate = 800_000_000n;
  assert.equal(formatSpxUnits(computeSpxUnitsFromAsset(oneZec, zecRate, 8, BATCH_PRICE_USD_MICRO.batch1)), '13333.33333333');
  assert.equal(formatSpxUnits(computeSpxUnitsFromAsset(oneZec, zecRate, 8, BATCH_PRICE_USD_MICRO.batch2)), '3333.33333333');
  assert.equal(formatSpxUnits(computeSpxUnitsFromAsset(oneZec, zecRate, 8, BATCH_PRICE_USD_MICRO.batch3)), '1515.15151515');

  // 1,000 USDT at $1.00: 6 decimals (ETH/ARB/POL/TRON) vs 18 decimals (BSC BEP-20)
  const thousandUsdt6 = 1_000n * 10n ** 6n;
  const thousandUsdt18 = 1_000n * 10n ** 18n;
  const usdtRate = 1_000_000n;
  assert.equal(formatSpxUnits(computeSpxUnitsFromAsset(thousandUsdt6, usdtRate, 6, BATCH_PRICE_USD_MICRO.batch1)), '16666.66666666');
  assert.equal(formatSpxUnits(computeSpxUnitsFromAsset(thousandUsdt6, usdtRate, 6, BATCH_PRICE_USD_MICRO.batch2)), '4166.66666666');
  assert.equal(formatSpxUnits(computeSpxUnitsFromAsset(thousandUsdt6, usdtRate, 6, BATCH_PRICE_USD_MICRO.batch3)), '1893.93939393');
  assert.equal(formatSpxUnits(computeSpxUnitsFromAsset(thousandUsdt18, usdtRate, 18, BATCH_PRICE_USD_MICRO.batch1)), '16666.66666666');
  assert.equal(formatSpxUnits(computeSpxUnitsFromAsset(thousandUsdt18, usdtRate, 18, BATCH_PRICE_USD_MICRO.batch2)), '4166.66666666');
  assert.equal(formatSpxUnits(computeSpxUnitsFromAsset(thousandUsdt18, usdtRate, 18, BATCH_PRICE_USD_MICRO.batch3)), '1893.93939393');

  // Verify BSC USDT uses 18 decimals while all other USDT networks use 6
  assert.equal(ASSET_NETWORK_CONFIGS['BNB Smart Chain (BEP-20)'].decimals, 18);
  assert.equal(ASSET_NETWORK_CONFIGS['Ethereum (ERC-20)'].decimals, 6);
  assert.equal(ASSET_NETWORK_CONFIGS['Arbitrum One'].decimals, 6);
  assert.equal(ASSET_NETWORK_CONFIGS['Polygon (POS)'].decimals, 6);
  assert.equal(ASSET_NETWORK_CONFIGS['TRON (TRC-20)'].decimals, 6);

  // Contract verification rejects wrong tokens and case-mismatched TRON contracts
  assert.equal(
    verifyTokenContractForOrder('Ethereum (ERC-20)', 'USDT', '0xdac17f958d2ee523a2206206994597c13d831ec7').ok,
    true
  );
  assert.equal(
    verifyTokenContractForOrder('BNB Smart Chain (BEP-20)', 'USDT', '0x55d398326f99059ff775485246999027b3197955').ok,
    true
  );
  assert.equal(
    verifyTokenContractForOrder('Ethereum (ERC-20)', 'USDT', '0x000000000000000000000000000000000000dead').reason,
    'wrong_token'
  );
  assert.equal(
    verifyTokenContractForOrder('TRON (TRC-20)', 'USDT', 'tr7nhqjekqxgtci8q8zy4pl8otszgjlj6t').reason,
    'wrong_token'
  );
  assert.equal(
    verifyTokenContractForOrder('TRON (TRC-20)', 'USDT', 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t').ok,
    true
  );
  assert.equal(
    verifyTokenContractForOrder('Ethereum (ETH)', 'ETH', '0xdAC17F958D2ee523a2206206994597C13D831ec7').reason,
    'wrong_token'
  );
});

test('Multi-asset watch-only derivation derives bc1q/t1/0x/T, rejects xprv, and reconciles dual-source ZEC', () => {
  const seed = crypto.createHash('sha256').update('sphinx-multi-asset-xpub-seed').digest();
  const root = HDKey.fromMasterSeed(seed);
  const xpub = root.publicExtendedKey;
  const xprv = root.privateExtendedKey;

  assert.throws(() => deriveDepositAddressForNetwork('Bitcoin (Native SegWit)', xprv, 0));
  assert.throws(() => deriveDepositAddressForNetwork('Zcash (Transparent)', xprv, 0));
  assert.throws(() => deriveDepositAddressForNetwork('Ethereum (ETH)', xprv, 0));
  assert.throws(() => deriveDepositAddressForNetwork('TRON (TRC-20)', xprv, 0));

  const btc0 = deriveDepositAddressForNetwork('Bitcoin (Native SegWit)', xpub, 0);
  const btc1 = deriveDepositAddressForNetwork('Bitcoin (Native SegWit)', xpub, 1);
  assert(btc0.address.startsWith('bc1q'));
  assert.notEqual(btc0.address, btc1.address);

  const zec0 = deriveDepositAddressForNetwork('Zcash (Transparent)', xpub, 0);
  const zec1 = deriveDepositAddressForNetwork('Zcash (Transparent)', xpub, 1);
  assert(zec0.address.startsWith('t1'));
  assert.notEqual(zec0.address, zec1.address);

  const eth0 = deriveDepositAddressForNetwork('Ethereum (ETH)', xpub, 0);
  const eth1 = deriveDepositAddressForNetwork('Ethereum (ETH)', xpub, 1);
  assert(/^0x[0-9a-f]{40}$/.test(eth0.address));
  assert.notEqual(eth0.address, eth1.address);

  const tron0 = deriveDepositAddressForNetwork('TRON (TRC-20)', xpub, 0);
  const tron1 = deriveDepositAddressForNetwork('TRON (TRC-20)', xpub, 1);
  assert(tron0.address.startsWith('T'));
  assert.notEqual(tron0.address, tron1.address);

  // Dual-source ZEC reconciliation: agreeing sources confirm; disagreeing sources fail closed
  const agreed = reconcileDualSourceZecCheck(
    {
      found: true,
      txid: 'f'.repeat(64),
      network: 'Zcash (Transparent)',
      asset: 'ZEC',
      tokenContract: null,
      confirmations: 12,
      receivedUnits: 100_000_000n,
      blockHeight: 2_500_000,
      confirmed: true,
      sourceCount: 1,
      sourcesAgreed: true,
    },
    {
      found: true,
      txid: 'f'.repeat(64),
      network: 'Zcash (Transparent)',
      asset: 'ZEC',
      tokenContract: null,
      confirmations: 10,
      receivedUnits: 100_000_000n,
      blockHeight: 2_500_000,
      confirmed: true,
      sourceCount: 1,
      sourcesAgreed: true,
    },
    10
  );
  assert(agreed);
  assert.equal(agreed.sourceCount, 2);
  assert.equal(agreed.sourcesAgreed, true);
  assert.equal(agreed.confirmations, 10);
  assert.equal(agreed.confirmed, true);

  const disagreed = reconcileDualSourceZecCheck(
    {
      found: true,
      txid: 'f'.repeat(64),
      network: 'Zcash (Transparent)',
      asset: 'ZEC',
      tokenContract: null,
      confirmations: 12,
      receivedUnits: 100_000_000n,
      blockHeight: 2_500_000,
      confirmed: true,
      sourceCount: 1,
      sourcesAgreed: true,
    },
    {
      found: true,
      txid: 'f'.repeat(64),
      network: 'Zcash (Transparent)',
      asset: 'ZEC',
      tokenContract: null,
      confirmations: 12,
      receivedUnits: 99_000_000n,
      blockHeight: 2_500_000,
      confirmed: true,
      sourceCount: 1,
      sourcesAgreed: true,
    },
    10
  );
  assert(disagreed);
  assert.equal(disagreed.sourcesAgreed, false);
  assert.equal(disagreed.confirmed, false);
  assert.equal(disagreed.receivedUnits, 0n);

  // Direct evaluateMultiAssetSettlement check for wrong_token and wrong_network
  const now = 1_700_000_000_000;
  const quote = createLockedAssetQuote({
    batch: 'batch1',
    asset: 'USDT',
    network: 'BNB Smart Chain (BEP-20)',
    expectedAmountUnits: 1000n * 10n ** 18n,
    feed: { asset: 'USDT', rateUsdMicro: 1_000_000n, fetchedAtMs: now, sourceHealthy: true },
    nowMs: now,
  });
  assert.equal(
    evaluateMultiAssetSettlement({
      quote,
      observedNetwork: 'Ethereum (ERC-20)',
      observedAsset: 'USDT',
      observedTokenContract: ASSET_NETWORK_CONFIGS['Ethereum (ERC-20)'].tokenContract,
      receivedUnits: 1000n * 10n ** 18n,
      confirmations: 20,
      txFirstSeenAtMs: now + 1000,
      remainingBatchCapSpxUnits: 1_000_000n * SPX_UNITS_PER_SPX,
    }).status,
    'wrong_network'
  );
  assert.equal(
    evaluateMultiAssetSettlement({
      quote,
      observedNetwork: 'BNB Smart Chain (BEP-20)',
      observedAsset: 'USDT',
      observedTokenContract: '0x000000000000000000000000000000000000dead',
      receivedUnits: 1000n * 10n ** 18n,
      confirmations: 20,
      txFirstSeenAtMs: now + 1000,
      remainingBatchCapSpxUnits: 1_000_000n * SPX_UNITS_PER_SPX,
    }).status,
    'wrong_token'
  );
});

test('Multi-asset live routes: ZEC public notice + dual-source + gap limit 20, wrong token/network, stale USDT feed, and public treasury', async () => {
  resetIcoStoreForTests();
  const seed = crypto.createHash('sha256').update('sphinx-multi-route-seed').digest();
  const xpub = HDKey.fromMasterSeed(seed).publicExtendedKey;

  const owner = await enrollFull('ma-owner', 'foundersphinx@gmail.com');
  const approver2 = await enrollFull('ma-approver2', 'approver2@example.com');
  const alice = await enrollFull('ma-alice', 'ma-alice@example.com');
  const bob = await enrollFull('ma-bob', 'ma-bob@example.com');
  const today = new Date().toISOString().slice(0, 10);

  // Configure watch-only xpubs for BTC, ZEC, EVM, and TRON via 2-approval 24h timelock
  const prop = await apiJson('/api/ico/owner/treasury/proposals', {
    method: 'POST',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: {
      btcWatchXpub: xpub,
      zecWatchXpub: xpub,
      evmWatchXpub: xpub,
      tronWatchXpub: xpub,
      reason: 'Configure multi-asset watch-only xpubs',
    },
  });
  assert.equal(prop.status, 201);
  const propId = String((prop.data.proposal as { id: string }).id);
  assert.equal(
    (await apiJson(`/api/ico/owner/treasury/proposals/${propId}/approve`, {
      method: 'POST',
      idToken: approver2.idToken,
      sessionToken: approver2.sessionToken,
      body: {},
    })).status,
    200
  );
  const propRec = getIcoState().treasuryProposals!.find((p) => p.id === propId)!;
  propRec.executableAtMs = Date.now() - 1000;
  propRec.executableAt = new Date(propRec.executableAtMs).toISOString();
  assert.equal(
    (await apiJson(`/api/ico/owner/treasury/proposals/${propId}/execute`, {
      method: 'POST',
      idToken: owner.idToken,
      sessionToken: owner.sessionToken,
      body: {},
    })).status,
    200
  );

  // Blank seller pools MUST NOT allow opening Batch 1
  const blankAngelOpen = await apiJson('/api/ico/owner/batches/angel', {
    method: 'PATCH',
    idToken: owner.idToken,
    sessionToken: owner.sessionToken,
    body: { enabled: true, status: 'Open', startDate: today, endDate: '2099-12-31' },
  });
  assert.equal(blankAngelOpen.status, 409);
  assert.equal(blankAngelOpen.data.code, 'SELLER_POOLS_REQUIRED');

  // Open Batch 1 ($0.06) with test-only seller allocation (production defaults remain blank)
  assert.equal(
    (await apiJson('/api/ico/owner/batches/angel', {
      method: 'PATCH',
      idToken: owner.idToken,
      sessionToken: owner.sessionToken,
      body: {
        enabled: true,
        status: 'Open',
        capSpx: '200000000',
        sellerSources: [{ poolId: 'development_fund', allocationSpx: '200000000' }],
        startDate: today,
        endDate: '2099-12-31',
      },
    })).status,
    200
  );

  await withAdvancedClock(35_000, async () => {
    const c1 = computeHotpCode(alice.totpSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
    assert.equal(
      (await apiJson('/api/ico/investor/bind-key', {
        method: 'POST',
        idToken: alice.idToken,
        sessionToken: alice.sessionToken,
        body: { spifAddress: `SPIF${'c'.repeat(64)}`, publicKeyHex: 'c'.repeat(64), totpCode: c1 },
      })).status,
      200
    );
    const c2 = computeHotpCode(bob.totpSecret, Math.floor(Date.now() / 1000 / TOTP_PERIOD_SECONDS));
    assert.equal(
      (await apiJson('/api/ico/investor/bind-key', {
        method: 'POST',
        idToken: bob.idToken,
        sessionToken: bob.sessionToken,
        body: { spifAddress: `SPIF${'d'.repeat(64)}`, publicKeyHex: 'd'.repeat(64), totpCode: c2 },
      })).status,
      200
    );
  });

  try {
    // 1. Stale USDT price feed MUST be rejected with 503 PRICE_FEED_STALE
    setAssetPriceFeedForTests(async (asset) => ({
      asset,
      rateUsdMicro: 1_000_000n,
      fetchedAtMs: Date.now() - MAX_PRICE_FEED_AGE_MS - 10_000,
      sourceHealthy: true,
    }));
    const staleUsdt = await apiJson('/api/ico/investor/quote', {
      method: 'POST',
      idToken: alice.idToken,
      sessionToken: alice.sessionToken,
      body: { batchId: 'angel', asset: 'USDT', network: 'BNB Smart Chain (BEP-20)', amount: '1000' },
    });
    assert.equal(staleUsdt.status, 503);
    assert.equal(staleUsdt.data.code, 'PRICE_FEED_STALE');

    // 2. Live feeds: ETH=$1,600, ZEC=$800, USDT=$1 (example rates)
    setAssetPriceFeedForTests(async (asset) => ({
      asset,
      rateUsdMicro:
        asset === 'BTC'
          ? 49_800_000_000n
          : asset === 'ETH'
            ? 1_600_000_000n
            : asset === 'ZEC'
              ? 800_000_000n
              : 1_000_000n,
      fetchedAtMs: Date.now(),
      sourceHealthy: true,
    }));

    // 3. BSC USDT (18 decimals) quote & wrong token / wrong network rejection
    const bscQuote = await apiJson('/api/ico/investor/quote', {
      method: 'POST',
      idToken: alice.idToken,
      sessionToken: alice.sessionToken,
      body: { batchId: 'angel', asset: 'USDT', network: 'BNB Smart Chain (BEP-20)', amount: '1000' },
    });
    assert.equal(bscQuote.status, 201);
    assert.equal(bscQuote.data.assetDecimals, 18);
    assert.equal(bscQuote.data.expectedAmountUnits, (1000n * 10n ** 18n).toString());
    assert.equal(bscQuote.data.quotedSpx, '16666.66666666');
    const bscOrderId = String((bscQuote.data.order as { id: string }).id);

    setDepositVerifierForTests(async ({ txid }) => ({
      found: true,
      txid,
      network: 'BNB Smart Chain (BEP-20)',
      asset: 'USDT',
      tokenContract: '0x000000000000000000000000000000000000dead',
      confirmations: 20,
      receivedUnits: 1000n * 10n ** 18n,
      blockHeight: 40_000_000,
      confirmed: true,
      sourceCount: 1,
      sourcesAgreed: true,
    }));
    const wrongTokRes = await apiJson(`/api/ico/investor/orders/${bscOrderId}/verify`, {
      method: 'POST',
      idToken: alice.idToken,
      sessionToken: alice.sessionToken,
      body: { txid: `0x${'1'.repeat(64)}` },
    });
    assert.equal(wrongTokRes.status, 200);
    assert.equal(wrongTokRes.data.outcome, 'wrong_token');
    assert.equal((wrongTokRes.data.order as { spxAllocation: string }).spxAllocation, '0');

    // Wrong network test on ETH order
    const ethQuote = await apiJson('/api/ico/investor/quote', {
      method: 'POST',
      idToken: alice.idToken,
      sessionToken: alice.sessionToken,
      body: { batchId: 'angel', asset: 'ETH', network: 'Ethereum (ETH)', amount: '1' },
    });
    assert.equal(ethQuote.status, 201);
    assert.equal(ethQuote.data.quotedSpx, '26666.66666666');
    const ethOrderId = String((ethQuote.data.order as { id: string }).id);
    setDepositVerifierForTests(async ({ txid }) => ({
      found: true,
      txid,
      network: 'Arbitrum One',
      asset: 'USDT',
      tokenContract: ASSET_NETWORK_CONFIGS['Arbitrum One'].tokenContract,
      confirmations: 25,
      receivedUnits: 10n ** 18n,
      blockHeight: 200_000_000,
      confirmed: true,
      sourceCount: 1,
      sourcesAgreed: true,
    }));
    const wrongNetRes = await apiJson(`/api/ico/investor/orders/${ethOrderId}/verify`, {
      method: 'POST',
      idToken: alice.idToken,
      sessionToken: alice.sessionToken,
      body: { txid: `0x${'2'.repeat(64)}` },
    });
    assert.equal(wrongNetRes.status, 200);
    assert.equal(wrongNetRes.data.outcome, 'wrong_network');
    assert.equal((wrongNetRes.data.order as { spxAllocation: string }).spxAllocation, '0');

    // 4. Transparent ZEC: public visibility notice, 1-source stays pending, 2 agreeing sources confirm at >= 10 confs
    const zecQuote = await apiJson('/api/ico/investor/quote', {
      method: 'POST',
      idToken: bob.idToken,
      sessionToken: bob.sessionToken,
      body: { batchId: 'angel', asset: 'ZEC', network: 'Zcash (Transparent)', amount: '1' },
    });
    assert.equal(zecQuote.status, 201);
    assert(String(zecQuote.data.depositAddress).startsWith('t1'));
    assert(String(zecQuote.data.publicVisibilityNotice || '').toLowerCase().includes('publicly visible'));
    assert.equal(zecQuote.data.quotedSpx, '13333.33333333');
    const zecOrderId = String((zecQuote.data.order as { id: string }).id);

    setDepositVerifierForTests(async ({ txid }) => ({
      found: true,
      txid,
      network: 'Zcash (Transparent)',
      asset: 'ZEC',
      tokenContract: null,
      confirmations: 12,
      receivedUnits: 100_000_000n,
      blockHeight: 2_500_000,
      confirmed: true,
      sourceCount: 1,
      sourcesAgreed: true,
    }));
    const zecSingle = await apiJson(`/api/ico/investor/orders/${zecOrderId}/verify`, {
      method: 'POST',
      idToken: bob.idToken,
      sessionToken: bob.sessionToken,
      body: { txid: '3'.repeat(64) },
    });
    assert.equal(zecSingle.status, 200);
    assert.equal(zecSingle.data.outcome, 'pending_confirmations');
    assert.equal(zecSingle.data.awaitingDualSource, true);

    setDepositVerifierForTests(async ({ txid }) => ({
      found: true,
      txid,
      network: 'Zcash (Transparent)',
      asset: 'ZEC',
      tokenContract: null,
      confirmations: 10,
      receivedUnits: 100_000_000n,
      blockHeight: 2_500_000,
      confirmed: true,
      sourceCount: 2,
      sourcesAgreed: true,
    }));
    const zecDual = await apiJson(`/api/ico/investor/orders/${zecOrderId}/verify`, {
      method: 'POST',
      idToken: bob.idToken,
      sessionToken: bob.sessionToken,
      body: { txid: '3'.repeat(64) },
    });
    assert.equal(zecDual.status, 200);
    assert.equal(zecDual.data.outcome, 'confirmed_full');
    assert.equal((zecDual.data.order as { spxAllocation: string }).spxAllocation, '13333.33333333');

    // 5. Public treasury snapshot exposes all 4 assets, all 8 networks, BSC 18d, ZEC notice, and locked Raised (USD value)
    const pub = await apiJson('/api/ico/public/treasury');
    assert.equal(pub.status, 200);
    const pubAssets = pub.data.assets as Array<{
      symbol: string;
      usdValue: string;
      networks: Array<{ network: string; decimals: number; tokenContract: string | null; confirmationsRequired: number; publicVisibilityNotice: string | null }>;
    }>;
    assert.deepEqual(pubAssets.map((a) => a.symbol), ['BTC', 'ETH', 'ZEC', 'USDT']);
    const totalNetworks = pubAssets.reduce((sum, a) => sum + a.networks.length, 0);
    assert.equal(totalNetworks, 8);
    assert.equal(pubAssets.find((a) => a.symbol === 'ZEC')!.usdValue, '800');
    const bscNet = pubAssets.find((a) => a.symbol === 'USDT')!.networks.find((n) => n.network === 'BNB Smart Chain (BEP-20)')!;
    assert.equal(bscNet.decimals, 18);
    assert.equal(bscNet.confirmationsRequired, 15);
    const zecNet = pubAssets.find((a) => a.symbol === 'ZEC')!.networks[0];
    assert.equal(zecNet.confirmationsRequired, 10);
    assert(zecNet.publicVisibilityNotice?.toLowerCase().includes('publicly visible'));
    const pubStages = pub.data.stages as Array<{ id: string; raisedUsdValue: string; sellers: Array<{ poolId: string; allocationSpx: string }> }>;
    assert.equal(pubStages.find((s) => s.id === 'angel')!.raisedUsdValue, '800');
    assert.equal(pubStages.find((s) => s.id === 'angel')!.sellers.length, 1);
    assert.equal(pubStages.find((s) => s.id === 'angel')!.sellers[0].poolId, 'development_fund');
    assert.deepEqual(pubStages.find((s) => s.id === 'private')!.sellers, []);
    assert.deepEqual(pubStages.find((s) => s.id === 'public')!.sellers, []);

    // 6. ZEC unpaid address gap limit (20) returns 429 ZEC_GAP_LIMIT_REACHED
    // Space batches by 65s (< 15m quote TTL) so per-user rate limit (12/min) resets cleanly.
    await withAdvancedClock(65_000, async () => {
      for (let i = 0; i < 10; i++) {
        const q = await apiJson('/api/ico/investor/quote', {
          method: 'POST',
          idToken: bob.idToken,
          sessionToken: bob.sessionToken,
          body: { batchId: 'angel', asset: 'ZEC', network: 'Zcash (Transparent)', amount: '0.5' },
        });
        assert.equal(q.status, 201);
      }
    });
    await withAdvancedClock(130_000, async () => {
      for (let i = 10; i < ZEC_ADDRESS_GAP_LIMIT; i++) {
        const q = await apiJson('/api/ico/investor/quote', {
          method: 'POST',
          idToken: bob.idToken,
          sessionToken: bob.sessionToken,
          body: { batchId: 'angel', asset: 'ZEC', network: 'Zcash (Transparent)', amount: '0.5' },
        });
        assert.equal(q.status, 201);
      }
    });
    await withAdvancedClock(195_000, async () => {
      const overGap = await apiJson('/api/ico/investor/quote', {
        method: 'POST',
        idToken: bob.idToken,
        sessionToken: bob.sessionToken,
        body: { batchId: 'angel', asset: 'ZEC', network: 'Zcash (Transparent)', amount: '0.5' },
      });
      assert.equal(overGap.status, 429);
      assert.equal(overGap.data.code, 'ZEC_GAP_LIMIT_REACHED');
    });
  } finally {
    setAssetPriceFeedForTests(null);
    setDepositVerifierForTests(null);
  }
});
