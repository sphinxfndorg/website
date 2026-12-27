/**
 * Watch-only multi-asset HD deposit address derivation and on-chain verification
 * for BTC (Native SegWit), ZEC (Transparent t-address), ETH/EVM (Ethereum, Arbitrum,
 * BSC, Polygon), and TRON (TRC-20).
 *
 * ZERO private keys are ever accepted or stored on the server.
 * Extended private keys (xprv / yprv / zprv / tprv / uprv / vprv) are strictly rejected.
 */

import { HDKey } from '@scure/bip32';
import { base58check, bech32 } from '@scure/base';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { ripemd160 } from '@noble/hashes/legacy.js';
import { keccak_256 } from '@noble/hashes/sha3.js';
import {
  getAssetNetworkConfig,
  type IcoAssetSymbol,
  type IcoPaymentNetwork,
} from './assetConfig.js';
import { normalizeWatchOnlyXpub } from './btcWatcher.js';
import type { AssetPriceFeedSample } from './quoteMath.js';

const b58c = base58check(sha256);

const ZEC_MAINNET_TADDR_PREFIX = new Uint8Array([0x1c, 0xb8]); // t1...
const ZEC_TESTNET_TADDR_PREFIX = new Uint8Array([0x1d, 0x25]); // tm...
const TRON_ADDRESS_PREFIX = 0x41; // T...

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function concatBytes(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

function deriveChildPublicKey(xpubRaw: string, index: number): {
  publicKeyCompressed: Uint8Array;
  derivationPath: string;
  network: 'mainnet' | 'testnet';
  hrp: 'bc' | 'tb';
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
    throw new Error('Failed to derive compressed secp256k1 public key.');
  }
  return {
    publicKeyCompressed: child.publicKey,
    derivationPath: `m/0/${index}`,
    network: normalized.network,
    hrp: normalized.hrp,
  };
}

/**
 * Derives a unique deposit address for any supported network from a watch-only xpub.
 * - Bitcoin (Native SegWit): P2WPKH bc1q... / tb1q...
 * - Zcash (Transparent): P2PKH t1... / tm... (publicly visible on-chain)
 * - Ethereum / Arbitrum / BSC / Polygon: 0x... (Keccak-256 of uncompressed pubkey)
 * - TRON (TRC-20): T... (0x41 + last 20 bytes of Keccak-256, Base58Check)
 */
export function deriveDepositAddressForNetwork(
  network: IcoPaymentNetwork,
  xpubRaw: string,
  index: number
): {
  address: string;
  derivationPath: string;
  chainMode: 'mainnet' | 'testnet';
} {
  const cfg = getAssetNetworkConfig(network);
  const child = deriveChildPublicKey(xpubRaw, index);

  if (cfg.addressFamily === 'btc_p2wpkh') {
    const pubKeyHash = ripemd160(sha256(child.publicKeyCompressed));
    const words = bech32.toWords(pubKeyHash);
    return {
      address: bech32.encode(child.hrp, [0, ...words]),
      derivationPath: child.derivationPath,
      chainMode: child.network,
    };
  }

  if (cfg.addressFamily === 'zec_taddr') {
    const pubKeyHash = ripemd160(sha256(child.publicKeyCompressed));
    const prefix = child.network === 'testnet' ? ZEC_TESTNET_TADDR_PREFIX : ZEC_MAINNET_TADDR_PREFIX;
    return {
      address: b58c.encode(concatBytes(prefix, pubKeyHash)),
      derivationPath: child.derivationPath,
      chainMode: child.network,
    };
  }

  // Uncompressed secp256k1 point (65 bytes, skip 0x04 prefix byte for Keccak-256)
  const uncompressed = secp256k1.Point.fromBytes(child.publicKeyCompressed).toBytes(false);
  const hash = keccak_256(uncompressed.slice(1));
  const evmBytes = hash.slice(12); // last 20 bytes

  if (cfg.addressFamily === 'evm') {
    return {
      address: `0x${bytesToHex(evmBytes)}`,
      derivationPath: child.derivationPath,
      chainMode: child.network,
    };
  }

  // TRON (TRC-20): Base58Check(0x41 || last20Bytes)
  const tronPayload = new Uint8Array(21);
  tronPayload[0] = TRON_ADDRESS_PREFIX;
  tronPayload.set(evmBytes, 1);
  return {
    address: b58c.encode(tronPayload),
    derivationPath: child.derivationPath,
    chainMode: child.network,
  };
}

