/**
 * Pure BigInt fixed-point purchase calculation and settlement evaluation for
 * BTC, ETH, ZEC, and USDT across all supported networks.
 * Zero floating-point arithmetic is used anywhere in this module.
 *
 * SPX precision: 8 decimals (1 SPX = 100_000_000 spxUnits).
 * Asset precision: BTC 8, ZEC 8, ETH 18, USDT 6 (EXCEPT BSC BEP-20 USDT = 18).
 * USD precision: 6 decimals (micro-USD, 1 USD = 1_000_000 usdMicro).
 *
 * Universal formula (floor / round down):
 *   spxUnits = floor(amountUnits * rateUsdMicro * 10^8 / (10^assetDecimals * priceUsdMicro))
 */

import {
  getAssetNetworkConfig,
  verifyTokenContractForOrder,
  type IcoAssetSymbol,
  type IcoPaymentNetwork,
} from './assetConfig.js';

export const SPX_DECIMALS = 8;
export const BTC_DECIMALS = 8;
export const ZEC_DECIMALS = 8;
export const ETH_DECIMALS = 18;
export const USD_MICRO_DECIMALS = 6;

export const SATS_PER_BTC = 100_000_000n;
export const SPX_UNITS_PER_SPX = 100_000_000n;
export const USD_MICRO_SCALE = 1_000_000n;

export const QUOTE_LOCK_TTL_MS = 15 * 60_000; // 15 minutes
export const MAX_PRICE_FEED_AGE_MS = 5 * 60_000; // 5 minutes stale cutoff
export const MIN_BTC_CONFIRMATIONS = 3;

export type QuoteBatchKey = 'batch1' | 'batch2' | 'batch3';

export const BATCH_PRICE_USD_MICRO: Readonly<Record<QuoteBatchKey, bigint>> = {
  batch1: 60_000n, // $0.06
  batch2: 240_000n, // $0.24
  batch3: 528_000n, // $0.528
};

export const BATCH_CAP_SPX_UNITS: Readonly<Record<QuoteBatchKey, bigint>> = {
  batch1: 200_000_000n * SPX_UNITS_PER_SPX,
  batch2: 250_000_000n * SPX_UNITS_PER_SPX,
  batch3: 300_000_000n * SPX_UNITS_PER_SPX,
};

export interface PriceFeedSample {
  btcUsdMicro: bigint;
  fetchedAtMs: number;
  sourceHealthy: boolean;
}

export interface AssetPriceFeedSample {
  asset: IcoAssetSymbol;
  rateUsdMicro: bigint;
  fetchedAtMs: number;
  sourceHealthy: boolean;
  source?: string;
}

export interface LockedBtcQuote {
  batch: QuoteBatchKey;
  priceUsdMicro: bigint;
  btcUsdMicro: bigint;
  expectedSats: bigint;
  quotedSpxUnits: bigint;
  createdAtMs: number;
  expiresAtMs: number;
}

export interface LockedAssetQuote {
  batch: QuoteBatchKey;
  asset: IcoAssetSymbol;
  network: IcoPaymentNetwork;
  assetDecimals: number;
  tokenContract: string | null;
  priceUsdMicro: bigint;
  rateUsdMicro: bigint;
  expectedAmountUnits: bigint;
  lockedUsdMicro: bigint;
  quotedSpxUnits: bigint;
  createdAtMs: number;
  expiresAtMs: number;
}

export type SettlementOutcome =
  | { status: 'pending_confirmations'; confirmations: number; creditSpxUnits: 0n; refundSats: 0n }
  | { status: 'reorg_revoked'; confirmations: number; creditSpxUnits: 0n; refundSats: 0n }
  | { status: 'late_transfer'; lateByMs: number; creditSpxUnits: 0n; refundSats: bigint; requiresRequote: true }
  | { status: 'underpaid'; receivedSats: bigint; expectedSats: bigint; creditSpxUnits: 0n; refundSats: bigint }
  | {
      status: 'confirmed_full';
      receivedSats: bigint;
      creditSpxUnits: bigint;
      refundSats: 0n;
      overpaidSats: 0n;
    }
  | {
      status: 'confirmed_overpaid_refund_excess';
      receivedSats: bigint;
      creditSpxUnits: bigint;
      refundSats: bigint;
      overpaidSats: bigint;
    }
  | {
      status: 'confirmed_cap_partial_fill_refund_excess';
      receivedSats: bigint;
      creditSpxUnits: bigint;
      refundSats: bigint;
      excessSpxUnits: bigint;
    };

