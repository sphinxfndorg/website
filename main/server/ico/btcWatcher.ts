import { HDKey } from '@scure/bip32';
import { base58check, bech32 } from '@scure/base';
import { sha256 } from '@noble/hashes/sha2.js';
import { ripemd160 } from '@noble/hashes/legacy.js';
import { MIN_BTC_CONFIRMATIONS } from './quoteMath.js';

const b58c = base58check(sha256);

const XPUB_VERSION = new Uint8Array([0x04, 0x88, 0xb2, 0x1e]); // xpub (mainnet)
const ZPUB_VERSION = new Uint8Array([0x04, 0xb2, 0x47, 0x46]); // zpub (mainnet BIP84)
const TPUB_VERSION = new Uint8Array([0x04, 0x35, 0x87, 0xcf]); // tpub (testnet)
const VPUB_VERSION = new Uint8Array([0x04, 0x5f, 0x1c, 0xf6]); // vpub (testnet BIP84)

const ALLOWED_BTC_EXPLORER_HOSTS = new Set([
  'mempool.space',
  'blockstream.info',
]);

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export interface NormalizedWatchXpub {
  extendedKey: string;
  hrp: 'bc' | 'tb';
  network: 'mainnet' | 'testnet';
}

/**
 * Validates and normalizes a watch-only Bitcoin extended public key (xpub / zpub / tpub / vpub).
 * Strictly rejects any extended private key (xprv / yprv / zprv / tprv / vprv).
 */
export function normalizeWatchOnlyXpub(raw: string): NormalizedWatchXpub {
  if (typeof raw !== 'string') throw new Error('Bitcoin xpub must be a string.');
  const trimmed = raw.trim();
  if (/^(xprv|yprv|zprv|tprv|uprv|vprv)/i.test(trimmed)) {
    throw new Error('Extended private keys are strictly forbidden on the server. Provide a watch-only xpub/zpub/tpub/vpub.');
  }
  let decoded: Uint8Array;
  try {
    decoded = b58c.decode(trimmed);
  } catch {
    throw new Error('Invalid extended public key checksum or encoding.');
  }
  if (decoded.length !== 78) {
    throw new Error('Invalid extended public key length.');
  }
  const version = decoded.slice(0, 4);
  if (bytesEqual(version, XPUB_VERSION)) {
    return { extendedKey: trimmed, hrp: 'bc', network: 'mainnet' };
  }
  if (bytesEqual(version, ZPUB_VERSION)) {
    const rewritten = new Uint8Array(decoded);
    rewritten.set(XPUB_VERSION, 0);
    return { extendedKey: b58c.encode(rewritten), hrp: 'bc', network: 'mainnet' };
  }
  if (bytesEqual(version, TPUB_VERSION)) {
    return { extendedKey: trimmed, hrp: 'tb', network: 'testnet' };
  }
  if (bytesEqual(version, VPUB_VERSION)) {
    const rewritten = new Uint8Array(decoded);
    rewritten.set(TPUB_VERSION, 0);
    return { extendedKey: b58c.encode(rewritten), hrp: 'tb', network: 'testnet' };
  }
  throw new Error('Unsupported extended public key version. Use xpub, zpub, tpub, or vpub.');
}

/**
 * Derives a unique native SegWit P2WPKH (bc1q... / tb1q...) deposit address at path m/0/{index}
 * from a watch-only extended public key. No private keys ever touch the server.
 */