export interface OnChainDepositCheckResult {
  found: boolean;
  txid: string;
  network: IcoPaymentNetwork;
  asset: IcoAssetSymbol;
  tokenContract: string | null;
  confirmations: number;
  receivedUnits: bigint;
  blockHeight: number | null;
  confirmed: boolean;
  /** Number of independent sources that confirmed this transaction (required >= 2 for ZEC). */
  sourceCount: number;
  sourcesAgreed: boolean;
}

export type OnChainDepositVerifier = (params: {
  txid: string;
  network: IcoPaymentNetwork;
  asset: IcoAssetSymbol;
  expectedAddress: string;
  expectedTokenContract: string | null;
}) => Promise<OnChainDepositCheckResult>;

export type AssetPriceFeedFetcher = (asset: IcoAssetSymbol) => Promise<AssetPriceFeedSample>;

const COINGECKO_IDS: Record<IcoAssetSymbol, string> = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  ZEC: 'zcash',
  USDT: 'tether',
};

let customDepositVerifierForTests: OnChainDepositVerifier | null = null;
let customAssetPriceFeedForTests: AssetPriceFeedFetcher | null = null;

export function setDepositVerifierForTests(fn: OnChainDepositVerifier | null): void {
  customDepositVerifierForTests = fn;
}

export function setAssetPriceFeedForTests(fn: AssetPriceFeedFetcher | null): void {
  customAssetPriceFeedForTests = fn;
}

/**
 * Fetches a live USD price sample (micro-USD BigInt) for BTC, ETH, ZEC, or USDT.
 * Fails closed (`sourceHealthy: false`) on network/API errors; quote creation rejects
 * stale samples older than MAX_PRICE_FEED_AGE_MS (5 minutes).
 */