export type MultiAssetSettlementOutcome =
  | { status: 'wrong_network'; creditSpxUnits: 0n; refundUnits: bigint }
  | { status: 'wrong_token'; creditSpxUnits: 0n; refundUnits: bigint }
  | { status: 'pending_confirmations'; confirmations: number; creditSpxUnits: 0n; refundUnits: 0n; awaitingDualSource?: boolean }
  | { status: 'reorg_revoked'; confirmations: number; creditSpxUnits: 0n; refundUnits: 0n }
  | { status: 'late_transfer'; lateByMs: number; creditSpxUnits: 0n; refundUnits: bigint; requiresRequote: true }
  | { status: 'underpaid'; receivedUnits: bigint; expectedUnits: bigint; creditSpxUnits: 0n; refundUnits: bigint }
  | { status: 'confirmed_full'; receivedUnits: bigint; creditSpxUnits: bigint; refundUnits: 0n; overpaidUnits: 0n }
  | { status: 'confirmed_overpaid_refund_excess'; receivedUnits: bigint; creditSpxUnits: bigint; refundUnits: bigint; overpaidUnits: bigint }
  | { status: 'confirmed_cap_partial_fill_refund_excess'; receivedUnits: bigint; creditSpxUnits: bigint; refundUnits: bigint; excessSpxUnits: bigint };

/**
 * Pure BigInt multi-asset SPX allocation calculation:
 *   spxUnits = floor(amountUnits * rateUsdMicro * 10^8 / (10^assetDecimals * priceUsdMicro))
 */
export function computeSpxUnitsFromAsset(
  amountUnits: bigint,
  rateUsdMicro: bigint,
  assetDecimals: number,
  priceUsdMicro: bigint
): bigint {
  if (amountUnits < 0n) throw new RangeError('amountUnits must be a non-negative BigInt.');
  if (rateUsdMicro <= 0n) throw new RangeError('rateUsdMicro must be a positive BigInt.');
  if (priceUsdMicro <= 0n) throw new RangeError('priceUsdMicro must be a positive BigInt.');
  if (!Number.isInteger(assetDecimals) || assetDecimals < 0 || assetDecimals > 30) {
    throw new RangeError('assetDecimals must be an integer between 0 and 30.');
  }
  const denominator = 10n ** BigInt(assetDecimals) * priceUsdMicro;
  return (amountUnits * rateUsdMicro * SPX_UNITS_PER_SPX) / denominator;
}

/**
 * Pure BigInt USD value calculation (micro-USD, 6 decimals) using the order's locked rate:
 *   usdMicro = floor(amountUnits * rateUsdMicro / 10^assetDecimals)
 */
export function computeUsdMicroFromAsset(
  amountUnits: bigint,
  rateUsdMicro: bigint,
  assetDecimals: number
): bigint {
  if (amountUnits < 0n) throw new RangeError('amountUnits must be a non-negative BigInt.');
  if (rateUsdMicro <= 0n) throw new RangeError('rateUsdMicro must be a positive BigInt.');
  return (amountUnits * rateUsdMicro) / 10n ** BigInt(assetDecimals);
}

/**
 * Pure BigInt BTC -> SPX calculation (special case where assetDecimals === SPX_DECIMALS === 8):
 *   spxUnits = floor(sats * btcUsdMicro / priceUsdMicro)
 */
export function computeSpxUnitsFromSats(
  sats: bigint,
  btcUsdMicro: bigint,
  priceUsdMicro: bigint
): bigint {
  return computeSpxUnitsFromAsset(sats, btcUsdMicro, BTC_DECIMALS, priceUsdMicro);
}