export function deriveBtcDepositAddress(xpubRaw: string, index: number): {
  address: string;
  derivationPath: string;
  network: 'mainnet' | 'testnet';
} {
  if (!Number.isInteger(index) || index < 0 || index > 2_147_483_647) {
    throw new RangeError('Derivation index must be a non-negative non-hardened integer.');
  }
  const normalized = normalizeWatchOnlyXpub(xpubRaw);
  const hd = HDKey.fromExtendedKey(normalized.extendedKey);
  if (hd.privateKey) {
    throw new Error('Refusing to derive from a key containing private key material.');
  }
  const child = hd.derive(`m/0/${index}`);
  if (!child.publicKey || child.publicKey.length !== 33) {
    throw new Error('Failed to derive compressed public key.');
  }
  const pubKeyHash = ripemd160(sha256(child.publicKey));
  const words = bech32.toWords(pubKeyHash);
  // Witness version 0 for P2WPKH
  const address = bech32.encode(normalized.hrp, [0, ...words]);
  return {
    address,
    derivationPath: `m/0/${index}`,
    network: normalized.network,
  };
}

export function isValidBtcTxid(txid: string): boolean {
  return typeof txid === 'string' && /^[0-9a-fA-F]{64}$/.test(txid.trim());
}

export function isValidBtcBech32Address(address: string): boolean {
  return typeof address === 'string' && /^(bc1|tb1)[0-9a-z]{25,87}$/i.test(address.trim());
}

export interface OnChainBtcTxCheckResult {
  found: boolean;
  txid: string;
  confirmations: number;
  receivedSats: bigint;
  blockHeight: number | null;
  confirmed: boolean;
}

export type OnChainBtcVerifier = (params: {
  txid: string;
  expectedAddress: string;
  minConfirmations?: number;
}) => Promise<OnChainBtcTxCheckResult>;

const ALLOWED_BTC_EXPLORER_BASE_URLS = new Map<string, string>([
  ['https://mempool.space/api', 'https://mempool.space/api'],
  ['https://mempool.space/testnet/api', 'https://mempool.space/testnet/api'],
  ['https://blockstream.info/api', 'https://blockstream.info/api'],
  ['https://blockstream.info/testnet/api', 'https://blockstream.info/testnet/api'],
]);

export function resolveBtcExplorerBaseUrl(): string {
  const defaultUrl =
    process.env.ICO_NETWORK_MODE === 'testnet'
      ? 'https://mempool.space/testnet/api'
      : 'https://mempool.space/api';
  const configured = (process.env.BTC_EXPLORER_API_URL?.trim() || defaultUrl).replace(/\/$/, '');
  const canonical = ALLOWED_BTC_EXPLORER_BASE_URLS.get(configured);
  if (!canonical) {
    throw new Error('BTC_EXPLORER_API_URL must be an HTTPS URL on an allowlisted explorer host (mempool.space or blockstream.info).');
  }
  return canonical;
}

/**
 * Queries an allowlisted public Bitcoin explorer API (mempool.space / blockstream.info)
 * to verify outputs paying expectedAddress and current confirmation depth.
 */