export async function fetchAssetUsdPriceSample(
  asset: IcoAssetSymbol
): Promise<AssetPriceFeedSample> {
  if (customAssetPriceFeedForTests) {
    return customAssetPriceFeedForTests(asset);
  }
  try {
    const id = COINGECKO_IDS[asset];
    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(id)}&vs_currencies=usd&include_last_updated_at=true`;
    const res = await fetch(url, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      return { asset, rateUsdMicro: 0n, fetchedAtMs: Date.now(), sourceHealthy: false };
    }
    const body = (await res.json()) as Record<string, { usd?: unknown; last_updated_at?: unknown }>;
    const entry = body?.[id];
    const rawUsd =
      typeof entry?.usd === 'number' && Number.isFinite(entry.usd) && entry.usd > 0
        ? entry.usd
        : null;
    if (!rawUsd) {
      return { asset, rateUsdMicro: 0n, fetchedAtMs: Date.now(), sourceHealthy: false };
    }
    const fixed = rawUsd.toFixed(6);
    const [whole, frac = ''] = fixed.split('.');
    const rateUsdMicro = BigInt(whole) * 1_000_000n + BigInt((frac + '000000').slice(0, 6));
    const fetchedAtMs =
      typeof entry?.last_updated_at === 'number' && Number.isFinite(entry.last_updated_at)
        ? entry.last_updated_at * 1000
        : Date.now();
    return { asset, rateUsdMicro, fetchedAtMs, sourceHealthy: true, source: 'coingecko' };
  } catch {
    return { asset, rateUsdMicro: 0n, fetchedAtMs: Date.now(), sourceHealthy: false };
  }
}

/**
 * Dual-source Zcash transparent explorer reconciliation helper.
 * Compares two independent verification results and fails closed on mismatch or missing source.
 */
export function reconcileDualSourceZecCheck(
  sourceA: OnChainDepositCheckResult | null,
  sourceB: OnChainDepositCheckResult | null,
  minConfirmations: number
): OnChainDepositCheckResult | null {
  if (!sourceA || !sourceB) return null;
  if (!sourceA.found || !sourceB.found) {
    return {
      ...sourceA,
      found: false,
      confirmations: 0,
      receivedUnits: 0n,
      confirmed: false,
      sourceCount: 0,
      sourcesAgreed: false,
    };
  }
  const agreed =
    sourceA.txid.toLowerCase() === sourceB.txid.toLowerCase() &&
    sourceA.receivedUnits === sourceB.receivedUnits &&
    sourceA.tokenContract === sourceB.tokenContract;
  const confirmations = Math.min(sourceA.confirmations, sourceB.confirmations);
  return {
    found: true,
    txid: sourceA.txid.toLowerCase(),
    network: 'Zcash (Transparent)',
    asset: 'ZEC',
    tokenContract: null,
    confirmations,
    receivedUnits: agreed ? sourceA.receivedUnits : 0n,
    blockHeight: agreed ? sourceA.blockHeight : null,
    confirmed: agreed && confirmations >= minConfirmations && sourceA.receivedUnits > 0n,
    sourceCount: agreed ? 2 : 1,
    sourcesAgreed: agreed,
  };
}

const ERC20_TRANSFER_TOPIC =
  '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

const DEFAULT_EVM_RPC_MAINNET: Partial<Record<IcoPaymentNetwork, string>> = {
  'Ethereum (ETH)': 'https://ethereum-rpc.publicnode.com',
  'Ethereum (ERC-20)': 'https://ethereum-rpc.publicnode.com',
  'Arbitrum One': 'https://arbitrum-one-rpc.publicnode.com',
  'BNB Smart Chain (BEP-20)': 'https://bsc-rpc.publicnode.com',
  'Polygon (POS)': 'https://polygon-bor-rpc.publicnode.com',
};

const DEFAULT_EVM_RPC_TESTNET: Partial<Record<IcoPaymentNetwork, string>> = {
  'Ethereum (ETH)': 'https://ethereum-sepolia-rpc.publicnode.com',
  'Ethereum (ERC-20)': 'https://ethereum-sepolia-rpc.publicnode.com',
  'Arbitrum One': 'https://arbitrum-sepolia-rpc.publicnode.com',
  'BNB Smart Chain (BEP-20)': 'https://bsc-testnet-rpc.publicnode.com',
  'Polygon (POS)': 'https://polygon-amoy-bor-rpc.publicnode.com',
};

const EVM_RPC_ENV_VARS: Partial<Record<IcoPaymentNetwork, string>> = {
  'Ethereum (ETH)': 'ETH_RPC_URL',
  'Ethereum (ERC-20)': 'ETH_RPC_URL',
  'Arbitrum One': 'ARB_RPC_URL',
  'BNB Smart Chain (BEP-20)': 'BSC_RPC_URL',
  'Polygon (POS)': 'POLYGON_RPC_URL',
};

const TESTNET_CONTRACT_ENV_VARS: Partial<Record<IcoPaymentNetwork, string>> = {
  'Ethereum (ERC-20)': 'ETH_USDT_TESTNET_CONTRACT',
  'Arbitrum One': 'ARB_USDT_TESTNET_CONTRACT',
  'BNB Smart Chain (BEP-20)': 'BSC_USDT_TESTNET_CONTRACT',
  'Polygon (POS)': 'POLYGON_USDT_TESTNET_CONTRACT',
  'TRON (TRC-20)': 'TRON_USDT_TESTNET_CONTRACT',
};

function isTestnetMode(): boolean {
  return process.env.ICO_NETWORK_MODE === 'testnet';
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h === '0.0.0.0' || h === '::1' || h.endsWith('.local') || h.endsWith('.internal')) {
    return true;
  }
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) {
    return true;
  }
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) {
    return true;
  }
  return false;
}

export function validateHttpsEndpoint(rawUrl: string, label: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error(`Invalid ${label} URL.`);
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || isPrivateOrLocalHostname(parsed.hostname)) {
    throw new Error(`${label} must be a public HTTPS URL without credentials.`);
  }
  return parsed.toString().replace(/\/$/, '');
}

export function resolveExpectedTokenContractForNetwork(
  network: IcoPaymentNetwork,
  canonicalContract: string | null
): string | null {
  if (canonicalContract === null) return null;
  if (!isTestnetMode()) return canonicalContract;
  const envName = TESTNET_CONTRACT_ENV_VARS[network];
  const override = envName ? process.env[envName]?.trim() : '';
  if (!override) {
    throw new Error(
      `TESTNET_TOKEN_CONTRACT_REQUIRED: Set ${envName} when ICO_NETWORK_MODE=testnet for ${network}.`
    );
  }
  if (network === 'TRON (TRC-20)') {
    if (!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(override)) {
      throw new Error(`Invalid TRON testnet token contract in ${envName}.`);
    }
    return override;
  }
  if (!/^0x[0-9a-fA-F]{40}$/.test(override)) {
    throw new Error(`Invalid EVM testnet token contract in ${envName}.`);
  }
  return override;
}

function parseHexBigInt(value: unknown): bigint | null {
  if (typeof value !== 'string') return null;
  const clean = value.trim();
  if (!/^0x[0-9a-fA-F]+$/.test(clean)) return null;
  return BigInt(clean);
}

function parseHexSafeInt(value: unknown): number | null {
  const big = parseHexBigInt(value);
  if (big === null || big > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(big);
}

async function evmJsonRpc<T>(endpoint: string, method: string, params: unknown[]): Promise<T> {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (!res.ok) {
    throw new Error(`EVM RPC error (${res.status}) for ${method}.`);
  }
  const body = (await res.json()) as { result?: T; error?: { message?: string } };
  if (body.error) {
    throw new Error(`EVM RPC rejected ${method}: ${body.error.message || 'unknown error'}`);
  }
  return body.result as T;
}

export function resolveEvmRpcUrl(network: IcoPaymentNetwork): string {
  const envVar = EVM_RPC_ENV_VARS[network];
  const configured = envVar ? process.env[envVar]?.trim() : '';
  const defaultUrl = isTestnetMode()
    ? DEFAULT_EVM_RPC_TESTNET[network]
    : DEFAULT_EVM_RPC_MAINNET[network];
  const chosen = configured || defaultUrl;
  if (!chosen) {
    throw new Error(`LIVE_VERIFIER_UNAVAILABLE: No EVM RPC URL configured for ${network}.`);
  }
  return validateHttpsEndpoint(chosen, envVar || `${network} RPC`);
}

export async function verifyEvmDepositOnChain(params: {
  txid: string;
  network: IcoPaymentNetwork;
  asset: IcoAssetSymbol;
  expectedAddress: string;
  expectedTokenContract: string | null;
}): Promise<OnChainDepositCheckResult> {
  const cfg = getAssetNetworkConfig(params.network);
  const txid = params.txid.trim().toLowerCase();
  const expectedAddr = params.expectedAddress.trim().toLowerCase();
  if (!/^0x[0-9a-f]{64}$/.test(txid)) {
    throw new Error(`Invalid transaction hash format for ${params.network}.`);
  }
  if (!/^0x[0-9a-f]{40}$/.test(expectedAddr)) {
    throw new Error(`Invalid expected deposit address for ${params.network}.`);
  }
  const expectedContract = resolveExpectedTokenContractForNetwork(
    params.network,
    params.expectedTokenContract
  );
  const rpcUrl = resolveEvmRpcUrl(params.network);

  const [tx, receipt, tipHex] = await Promise.all([
    evmJsonRpc<{ to?: string | null; value?: string; blockNumber?: string | null } | null>(
      rpcUrl,
      'eth_getTransactionByHash',
      [txid]
    ),
    evmJsonRpc<{
      status?: string;
      blockNumber?: string | null;
      logs?: Array<{ address?: string; topics?: string[]; data?: string; removed?: boolean }>;
    } | null>(rpcUrl, 'eth_getTransactionReceipt', [txid]),
    evmJsonRpc<string>(rpcUrl, 'eth_blockNumber', []),
  ]);

  if (!tx) {
    return {
      found: false,
      txid,
      network: params.network,
      asset: params.asset,
      tokenContract: null,
      confirmations: 0,
      receivedUnits: 0n,
      blockHeight: null,
      confirmed: false,
      sourceCount: 0,
      sourcesAgreed: true,
    };
  }

  const tipHeight = parseHexSafeInt(tipHex) ?? 0;
  const blockHeight = parseHexSafeInt(receipt?.blockNumber ?? tx.blockNumber);
  const confirmations =
    blockHeight !== null && tipHeight >= blockHeight ? tipHeight - blockHeight + 1 : 0;

  if (!receipt || receipt.status !== '0x1') {
    return {
      found: true,
      txid,
      network: params.network,
      asset: params.asset,
      tokenContract: null,
      confirmations: receipt?.status === '0x0' ? 0 : confirmations,
      receivedUnits: 0n,
      blockHeight,
      confirmed: false,
      sourceCount: 1,
      sourcesAgreed: true,
    };
  }

  if (expectedContract === null) {
    const toAddr = typeof tx.to === 'string' ? tx.to.trim().toLowerCase() : '';
    const valueUnits = toAddr === expectedAddr ? (parseHexBigInt(tx.value) ?? 0n) : 0n;
    return {
      found: true,
      txid,
      network: params.network,
      asset: params.asset,
      tokenContract: null,
      confirmations,
      receivedUnits: valueUnits,
      blockHeight,
      confirmed: confirmations >= cfg.minConfirmations && valueUnits > 0n,
      sourceCount: 1,
      sourcesAgreed: true,
    };
  }

  const expectedContractLower = expectedContract.toLowerCase();
  const recipientTopicSuffix = expectedAddr.slice(2);
  let matchedUnits = 0n;
  let observedWrongContract: string | null = null;
  let wrongContractUnits = 0n;

  for (const log of receipt.logs ?? []) {
    if (log.removed) continue;
    const topics = Array.isArray(log.topics) ? log.topics : [];
    if (topics.length < 3) continue;
    if (topics[0]?.toLowerCase() !== ERC20_TRANSFER_TOPIC) continue;
    const topicTo = typeof topics[2] === 'string' ? topics[2].trim().toLowerCase() : '';
    if (!/^0x[0-9a-f]{64}$/.test(topicTo) || !topicTo.endsWith(recipientTopicSuffix)) continue;
    const logAddr = typeof log.address === 'string' ? log.address.trim().toLowerCase() : '';
    const amount = parseHexBigInt(log.data) ?? 0n;
    if (amount <= 0n) continue;
    if (logAddr === expectedContractLower) {
      matchedUnits += amount;
    } else if (!observedWrongContract && /^0x[0-9a-f]{40}$/.test(logAddr)) {
      observedWrongContract = log.address!.trim();
      wrongContractUnits += amount;
    }
  }

  if (matchedUnits > 0n) {
    return {
      found: true,
      txid,
      network: params.network,
      asset: params.asset,
      tokenContract: expectedContract,
      confirmations,
      receivedUnits: matchedUnits,
      blockHeight,
      confirmed: confirmations >= cfg.minConfirmations,
      sourceCount: 1,
      sourcesAgreed: true,
    };
  }

  if (observedWrongContract) {
    return {
      found: true,
      txid,
      network: params.network,
      asset: params.asset,
      tokenContract: observedWrongContract,
      confirmations,
      receivedUnits: wrongContractUnits,
      blockHeight,
      confirmed: false,
      sourceCount: 1,
      sourcesAgreed: true,
    };
  }

  return {
    found: true,
    txid,
    network: params.network,
    asset: params.asset,
    tokenContract: expectedContract,
    confirmations,
    receivedUnits: 0n,
    blockHeight,
    confirmed: false,
    sourceCount: 1,
    sourcesAgreed: true,
  };
}

function tronBase58ToHex41(base58Addr: string): string {
  const decoded = b58c.decode(base58Addr.trim());
  if (decoded.length !== 21 || decoded[0] !== TRON_ADDRESS_PREFIX) {
    throw new Error('Invalid TRON Base58Check address.');
  }
  return bytesToHex(decoded).toLowerCase();
}

function tronHex41ToBase58(hexAddr: string): string | null {
  const clean = hexAddr.trim().toLowerCase().replace(/^0x/, '');
  const full = clean.length === 40 ? `41${clean}` : clean;
  if (!/^41[0-9a-f]{40}$/.test(full)) return null;
  const bytes = new Uint8Array(21);
  for (let i = 0; i < 21; i++) {
    bytes[i] = parseInt(full.slice(i * 2, i * 2 + 2), 16);
  }
  return b58c.encode(bytes);
}

export function resolveTronApiUrl(): string {
  const defaultUrl = isTestnetMode() ? 'https://nile.trongrid.io' : 'https://api.trongrid.io';
  return validateHttpsEndpoint(process.env.TRON_API_URL?.trim() || defaultUrl, 'TRON_API_URL');
}

export async function verifyTronDepositOnChain(params: {
  txid: string;
  expectedAddress: string;
  expectedTokenContract: string | null;
}): Promise<OnChainDepositCheckResult> {
  const cfg = getAssetNetworkConfig('TRON (TRC-20)');
  const txid = params.txid.trim().toLowerCase().replace(/^0x/, '');
  if (!/^[0-9a-f]{64}$/.test(txid)) {
    throw new Error('Invalid TRON transaction ID.');
  }
  const expectedContractBase58 = resolveExpectedTokenContractForNetwork(
    'TRON (TRC-20)',
    params.expectedTokenContract
  );
  if (!expectedContractBase58) {
    throw new Error('Missing expected TRON USDT contract address.');
  }
  const expectedAddrHex20 = tronBase58ToHex41(params.expectedAddress).slice(2);
  const expectedContractHex20 = tronBase58ToHex41(expectedContractBase58).slice(2);
  const apiBase = resolveTronApiUrl();
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    accept: 'application/json',
  };
  const apiKey = process.env.TRON_PRO_API_KEY?.trim();
  if (apiKey) headers['TRON-PRO-API-KEY'] = apiKey;

  const [infoRes, tipRes] = await Promise.all([
    fetch(`${apiBase}/wallet/gettransactioninfobyid`, {
      method: 'POST',
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ value: txid }),
    }),
    fetch(`${apiBase}/walletsolidity/getnowblock`, {
      method: 'POST',
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      body: '{}',
    }),
  ]);
  if (!infoRes.ok || !tipRes.ok) {
    throw new Error('TRON API temporarily unavailable.');
  }
  const info = (await infoRes.json()) as {
    id?: string;
    blockNumber?: number;
    receipt?: { result?: string };
    log?: Array<{ address?: string; topics?: string[]; data?: string }>;
  };
  const tip = (await tipRes.json()) as { block_header?: { raw_data?: { number?: number } } };

  if (!info?.id) {
    return {
      found: false,
      txid,
      network: 'TRON (TRC-20)',
      asset: 'USDT',
      tokenContract: null,
      confirmations: 0,
      receivedUnits: 0n,
      blockHeight: null,
      confirmed: false,
      sourceCount: 0,
      sourcesAgreed: true,
    };
  }

  const blockHeight = typeof info.blockNumber === 'number' && Number.isInteger(info.blockNumber)
    ? info.blockNumber
    : null;
  const solidifiedHeight =
    typeof tip?.block_header?.raw_data?.number === 'number' && Number.isInteger(tip.block_header.raw_data.number)
      ? tip.block_header.raw_data.number
      : 0;
  // Require tx block to be <= solidified block for irreversible depth; count solidified depth conservatively.
  const confirmations =
    blockHeight !== null && solidifiedHeight >= blockHeight
      ? solidifiedHeight - blockHeight + 1
      : 0;

  if (info.receipt?.result !== 'SUCCESS') {
    return {
      found: true,
      txid,
      network: 'TRON (TRC-20)',
      asset: 'USDT',
      tokenContract: null,
      confirmations: 0,
      receivedUnits: 0n,
      blockHeight,
      confirmed: false,
      sourceCount: 1,
      sourcesAgreed: true,
    };
  }

  const transferTopicNoPrefix = ERC20_TRANSFER_TOPIC.slice(2);
  let matchedUnits = 0n;
  let observedWrongContract: string | null = null;
  let wrongContractUnits = 0n;

  for (const log of info.log ?? []) {
    const topics = Array.isArray(log.topics) ? log.topics : [];
    if (topics.length < 3) continue;
    const t0 = String(topics[0] || '').trim().toLowerCase().replace(/^0x/, '');
    const t2 = String(topics[2] || '').trim().toLowerCase().replace(/^0x/, '');
    if (t0 !== transferTopicNoPrefix) continue;
    if (!/^[0-9a-f]{64}$/.test(t2) || !t2.endsWith(expectedAddrHex20)) continue;
    const rawAddr = String(log.address || '').trim().toLowerCase().replace(/^0x/, '');
    const addrHex20 = rawAddr.length === 42 && rawAddr.startsWith('41') ? rawAddr.slice(2) : rawAddr;
    const rawData = String(log.data || '').trim().toLowerCase().replace(/^0x/, '');
    if (!/^[0-9a-f]+$/.test(rawData)) continue;
    const amount = BigInt(`0x${rawData}`);
    if (amount <= 0n) continue;
    if (addrHex20 === expectedContractHex20) {
      matchedUnits += amount;
    } else if (!observedWrongContract) {
      observedWrongContract = tronHex41ToBase58(rawAddr) || rawAddr;
      wrongContractUnits += amount;
    }
  }

  if (matchedUnits > 0n) {
    return {
      found: true,
      txid,
      network: 'TRON (TRC-20)',
      asset: 'USDT',
      tokenContract: expectedContractBase58,
      confirmations,
      receivedUnits: matchedUnits,
      blockHeight,
      confirmed: confirmations >= cfg.minConfirmations,
      sourceCount: 1,
      sourcesAgreed: true,
    };
  }
  if (observedWrongContract) {
    return {
      found: true,
      txid,
      network: 'TRON (TRC-20)',
      asset: 'USDT',
      tokenContract: observedWrongContract,
      confirmations,
      receivedUnits: wrongContractUnits,
      blockHeight,
      confirmed: false,
      sourceCount: 1,
      sourcesAgreed: true,
    };
  }
  return {
    found: true,
    txid,
    network: 'TRON (TRC-20)',
    asset: 'USDT',
    tokenContract: expectedContractBase58,
    confirmations,
    receivedUnits: 0n,
    blockHeight,
    confirmed: false,
    sourceCount: 1,
    sourcesAgreed: true,
  };
}

function zecValueStringToZats(raw: string | number): bigint {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) return 0n;
    const fixed = raw.toFixed(8);
    const [whole, frac = ''] = fixed.split('.');
    return BigInt(whole) * 100_000_000n + BigInt((frac + '00000000').slice(0, 8));
  }
  const clean = raw.trim();
  if (/^\d+$/.test(clean)) return BigInt(clean);
  if (/^\d+\.\d{1,8}$/.test(clean)) {
    const [whole, frac] = clean.split('.');
    return BigInt(whole) * 100_000_000n + BigInt((frac + '00000000').slice(0, 8));
  }
  return 0n;
}

async function querySingleZecExplorer(
  baseUrl: string,
  txid: string,
  expectedAddress: string,
  minConfirmations: number
): Promise<OnChainDepositCheckResult | null> {
  const target = expectedAddress.trim();
  const isBlockbook = /\/v2\/?$/.test(baseUrl);
  const txUrl = isBlockbook
    ? `${baseUrl}/tx/${txid}`
    : `${baseUrl}/api/tx/${txid}`;
  const res = await fetch(txUrl, {
    headers: { accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 404) {
    return {
      found: false,
      txid,
      network: 'Zcash (Transparent)',
      asset: 'ZEC',
      tokenContract: null,
      confirmations: 0,
      receivedUnits: 0n,
      blockHeight: null,
      confirmed: false,
      sourceCount: 0,
      sourcesAgreed: true,
    };
  }
  if (!res.ok) return null;
  const data = (await res.json()) as {
    confirmations?: number;
    blockheight?: number;
    blockHeight?: number;
    vout?: Array<{
      value?: string | number;
      addresses?: string[];
      scriptPubKey?: { addresses?: string[] };
    }>;
  };
  let receivedUnits = 0n;
  for (const out of data.vout ?? []) {
    const addrs = out.addresses ?? out.scriptPubKey?.addresses ?? [];
    if (Array.isArray(addrs) && addrs.includes(target) && out.value !== undefined) {
      // Blockbook v2 returns integer zatoshis string; Insight returns decimal ZEC string/number.
      receivedUnits += zecValueStringToZats(out.value);
    }
  }
  const confirmations =
    typeof data.confirmations === 'number' && Number.isInteger(data.confirmations) && data.confirmations > 0
      ? data.confirmations
      : 0;
  const blockHeight =
    typeof data.blockHeight === 'number' && Number.isInteger(data.blockHeight)
      ? data.blockHeight
      : typeof data.blockheight === 'number' && Number.isInteger(data.blockheight)
        ? data.blockheight
        : null;
  return {
    found: true,
    txid,
    network: 'Zcash (Transparent)',
    asset: 'ZEC',
    tokenContract: null,
    confirmations,
    receivedUnits,
    blockHeight,
    confirmed: confirmations >= minConfirmations && receivedUnits > 0n,
    sourceCount: 1,
    sourcesAgreed: true,
  };
}

export async function verifyZecDepositOnChain(params: {
  txid: string;
  expectedAddress: string;
}): Promise<OnChainDepositCheckResult> {
  const cfg = getAssetNetworkConfig('Zcash (Transparent)');
  const txid = params.txid.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(txid)) {
    throw new Error('Invalid Zcash transaction ID.');
  }
  if (!/^(t1|t3|tm)[1-9A-HJ-NP-Za-km-z]{32,34}$/.test(params.expectedAddress.trim())) {
    throw new Error('Invalid expected transparent Zcash address.');
  }
  const rawPrimary = process.env.ZEC_EXPLORER_PRIMARY_URL?.trim();
  const rawSecondary = process.env.ZEC_EXPLORER_SECONDARY_URL?.trim();
  if (!rawPrimary || !rawSecondary) {
    throw new Error(
      'ZEC_DUAL_SOURCE_UNCONFIGURED: Configure two independent HTTPS explorer URLs (ZEC_EXPLORER_PRIMARY_URL and ZEC_EXPLORER_SECONDARY_URL) for transparent ZEC verification.'
    );
  }
  const primary = validateHttpsEndpoint(rawPrimary, 'ZEC_EXPLORER_PRIMARY_URL');
  const secondary = validateHttpsEndpoint(rawSecondary, 'ZEC_EXPLORER_SECONDARY_URL');
  if (new URL(primary).hostname === new URL(secondary).hostname) {
    throw new Error(
      'ZEC_DUAL_SOURCE_UNCONFIGURED: ZEC_EXPLORER_PRIMARY_URL and ZEC_EXPLORER_SECONDARY_URL must point to two independent hosts.'
    );
  }
  const [sourceA, sourceB] = await Promise.all([
    querySingleZecExplorer(primary, txid, params.expectedAddress, cfg.minConfirmations),
    querySingleZecExplorer(secondary, txid, params.expectedAddress, cfg.minConfirmations),
  ]);
  const reconciled = reconcileDualSourceZecCheck(sourceA, sourceB, cfg.minConfirmations);
  if (!reconciled) {
    throw new Error('Zcash dual-source verification unavailable (one or both explorers failed).');
  }
  return reconciled;
}

export async function verifyDepositOnChain(params: {
  txid: string;
  network: IcoPaymentNetwork;
  asset: IcoAssetSymbol;
  expectedAddress: string;
  expectedTokenContract: string | null;
}): Promise<OnChainDepositCheckResult> {
  if (customDepositVerifierForTests) {
    return customDepositVerifierForTests(params);
  }
  if (params.network === 'Bitcoin (Native SegWit)') {
    const { verifyBtcTransactionOnChain } = await import('./btcWatcher.js');
    const btcRes = await verifyBtcTransactionOnChain({
      txid: params.txid,
      expectedAddress: params.expectedAddress,
    });
    return {
      found: btcRes.found,
      txid: btcRes.txid,
      network: 'Bitcoin (Native SegWit)',
      asset: 'BTC',
      tokenContract: null,
      confirmations: btcRes.confirmations,
      receivedUnits: btcRes.receivedSats,
      blockHeight: btcRes.blockHeight,
      confirmed: btcRes.confirmed,
      sourceCount: btcRes.found ? 1 : 0,
      sourcesAgreed: true,
    };
  }
  if (params.network === 'Zcash (Transparent)') {
    return verifyZecDepositOnChain({
      txid: params.txid,
      expectedAddress: params.expectedAddress,
    });
  }
  if (params.network === 'TRON (TRC-20)') {
    return verifyTronDepositOnChain({
      txid: params.txid,
      expectedAddress: params.expectedAddress,
      expectedTokenContract: params.expectedTokenContract,
    });
  }
  return verifyEvmDepositOnChain(params);
}