export function formatFixedUnits(units: bigint, decimals: number): string {
  if (units < 0n) throw new RangeError('units must be non-negative.');
  const base = 10n ** BigInt(decimals);
  const whole = units / base;
  const frac = (units % base).toString().padStart(decimals, '0').replace(/0+$/, '');
  return frac ? `${whole.toString()}.${frac}` : whole.toString();
}

export function formatSpxUnits(spxUnits: bigint): string {
  return formatFixedUnits(spxUnits, SPX_DECIMALS);
}

export function formatUsdMicro(usdMicro: bigint): string {
  return formatFixedUnits(usdMicro, USD_MICRO_DECIMALS);
}

export function parseDecimalToUnits(raw: string, decimals: number): bigint | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim();
  if (!/^\d{1,24}(\.\d+)?$/.test(cleaned)) return null;
  const [whole, frac = ''] = cleaned.split('.');
  if (frac.length > decimals) return null;
  const padded = (frac + '0'.repeat(decimals)).slice(0, decimals);
  return BigInt(whole) * 10n ** BigInt(decimals) + BigInt(padded || '0');
}

export function isPriceFeedFresh(sample: PriceFeedSample | AssetPriceFeedSample, nowMs: number): boolean {
  const rate = 'rateUsdMicro' in sample ? sample.rateUsdMicro : sample.btcUsdMicro;
  if (!sample.sourceHealthy) return false;
  if (rate <= 0n) return false;
  if (sample.fetchedAtMs > nowMs + 60_000) return false;
  return nowMs - sample.fetchedAtMs <= MAX_PRICE_FEED_AGE_MS;
}

export function createLockedBtcQuote(params: {
  batch: QuoteBatchKey;
  expectedSats: bigint;
  feed: PriceFeedSample;
  nowMs?: number;
  lockTtlMs?: number;
}): LockedBtcQuote {
  const nowMs = params.nowMs ?? Date.now();
  if (!isPriceFeedFresh(params.feed, nowMs)) {
    throw new Error('PRICE_FEED_STALE');
  }
  if (params.expectedSats <= 0n) {
    throw new RangeError('expectedSats must be a positive BigInt.');
  }
  const priceUsdMicro = BATCH_PRICE_USD_MICRO[params.batch];
  const quotedSpxUnits = computeSpxUnitsFromSats(
    params.expectedSats,
    params.feed.btcUsdMicro,
    priceUsdMicro
  );
  return {
    batch: params.batch,
    priceUsdMicro,
    btcUsdMicro: params.feed.btcUsdMicro,
    expectedSats: params.expectedSats,
    quotedSpxUnits,
    createdAtMs: nowMs,
    expiresAtMs: nowMs + (params.lockTtlMs ?? QUOTE_LOCK_TTL_MS),
  };
}

export function createLockedAssetQuote(params: {
  batch: QuoteBatchKey;
  asset: IcoAssetSymbol;
  network: IcoPaymentNetwork;
  expectedAmountUnits: bigint;
  feed: AssetPriceFeedSample;
  nowMs?: number;
  lockTtlMs?: number;
}): LockedAssetQuote {
  const nowMs = params.nowMs ?? Date.now();
  const cfg = getAssetNetworkConfig(params.network);
  if (cfg.asset !== params.asset) {
    throw new Error('WRONG_NETWORK_FOR_ASSET');
  }
  if (!isPriceFeedFresh(params.feed, nowMs) || params.feed.asset !== params.asset) {
    throw new Error('PRICE_FEED_STALE');
  }
  if (params.expectedAmountUnits <= 0n) {
    throw new RangeError('expectedAmountUnits must be a positive BigInt.');
  }
  const priceUsdMicro = BATCH_PRICE_USD_MICRO[params.batch];
  const quotedSpxUnits = computeSpxUnitsFromAsset(
    params.expectedAmountUnits,
    params.feed.rateUsdMicro,
    cfg.decimals,
    priceUsdMicro
  );
  const lockedUsdMicro = computeUsdMicroFromAsset(
    params.expectedAmountUnits,
    params.feed.rateUsdMicro,
    cfg.decimals
  );
  return {
    batch: params.batch,
    asset: params.asset,
    network: params.network,
    assetDecimals: cfg.decimals,
    tokenContract: cfg.tokenContract,
    priceUsdMicro,
    rateUsdMicro: params.feed.rateUsdMicro,
    expectedAmountUnits: params.expectedAmountUnits,
    lockedUsdMicro,
    quotedSpxUnits,
    createdAtMs: nowMs,
    expiresAtMs: nowMs + (params.lockTtlMs ?? QUOTE_LOCK_TTL_MS),
  };
}