export async function verifyBtcTransactionOnChain(params: {
  txid: string;
  expectedAddress: string;
  minConfirmations?: number;
}): Promise<OnChainBtcTxCheckResult> {
  const txid = params.txid.trim().toLowerCase();
  const minConf = params.minConfirmations ?? MIN_BTC_CONFIRMATIONS;
  if (!/^[0-9a-f]{64}$/.test(txid) || !isValidBtcTxid(txid)) {
    throw new Error('Invalid Bitcoin transaction ID (expected 64 hex characters).');
  }
  if (!isValidBtcBech32Address(params.expectedAddress)) {
    throw new Error('Invalid expected Bitcoin deposit address.');
  }
  const baseUrl = resolveBtcExplorerBaseUrl();
  const txUrl = new URL(`${baseUrl}/tx/${encodeURIComponent(txid)}`);
  const tipUrl = new URL(`${baseUrl}/blocks/tip/height`);
  if (!ALLOWED_BTC_EXPLORER_HOSTS.has(txUrl.hostname) || txUrl.protocol !== 'https:') {
    throw new Error('Bitcoin explorer URL host is not allowlisted.');
  }

  const [txRes, tipRes] = await Promise.all([
    fetch(txUrl.toString(), {
      headers: { accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    }),
    fetch(tipUrl.toString(), {
      headers: { accept: 'text/plain' },
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    }),
  ]);

  if (txRes.status === 404) {
    return { found: false, txid, confirmations: 0, receivedSats: 0n, blockHeight: null, confirmed: false };
  }
  if (!txRes.ok || !tipRes.ok) {
    throw new Error('Bitcoin explorer API temporarily unavailable.');
  }

  const txBody = (await txRes.json()) as {
    status?: { confirmed?: boolean; block_height?: number };
    vout?: Array<{ scriptpubkey_address?: string; value?: number }>;
  };
  const tipText = (await tipRes.text()).trim();
  const tipHeight = /^\d+$/.test(tipText) ? Number(tipText) : 0;

  let receivedSats = 0n;
  const targetAddr = params.expectedAddress.trim().toLowerCase();
  for (const out of txBody.vout ?? []) {
    if (
      typeof out.scriptpubkey_address === 'string' &&
      out.scriptpubkey_address.trim().toLowerCase() === targetAddr &&
      typeof out.value === 'number' &&
      Number.isInteger(out.value) &&
      out.value > 0
    ) {
      receivedSats += BigInt(out.value);
    }
  }

  const blockHeight =
    txBody.status?.confirmed && typeof txBody.status.block_height === 'number'
      ? txBody.status.block_height
      : null;
  const confirmations =
    blockHeight !== null && tipHeight >= blockHeight ? tipHeight - blockHeight + 1 : 0;

  return {
    found: true,
    txid,
    confirmations,
    receivedSats,
    blockHeight,
    confirmed: confirmations >= minConf && receivedSats > 0n,
  };
}

let customVerifierForTests: OnChainBtcVerifier | null = null;
let customBtcPriceFeedForTests: (() => Promise<{ btcUsdMicro: bigint; fetchedAtMs: number; sourceHealthy: boolean }>) | null = null;

export function setBtcVerifierForTests(fn: OnChainBtcVerifier | null): void {
  customVerifierForTests = fn;
}

export function getActiveBtcVerifier(): OnChainBtcVerifier {
  return customVerifierForTests ?? verifyBtcTransactionOnChain;
}

export function setBtcPriceFeedForTests(
  fn: (() => Promise<{ btcUsdMicro: bigint; fetchedAtMs: number; sourceHealthy: boolean }>) | null
): void {
  customBtcPriceFeedForTests = fn;
}

export async function fetchBtcUsdPriceSample(): Promise<{
  btcUsdMicro: bigint;
  fetchedAtMs: number;
  sourceHealthy: boolean;
}> {
  if (customBtcPriceFeedForTests) {
    return customBtcPriceFeedForTests();
  }
  try {
    const res = await fetch('https://mempool.space/api/v1/prices', {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return { btcUsdMicro: 0n, fetchedAtMs: Date.now(), sourceHealthy: false };
    const data = (await res.json()) as { USD?: unknown; time?: unknown };
    const rawUsd = typeof data.USD === 'number' && Number.isFinite(data.USD) && data.USD > 0
      ? data.USD
      : null;
    if (!rawUsd) return { btcUsdMicro: 0n, fetchedAtMs: Date.now(), sourceHealthy: false };
    // Convert integer USD response (mempool.space returns whole USD) or fixed decimal string safely to micro-USD BigInt
    const fixed = rawUsd.toFixed(6);
    const [whole, frac = ''] = fixed.split('.');
    const btcUsdMicro = BigInt(whole) * 1_000_000n + BigInt((frac + '000000').slice(0, 6));
    const fetchedAtMs =
      typeof data.time === 'number' && Number.isFinite(data.time)
        ? data.time * 1000
        : Date.now();
    return { btcUsdMicro, fetchedAtMs, sourceHealthy: true };
  } catch {
    return { btcUsdMicro: 0n, fetchedAtMs: Date.now(), sourceHealthy: false };
  }
}
