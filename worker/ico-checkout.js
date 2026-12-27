/**
 * Watch-only multi-asset checkout module for Cloudflare Workers + D1.
 * Supports BTC (Native SegWit), ZEC (Transparent), ETH, and USDT across all 5 networks
 * (Ethereum ERC-20, Arbitrum One, BNB Smart Chain BEP-20 18-decimal, Polygon POS, TRON TRC-20).
 *
 * Pure JS + Web Crypto / @noble / @scure dependencies (zero Node fs/https/net/child_process).
 * ZERO private keys are ever accepted or stored; extended private keys (xprv/yprv/zprv/tprv/uprv/vprv)
 * are strictly rejected.
 *
 * Runtime notes (Cloudflare Workers):
 * - Derivation CPU: ~14 ms per HD address derivation (comfortably fits Workers Paid; may exceed Free 10 ms CPU cap).
 * - Subrequests per quote: 1 (price feed).
 * - Subrequests per verify: 2 (BTC, TRON, ZEC dual-source) or 3 (EVM JSON-RPC).
 * - Outbound timeouts: AbortSignal.timeout(8000) with redirect: 'error' and public HTTPS validation.
 */

import { HDKey } from '@scure/bip32';
import { base58check, bech32 } from '@scure/base';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { ripemd160 } from '@noble/hashes/legacy.js';
import { keccak_256 } from '@noble/hashes/sha3.js';

const b58c = base58check(sha256);

export const SPX_DECIMALS = 8;
export const SPX_SCALE = 100_000_000n;
export const USD_MICRO_SCALE = 1_000_000n;
export const QUOTE_LOCK_TTL_MS = 15 * 60 * 1000;
export const MAX_PRICE_FEED_AGE_MS = 5 * 60 * 1000;
export const ZEC_ADDRESS_GAP_LIMIT = 20;

export const ALLOWED_ASSETS = ['BTC', 'ETH', 'ZEC', 'USDT'];
export const ALLOWED_PAYMENT_NETWORKS = [
  'Bitcoin (Native SegWit)',
  'Zcash (Transparent)',
  'Ethereum (ETH)',
  'Ethereum (ERC-20)',
  'Arbitrum One',
  'BNB Smart Chain (BEP-20)',
  'Polygon (POS)',
  'TRON (TRC-20)',
];

export const ASSET_NETWORK_CONFIGS = {
  'Bitcoin (Native SegWit)': {
    network: 'Bitcoin (Native SegWit)',
    asset: 'BTC',
    name: 'Bitcoin (Native SegWit)',
    decimals: 8,
    tokenContract: null,
    tokenStandard: 'Native BTC',
    addressFamily: 'btc_p2wpkh',
    minConfirmations: 3,
    requiresDualSource: false,
    explorerBaseUrl: 'https://mempool.space/tx/',
    xpubEnvVar: 'BTC_WATCH_ONLY_XPUB',
    xpubConfigKey: 'btcWatchXpub',
  },
  'Zcash (Transparent)': {
    network: 'Zcash (Transparent)',
    asset: 'ZEC',
    name: 'Zcash (Transparent t-address)',
    decimals: 8,
    tokenContract: null,
    tokenStandard: 'Native ZEC (Transparent)',
    addressFamily: 'zec_taddr',
    minConfirmations: 10,
    requiresDualSource: true,
    gapLimit: ZEC_ADDRESS_GAP_LIMIT,
    publicVisibilityNotice: 'Transparent ZEC deposits (t1.../tm...) are publicly visible on-chain.',
    explorerBaseUrl: 'https://zcashblockexplorer.com/transactions/',
    xpubEnvVar: 'ZEC_WATCH_ONLY_XPUB',
    xpubConfigKey: 'zecWatchXpub',
  },
  'Ethereum (ETH)': {
    network: 'Ethereum (ETH)',
    asset: 'ETH',
    name: 'Ethereum Mainnet (ETH)',
    decimals: 18,
    tokenContract: null,
    tokenStandard: 'Native ETH',
    addressFamily: 'evm',
    minConfirmations: 12,
    requiresDualSource: false,
    explorerBaseUrl: 'https://etherscan.io/tx/',
    xpubEnvVar: 'EVM_WATCH_ONLY_XPUB',
    xpubConfigKey: 'evmWatchXpub',
  },
  'Ethereum (ERC-20)': {
    network: 'Ethereum (ERC-20)',
    asset: 'USDT',
    name: 'USDT on Ethereum (ERC-20)',
    decimals: 6,
    tokenContract: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    tokenStandard: 'ERC-20',
    addressFamily: 'evm',
    minConfirmations: 12,
    requiresDualSource: false,
    explorerBaseUrl: 'https://etherscan.io/tx/',
    xpubEnvVar: 'EVM_WATCH_ONLY_XPUB',
    xpubConfigKey: 'evmWatchXpub',
  },
  'Arbitrum One': {
    network: 'Arbitrum One',
    asset: 'USDT',
    name: 'USDT on Arbitrum One',
    decimals: 6,
    tokenContract: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9',
    tokenStandard: 'ERC-20 (Arbitrum)',
    addressFamily: 'evm',
    minConfirmations: 20,
    requiresDualSource: false,
    explorerBaseUrl: 'https://arbiscan.io/tx/',
    xpubEnvVar: 'EVM_WATCH_ONLY_XPUB',
    xpubConfigKey: 'evmWatchXpub',
  },
  'BNB Smart Chain (BEP-20)': {
    network: 'BNB Smart Chain (BEP-20)',
    asset: 'USDT',
    name: 'USDT on BNB Smart Chain (BEP-20)',
    decimals: 18, // BSC Binance-Peg USDT uses 18 decimals, NOT 6!
    tokenContract: '0x55d398326f99059fF775485246999027B3197955',
    tokenStandard: 'BEP-20',
    addressFamily: 'evm',
    minConfirmations: 15,
    requiresDualSource: false,
    explorerBaseUrl: 'https://bscscan.com/tx/',
    xpubEnvVar: 'EVM_WATCH_ONLY_XPUB',
    xpubConfigKey: 'evmWatchXpub',
  },
  'Polygon (POS)': {
    network: 'Polygon (POS)',
    asset: 'USDT',
    name: 'USDT on Polygon (POS)',
    decimals: 6,
    tokenContract: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F',
    tokenStandard: 'ERC-20 (Polygon PoS)',
    addressFamily: 'evm',
    minConfirmations: 32,
    requiresDualSource: false,
    explorerBaseUrl: 'https://polygonscan.com/tx/',
    xpubEnvVar: 'EVM_WATCH_ONLY_XPUB',
    xpubConfigKey: 'evmWatchXpub',
  },
  'TRON (TRC-20)': {
    network: 'TRON (TRC-20)',
    asset: 'USDT',
    name: 'USDT on TRON (TRC-20)',
    decimals: 6,
    tokenContract: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
    tokenStandard: 'TRC-20',
    addressFamily: 'tron',
    minConfirmations: 19,
    requiresDualSource: false,
    explorerBaseUrl: 'https://tronscan.org/#/transaction/',
    xpubEnvVar: 'TRON_WATCH_ONLY_XPUB',
    xpubConfigKey: 'tronWatchXpub',
  },
};