export function evaluateBtcSettlement(params: {
  quote: LockedBtcQuote;
  receivedSats: bigint;
  confirmations: number;
  txFirstSeenAtMs: number;
  remainingBatchCapSpxUnits: bigint;
  previouslyConfirmed?: boolean;
  minConfirmations?: number;
}): SettlementOutcome {
  const minConf = params.minConfirmations ?? MIN_BTC_CONFIRMATIONS;

  if (params.confirmations < minConf) {
    if (params.previouslyConfirmed) {
      return { status: 'reorg_revoked', confirmations: params.confirmations, creditSpxUnits: 0n, refundSats: 0n };
    }
    return { status: 'pending_confirmations', confirmations: params.confirmations, creditSpxUnits: 0n, refundSats: 0n };
  }

  if (params.txFirstSeenAtMs > params.quote.expiresAtMs) {
    return {
      status: 'late_transfer',
      lateByMs: params.txFirstSeenAtMs - params.quote.expiresAtMs,
      creditSpxUnits: 0n,
      refundSats: params.receivedSats,
      requiresRequote: true,
    };
  }

  if (params.receivedSats < params.quote.expectedSats) {
    return {
      status: 'underpaid',
      receivedSats: params.receivedSats,
      expectedSats: params.quote.expectedSats,
      creditSpxUnits: 0n,
      refundSats: params.receivedSats,
    };
  }

  const desiredSpxUnits = computeSpxUnitsFromSats(
    params.quote.expectedSats,
    params.quote.btcUsdMicro,
    params.quote.priceUsdMicro
  );
  const capUnits = params.remainingBatchCapSpxUnits < 0n ? 0n : params.remainingBatchCapSpxUnits;

  if (desiredSpxUnits > capUnits) {
    const requiredSatsForCap =
      capUnits === 0n
        ? 0n
        : (capUnits * params.quote.priceUsdMicro + params.quote.btcUsdMicro - 1n) /
          params.quote.btcUsdMicro;
    const cappedSats = requiredSatsForCap > params.receivedSats ? params.receivedSats : requiredSatsForCap;
    const refundSats = params.receivedSats - cappedSats;
    return {
      status: 'confirmed_cap_partial_fill_refund_excess',
      receivedSats: params.receivedSats,
      creditSpxUnits: capUnits,
      refundSats,
      excessSpxUnits: desiredSpxUnits - capUnits,
    };
  }

  if (params.receivedSats > params.quote.expectedSats) {
    const overpaidSats = params.receivedSats - params.quote.expectedSats;
    return {
      status: 'confirmed_overpaid_refund_excess',
      receivedSats: params.receivedSats,
      creditSpxUnits: desiredSpxUnits,
      refundSats: overpaidSats,
      overpaidSats,
    };
  }

  return {
    status: 'confirmed_full',
    receivedSats: params.receivedSats,
    creditSpxUnits: desiredSpxUnits,
    refundSats: 0n,
    overpaidSats: 0n,
  };
}

