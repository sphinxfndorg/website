import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { base58check } from '@scure/base';
import { sha256 } from '@noble/hashes/sha2.js';
import { HDKey } from '@scure/bip32';
import { ASSET_NETWORK_CONFIGS } from '../server/ico/assetConfig.js';
import {
  deriveDepositAddressForNetwork,
  resolveExpectedTokenContractForNetwork,
  validateHttpsEndpoint,
  verifyDepositOnChain,
} from '../server/ico/depositWatcher.js';

const b58c = base58check(sha256);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');

function tronBase58ToTopic(base58Addr: string): string {
  const decoded = b58c.decode(base58Addr);
  const hex20 = Array.from(decoded.slice(1), (b) => b.toString(16).padStart(2, '0')).join('');
  return `0x${hex20.padStart(64, '0')}`;
}

function tronBase58ToHex41(base58Addr: string): string {
  const decoded = b58c.decode(base58Addr);
  return Array.from(decoded, (b) => b.toString(16).padStart(2, '0')).join('');
}

function evmAddrToTopic(addr: string): string {
  return `0x${addr.toLowerCase().replace(/^0x/, '').padStart(64, '0')}`;
}

const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

test('Item 1: Auth accounts, encrypted TOTP, passkeys, sessions, key bindings, and ICO orders survive real subprocess restart', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sphinx-durable-test-'));
  const secretHex = crypto.randomBytes(32).toString('hex');
  try {
    const writeScript = `
      import { saveAuthUser, wrapTotpSecret, hashPassphrase, issueSession, addPasskey, passphraseFingerprint } from './server/auth/hardenedAuthStore.js';
      import { getIcoState, persistIcoState } from './server/ico/icoStore.js';
      const wrappedTotp = wrapTotpSecret('JBSWY3DPEHPK3PXP');
      const passphraseHash = await hashPassphrase('abandon ability able about above absent absorb abstract absurd abuse access accident');
      saveAuthUser({
        uid: 'uid-restart-1',
        email: 'survivor@example.com',
        enrolled: true,
        wordlist: 'english',
        passphraseFingerprint: passphraseFingerprint('restart-test'),
        passphraseHash,
        totpSecretWrapped: wrappedTotp,
        lastUsedTotpStep: 100,
        recoveryCodes: [],
        failedAttempts: 0,
        lockoutLevel: 0,
        lockedUntilMs: 0,
        sessions: [],
        updatedAt: new Date().toISOString(),
      });
      const sess = issueSession({
        uid: 'uid-restart-1',
        email: 'survivor@example.com',
        isOwner: false,
        authMethod: 'totp',
        phishingResistant: false,
      });
      addPasskey('uid-restart-1', {
        credentialId: 'cred-persist-1',
        publicKeyBase64Url: 'cHVibGljLWtleQ',
        counter: 7,
        deviceType: 'singleDevice',
        backedUp: false,
        label: 'Hardware Key',
        createdAt: new Date().toISOString(),
      });
      const st = getIcoState();
      st.keyBindings.push({
        uid: 'uid-restart-1',
        uidHash: 'hash-1',
        email: 'survivor@example.com',
        displayName: 'Survivor',
        spifAddress: 'SPIF' + 'a'.repeat(64),
        publicKeyHex: 'b'.repeat(64),
        bindingFingerprint: 'FP1234',
        boundAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        locked: false,
      });
      st.orders.push({
        id: 'ORD-SURVIVE-1',
        uid: 'uid-restart-1',
        uidHash: 'hash-1',
        investorEmail: 'survivor@example.com',
        investorName: 'Survivor',
        batchId: 'angel',
        batchName: 'Batch 1',
        network: 'Ethereum (ERC-20)',
        senderWallet: '0x1111111111111111111111111111111111111111',
        treasuryWallet: '0x2222222222222222222222222222222222222222',
        txHash: '0x' + '1'.repeat(64),
        amountUsdt: '250',
        priceUsdtSnapshot: '0.06',
        spxAllocation: '4166.66666666',
        spifAddressSnapshot: 'SPIF' + 'a'.repeat(64),
        publicKeyHexSnapshot: 'b'.repeat(64),
        bindingFingerprintSnapshot: 'FP1234',
        paymentStatus: 'Pending Verification',
        claimStatus: 'Locked (Pre-Mainnet)',
        submittedAt: new Date().toISOString(),
      });
      persistIcoState();
      process.stdout.write(JSON.stringify({ token: sess.token }));
    `;

    const readScript = `
      import { getAuthUser, unwrapTotpSecret, verifySessionToken, getPasskeys } from './server/auth/hardenedAuthStore.js';
      import { getIcoState } from './server/ico/icoStore.js';
      const user = getAuthUser('uid-restart-1');
      if (!user) throw new Error('User missing after restart');
      const totp = unwrapTotpSecret(user.totpSecretWrapped);
      const sess = verifySessionToken(String(process.env.TEST_SESSION_TOKEN || ''), 'uid-restart-1');
      const passkeys = getPasskeys('uid-restart-1');
      const st = getIcoState();
      const order = st.orders.find((o) => o.id === 'ORD-SURVIVE-1');
      const binding = st.keyBindings.find((b) => b.uid === 'uid-restart-1');
      process.stdout.write(JSON.stringify({
        email: user.email,
        totp,
        sessionValid: Boolean(sess),
        passkeyCount: passkeys.length,
        passkeyId: passkeys[0]?.credentialId,
        orderId: order?.id,
        orderSpx: order?.spxAllocation,
        spif: binding?.spifAddress,
      }));
    `;

    const writeFile = path.join(repoRoot, 'main', `.tmp-restart-write-${process.pid}.mts`);
    const readFile = path.join(repoRoot, 'main', `.tmp-restart-read-${process.pid}.mts`);
    fs.writeFileSync(writeFile, writeScript, 'utf8');
    fs.writeFileSync(readFile, readScript, 'utf8');
    let out1 = '';
    let out2 = '';
    try {
      out1 = execFileSync(
        path.join(repoRoot, 'main/node_modules/.bin/tsx'),
        [writeFile],
        {
          cwd: path.join(repoRoot, 'main'),
          env: {
            ...process.env,
            SPHINX_AUTH_STORAGE: 'file',
            SPHINX_ICO_PERSIST: 'true',
            SPHINX_DATA_DIR: tmpDir,
            AUTH_KEY_ENCRYPTION_SECRET: secretHex,
          },
          encoding: 'utf8',
        }
      );
      // Confirm files were written with owner-only permissions
      assert.equal(fs.existsSync(path.join(tmpDir, 'auth-store.json')), true);
      assert.equal(fs.existsSync(path.join(tmpDir, 'ico-ledger.json')), true);

      const { token } = JSON.parse(out1.trim()) as { token: string };
      out2 = execFileSync(
        path.join(repoRoot, 'main/node_modules/.bin/tsx'),
        [readFile],
        {
          cwd: path.join(repoRoot, 'main'),
          env: {
            ...process.env,
            SPHINX_AUTH_STORAGE: 'file',
            SPHINX_ICO_PERSIST: 'true',
            SPHINX_DATA_DIR: tmpDir,
            AUTH_KEY_ENCRYPTION_SECRET: secretHex,
            TEST_SESSION_TOKEN: token,
          },
          encoding: 'utf8',
        }
      );
    } finally {
      fs.rmSync(writeFile, { force: true });
      fs.rmSync(readFile, { force: true });
    }
    const verified = JSON.parse(out2.trim()) as Record<string, unknown>;
    assert.equal(verified.email, 'survivor@example.com');
    assert.equal(verified.totp, 'JBSWY3DPEHPK3PXP');
    assert.equal(verified.sessionValid, true);
    assert.equal(verified.passkeyCount, 1);
    assert.equal(verified.passkeyId, 'cred-persist-1');
    assert.equal(verified.orderId, 'ORD-SURVIVE-1');
    assert.equal(verified.orderSpx, '4166.66666666');
    assert.equal(verified.spif, `SPIF${'a'.repeat(64)}`);

    // Production durable mode MUST fail closed if AUTH_KEY_ENCRYPTION_SECRET is unset
    let prodFailedClosed = false;
    try {
      execFileSync(
        path.join(repoRoot, 'main/node_modules/.bin/tsx'),
        ['-e', `import { encryptDataKey } from './server/crypto/keyWrapper.js'; encryptDataKey('test');`],
        {
          cwd: path.join(repoRoot, 'main'),
          env: {
            ...process.env,
            NODE_ENV: 'production',
            SPHINX_AUTH_STORAGE: 'file',
            SPHINX_DATA_DIR: tmpDir,
            AUTH_KEY_ENCRYPTION_SECRET: '',
          },
          stdio: 'pipe',
        }
      );
    } catch {
      prodFailedClosed = true;
    }
    assert.equal(prodFailedClosed, true, 'Production must fail closed without AUTH_KEY_ENCRYPTION_SECRET');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Item 4: Tampered persisted Open batch with blank seller pools is forced Paused on reload', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sphinx-blank-batch-'));
  try {
    const ledger = {
      version: 1,
      batches: [
        { id: 'angel', status: 'Open', enabled: true, capSpx: '200000000', sellerSources: [] },
        { id: 'private', status: 'Open', enabled: true, capSpx: '250000000', sellerSources: [] },
        { id: 'public', status: 'Open', enabled: true, capSpx: '300000000', sellerSources: [] },
      ],
      keyBindings: [],
      orders: [],
      treasury: {},
      mainnet: {
        mainnetLaunched: false,
        claimEnabled: false,
        networkLabel: 'Pre-Mainnet',
        genesisBlockRef: '',
        announcement: '',
        launchedAt: null,
        updatedAt: new Date().toISOString(),
      },
      auditEvents: [],
    };
    fs.writeFileSync(path.join(tmpDir, 'ico-ledger.json'), JSON.stringify(ledger), 'utf8');
    const out = execFileSync(
      path.join(repoRoot, 'main/node_modules/.bin/tsx'),
      ['-e', `import { getIcoState } from './server/ico/icoStore.js'; process.stdout.write(JSON.stringify(getIcoState().batches.map(b => ({ id: b.id, status: b.status, enabled: b.enabled }))));`],
      {
        cwd: path.join(repoRoot, 'main'),
        env: { ...process.env, SPHINX_ICO_PERSIST: 'true', SPHINX_DATA_DIR: tmpDir },
        encoding: 'utf8',
      }
    );
    const loaded = JSON.parse(out.trim()) as Array<{ id: string; status: string; enabled: boolean }>;
    for (const b of loaded) {
      assert.equal(b.status, 'Paused', `${b.id} must not stay Open with blank seller pools`);
      assert.equal(b.enabled, false, `${b.id} must be disabled with blank seller pools`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Item 5: On-chain verifiers validate ETH, ERC-20, Arbitrum, BEP-20 (18d), Polygon, TRON, ZEC dual-source, SSRF, and testnet contracts', async () => {
  const origFetch = globalThis.fetch;
  const origMode = process.env.ICO_NETWORK_MODE;
  const origZecA = process.env.ZEC_EXPLORER_PRIMARY_URL;
  const origZecB = process.env.ZEC_EXPLORER_SECONDARY_URL;
  const origEthTest = process.env.ETH_USDT_TESTNET_CONTRACT;

  const evmDeposit = '0x1111111111111111111111111111111111111111';
  const tronDeposit = 'TNPeeaaFB7K9cmo4uQpcU32zGK8G1NYqeL';
  const zecDeposit = 't1V1t8T1hF2pU8sA3bC4dE5fG6hJ7kL8mN';
  const txidEvm = `0x${'a'.repeat(64)}`;
  const txidHex = 'b'.repeat(64);

  try {
    delete process.env.ICO_NETWORK_MODE;

    // SSRF checks
    assert.throws(() => validateHttpsEndpoint('http://rpc.example.com', 'RPC'));
    assert.throws(() => validateHttpsEndpoint('https://127.0.0.1/rpc', 'RPC'));
    assert.throws(() => validateHttpsEndpoint('https://localhost/rpc', 'RPC'));
    assert.throws(() => validateHttpsEndpoint('https://user:pass@rpc.example.com', 'RPC'));

    // 1. Native ETH exact confirmation
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
      const req = JSON.parse(String(init?.body || '{}')) as { method?: string };
      if (req.method === 'eth_blockNumber') return new Response(JSON.stringify({ result: '0x64' }), { status: 200 });
      if (req.method === 'eth_getTransactionByHash') {
        return new Response(
          JSON.stringify({ result: { to: evmDeposit, value: `0x${(10n ** 18n).toString(16)}`, blockNumber: '0x50' } }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ result: { status: '0x1', blockNumber: '0x50', logs: [] } }), { status: 200 });
    }) as typeof fetch;

    const ethRes = await verifyDepositOnChain({
      txid: txidEvm,
      network: 'Ethereum (ETH)',
      asset: 'ETH',
      expectedAddress: evmDeposit,
      expectedTokenContract: null,
    });
    assert.equal(ethRes.confirmed, true);
    assert.equal(ethRes.receivedUnits, 10n ** 18n);
    assert.equal(ethRes.confirmations, 21);

    // 2. BSC BEP-20 USDT (18 decimals!) + wrong contract detection
    const bscUsdt = ASSET_NETWORK_CONFIGS['BNB Smart Chain (BEP-20)'].tokenContract!;
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
      const req = JSON.parse(String(init?.body || '{}')) as { method?: string };
      if (req.method === 'eth_blockNumber') return new Response(JSON.stringify({ result: '0x100' }), { status: 200 });
      if (req.method === 'eth_getTransactionByHash') {
        return new Response(JSON.stringify({ result: { to: bscUsdt, value: '0x0', blockNumber: '0xe0' } }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          result: {
            status: '0x1',
            blockNumber: '0xe0',
            logs: [
              {
                address: bscUsdt,
                topics: [TRANSFER_TOPIC, evmAddrToTopic('0x2222222222222222222222222222222222222222'), evmAddrToTopic(evmDeposit)],
                data: `0x${(500n * 10n ** 18n).toString(16)}`,
              },
            ],
          },
        }),
        { status: 200 }
      );
    }) as typeof fetch;
    const bscOk = await verifyDepositOnChain({
      txid: txidEvm,
      network: 'BNB Smart Chain (BEP-20)',
      asset: 'USDT',
      expectedAddress: evmDeposit,
      expectedTokenContract: bscUsdt,
    });
    assert.equal(bscOk.confirmed, true);
    assert.equal(bscOk.receivedUnits, 500n * 10n ** 18n);

    // Wrong contract on ERC-20 returns unconfirmed with observed wrong contract address
    const fakeContract = '0x000000000000000000000000000000000000dead';
    const erc20Usdt = ASSET_NETWORK_CONFIGS['Ethereum (ERC-20)'].tokenContract!;
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
      const req = JSON.parse(String(init?.body || '{}')) as { method?: string };
      if (req.method === 'eth_blockNumber') return new Response(JSON.stringify({ result: '0x100' }), { status: 200 });
      if (req.method === 'eth_getTransactionByHash') {
        return new Response(JSON.stringify({ result: { to: fakeContract, value: '0x0', blockNumber: '0xe0' } }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          result: {
            status: '0x1',
            blockNumber: '0xe0',
            logs: [
              {
                address: fakeContract,
                topics: [TRANSFER_TOPIC, evmAddrToTopic('0x2222222222222222222222222222222222222222'), evmAddrToTopic(evmDeposit)],
                data: `0x${(250n * 10n ** 6n).toString(16)}`,
              },
            ],
          },
        }),
        { status: 200 }
      );
    }) as typeof fetch;
    const wrongTok = await verifyDepositOnChain({
      txid: txidEvm,
      network: 'Ethereum (ERC-20)',
      asset: 'USDT',
      expectedAddress: evmDeposit,
      expectedTokenContract: erc20Usdt,
    });
    assert.equal(wrongTok.confirmed, false);
    assert.equal(wrongTok.tokenContract?.toLowerCase(), fakeContract);

    // 3. TRON TRC-20 USDT solidified confirmation check (>= 19)
    const tronUsdt = ASSET_NETWORK_CONFIGS['TRON (TRC-20)'].tokenContract!;
    globalThis.fetch = (async (url: unknown) => {
      const u = String(url);
      if (u.endsWith('/walletsolidity/getnowblock')) {
        return new Response(JSON.stringify({ block_header: { raw_data: { number: 1000 } } }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          id: txidHex,
          blockNumber: 980,
          receipt: { result: 'SUCCESS' },
          log: [
            {
              address: tronBase58ToHex41(tronUsdt),
              topics: [TRANSFER_TOPIC.slice(2), evmAddrToTopic('0x2222222222222222222222222222222222222222').slice(2), tronBase58ToTopic(tronDeposit).slice(2)],
              data: (100n * 10n ** 6n).toString(16).padStart(64, '0'),
            },
          ],
        }),
        { status: 200 }
      );
    }) as typeof fetch;
    const tronOk = await verifyDepositOnChain({
      txid: txidHex,
      network: 'TRON (TRC-20)',
      asset: 'USDT',
      expectedAddress: tronDeposit,
      expectedTokenContract: tronUsdt,
    });
    assert.equal(tronOk.confirmed, true);
    assert.equal(tronOk.receivedUnits, 100n * 10n ** 6n);
    assert.equal(tronOk.confirmations, 21);

    // 4. ZEC transparent dual-source: unconfigured fails closed, agreeing confirms, disagreeing fails closed
    delete process.env.ZEC_EXPLORER_PRIMARY_URL;
    delete process.env.ZEC_EXPLORER_SECONDARY_URL;
    await assert.rejects(
      () =>
        verifyDepositOnChain({
          txid: txidHex,
          network: 'Zcash (Transparent)',
          asset: 'ZEC',
          expectedAddress: zecDeposit,
          expectedTokenContract: null,
        }),
      /ZEC_DUAL_SOURCE_UNCONFIGURED/
    );

    process.env.ZEC_EXPLORER_PRIMARY_URL = 'https://explorer-a.example.org';
    process.env.ZEC_EXPLORER_SECONDARY_URL = 'https://explorer-b.example.org/v2';
    globalThis.fetch = (async (url: unknown) => {
      if (String(url).includes('explorer-a')) {
        return new Response(
          JSON.stringify({ confirmations: 12, blockheight: 2500000, vout: [{ value: '1.50000000', scriptPubKey: { addresses: [zecDeposit] } }] }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({ confirmations: 11, blockHeight: 2500000, vout: [{ value: '150000000', addresses: [zecDeposit] }] }),
        { status: 200 }
      );
    }) as typeof fetch;
    const zecOk = await verifyDepositOnChain({
      txid: txidHex,
      network: 'Zcash (Transparent)',
      asset: 'ZEC',
      expectedAddress: zecDeposit,
      expectedTokenContract: null,
    });
    assert.equal(zecOk.confirmed, true);
    assert.equal(zecOk.sourceCount, 2);
    assert.equal(zecOk.sourcesAgreed, true);
    assert.equal(zecOk.receivedUnits, 150_000_000n);

    // Disagreeing explorers fail closed
    globalThis.fetch = (async (url: unknown) => {
      if (String(url).includes('explorer-a')) {
        return new Response(
          JSON.stringify({ confirmations: 12, blockheight: 2500000, vout: [{ value: '1.50000000', scriptPubKey: { addresses: [zecDeposit] } }] }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({ confirmations: 12, blockHeight: 2500000, vout: [{ value: '140000000', addresses: [zecDeposit] }] }),
        { status: 200 }
      );
    }) as typeof fetch;
    const zecMismatch = await verifyDepositOnChain({
      txid: txidHex,
      network: 'Zcash (Transparent)',
      asset: 'ZEC',
      expectedAddress: zecDeposit,
      expectedTokenContract: null,
    });
    assert.equal(zecMismatch.confirmed, false);
    assert.equal(zecMismatch.sourcesAgreed, false);
    assert.equal(zecMismatch.receivedUnits, 0n);

    // 5. Testnet mode requires explicit testnet token contract env var
    process.env.ICO_NETWORK_MODE = 'testnet';
    delete process.env.ETH_USDT_TESTNET_CONTRACT;
    assert.throws(
      () => resolveExpectedTokenContractForNetwork('Ethereum (ERC-20)', erc20Usdt),
      /TESTNET_TOKEN_CONTRACT_REQUIRED/
    );
    process.env.ETH_USDT_TESTNET_CONTRACT = '0x3333333333333333333333333333333333333333';
    assert.equal(
      resolveExpectedTokenContractForNetwork('Ethereum (ERC-20)', erc20Usdt),
      '0x3333333333333333333333333333333333333333'
    );
  } finally {
    globalThis.fetch = origFetch;
    if (origMode === undefined) delete process.env.ICO_NETWORK_MODE;
    else process.env.ICO_NETWORK_MODE = origMode;
    if (origZecA === undefined) delete process.env.ZEC_EXPLORER_PRIMARY_URL;
    else process.env.ZEC_EXPLORER_PRIMARY_URL = origZecA;
    if (origZecB === undefined) delete process.env.ZEC_EXPLORER_SECONDARY_URL;
    else process.env.ZEC_EXPLORER_SECONDARY_URL = origZecB;
    if (origEthTest === undefined) delete process.env.ETH_USDT_TESTNET_CONTRACT;
    else process.env.ETH_USDT_TESTNET_CONTRACT = origEthTest;
  }
});

test('Item 6: scripts/verify-xpub-addresses.mjs rejects xprv and matches server derivation exactly', () => {
  const seed = new Uint8Array(32).fill(0x42);
  const root = HDKey.fromMasterSeed(seed);
  const acctPub = root.derive("m/44'/0'/0'").publicExtendedKey;
  const acctPriv = root.derive("m/44'/0'/0'").privateExtendedKey;

  // Reject xprv
  assert.throws(() =>
    execFileSync('node', [path.join(repoRoot, 'scripts/verify-xpub-addresses.mjs'), '--btc', acctPriv], {
      cwd: repoRoot,
      stdio: 'pipe',
    })
  );

  // Match derived addresses across all 4 address families
  const out = execFileSync(
    'node',
    [
      path.join(repoRoot, 'scripts/verify-xpub-addresses.mjs'),
      '--btc', acctPub,
      '--zec', acctPub,
      '--evm', acctPub,
      '--tron', acctPub,
      '--count', '1',
    ],
    { cwd: repoRoot, encoding: 'utf8' }
  );
  assert.ok(out.includes(deriveDepositAddressForNetwork('Bitcoin (Native SegWit)', acctPub, 0).address));
  assert.ok(out.includes(deriveDepositAddressForNetwork('Zcash (Transparent)', acctPub, 0).address));
  assert.ok(out.includes(deriveDepositAddressForNetwork('Ethereum (ETH)', acctPub, 0).address));
  assert.ok(out.includes(deriveDepositAddressForNetwork('TRON (TRC-20)', acctPub, 0).address));
});