export const XPUB_ENV_VARS = {
  btc_p2wpkh: 'BTC_WATCH_ONLY_XPUB',
  zec_taddr: 'ZEC_WATCH_ONLY_XPUB',
  evm: 'EVM_WATCH_ONLY_XPUB',
  tron: 'TRON_WATCH_ONLY_XPUB',
};

export const XPUB_CONFIG_KEYS = {
  btc_p2wpkh: 'btcWatchXpub',
  zec_taddr: 'zecWatchXpub',
  evm: 'evmWatchXpub',
  tron: 'tronWatchXpub',
};

const XPUB_VERSION = new Uint8Array([0x04, 0x88, 0xb2, 0x1e]);
const ZPUB_VERSION = new Uint8Array([0x04, 0xb2, 0x47, 0x46]);
const TPUB_VERSION = new Uint8Array([0x04, 0x35, 0x87, 0xcf]);
const VPUB_VERSION = new Uint8Array([0x04, 0x5f, 0x1c, 0xf6]);
const ZEC_MAINNET_TADDR_PREFIX = new Uint8Array([0x1c, 0xb8]); // t1...
const ZEC_TESTNET_TADDR_PREFIX = new Uint8Array([0x1d, 0x25]); // tm...
const TRON_ADDRESS_PREFIX = 0x41;
const ERC20_TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

const ALLOWED_BTC_EXPLORER_HOSTS = new Set(['mempool.space', 'blockstream.info']);
const DEFAULT_EVM_RPC_MAINNET = {
  'Ethereum (ETH)': 'https://ethereum-rpc.publicnode.com',
  'Ethereum (ERC-20)': 'https://ethereum-rpc.publicnode.com',
  'Arbitrum One': 'https://arbitrum-one-rpc.publicnode.com',
  'BNB Smart Chain (BEP-20)': 'https://bsc-rpc.publicnode.com',
  'Polygon (POS)': 'https://polygon-bor-rpc.publicnode.com',
};
const DEFAULT_EVM_RPC_TESTNET = {
  'Ethereum (ETH)': 'https://ethereum-sepolia-rpc.publicnode.com',
  'Ethereum (ERC-20)': 'https://ethereum-sepolia-rpc.publicnode.com',
  'Arbitrum One': 'https://arbitrum-sepolia-rpc.publicnode.com',
  'BNB Smart Chain (BEP-20)': 'https://bsc-testnet-rpc.publicnode.com',
  'Polygon (POS)': 'https://polygon-amoy-bor-rpc.publicnode.com',
};
const EVM_RPC_ENV_VARS = {
  'Ethereum (ETH)': 'ETH_RPC_URL',
  'Ethereum (ERC-20)': 'ETH_RPC_URL',
  'Arbitrum One': 'ARB_RPC_URL',
  'BNB Smart Chain (BEP-20)': 'BSC_RPC_URL',
  'Polygon (POS)': 'POLYGON_RPC_URL',
};
const TESTNET_CONTRACT_ENV_VARS = {
  'Ethereum (ERC-20)': 'ETH_USDT_TESTNET_CONTRACT',
  'Arbitrum One': 'ARB_USDT_TESTNET_CONTRACT',
  'BNB Smart Chain (BEP-20)': 'BSC_USDT_TESTNET_CONTRACT',
  'Polygon (POS)': 'POLYGON_USDT_TESTNET_CONTRACT',
  'TRON (TRC-20)': 'TRON_USDT_TESTNET_CONTRACT',
};
const COINGECKO_IDS = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  ZEC: 'zcash',
  USDT: 'tether',
};

function bytesEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function concatBytes(a, b) {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

export function getAssetNetworkConfig(network) {
  return ASSET_NETWORK_CONFIGS[network] || null;
}

export function parseDecimalToUnits(raw, decimals) {
  if (typeof raw !== 'string') throw new Error('Amount must be a decimal string.');
  const trimmed = raw.trim();
  const re = decimals === 0 ? /^\d+$/ : new RegExp(`^\\d+(?:\\.\\d{1,${decimals}})?$`);
  if (!re.test(trimmed)) throw new Error(`Invalid decimal value for scale ${decimals}.`);
  const [whole, frac = ''] = trimmed.split('.');
  return BigInt(whole) * 10n ** BigInt(decimals) + BigInt((frac + '0'.repeat(decimals)).slice(0, decimals) || '0');
}

export function formatFixedUnits(value, decimals) {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const scale = 10n ** BigInt(decimals);
  const whole = abs / scale;
  const frac = (abs % scale).toString().padStart(decimals, '0').replace(/0+$/, '');
  const formatted = frac ? `${whole}.${frac}` : whole.toString();
  return negative ? `-${formatted}` : formatted;
}

export function computeUsdMicroFromAsset(amountUnits, assetDecimals, rateUsdMicro) {
  if (amountUnits < 0n || rateUsdMicro <= 0n) throw new Error('Invalid USD valuation input.');
  return (amountUnits * rateUsdMicro) / 10n ** BigInt(assetDecimals);
}

export function computeSpxUnitsFromAsset(amountUnits, assetDecimals, rateUsdMicro, tokenPriceUsdMicro) {
  if (amountUnits < 0n || rateUsdMicro <= 0n || tokenPriceUsdMicro <= 0n) {
    throw new Error('Invalid multi-asset quote parameters.');
  }
  return (amountUnits * rateUsdMicro * SPX_SCALE) / (10n ** BigInt(assetDecimals) * tokenPriceUsdMicro);
}

export function isPriceFeedFresh(sample, nowMs = Date.now(), maxAgeMs = MAX_PRICE_FEED_AGE_MS) {
  if (!sample || !sample.sourceHealthy || sample.rateUsdMicro <= 0n) return false;
  if (!Number.isFinite(sample.fetchedAtMs)) return false;
  if (sample.fetchedAtMs > nowMs + 30_000) return false;
  return nowMs - sample.fetchedAtMs <= maxAgeMs;
}

export function normalizeWatchOnlyXpub(raw) {
  if (typeof raw !== 'string') throw new Error('Extended public key must be a string.');
  const trimmed = raw.trim();
  if (/^(xprv|yprv|zprv|tprv|uprv|vprv)/i.test(trimmed)) {
    throw new Error('Extended private keys are strictly forbidden. Provide a watch-only xpub/zpub/tpub/vpub.');
  }
  let decoded;
  try {
    decoded = b58c.decode(trimmed);
  } catch {
    throw new Error('Invalid extended public key checksum or encoding.');
  }
  if (decoded.length !== 78) throw new Error('Invalid extended public key length.');
  const version = decoded.slice(0, 4);
  if (bytesEqual(version, XPUB_VERSION)) return { extendedKey: trimmed, hrp: 'bc', network: 'mainnet' };
  if (bytesEqual(version, ZPUB_VERSION)) {
    const rewritten = new Uint8Array(decoded);
    rewritten.set(XPUB_VERSION, 0);
    return { extendedKey: b58c.encode(rewritten), hrp: 'bc', network: 'mainnet' };
  }
  if (bytesEqual(version, TPUB_VERSION)) return { extendedKey: trimmed, hrp: 'tb', network: 'testnet' };
  if (bytesEqual(version, VPUB_VERSION)) {
    const rewritten = new Uint8Array(decoded);
    rewritten.set(TPUB_VERSION, 0);
    return { extendedKey: b58c.encode(rewritten), hrp: 'tb', network: 'testnet' };
  }
  throw new Error('Unsupported extended public key version. Use xpub, zpub, tpub, or vpub.');
}

export function resolveConfiguredXpub(network, env, treasuryCfg) {
  const cfg = getAssetNetworkConfig(network);
  if (!cfg) return null;
  const fromConfig = typeof treasuryCfg?.[cfg.xpubConfigKey] === 'string' ? treasuryCfg[cfg.xpubConfigKey].trim() : '';
  const fromEnv = typeof env?.[cfg.xpubEnvVar] === 'string' ? env[cfg.xpubEnvVar].trim() : '';
  const candidate = fromConfig || fromEnv;
  if (!candidate) return null;
  try {
    normalizeWatchOnlyXpub(candidate);
    return candidate;
  } catch {
    return null;
  }
}

export function deriveDepositAddressForNetwork(network, xpubRaw, index) {
  const cfg = getAssetNetworkConfig(network);
  if (!cfg) throw new Error(`Unsupported payment network: ${String(network)}`);
  if (!Number.isInteger(index) || index < 0 || index > 2_147_483_647) {
    throw new RangeError('Derivation index must be a non-negative non-hardened integer.');
  }
  const normalized = normalizeWatchOnlyXpub(xpubRaw);
  const hd = HDKey.fromExtendedKey(normalized.extendedKey);
  if (hd.privateKey) throw new Error('Refusing to derive from a key containing private key material.');
  const child = hd.derive(`m/0/${index}`);
  if (!child.publicKey || child.publicKey.length !== 33) {
    throw new Error('Failed to derive compressed secp256k1 public key.');
  }

  if (cfg.addressFamily === 'btc_p2wpkh') {
    const pubKeyHash = ripemd160(sha256(child.publicKey));
    const words = bech32.toWords(pubKeyHash);
    return {
      address: bech32.encode(normalized.hrp, [0, ...words]),
      derivationPath: `m/0/${index}`,
      chainMode: normalized.network,
    };
  }

  if (cfg.addressFamily === 'zec_taddr') {
    const pubKeyHash = ripemd160(sha256(child.publicKey));
    const prefix = normalized.network === 'testnet' ? ZEC_TESTNET_TADDR_PREFIX : ZEC_MAINNET_TADDR_PREFIX;
    return {
      address: b58c.encode(concatBytes(prefix, pubKeyHash)),
      derivationPath: `m/0/${index}`,
      chainMode: normalized.network,
    };
  }

  const uncompressed = secp256k1.Point.fromBytes(child.publicKey).toBytes(false);
  const hash = keccak_256(uncompressed.slice(1));
  const evmBytes = hash.slice(12);

  if (cfg.addressFamily === 'evm') {
    return {
      address: `0x${bytesToHex(evmBytes)}`,
      derivationPath: `m/0/${index}`,
      chainMode: normalized.network,
    };
  }

  const tronPayload = new Uint8Array(21);
  tronPayload[0] = TRON_ADDRESS_PREFIX;
  tronPayload.set(evmBytes, 1);
  return {
    address: b58c.encode(tronPayload),
    derivationPath: `m/0/${index}`,
    chainMode: normalized.network,
  };
}

export function verifyTokenContractForOrder(network, asset, observedContract) {
  const cfg = getAssetNetworkConfig(network);
  if (!cfg || cfg.asset !== asset) return { ok: false, reason: 'wrong_network' };
  const normalizedObserved = typeof observedContract === 'string' ? observedContract.trim() : '';
  if (cfg.tokenContract === null) {
    return normalizedObserved.length > 0 ? { ok: false, reason: 'wrong_token' } : { ok: true };
  }
  if (!normalizedObserved) return { ok: false, reason: 'wrong_token' };
  if (network === 'TRON (TRC-20)') {
    return normalizedObserved === cfg.tokenContract ? { ok: true } : { ok: false, reason: 'wrong_token' };
  }
  return normalizedObserved.toLowerCase() === cfg.tokenContract.toLowerCase()
    ? { ok: true }
    : { ok: false, reason: 'wrong_token' };
}

export function evaluateMultiAssetSettlement(input) {
  const cfg = getAssetNetworkConfig(input.network);
  if (!cfg || cfg.asset !== input.asset) {
    return {
      outcome: 'wrong_network',
      paymentStatus: 'Wrong Network',
      creditedSpxUnits: 0n,
      refundAssetUnits: input.receivedUnits > 0n ? input.receivedUnits : 0n,
      reason: 'Observed asset/network does not match the quoted order.',
    };
  }

  if (input.observedNetwork && input.observedNetwork !== input.network) {
    return {
      outcome: 'wrong_network',
      paymentStatus: 'Wrong Network',
      creditedSpxUnits: 0n,
      refundAssetUnits: input.receivedUnits > 0n ? input.receivedUnits : 0n,
      reason: `Deposit arrived on ${input.observedNetwork} instead of ${input.network}.`,
    };
  }

  if (input.tokenContract === null) {
    if (input.observedTokenContract && input.observedTokenContract.trim().length > 0) {
      return {
        outcome: 'wrong_token',
        paymentStatus: 'Wrong Token',
        creditedSpxUnits: 0n,
        refundAssetUnits: input.receivedUnits > 0n ? input.receivedUnits : 0n,
        reason: 'Unexpected token contract received on a native-coin deposit address.',
      };
    }
  } else {
    const obs = (input.observedTokenContract || '').trim();
    const expected = input.tokenContract.trim();
    const matches = input.network === 'TRON (TRC-20)' ? obs === expected : obs.toLowerCase() === expected.toLowerCase();
    if (!matches) {
      return {
        outcome: 'wrong_token',
        paymentStatus: 'Wrong Token',
        creditedSpxUnits: 0n,
        refundAssetUnits: input.receivedUnits > 0n ? input.receivedUnits : 0n,
        reason: 'Received token contract does not match the configured USDT contract.',
      };
    }
  }

  if (input.requiresDualSource && (!input.sourcesAgreed || (input.sourceCount ?? 0) < 2)) {
    return {
      outcome: input.previouslyConfirmed ? 'reorg_revoked' : 'pending_confirmations',
      paymentStatus: input.previouslyConfirmed ? 'Reorg Hold' : 'Pending Verification',
      creditedSpxUnits: 0n,
      refundAssetUnits: 0n,
      reason: input.previouslyConfirmed
        ? 'Independent Zcash verification sources disagreed after confirmation; SPX credit revoked pending review.'
        : 'Awaiting agreement from 2 independent Zcash verification sources.',
    };
  }

  const blockHashChanged = Boolean(
    input.previouslyConfirmed &&
    input.previousBlockHash &&
    input.observedBlockHash &&
    input.previousBlockHash.toLowerCase() !== input.observedBlockHash.toLowerCase(),
  );

  if (input.previouslyConfirmed && (input.confirmations < input.minConfirmations || blockHashChanged)) {
    return {
      outcome: 'reorg_revoked',
      paymentStatus: 'Reorg Hold',
      creditedSpxUnits: 0n,
      refundAssetUnits: 0n,
      reason: blockHashChanged
        ? 'Previously confirmed block hash changed due to a chain reorganization; SPX credit revoked.'
        : `Confirmations dropped below ${input.minConfirmations}; SPX credit revoked pending re-confirmation.`,
    };
  }

  if (input.receivedUnits <= 0n || input.confirmations < input.minConfirmations) {
    return {
      outcome: 'pending_confirmations',
      paymentStatus: 'Pending Verification',
      creditedSpxUnits: 0n,
      refundAssetUnits: 0n,
      reason: `Awaiting ${input.minConfirmations} confirmations (currently ${input.confirmations}).`,
    };
  }

  if (input.observedAtMs > input.quoteExpiresAtMs) {
    return {
      outcome: 'late_transfer',
      paymentStatus: 'Expired',
      creditedSpxUnits: 0n,
      refundAssetUnits: input.receivedUnits,
      reason: 'Deposit was verified after the 15-minute quote lock expired.',
    };
  }

  if (input.receivedUnits < input.expectedAmountUnits) {
    return {
      outcome: 'underpaid',
      paymentStatus: 'Refund Required',
      creditedSpxUnits: 0n,
      refundAssetUnits: input.receivedUnits,
      reason: 'Received amount is below the quoted deposit amount.',
    };
  }

  const maxAffordableSpx = input.remainingCapSpxUnits > 0n ? input.remainingCapSpxUnits : 0n;
  const excessFromOverpay = input.receivedUnits - input.expectedAmountUnits;

  if (input.reservedSpxUnits > maxAffordableSpx) {
    if (maxAffordableSpx <= 0n) {
      return {
        outcome: 'underpaid',
        paymentStatus: 'Refund Required',
        creditedSpxUnits: 0n,
        refundAssetUnits: input.receivedUnits,
        reason: 'Stage cap reached before settlement; full refund required.',
      };
    }
    const partialRequiredUnits = (maxAffordableSpx * input.tokenPriceUsdMicro * 10n ** BigInt(cfg.decimals) + (SPX_SCALE * input.rateUsdMicro - 1n)) / (SPX_SCALE * input.rateUsdMicro);
    const boundedRequired = partialRequiredUnits > input.receivedUnits ? input.receivedUnits : partialRequiredUnits;
    return {
      outcome: 'confirmed_cap_partial_fill_refund_excess',
      paymentStatus: 'Confirmed',
      creditedSpxUnits: maxAffordableSpx,
      refundAssetUnits: input.receivedUnits - boundedRequired,
      reason: 'Stage cap reached during settlement; credited remaining cap and flagged excess for refund.',
    };
  }

  if (excessFromOverpay > 0n) {
    return {
      outcome: 'confirmed_overpaid_refund_excess',
      paymentStatus: 'Confirmed',
      creditedSpxUnits: input.reservedSpxUnits,
      refundAssetUnits: excessFromOverpay,
      reason: 'Order confirmed for quoted SPX amount; excess deposit flagged for refund.',
    };
  }

  return {
    outcome: 'confirmed_exact',
    paymentStatus: 'Confirmed',
    creditedSpxUnits: input.reservedSpxUnits,
    refundAssetUnits: 0n,
    reason: 'Exact deposit verified on-chain with required confirmations.',
  };
}

function isPrivateOrLocalHostname(hostname) {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h === '0.0.0.0' || h === '::1' || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return true;
  return false;
}

export function validateHttpsEndpoint(rawUrl, label) {
  let parsed;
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

function isTestnetMode(env) {
  return env?.ICO_NETWORK_MODE === 'testnet';
}

export function resolveExpectedTokenContractForNetwork(network, canonicalContract, env) {
  if (canonicalContract === null) return null;
  if (!isTestnetMode(env)) return canonicalContract;
  const envName = TESTNET_CONTRACT_ENV_VARS[network];
  const override = envName && typeof env?.[envName] === 'string' ? env[envName].trim() : '';
  if (!override) {
    throw new Error(`TESTNET_TOKEN_CONTRACT_REQUIRED: Set ${envName} when ICO_NETWORK_MODE=testnet for ${network}.`);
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

function resolveBtcExplorerBaseUrl(env) {
  const defaultUrl = isTestnetMode(env) ? 'https://mempool.space/testnet/api' : 'https://mempool.space/api';
  const configured = typeof env?.BTC_EXPLORER_API_URL === 'string' && env.BTC_EXPLORER_API_URL.trim()
    ? env.BTC_EXPLORER_API_URL.trim()
    : defaultUrl;
  const parsed = new URL(configured);
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || !ALLOWED_BTC_EXPLORER_HOSTS.has(parsed.hostname)) {
    throw new Error('BTC_EXPLORER_API_URL must be an HTTPS URL on mempool.space or blockstream.info.');
  }
  return parsed.toString().replace(/\/$/, '');
}

function resolveEvmRpcUrl(network, env) {
  const envVar = EVM_RPC_ENV_VARS[network];
  const configured = envVar && typeof env?.[envVar] === 'string' ? env[envVar].trim() : '';
  const defaultUrl = isTestnetMode(env) ? DEFAULT_EVM_RPC_TESTNET[network] : DEFAULT_EVM_RPC_MAINNET[network];
  const chosen = configured || defaultUrl;
  if (!chosen) throw new Error(`LIVE_VERIFIER_UNAVAILABLE: No EVM RPC URL configured for ${network}.`);
  return validateHttpsEndpoint(chosen, envVar || `${network} RPC`);
}

function resolveTronApiUrl(env) {
  const defaultUrl = isTestnetMode(env) ? 'https://nile.trongrid.io' : 'https://api.trongrid.io';
  const configured = typeof env?.TRON_API_URL === 'string' && env.TRON_API_URL.trim() ? env.TRON_API_URL.trim() : defaultUrl;
  return validateHttpsEndpoint(configured, 'TRON_API_URL');
}

function parseHexBigInt(value) {
  if (typeof value !== 'string') return null;
  const clean = value.trim();
  if (!/^0x[0-9a-fA-F]+$/.test(clean)) return null;
  return BigInt(clean);
}

function parseHexSafeInt(value) {
  const big = parseHexBigInt(value);
  if (big === null || big > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(big);
}

async function evmJsonRpc(endpoint, method, params) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(8_000),
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (!res.ok) throw new Error(`EVM RPC error (${res.status}) for ${method}.`);
  const body = await res.json();
  if (body?.error) throw new Error(`EVM RPC rejected ${method}: ${body.error.message || 'unknown error'}`);
  return body?.result ?? null;
}

function tronBase58ToHex41(base58Addr) {
  const decoded = b58c.decode(base58Addr.trim());
  if (decoded.length !== 21 || decoded[0] !== TRON_ADDRESS_PREFIX) throw new Error('Invalid TRON Base58Check address.');
  return bytesToHex(decoded).toLowerCase();
}

function tronHex41ToBase58(hexAddr) {
  const clean = hexAddr.trim().toLowerCase().replace(/^0x/, '');
  const full = clean.length === 40 ? `41${clean}` : clean;
  if (!/^41[0-9a-f]{40}$/.test(full)) return null;
  const bytes = new Uint8Array(21);
  for (let i = 0; i < 21; i++) bytes[i] = parseInt(full.slice(i * 2, i * 2 + 2), 16);
  return b58c.encode(bytes);
}

function zecValueStringToZats(raw) {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) return 0n;
    const [whole, frac = ''] = raw.toFixed(8).split('.');
    return BigInt(whole) * 100_000_000n + BigInt((frac + '00000000').slice(0, 8));
  }
  const clean = String(raw ?? '').trim();
  if (/^\d+$/.test(clean)) return BigInt(clean);
  if (/^\d+\.\d{1,8}$/.test(clean)) {
    const [whole, frac] = clean.split('.');
    return BigInt(whole) * 100_000_000n + BigInt((frac + '00000000').slice(0, 8));
  }
  return 0n;
}

export async function verifyBtcDepositOnChain(params, env) {
  const cfg = ASSET_NETWORK_CONFIGS['Bitcoin (Native SegWit)'];
  const txid = String(params.txid || '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(txid)) throw new Error('Invalid Bitcoin transaction ID.');
  if (!/^(bc1|tb1)[0-9a-z]{25,87}$/i.test(String(params.expectedAddress || '').trim())) {
    throw new Error('Invalid expected Bitcoin deposit address.');
  }
  const baseUrl = resolveBtcExplorerBaseUrl(env);
  const [txRes, tipRes] = await Promise.all([
    fetch(`${baseUrl}/tx/${txid}`, { headers: { accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(8_000) }),
    fetch(`${baseUrl}/blocks/tip/height`, { headers: { accept: 'text/plain' }, redirect: 'error', signal: AbortSignal.timeout(8_000) }),
  ]);
  if (txRes.status === 404) {
    return { found: false, txid, network: cfg.network, asset: 'BTC', tokenContract: null, confirmations: 0, receivedUnits: 0n, blockHeight: null, blockHash: null, outputRefs: [], confirmed: false, sourceCount: 0, sourcesAgreed: true };
  }
  if (!txRes.ok || !tipRes.ok) throw new Error('Bitcoin explorer API temporarily unavailable.');
  const txBody = await txRes.json();
  const tipText = (await tipRes.text()).trim();
  const tipHeight = /^\d+$/.test(tipText) ? Number(tipText) : 0;
  const targetAddr = params.expectedAddress.trim().toLowerCase();
  let receivedUnits = 0n;
  const outputRefs = [];
  (txBody.vout ?? []).forEach((out, idx) => {
    if (
      typeof out.scriptpubkey_address === 'string' &&
      out.scriptpubkey_address.trim().toLowerCase() === targetAddr &&
      typeof out.value === 'number' &&
      Number.isInteger(out.value) &&
      out.value > 0
    ) {
      receivedUnits += BigInt(out.value);
      outputRefs.push({ outputRef: `vout:${idx}`, amountUnits: BigInt(out.value) });
    }
  });
  const blockHeight = txBody.status?.confirmed && typeof txBody.status.block_height === 'number' ? txBody.status.block_height : null;
  const blockHash = typeof txBody.status?.block_hash === 'string' ? txBody.status.block_hash.toLowerCase() : null;
  const confirmations = blockHeight !== null && tipHeight >= blockHeight ? tipHeight - blockHeight + 1 : 0;
  return {
    found: true,
    txid,
    network: cfg.network,
    asset: 'BTC',
    tokenContract: null,
    confirmations,
    receivedUnits,
    blockHeight,
    blockHash,
    outputRefs,
    confirmed: confirmations >= cfg.minConfirmations && receivedUnits > 0n,
    sourceCount: 1,
    sourcesAgreed: true,
  };
}

export async function verifyEvmDepositOnChain(params, env) {
  const cfg = getAssetNetworkConfig(params.network);
  const txid = String(params.txid || '').trim().toLowerCase();
  const expectedAddr = String(params.expectedAddress || '').trim().toLowerCase();
  if (!/^0x[0-9a-f]{64}$/.test(txid)) throw new Error(`Invalid transaction hash format for ${params.network}.`);
  if (!/^0x[0-9a-f]{40}$/.test(expectedAddr)) throw new Error(`Invalid expected deposit address for ${params.network}.`);
  const expectedContract = resolveExpectedTokenContractForNetwork(params.network, params.expectedTokenContract, env);
  const rpcUrl = resolveEvmRpcUrl(params.network, env);

  const [tx, receipt, tipHex] = await Promise.all([
    evmJsonRpc(rpcUrl, 'eth_getTransactionByHash', [txid]),
    evmJsonRpc(rpcUrl, 'eth_getTransactionReceipt', [txid]),
    evmJsonRpc(rpcUrl, 'eth_blockNumber', []),
  ]);

  if (!tx) {
    return { found: false, txid, network: params.network, asset: params.asset, tokenContract: null, confirmations: 0, receivedUnits: 0n, blockHeight: null, blockHash: null, outputRefs: [], confirmed: false, sourceCount: 0, sourcesAgreed: true };
  }

  const tipHeight = parseHexSafeInt(tipHex) ?? 0;
  const blockHeight = parseHexSafeInt(receipt?.blockNumber ?? tx.blockNumber);
  const blockHash = typeof (receipt?.blockHash ?? tx.blockHash) === 'string'
    ? String(receipt?.blockHash ?? tx.blockHash).toLowerCase()
    : null;
  const confirmations = blockHeight !== null && tipHeight >= blockHeight ? tipHeight - blockHeight + 1 : 0;

  if (!receipt || receipt.status !== '0x1') {
    return {
      found: true, txid, network: params.network, asset: params.asset, tokenContract: null,
      confirmations: receipt?.status === '0x0' ? 0 : confirmations,
      receivedUnits: 0n, blockHeight, blockHash, outputRefs: [], confirmed: false, sourceCount: 1, sourcesAgreed: true,
    };
  }

  if (expectedContract === null) {
    const toAddr = typeof tx.to === 'string' ? tx.to.trim().toLowerCase() : '';
    const valueUnits = toAddr === expectedAddr ? (parseHexBigInt(tx.value) ?? 0n) : 0n;
    return {
      found: true, txid, network: params.network, asset: params.asset, tokenContract: null,
      confirmations, receivedUnits: valueUnits, blockHeight, blockHash,
      outputRefs: valueUnits > 0n ? [{ outputRef: 'tx:native', amountUnits: valueUnits }] : [],
      confirmed: confirmations >= cfg.minConfirmations && valueUnits > 0n, sourceCount: 1, sourcesAgreed: true,
    };
  }

  const expectedContractLower = expectedContract.toLowerCase();
  const recipientTopicSuffix = expectedAddr.slice(2);
  let matchedUnits = 0n;
  const outputRefs = [];
  let observedWrongContract = null;
  let wrongContractUnits = 0n;

  (receipt.logs ?? []).forEach((log, idx) => {
    if (log.removed) return;
    const topics = Array.isArray(log.topics) ? log.topics : [];
    if (topics.length < 3 || topics[0]?.toLowerCase() !== ERC20_TRANSFER_TOPIC) return;
    const topicTo = typeof topics[2] === 'string' ? topics[2].trim().toLowerCase() : '';
    if (!/^0x[0-9a-f]{64}$/.test(topicTo) || !topicTo.endsWith(recipientTopicSuffix)) return;
    const logAddr = typeof log.address === 'string' ? log.address.trim().toLowerCase() : '';
    const amount = parseHexBigInt(log.data) ?? 0n;
    if (amount <= 0n) return;
    if (logAddr === expectedContractLower) {
      matchedUnits += amount;
      const logIdx = typeof log.logIndex === 'string' ? (parseHexSafeInt(log.logIndex) ?? idx) : idx;
      outputRefs.push({ outputRef: `log:${logIdx}`, amountUnits: amount });
    } else if (!observedWrongContract && /^0x[0-9a-f]{40}$/.test(logAddr)) {
      observedWrongContract = log.address.trim();
      wrongContractUnits += amount;
    }
  });

  if (matchedUnits > 0n) {
    return {
      found: true, txid, network: params.network, asset: params.asset, tokenContract: expectedContract,
      confirmations, receivedUnits: matchedUnits, blockHeight, blockHash, outputRefs,
      confirmed: confirmations >= cfg.minConfirmations, sourceCount: 1, sourcesAgreed: true,
    };
  }
  if (observedWrongContract) {
    return {
      found: true, txid, network: params.network, asset: params.asset, tokenContract: observedWrongContract,
      confirmations, receivedUnits: wrongContractUnits, blockHeight, blockHash, outputRefs: [],
      confirmed: false, sourceCount: 1, sourcesAgreed: true,
    };
  }
  return {
    found: true, txid, network: params.network, asset: params.asset, tokenContract: expectedContract,
    confirmations, receivedUnits: 0n, blockHeight, blockHash, outputRefs: [],
    confirmed: false, sourceCount: 1, sourcesAgreed: true,
  };
}

export async function verifyTronDepositOnChain(params, env) {
  const cfg = ASSET_NETWORK_CONFIGS['TRON (TRC-20)'];
  const txid = String(params.txid || '').trim().toLowerCase().replace(/^0x/, '');
  if (!/^[0-9a-f]{64}$/.test(txid)) throw new Error('Invalid TRON transaction ID.');
  const expectedContractBase58 = resolveExpectedTokenContractForNetwork('TRON (TRC-20)', params.expectedTokenContract, env);
  if (!expectedContractBase58) throw new Error('Missing expected TRON USDT contract address.');
  const expectedAddrHex20 = tronBase58ToHex41(params.expectedAddress).slice(2);
  const expectedContractHex20 = tronBase58ToHex41(expectedContractBase58).slice(2);
  const apiBase = resolveTronApiUrl(env);
  const headers = { 'content-type': 'application/json', accept: 'application/json' };
  const apiKey = typeof env?.TRON_PRO_API_KEY === 'string' ? env.TRON_PRO_API_KEY.trim() : '';
  if (apiKey) headers['TRON-PRO-API-KEY'] = apiKey;

  const [infoRes, tipRes] = await Promise.all([
    fetch(`${apiBase}/wallet/gettransactioninfobyid`, { method: 'POST', headers, redirect: 'error', signal: AbortSignal.timeout(8_000), body: JSON.stringify({ value: txid }) }),
    fetch(`${apiBase}/walletsolidity/getnowblock`, { method: 'POST', headers, redirect: 'error', signal: AbortSignal.timeout(8_000), body: '{}' }),
  ]);
  if (!infoRes.ok || !tipRes.ok) throw new Error('TRON API temporarily unavailable.');
  const info = await infoRes.json();
  const tip = await tipRes.json();
  if (!info?.id) {
    return { found: false, txid, network: cfg.network, asset: 'USDT', tokenContract: null, confirmations: 0, receivedUnits: 0n, blockHeight: null, blockHash: null, outputRefs: [], confirmed: false, sourceCount: 0, sourcesAgreed: true };
  }
  const blockHeight = typeof info.blockNumber === 'number' && Number.isInteger(info.blockNumber) ? info.blockNumber : null;
  const solidifiedHeight = typeof tip?.block_header?.raw_data?.number === 'number' && Number.isInteger(tip.block_header.raw_data.number)
    ? tip.block_header.raw_data.number
    : 0;
  const confirmations = blockHeight !== null && solidifiedHeight >= blockHeight ? solidifiedHeight - blockHeight + 1 : 0;
  if (info.receipt?.result !== 'SUCCESS') {
    return { found: true, txid, network: cfg.network, asset: 'USDT', tokenContract: null, confirmations: 0, receivedUnits: 0n, blockHeight, blockHash: null, outputRefs: [], confirmed: false, sourceCount: 1, sourcesAgreed: true };
  }

  const transferTopicNoPrefix = ERC20_TRANSFER_TOPIC.slice(2);
  let matchedUnits = 0n;
  const outputRefs = [];
  let observedWrongContract = null;
  let wrongContractUnits = 0n;

  (info.log ?? []).forEach((log, idx) => {
    const topics = Array.isArray(log.topics) ? log.topics : [];
    if (topics.length < 3) return;
    const t0 = String(topics[0] || '').trim().toLowerCase().replace(/^0x/, '');
    const t2 = String(topics[2] || '').trim().toLowerCase().replace(/^0x/, '');
    if (t0 !== transferTopicNoPrefix || !/^[0-9a-f]{64}$/.test(t2) || !t2.endsWith(expectedAddrHex20)) return;
    const rawAddr = String(log.address || '').trim().toLowerCase().replace(/^0x/, '');
    const addrHex20 = rawAddr.length === 42 && rawAddr.startsWith('41') ? rawAddr.slice(2) : rawAddr;
    const rawData = String(log.data || '').trim().toLowerCase().replace(/^0x/, '');
    if (!/^[0-9a-f]+$/.test(rawData)) return;
    const amount = BigInt(`0x${rawData}`);
    if (amount <= 0n) return;
    if (addrHex20 === expectedContractHex20) {
      matchedUnits += amount;
      outputRefs.push({ outputRef: `log:${idx}`, amountUnits: amount });
    } else if (!observedWrongContract) {
      observedWrongContract = tronHex41ToBase58(rawAddr) || rawAddr;
      wrongContractUnits += amount;
    }
  });

  if (matchedUnits > 0n) {
    return { found: true, txid, network: cfg.network, asset: 'USDT', tokenContract: expectedContractBase58, confirmations, receivedUnits: matchedUnits, blockHeight, blockHash: null, outputRefs, confirmed: confirmations >= cfg.minConfirmations, sourceCount: 1, sourcesAgreed: true };
  }
  if (observedWrongContract) {
    return { found: true, txid, network: cfg.network, asset: 'USDT', tokenContract: observedWrongContract, confirmations, receivedUnits: wrongContractUnits, blockHeight, blockHash: null, outputRefs: [], confirmed: false, sourceCount: 1, sourcesAgreed: true };
  }
  return { found: true, txid, network: cfg.network, asset: 'USDT', tokenContract: expectedContractBase58, confirmations, receivedUnits: 0n, blockHeight, blockHash: null, outputRefs: [], confirmed: false, sourceCount: 1, sourcesAgreed: true };
}

async function querySingleZecExplorer(baseUrl, txid, expectedAddress, minConfirmations) {
  const target = expectedAddress.trim();
  const isBlockbook = /\/v2\/?$/.test(baseUrl);
  const txUrl = isBlockbook ? `${baseUrl}/tx/${txid}` : `${baseUrl}/api/tx/${txid}`;
  const res = await fetch(txUrl, { headers: { accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(8_000) });
  if (res.status === 404) {
    return { found: false, txid, network: 'Zcash (Transparent)', asset: 'ZEC', tokenContract: null, confirmations: 0, receivedUnits: 0n, blockHeight: null, blockHash: null, outputRefs: [], confirmed: false, sourceCount: 0, sourcesAgreed: true };
  }
  if (!res.ok) return null;
  const data = await res.json();
  let receivedUnits = 0n;
  const outputRefs = [];
  (data.vout ?? []).forEach((out, idx) => {
    const addrs = out.addresses ?? out.scriptPubKey?.addresses ?? [];
    if (Array.isArray(addrs) && addrs.includes(target) && out.value !== undefined) {
      const value = zecValueStringToZats(out.value);
      if (value > 0n) {
        receivedUnits += value;
        outputRefs.push({ outputRef: `vout:${idx}`, amountUnits: value });
      }
    }
  });
  const confirmations = typeof data.confirmations === 'number' && Number.isInteger(data.confirmations) && data.confirmations > 0 ? data.confirmations : 0;
  const blockHeight = typeof data.blockHeight === 'number' && Number.isInteger(data.blockHeight)
    ? data.blockHeight
    : typeof data.blockheight === 'number' && Number.isInteger(data.blockheight)
      ? data.blockheight
      : null;
  const rawHash = data.blockHash ?? data.blockhash;
  const blockHash = typeof rawHash === 'string' ? rawHash.toLowerCase() : null;
  return {
    found: true, txid, network: 'Zcash (Transparent)', asset: 'ZEC', tokenContract: null,
    confirmations, receivedUnits, blockHeight, blockHash, outputRefs,
    confirmed: confirmations >= minConfirmations && receivedUnits > 0n, sourceCount: 1, sourcesAgreed: true,
  };
}

export function reconcileDualSourceZecCheck(sourceA, sourceB, minConfirmations) {
  if (!sourceA || !sourceB) return null;
  if (!sourceA.found || !sourceB.found) {
    return { ...sourceA, found: false, confirmations: 0, receivedUnits: 0n, blockHeight: null, blockHash: null, outputRefs: [], confirmed: false, sourceCount: 0, sourcesAgreed: false };
  }
  const blockHashAgreed = !sourceA.blockHash || !sourceB.blockHash || sourceA.blockHash === sourceB.blockHash;
  const agreed =
    sourceA.txid.toLowerCase() === sourceB.txid.toLowerCase() &&
    sourceA.receivedUnits === sourceB.receivedUnits &&
    blockHashAgreed;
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
    blockHash: agreed ? sourceA.blockHash : null,
    outputRefs: agreed ? sourceA.outputRefs : [],
    confirmed: agreed && confirmations >= minConfirmations && sourceA.receivedUnits > 0n,
    sourceCount: agreed ? 2 : 1,
    sourcesAgreed: agreed,
  };
}

export async function verifyZecDepositOnChain(params, env) {
  const cfg = ASSET_NETWORK_CONFIGS['Zcash (Transparent)'];
  const txid = String(params.txid || '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(txid)) throw new Error('Invalid Zcash transaction ID.');
  if (!/^(t1|t3|tm)[1-9A-HJ-NP-Za-km-z]{32,34}$/.test(String(params.expectedAddress || '').trim())) {
    throw new Error('Invalid expected transparent Zcash address.');
  }
  const rawPrimary = typeof env?.ZEC_EXPLORER_PRIMARY_URL === 'string' ? env.ZEC_EXPLORER_PRIMARY_URL.trim() : '';
  const rawSecondary = typeof env?.ZEC_EXPLORER_SECONDARY_URL === 'string' ? env.ZEC_EXPLORER_SECONDARY_URL.trim() : '';
  if (!rawPrimary || !rawSecondary) {
    throw new Error('ZEC_DUAL_SOURCE_UNCONFIGURED: Configure ZEC_EXPLORER_PRIMARY_URL and ZEC_EXPLORER_SECONDARY_URL.');
  }
  const primary = validateHttpsEndpoint(rawPrimary, 'ZEC_EXPLORER_PRIMARY_URL');
  const secondary = validateHttpsEndpoint(rawSecondary, 'ZEC_EXPLORER_SECONDARY_URL');
  if (new URL(primary).hostname === new URL(secondary).hostname) {
    throw new Error('ZEC_DUAL_SOURCE_UNCONFIGURED: Primary and secondary ZEC explorers must use independent hosts.');
  }
  const [sourceA, sourceB] = await Promise.all([
    querySingleZecExplorer(primary, txid, params.expectedAddress, cfg.minConfirmations),
    querySingleZecExplorer(secondary, txid, params.expectedAddress, cfg.minConfirmations),
  ]);
  const reconciled = reconcileDualSourceZecCheck(sourceA, sourceB, cfg.minConfirmations);
  if (!reconciled) throw new Error('Zcash dual-source verification unavailable.');
  return reconciled;
}

let customVerifierForTests = null;
let customPriceFeedForTests = null;

export function setWorkerDepositVerifierForTests(fn) {
  customVerifierForTests = fn;
}

export function setWorkerPriceFeedForTests(fn) {
  customPriceFeedForTests = fn;
}

export async function fetchAssetUsdPriceSample(asset) {
  if (customPriceFeedForTests) return customPriceFeedForTests(asset);
  try {
    if (asset === 'BTC') {
      const res = await fetch('https://mempool.space/api/v1/prices', {
        headers: { accept: 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(6_000),
      });
      if (res.ok) {
        const data = await res.json();
        const rawUsd = typeof data?.USD === 'number' && Number.isFinite(data.USD) && data.USD > 0 ? data.USD : null;
        if (rawUsd) {
          const [whole, frac = ''] = rawUsd.toFixed(6).split('.');
          const rateUsdMicro = BigInt(whole) * USD_MICRO_SCALE + BigInt((frac + '000000').slice(0, 6));
          const fetchedAtMs = typeof data.time === 'number' && Number.isFinite(data.time) ? data.time * 1000 : Date.now();
          return { asset, rateUsdMicro, fetchedAtMs, sourceHealthy: true, source: 'mempool.space' };
        }
      }
    }
    const id = COINGECKO_IDS[asset];
    if (!id) return { asset, rateUsdMicro: 0n, fetchedAtMs: Date.now(), sourceHealthy: false };
    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(id)}&vs_currencies=usd&include_last_updated_at=true`;
    const res = await fetch(url, { headers: { accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(6_000) });
    if (!res.ok) return { asset, rateUsdMicro: 0n, fetchedAtMs: Date.now(), sourceHealthy: false };
    const body = await res.json();
    const entry = body?.[id];
    const rawUsd = typeof entry?.usd === 'number' && Number.isFinite(entry.usd) && entry.usd > 0 ? entry.usd : null;
    if (!rawUsd) return { asset, rateUsdMicro: 0n, fetchedAtMs: Date.now(), sourceHealthy: false };
    const [whole, frac = ''] = rawUsd.toFixed(6).split('.');
    const rateUsdMicro = BigInt(whole) * USD_MICRO_SCALE + BigInt((frac + '000000').slice(0, 6));
    const fetchedAtMs = typeof entry?.last_updated_at === 'number' && Number.isFinite(entry.last_updated_at)
      ? entry.last_updated_at * 1000
      : Date.now();
    return { asset, rateUsdMicro, fetchedAtMs, sourceHealthy: true, source: 'coingecko' };
  } catch {
    return { asset, rateUsdMicro: 0n, fetchedAtMs: Date.now(), sourceHealthy: false };
  }
}

export async function verifyDepositOnChain(params, env) {
  if (customVerifierForTests) return customVerifierForTests(params, env);
  if (params.network === 'Bitcoin (Native SegWit)') return verifyBtcDepositOnChain(params, env);
  if (params.network === 'Zcash (Transparent)') return verifyZecDepositOnChain(params, env);
  if (params.network === 'TRON (TRC-20)') return verifyTronDepositOnChain(params, env);
  return verifyEvmDepositOnChain(params, env);
}