export function evaluateMultiAssetSettlement(params: {
  quote: LockedAssetQuote;
  observedNetwork: IcoPaymentNetwork;
  observedAsset: IcoAssetSymbol;
  observedTokenContract?: string | null;
  receivedUnits: bigint;
  confirmations: number;
  txFirstSeenAtMs: number;
  remainingBatchCapSpxUnits: bigint;
  previouslyConfirmed?: boolean;
  sourcesAgreed?: boolean;
  sourceCount?: number;
}): MultiAssetSettlementOutcome {
  const cfg = getAssetNetworkConfig(params.quote.network);

  if (params.observedNetwork !== params.quote.network) {
    return { status: 'wrong_network', creditSpxUnits: 0n, refundUnits: params.receivedUnits };
  }

  const contractCheck = verifyTokenContractForOrder(
    params.observedNetwork,
    params.observedAsset,
    params.observedTokenContract
  );
  if (!contractCheck.ok || params.observedAsset !== params.quote.asset) {
    return {
      status: contractCheck.reason === 'wrong_network' ? 'wrong_network' : 'wrong_token',
      creditSpxUnits: 0n,
      refundUnits: params.receivedUnits,
    };
  }

  // ZEC requires two independent confirming sources (or own node returning sourceCount >= 2 / sourcesAgreed: true).
  if (cfg.requiresDualSource && (!params.sourcesAgreed || (params.sourceCount ?? 0) < 2)) {
    if (params.previouslyConfirmed) {
      return { status: 'reorg_revoked', confirmations: params.confirmations, creditSpxUnits: 0n, refundUnits: 0n };
    }
    return {
      status: 'pending_confirmations',
      confirmations: params.confirmations,
      creditSpxUnits: 0n,
      refundUnits: 0n,
      awaitingDualSource: true,
    };
  }

  if (params.confirmations < cfg.minConfirmations) {
    if (params.previouslyConfirmed) {
      return { status: 'reorg_revoked', confirmations: params.confirmations, creditSpxUnits: 0n, refundUnits: 0n };
    }
    return { status: 'pending_confirmations', confirmations: params.confirmations, creditSpxUnits: 0n, refundUnits: 0n };
  }

  if (params.txFirstSeenAtMs > params.quote.expiresAtMs) {
    return {
      status: 'late_transfer',
      lateByMs: params.txFirstSeenAtMs - params.quote.expiresAtMs,
      creditSpxUnits: 0n,
      refundUnits: params.receivedUnits,
      requiresRequote: true,
    };
  }

  if (params.receivedUnits < params.quote.expectedAmountUnits) {
    return {
      status: 'underpaid',
      receivedUnits: params.receivedUnits,
      expectedUnits: params.quote.expectedAmountUnits,
      creditSpxUnits: 0n,
      refundUnits: params.receivedUnits,
    };
  }

  const desiredSpxUnits = computeSpxUnitsFromAsset(
    params.quote.expectedAmountUnits,
    params.quote.rateUsdMicro,
    params.quote.assetDecimals,
    params.quote.priceUsdMicro
  );
  const capUnits = params.remainingBatchCapSpxUnits < 0n ? 0n : params.remainingBatchCapSpxUnits;

  if (desiredSpxUnits > capUnits) {
    const scale = 10n ** BigInt(params.quote.assetDecimals);
    const numerator = capUnits * scale * params.quote.priceUsdMicro;
    const denominator = params.quote.rateUsdMicro * SPX_UNITS_PER_SPX;
    const requiredUnitsForCap =
      capUnits === 0n ? 0n : (numerator + denominator - 1n) / denominator;
    const cappedUnits = requiredUnitsForCap > params.receivedUnits ? params.receivedUnits : requiredUnitsForCap;
    const refundUnits = params.receivedUnits - cappedUnits;
    return {
      status: 'confirmed_cap_partial_fill_refund_excess',
      receivedUnits: params.receivedUnits,
      creditSpxUnits: capUnits,
      refundUnits,
      excessSpxUnits: desiredSpxUnits - capUnits,
    };
  }

  if (params.receivedUnits > params.quote.expectedAmountUnits) {
    const overpaidUnits = params.receivedUnits - params.quote.expectedAmountUnits;
    return {
      status: 'confirmed_overpaid_refund_excess',
      receivedUnits: params.receivedUnits,
      creditSpxUnits: desiredSpxUnits,
      refundUnits: overpaidUnits,
      overpaidUnits,
    };
  }

  return {
    status: 'confirmed_full',
    receivedUnits: params.receivedUnits,
    creditSpxUnits: desiredSpxUnits,
    refundUnits: 0n,
    overpaidUnits: 0n,
  };
}
