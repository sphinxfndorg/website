import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ipKeyGenerator, rateLimit as expressRateLimit } from 'express-rate-limit';
import {
  requireAuth,
  requireHardenedSession,
  requireOwner,
  requireTreasuryApprover,
} from '../auth/hardenedAuthRoutes.js';
import {
  checkRateLimit,
  getAuthUser,
  recordFailedAttempt,
  saveAuthUser,
  unwrapTotpSecret,
} from '../auth/hardenedAuthStore.js';
import { verifyTotpCode } from '../auth/totp.js';
import {
  deriveBtcDepositAddress,
  fetchBtcUsdPriceSample,
  getActiveBtcVerifier,
  isValidBtcTxid,
  normalizeWatchOnlyXpub,
} from './btcWatcher.js';
import {
  ASSET_NETWORK_CONFIGS,
  ALLOWED_ASSETS,
  ZEC_ADDRESS_GAP_LIMIT,
  getAssetNetworkConfig,
  isAssetValidForNetwork,
  type IcoAssetSymbol,
} from './assetConfig.js';
import {
  deriveDepositAddressForNetwork,
  fetchAssetUsdPriceSample,
  verifyDepositOnChain,
} from './depositWatcher.js';
import {
  BATCH_PRICE_USD_MICRO,
  SPX_UNITS_PER_SPX,
  createLockedAssetQuote,
  createLockedBtcQuote,
  evaluateBtcSettlement,
  evaluateMultiAssetSettlement,
  formatFixedUnits,
  formatSpxUnits,
  formatUsdMicro,
  parseDecimalToUnits,
  type LockedBtcQuote,
  type QuoteBatchKey,
} from './quoteMath.js';
import {
  ALLOWED_PAYMENT_NETWORKS,
  ALLOWED_SELLER_POOL_IDS,
  SELLER_POOL_CATALOG,
  TREASURY_TIMELOCK_MS,
  UNIT_SCALE,
  appendAudit,
  canAcceptMoreOrders,
  canonicalizeMainnetTxHash,
  canonicalizeTxHash,
  computeBatchMetrics,
  computeBatchSellerMetrics,
  computeGenesisSellerSummary,
  computeKeyBindingFingerprint,
  computeSpxAllocationScaled,
  escapeCsvCell,
  formatDecimalScaled,
  getBatchScheduleState,
  getBindingForUser,
  getDisplayOrderStatus,
  getIcoState,
  isValidIsoDate,
  isValidMainnetTxHash,
  isValidPaymentNetwork,
  isValidSellerPoolId,
  isValidTxHashForNetwork,
  isValidWalletForNetwork,
  normalizePublicKeyHex,
  normalizeSpifAddress,
  parseDecimalScaled,
  persistIcoState,
  serializeBatchWithMetrics,
  uidToHash,
  withIcoLock,
  type IcoBatchId,
  type IcoBatchSellerAllocation,
  type IcoBatchStatus,
  type IcoOrder,
  type IcoPaymentNetwork,
  type IcoSellerPoolId,
  type IcoTreasuryProposal,
} from './icoStore.js';

const ALLOWED_BATCH_IDS = new Set<IcoBatchId>(['angel', 'private', 'public']);
const ALLOWED_BATCH_STATUSES = new Set<IcoBatchStatus>(['Draft', 'Upcoming', 'Open', 'Paused', 'Closed']);

const BATCH_ID_TO_QUOTE_KEY: Record<IcoBatchId, QuoteBatchKey> = {
  angel: 'batch1',
  private: 'batch2',
  public: 'batch3',
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLen);
}

function rateLimitIco(action: string, maxPerMin: number) {
  return expressRateLimit({
    windowMs: 60_000,
    limit: maxPerMin,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `ico:${action}:${req.user?.uid || 'anon'}:${ipKeyGenerator(req.ip || req.socket.remoteAddress || 'unknown')}`,
    message: { error: 'Too many requests. Please wait a moment and try again.' },
  });
}

function mapOrderForInvestor(order: IcoOrder) {
  return {
    id: order.id,
    batchId: order.batchId,
    batchName: order.batchName,
    network: order.network,
    paymentAsset: order.paymentAsset || (order.network === 'Bitcoin (Native SegWit)' ? 'BTC' : 'USDT'),
    assetDecimals: order.assetDecimals ?? null,
    tokenContractSnapshot: order.tokenContractSnapshot ?? null,
    expectedAmountUnits: order.expectedAmountUnits || null,
    receivedAmountUnits: order.receivedAmountUnits || null,
    rateUsdMicroSnapshot: order.rateUsdMicroSnapshot || null,
    lockedUsdValue: order.lockedUsdValue || order.amountUsdt || null,
    confirmations: order.confirmations ?? order.btcConfirmations ?? null,
    derivationPath: order.derivationPath || order.btcDerivationPath || null,
    sourceCount: order.sourceCount ?? null,
    sourcesAgreed: order.sourcesAgreed ?? null,
    refundUnits: order.refundUnits || null,
    senderWallet: order.senderWallet,
    treasuryWallet: order.treasuryWallet,
    txHash: order.txHash,
    amountUsdt: order.amountUsdt,
    priceUsdtSnapshot: order.priceUsdtSnapshot,
    spxAllocation: order.spxAllocation,
    btcExpectedSats: order.btcExpectedSats || null,
    btcReceivedSats: order.btcReceivedSats || null,
    btcUsdMicroSnapshot: order.btcUsdMicroSnapshot || null,
    btcConfirmations: order.btcConfirmations ?? null,
    btcDerivationPath: order.btcDerivationPath || null,
    quoteExpiresAt: order.quoteExpiresAt || null,
    settlementFlag: order.settlementFlag || 'none',
    refundSats: order.refundSats || null,
    spifAddressSnapshot: order.spifAddressSnapshot,
    bindingFingerprintSnapshot: order.bindingFingerprintSnapshot,
    displayStatus: getDisplayOrderStatus(order),
    paymentStatus: order.paymentStatus,
    claimStatus: order.claimStatus,
    claimRequestedAt: order.claimRequestedAt || null,
    claimTxHash: order.claimTxHash || null,
    distributedAt: order.distributedAt || null,
    rejectionReason: order.rejectionReason || null,
    submittedAt: order.submittedAt,
  };
}

function syncOrderClaimEligibility(): void {
  const state = getIcoState();
  for (const order of state.orders) {
    if (order.paymentStatus !== 'Verified') continue;
    if (order.claimStatus === 'Claim Requested' || order.claimStatus === 'Distributed') continue;
    order.claimStatus =
      state.mainnet.mainnetLaunched && state.mainnet.claimEnabled
        ? 'Eligible'
        : 'Locked (Pre-Mainnet)';
  }
}

const ASSET_DISPLAY_NAMES: Record<string, string> = {
  ZEC: 'Zcash',
  BTC: 'Bitcoin',
  ETH: 'Ethereum',
  USDT: 'Tether USD',
};

function pctScaled(numerator: bigint, denominator: bigint): number {
  if (denominator <= 0n || numerator <= 0n) return 0;
  const basis = Number((numerator * 10000n) / denominator) / 100;
  return basis > 100 ? 100 : basis;
}

export function buildPublicTreasurySnapshot() {
  const state = getIcoState();
  const networkBuckets = new Map<
    string,
    { verifiedAmount: bigint; pendingAmount: bigint; verifiedUsd: bigint; pendingUsd: bigint; orderCount: number; pendingOrderCount: number; decimals: number }
  >();
  for (const net of ALLOWED_PAYMENT_NETWORKS) {
    networkBuckets.set(net, {
      verifiedAmount: 0n,
      pendingAmount: 0n,
      verifiedUsd: 0n,
      pendingUsd: 0n,
      orderCount: 0,
      pendingOrderCount: 0,
      decimals: ASSET_NETWORK_CONFIGS[net].decimals,
    });
  }

  let totalVerifiedUsdScaled = 0n;
  let totalPendingUsdScaled = 0n;
  let totalVerifiedSpxScaled = 0n;
  let totalPendingSpxScaled = 0n;
  let totalSaleCapSpxScaled = 0n;
  let totalVerifiedOrderCount = 0;
  let totalPendingOrderCount = 0;

  for (const order of state.orders) {
    const netCfg = ASSET_NETWORK_CONFIGS[order.network];
    // Always value each order using its locked USD value (rate locked at quote time).
    const usdScaled = parseDecimalScaled(order.lockedUsdValue || order.amountUsdt) ?? 0n;
    const spxScaled = parseDecimalScaled(order.spxAllocation) ?? 0n;
    const nativeUnits = order.receivedAmountUnits
      ? BigInt(order.receivedAmountUnits)
      : order.expectedAmountUnits
        ? BigInt(order.expectedAmountUnits)
        : (parseDecimalToUnits(order.amountUsdt || '0', netCfg?.decimals ?? 8) ?? 0n);

    const bucket = networkBuckets.get(order.network) ?? {
      verifiedAmount: 0n,
      pendingAmount: 0n,
      verifiedUsd: 0n,
      pendingUsd: 0n,
      orderCount: 0,
      pendingOrderCount: 0,
      decimals: netCfg?.decimals ?? 8,
    };
    if (order.paymentStatus === 'Verified') {
      totalVerifiedUsdScaled += usdScaled;
      totalVerifiedSpxScaled += spxScaled;
      totalVerifiedOrderCount += 1;
      bucket.verifiedAmount += nativeUnits;
      bucket.verifiedUsd += usdScaled;
      bucket.orderCount += 1;
    } else if (order.paymentStatus === 'Pending Verification') {
      totalPendingUsdScaled += usdScaled;
      totalPendingSpxScaled += spxScaled;
      totalPendingOrderCount += 1;
      bucket.pendingAmount += nativeUnits;
      bucket.pendingUsd += usdScaled;
      bucket.pendingOrderCount += 1;
    }
    networkBuckets.set(order.network, bucket);
  }

  const stages = state.batches.map((batch) => {
    const m = computeBatchMetrics(batch.id);
    totalSaleCapSpxScaled += m.capSpxScaled;
    const effectiveStatus: IcoBatchStatus =
      m.capSpxScaled > 0n && m.verifiedSpxScaled >= m.capSpxScaled ? 'Sold Out' : batch.status;
    return {
      id: batch.id,
      name: batch.name,
      shortName: batch.shortName,
      status: effectiveStatus,
      enabled: batch.enabled,
      priceUsdt: batch.priceUsdt,
      capSpx: batch.capSpx,
      verifiedSpx: formatDecimalScaled(m.verifiedSpxScaled),
      pendingSpx: formatDecimalScaled(m.pendingSpxScaled),
      remainingSpx: formatDecimalScaled(m.remainingSpxScaled),
      raisedUsdt: formatDecimalScaled(m.raisedUsdtScaled),
      raisedUsdValue: formatDecimalScaled(m.raisedUsdtScaled),
      pendingUsdt: formatDecimalScaled(m.pendingUsdtScaled),
      pendingUsdValue: formatDecimalScaled(m.pendingUsdtScaled),
      percentOfStageSold: pctScaled(m.verifiedSpxScaled, m.capSpxScaled),
      percentOfStageFilled: pctScaled(m.verifiedSpxScaled + m.pendingSpxScaled, m.capSpxScaled),
      percentOfTotalSale: 0, // populated below once totalSaleCapSpxScaled is known
      verifiedOrderCount: m.verifiedOrderCount,
      pendingOrderCount: m.pendingOrderCount,
      sellers: computeBatchSellerMetrics(batch),
      startDate: batch.startDate || '',
      endDate: batch.endDate || '',
      _verifiedSpxScaled: m.verifiedSpxScaled,
    };
  });

  const finalizedStages = stages.map(({ _verifiedSpxScaled, ...rest }) => ({
    ...rest,
    percentOfTotalSale: pctScaled(_verifiedSpxScaled, totalSaleCapSpxScaled),
  }));

  const assets = ALLOWED_ASSETS.map((symbol) => {
    const symbolNetworks = ALLOWED_PAYMENT_NETWORKS.filter(
      (net) => ASSET_NETWORK_CONFIGS[net].asset === symbol
    );
    let assetVerifiedUsd = 0n;
    let assetPendingUsd = 0n;
    let assetOrderCount = 0;
    let assetPendingOrderCount = 0;
    let assetVerifiedScaled8 = 0n;
    let assetPendingScaled8 = 0n;

    const networks = symbolNetworks.map((network) => {
      const cfg = ASSET_NETWORK_CONFIGS[network];
      const b = networkBuckets.get(network)!;
      const configured = Boolean(
        state.treasury[network]?.address?.trim() ||
          (cfg.addressFamily === 'btc_p2wpkh' && (process.env.BTC_WATCH_ONLY_XPUB || state.btcWatchXpub)) ||
          (cfg.addressFamily === 'zec_taddr' && (process.env.ZEC_WATCH_ONLY_XPUB || state.zecWatchXpub)) ||
          (cfg.addressFamily === 'evm' && (process.env.EVM_WATCH_ONLY_XPUB || state.evmWatchXpub)) ||
          (cfg.addressFamily === 'tron' && (process.env.TRON_WATCH_ONLY_XPUB || state.tronWatchXpub))
      );
      assetVerifiedUsd += b.verifiedUsd;
      assetPendingUsd += b.pendingUsd;
      assetOrderCount += b.orderCount;
      assetPendingOrderCount += b.pendingOrderCount;
      const scaleDiff = BigInt(cfg.decimals);
      assetVerifiedScaled8 += (b.verifiedAmount * UNIT_SCALE) / 10n ** scaleDiff;
      assetPendingScaled8 += (b.pendingAmount * UNIT_SCALE) / 10n ** scaleDiff;

      return {
        network,
        asset: cfg.asset,
        decimals: cfg.decimals,
        tokenContract: cfg.tokenContract,
        tokenStandard: cfg.tokenStandard,
        confirmationsRequired: cfg.minConfirmations,
        reorgRule: cfg.reorgRule,
        requiresDualSource: cfg.requiresDualSource,
        publicVisibilityNotice: cfg.publicVisibilityNotice || null,
        amount: formatFixedUnits(b.verifiedAmount, cfg.decimals),
        pendingAmount: formatFixedUnits(b.pendingAmount, cfg.decimals),
        usdValue: formatDecimalScaled(b.verifiedUsd),
        pendingUsdValue: formatDecimalScaled(b.pendingUsd),
        orderCount: b.orderCount,
        pendingOrderCount: b.pendingOrderCount,
        configured,
        availabilityLabel: configured ? 'Available' : 'Not yet available',
      };
    });

    const assetConfigured = networks.some((n) => n.configured);
    return {
      symbol,
      name: ASSET_DISPLAY_NAMES[symbol] || symbol,
      amount: formatDecimalScaled(assetVerifiedScaled8),
      pendingAmount: formatDecimalScaled(assetPendingScaled8),
      usdValue: formatDecimalScaled(assetVerifiedUsd),
      pendingUsdValue: formatDecimalScaled(assetPendingUsd),
      percentOfTreasury: pctScaled(assetVerifiedUsd, totalVerifiedUsdScaled),
      orderCount: assetOrderCount,
      pendingOrderCount: assetPendingOrderCount,
      isTrackedDefault: true,
      configured: assetConfigured,
      availabilityLabel: assetConfigured ? 'Available' : 'Not yet available',
      networks,
    };
  });

  return {
    updatedAt: new Date().toISOString(),
    totals: {
      verifiedUsdEquivalent: formatDecimalScaled(totalVerifiedUsdScaled),
      pendingUsdEquivalent: formatDecimalScaled(totalPendingUsdScaled),
      verifiedSpxSold: formatDecimalScaled(totalVerifiedSpxScaled),
      pendingSpxReserved: formatDecimalScaled(totalPendingSpxScaled),
      totalSaleCapSpx: formatDecimalScaled(totalSaleCapSpxScaled),
      percentTotalSaleSold: pctScaled(totalVerifiedSpxScaled, totalSaleCapSpxScaled),
      verifiedOrderCount: totalVerifiedOrderCount,
      pendingOrderCount: totalPendingOrderCount,
    },
    assets,
    stages: finalizedStages,
    sellerPoolSummary: computeGenesisSellerSummary(),
  };
}

export function handlePublicTreasuryRequest(req: Request, res: Response): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(`ico:pub-treasury:${ip}`, 60, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.json(buildPublicTreasurySnapshot());
}

export function createIcoRouter() {
  const router = express.Router();

  router.use(expressRateLimit({
    windowMs: 60_000,
    limit: 120,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `ico:global:${req.user?.uid || 'anon'}:${ipKeyGenerator(req.ip || req.socket.remoteAddress || 'unknown')}`,
    message: { error: 'Too many requests. Please wait a moment and try again.' },
  }));

  // Reject non-object JSON bodies on mutation requests
  router.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.body !== undefined && !isPlainObject(req.body)) {
      res.status(400).json({ error: 'Request body must be a JSON object.' });
      return;
    }
    next();
  });

  // ── Public Read-Only Overview of the 3 Pre-Mainnet Batches (no PII) ──
  router.get('/public/overview', rateLimitIco('pub', 60), (_req, res) => {
    const state = getIcoState();
    res.json({
      batches: state.batches.map(serializeBatchWithMetrics),
      mainnet: {
        mainnetLaunched: state.mainnet.mainnetLaunched,
        claimEnabled: state.mainnet.claimEnabled,
        networkLabel: state.mainnet.networkLabel,
        announcement: state.mainnet.announcement,
        launchedAt: state.mainnet.launchedAt,
      },
      networks: ALLOWED_PAYMENT_NETWORKS,
    });
  });

  // ── Public Read-Only Real-Time Treasury Balance & Stage Sales (no PII) ──
  router.get('/public/treasury', handlePublicTreasuryRequest);

  // All routes below require Firebase Auth + Hardened MFA Session
  router.use(requireAuth, requireHardenedSession);

  // ── Investor Dashboard State ──
  router.get('/investor/overview', rateLimitIco('inv-get', 60), (req, res) => {
    const user = req.user!;
    const state = getIcoState();
    syncOrderClaimEligibility();

    const binding = getBindingForUser(user.uid);
    const myOrders = state.orders
      .filter((o) => o.uid === user.uid)
      .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1));

    let verifiedSpxScaled = 0n;
    let pendingSpxScaled = 0n;
    let claimableSpxScaled = 0n;
    let claimRequestedSpxScaled = 0n;
    let distributedSpxScaled = 0n;

    for (const o of myOrders) {
      const spx = parseDecimalScaled(o.spxAllocation) ?? 0n;
      if (o.paymentStatus === 'Verified') {
        verifiedSpxScaled += spx;
        if (o.claimStatus === 'Eligible') claimableSpxScaled += spx;
        if (o.claimStatus === 'Claim Requested') claimRequestedSpxScaled += spx;
        if (o.claimStatus === 'Distributed') distributedSpxScaled += spx;
      } else if (o.paymentStatus === 'Pending Verification') {
        pendingSpxScaled += spx;
      }
    }

    const treasuryWithAvailability = Object.fromEntries(
      ALLOWED_PAYMENT_NETWORKS.map((net) => {
        const cfg = ASSET_NETWORK_CONFIGS[net];
        const entry = state.treasury[net];
        const configured = Boolean(
          entry?.address?.trim() ||
            (cfg.addressFamily === 'btc_p2wpkh' && (process.env.BTC_WATCH_ONLY_XPUB || state.btcWatchXpub)) ||
            (cfg.addressFamily === 'zec_taddr' && (process.env.ZEC_WATCH_ONLY_XPUB || state.zecWatchXpub)) ||
            (cfg.addressFamily === 'evm' && (process.env.EVM_WATCH_ONLY_XPUB || state.evmWatchXpub)) ||
            (cfg.addressFamily === 'tron' && (process.env.TRON_WATCH_ONLY_XPUB || state.tronWatchXpub))
        );
        return [
          net,
          {
            ...entry,
            configured,
            availabilityLabel: configured ? 'Available' : 'Not yet available',
          },
        ];
      })
    );

    res.json({
      batches: state.batches.map(serializeBatchWithMetrics),
      treasury: treasuryWithAvailability,
      mainnet: state.mainnet,
      keyBinding: binding
        ? {
            spifAddress: binding.spifAddress,
            publicKeyHex: binding.publicKeyHex,
            bindingFingerprint: binding.bindingFingerprint,
            boundAt: binding.boundAt,
            updatedAt: binding.updatedAt,
            locked: binding.locked,
          }
        : null,
      orders: myOrders.map(mapOrderForInvestor),
      summary: {
        verifiedSpx: formatDecimalScaled(verifiedSpxScaled),
        pendingSpx: formatDecimalScaled(pendingSpxScaled),
        claimableSpx: formatDecimalScaled(claimableSpxScaled),
        claimRequestedSpx: formatDecimalScaled(claimRequestedSpxScaled),
        distributedSpx: formatDecimalScaled(distributedSpxScaled),
      },
    });
  });

  // ── Investor: Bind Public Key & SPIF Address (Fresh TOTP Required) ──
  // Note: SPHINCS+ proof-of-possession signature verification is Planned, not live.
  router.post('/investor/bind-key', rateLimitIco('bind-key', 10), async (req, res) => {
    const user = req.user!;
    const spifAddress = normalizeSpifAddress(String(req.body?.spifAddress ?? ''));
    const publicKeyHex = normalizePublicKeyHex(String(req.body?.publicKeyHex ?? ''));
    const totpCode = typeof req.body?.totpCode === 'string' ? req.body.totpCode.trim() : '';

    if (!spifAddress) {
      res.status(400).json({
        error: 'Enter a valid SPIF address (SPIF prefix followed by 64 hexadecimal characters).',
      });
      return;
    }
    if (!publicKeyHex) {
      res.status(400).json({
        error: 'Enter a valid hexadecimal public key (64 to 4,096 hex chars, even length).',
      });
      return;
    }

    const authRecord = getAuthUser(user.uid);
    if (!authRecord?.enrolled) {
      res.status(403).json({ error: 'Account security setup must be completed before binding a claim wallet.' });
      return;
    }
    if (authRecord.lockedUntilMs > Date.now()) {
      const waitSec = Math.ceil((authRecord.lockedUntilMs - Date.now()) / 1000);
      res.status(429).json({ error: `Account temporarily locked. Try again in ${waitSec}s.` });
      return;
    }
    const secret = unwrapTotpSecret(authRecord.totpSecretWrapped);
    const totpCheck = verifyTotpCode(secret, totpCode, authRecord.lastUsedTotpStep);
    if (!totpCheck.valid) {
      recordFailedAttempt(authRecord);
      res.status(401).json({
        code: 'FRESH_TOTP_REQUIRED',
        error: totpCheck.replayed
          ? 'That authenticator code was already used. Wait for the next code.'
          : 'A fresh 6-digit authenticator code is required to bind or change your claim wallet.',
      });
      return;
    }
    authRecord.lastUsedTotpStep = totpCheck.step;
    saveAuthUser(authRecord);

    await withIcoLock(() => {
      const state = getIcoState();
      const existing = getBindingForUser(user.uid);
      if (existing?.locked) {
        res.status(409).json({
          error:
            'Your public key binding is locked because it is tied to an active ICO allocation. Contact the Owner to request a reset.',
        });
        return;
      }

      // Enforce global uniqueness so no two investors can collide or hijack a receiving key.
      const collision = state.keyBindings.find(
        (b) =>
          b.uid !== user.uid &&
          (b.spifAddress === spifAddress || b.publicKeyHex === publicKeyHex)
      );
      if (collision) {
        res.status(409).json({
          error: 'That SPIF address or public key is already bound to another investor account.',
        });
        return;
      }

      const now = new Date().toISOString();
      const fingerprint = computeKeyBindingFingerprint(spifAddress, publicKeyHex);
      if (existing) {
        existing.spifAddress = spifAddress;
        existing.publicKeyHex = publicKeyHex;
        existing.bindingFingerprint = fingerprint;
        existing.updatedAt = now;
        existing.email = user.email;
        existing.displayName = cleanText(user.name, 80) || user.email.split('@')[0];
      } else {
        state.keyBindings.push({
          uid: user.uid,
          uidHash: uidToHash(user.uid),
          email: user.email,
          displayName: cleanText(user.name, 80) || user.email.split('@')[0],
          spifAddress,
          publicKeyHex,
          bindingFingerprint: fingerprint,
          boundAt: now,
          updatedAt: now,
          locked: false,
        });
      }

      appendAudit(
        user.email,
        user.isOwner ? 'owner' : 'investor',
        'KEY_BOUND',
        uidToHash(user.uid),
        `Bound SPIF ${spifAddress.slice(0, 14)}… (FP: ${fingerprint})`
      );
      persistIcoState();

      res.json({
        sphincsProofStatus: 'planned_not_live',
        keyBinding: {
          spifAddress,
          publicKeyHex,
          bindingFingerprint: fingerprint,
          boundAt: existing ? existing.boundAt : now,
          updatedAt: now,
          locked: false,
        },
      });
    });
  });

  // ── Investor: Create 15-Minute Locked BTC Quote with Unique Watch-Only Deposit Address ──
  router.post('/investor/btc-quote', rateLimitIco('btc-quote', 10), async (req, res) => {
    const user = req.user!;
    const batchIdRaw = String(req.body?.batchId ?? '').trim() as IcoBatchId;
    const expectedSatsRaw = String(req.body?.expectedSats ?? '').trim();

    if (!ALLOWED_BATCH_IDS.has(batchIdRaw)) {
      res.status(400).json({ error: 'Invalid sale batch selected.' });
      return;
    }
    if (!/^\d{1,16}$/.test(expectedSatsRaw)) {
      res.status(400).json({ error: 'Enter a valid positive BTC amount in satoshis.' });
      return;
    }
    const expectedSats = BigInt(expectedSatsRaw);
    if (expectedSats <= 0n) {
      res.status(400).json({ error: 'BTC amount must be greater than zero.' });
      return;
    }

    const feed = await fetchBtcUsdPriceSample();

    await withIcoLock(() => {
      const state = getIcoState();
      if (!canAcceptMoreOrders()) {
        res.status(503).json({ error: 'Order ledger has reached its current capacity.' });
        return;
      }
      const binding = getBindingForUser(user.uid);
      if (!binding) {
        res.status(400).json({ error: 'Bind your SPIF address and public key before creating a BTC quote.' });
        return;
      }
      const batch = state.batches.find((b) => b.id === batchIdRaw);
      if (!batch || !batch.enabled || batch.status !== 'Open') {
        res.status(400).json({ error: 'Selected sale batch is not currently open for purchases.' });
        return;
      }
      {
        const btcCapScaled = parseDecimalScaled(batch.capSpx) ?? 0n;
        const btcSellerSum = batch.sellerSources.reduce(
          (sum, s) => sum + (parseDecimalScaled(s.allocationSpx) ?? 0n),
          0n
        );
        if (batch.sellerSources.length === 0 || btcSellerSum <= 0n || btcSellerSum !== btcCapScaled) {
          res.status(409).json({
            code: 'SELLER_POOLS_REQUIRED',
            error: 'This batch cannot accept quotes while its seller pool breakdown is blank or does not match the batch cap.',
          });
          return;
        }
      }
      const scheduleState = getBatchScheduleState(batch);
      if (scheduleState === 'not_started' || scheduleState === 'ended') {
        res.status(400).json({ error: `${batch.name} is outside its active schedule window.` });
        return;
      }

      const watchXpub = (process.env.BTC_WATCH_ONLY_XPUB || state.btcWatchXpub || '').trim();
      if (!watchXpub) {
        res.status(503).json({
          code: 'TREASURY_NOT_CONFIGURED',
          error: 'Not yet available: watch-only Bitcoin xpub (BTC_WATCH_ONLY_XPUB) is not configured.',
        });
        return;
      }

      const quoteKey = BATCH_ID_TO_QUOTE_KEY[batch.id];
      const nowMs = Date.now();
      let quote: LockedBtcQuote;
      try {
        quote = createLockedBtcQuote({
          batch: quoteKey,
          expectedSats,
          feed,
          nowMs,
        });
      } catch (err) {
        res.status(503).json({
          code: 'PRICE_FEED_STALE',
          error: err instanceof Error ? err.message : 'BTC price feed unavailable.',
        });
        return;
      }

      const metrics = computeBatchMetrics(batch.id);
      if (metrics.remainingSpxScaled <= 0n) {
        res.status(409).json({ error: `${batch.name} has no remaining allocation.` });
        return;
      }

      // Reserve up to the remaining cap (never roll excess into the next batch price)
      const reserveUnits =
        quote.quotedSpxUnits > metrics.remainingSpxScaled
          ? metrics.remainingSpxScaled
          : quote.quotedSpxUnits;

      if (!state.usedDepositAddresses) state.usedDepositAddresses = [];
      const usedSet = new Set(state.usedDepositAddresses.map((a) => a.toLowerCase()));
      let idx = state.nextBtcDerivationIndex ?? 0;
      let derived: { address: string; derivationPath: string };
      try {
        let attempts = 0;
        do {
          derived = deriveBtcDepositAddress(watchXpub, idx);
          idx += 1;
          attempts += 1;
          if (attempts > 100) throw new Error('Unable to allocate a unique BTC deposit address.');
        } while (usedSet.has(derived.address.toLowerCase()));
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Unable to derive BTC deposit address.',
        });
        return;
      }
      state.nextBtcDerivationIndex = idx;
      state.usedDepositAddresses.push(derived.address);

      const impliedUsdMicro = (expectedSats * feed.btcUsdMicro) / SPX_UNITS_PER_SPX;
      const lockedUsdStr = formatDecimalScaled(impliedUsdMicro, 6);
      const order: IcoOrder = {
        id: `BTC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        uid: user.uid,
        uidHash: uidToHash(user.uid),
        investorEmail: user.email,
        investorName: cleanText(user.name, 80) || user.email.split('@')[0],
        batchId: batch.id,
        batchName: batch.name,
        network: 'Bitcoin (Native SegWit)',
        paymentAsset: 'BTC',
        assetDecimals: 8,
        tokenContractSnapshot: null,
        expectedAmountUnits: expectedSats.toString(),
        rateUsdMicroSnapshot: feed.btcUsdMicro.toString(),
        lockedUsdValue: lockedUsdStr,
        senderWallet: '',
        treasuryWallet: derived.address,
        txHash: '',
        amountUsdt: lockedUsdStr,
        priceUsdtSnapshot: formatDecimalScaled(BATCH_PRICE_USD_MICRO[quoteKey], 6),
        spxAllocation: formatSpxUnits(reserveUnits),
        btcExpectedSats: expectedSats.toString(),
        btcUsdMicroSnapshot: feed.btcUsdMicro.toString(),
        btcConfirmations: 0,
        confirmations: 0,
        btcDerivationPath: derived.derivationPath,
        derivationPath: derived.derivationPath,
        quoteExpiresAt: new Date(quote.expiresAtMs).toISOString(),
        settlementFlag: 'none',
        spifAddressSnapshot: binding.spifAddress,
        publicKeyHexSnapshot: binding.publicKeyHex,
        bindingFingerprintSnapshot: binding.bindingFingerprint,
        paymentStatus: 'Pending Verification',
        claimStatus: 'Locked (Pre-Mainnet)',
        submittedAt: new Date(nowMs).toISOString(),
      };

      binding.locked = true;
      binding.updatedAt = order.submittedAt;
      state.orders.push(order);

      appendAudit(
        user.email,
        user.isOwner ? 'owner' : 'investor',
        'BTC_QUOTE_LOCKED',
        order.id,
        `${batch.shortName}: ${expectedSats.toString()} sats -> ${order.spxAllocation} SPX reserved at ${derived.address} (${derived.derivationPath}), expires ${order.quoteExpiresAt}`
      );
      persistIcoState();

      res.status(201).json({ order: mapOrderForInvestor(order) });
    });
  });

  // ── Investor: Verify On-Chain BTC Payment (>= 3 Confirmations, Reorg & Excess Safe) ──
  router.post('/investor/btc-orders/:orderId/verify', rateLimitIco('btc-verify', 12), async (req, res) => {
    const user = req.user!;
    const orderId = cleanText(req.params.orderId, 40);
    const txid = cleanText(req.body?.txid, 128).toLowerCase();

    if (!isValidBtcTxid(txid)) {
      res.status(400).json({ error: 'Provide a valid 64-character hexadecimal Bitcoin txid.' });
      return;
    }

    const preState = getIcoState();
    const target = preState.orders.find((o) => o.id === orderId && o.uid === user.uid);
    if (!target || target.paymentAsset !== 'BTC') {
      res.status(404).json({ error: 'BTC order not found.' });
      return;
    }
    if (
      preState.orders.some(
        (o) => o.id !== target.id && o.txHash && o.txHash.toLowerCase() === txid
      )
    ) {
      res.status(409).json({ error: 'This Bitcoin transaction ID has already been credited to another order.' });
      return;
    }

    let check;
    try {
      check = await getActiveBtcVerifier()({
        txid,
        expectedAddress: target.treasuryWallet,
        minConfirmations: 3,
      });
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Bitcoin verification service unavailable.',
      });
      return;
    }

    await withIcoLock(() => {
      const state = getIcoState();
      const order = state.orders.find((o) => o.id === orderId && o.uid === user.uid);
      if (!order) {
        res.status(404).json({ error: 'BTC order not found.' });
        return;
      }
      if (
        state.orders.some(
          (o) => o.id !== order.id && o.txHash && o.txHash.toLowerCase() === txid
        )
      ) {
        res.status(409).json({ error: 'This Bitcoin transaction ID has already been credited to another order.' });
        return;
      }

      const previouslyConfirmed = order.paymentStatus === 'Verified';
      const batchKey = BATCH_ID_TO_QUOTE_KEY[order.batchId];
      const expectedSats = BigInt(order.btcExpectedSats || '0');
      const btcUsdMicro = BigInt(order.btcUsdMicroSnapshot || '0');
      const expiresAtMs = order.quoteExpiresAt ? Date.parse(order.quoteExpiresAt) : 0;
      const orderReservedUnits = parseDecimalScaled(order.spxAllocation) ?? 0n;
      const metrics = computeBatchMetrics(order.batchId);
      const remainingCapUnits = metrics.remainingSpxScaled + orderReservedUnits;

      const outcome = evaluateBtcSettlement({
        quote: {
          batch: batchKey,
          priceUsdMicro: BATCH_PRICE_USD_MICRO[batchKey],
          btcUsdMicro,
          expectedSats,
          quotedSpxUnits: orderReservedUnits,
          createdAtMs: Date.parse(order.submittedAt),
          expiresAtMs,
        },
        receivedSats: check.receivedSats,
        txFirstSeenAtMs: Date.now(),
        confirmations: check.confirmations,
        previouslyConfirmed,
        remainingBatchCapSpxUnits: remainingCapUnits,
      });

      order.txHash = txid;
      order.btcReceivedSats = check.receivedSats.toString();
      order.receivedAmountUnits = check.receivedSats.toString();
      order.btcConfirmations = check.confirmations;
      order.confirmations = check.confirmations;

      if (outcome.status === 'pending_confirmations') {
        order.settlementFlag = 'none';
      } else if (outcome.status === 'reorg_revoked') {
        order.paymentStatus = 'Pending Verification';
        order.claimStatus = 'Locked (Pre-Mainnet)';
        order.settlementFlag = 'reorg_revoked';
      } else if (outcome.status === 'late_transfer') {
        order.paymentStatus = 'Rejected';
        order.settlementFlag = 'late_transfer';
        order.refundSats = outcome.refundSats.toString();
        order.rejectionReason = 'Transfer arrived after the 15-minute locked quote expired; flagged for refund.';
      } else if (outcome.status === 'underpaid') {
        order.paymentStatus = 'Rejected';
        order.settlementFlag = 'underpaid';
        order.refundSats = outcome.refundSats.toString();
        order.rejectionReason = 'Received BTC is below the quoted amount; flagged for refund.';
      } else if (outcome.status === 'confirmed_overpaid_refund_excess') {
        order.paymentStatus = 'Verified';
        order.spxAllocation = formatSpxUnits(outcome.creditSpxUnits);
        order.settlementFlag = 'overpaid_refund_excess';
        order.refundSats = outcome.refundSats.toString();
        order.claimStatus =
          state.mainnet.mainnetLaunched && state.mainnet.claimEnabled
            ? 'Eligible'
            : 'Locked (Pre-Mainnet)';
      } else if (outcome.status === 'confirmed_cap_partial_fill_refund_excess') {
        order.paymentStatus = 'Verified';
        order.spxAllocation = formatSpxUnits(outcome.creditSpxUnits);
        order.settlementFlag = 'cap_partial_fill_refund_excess';
        order.refundSats = outcome.refundSats.toString();
        order.claimStatus =
          state.mainnet.mainnetLaunched && state.mainnet.claimEnabled
            ? 'Eligible'
            : 'Locked (Pre-Mainnet)';
      } else {
        order.paymentStatus = 'Verified';
        order.spxAllocation = formatSpxUnits(outcome.creditSpxUnits);
        order.settlementFlag = 'none';
        order.refundSats = undefined;
        order.claimStatus =
          state.mainnet.mainnetLaunched && state.mainnet.claimEnabled
            ? 'Eligible'
            : 'Locked (Pre-Mainnet)';
      }

      appendAudit(
        user.email,
        user.isOwner ? 'owner' : 'investor',
        'BTC_ORDER_VERIFIED',
        order.id,
        `tx=${txid.slice(0, 12)}… conf=${check.confirmations} outcome=${outcome.status} spx=${order.spxAllocation}`
      );
      persistIcoState();

      res.json({ outcome: outcome.status, order: mapOrderForInvestor(order) });
    });
  });

  // ── Investor: Multi-Asset Watch-Only Quote (BTC, ETH, ZEC, USDT across all 8 networks) ──
  router.post('/investor/quote', rateLimitIco('asset-quote', 12), async (req, res) => {
    const user = req.user!;
    const batchIdRaw = String(req.body?.batchId ?? '').trim() as IcoBatchId;
    const assetRaw = String(req.body?.asset ?? '').trim().toUpperCase() as IcoAssetSymbol;
    const networkRaw = req.body?.network;
    const amountRaw = String(req.body?.amount ?? '').trim();

    if (!ALLOWED_BATCH_IDS.has(batchIdRaw)) {
      res.status(400).json({ error: 'Invalid sale batch selected.' });
      return;
    }
    if (!ALLOWED_ASSETS.includes(assetRaw)) {
      res.status(400).json({ error: 'Unsupported asset. Accepted: BTC, ETH, ZEC, USDT.' });
      return;
    }
    if (!isValidPaymentNetwork(networkRaw) || !isAssetValidForNetwork(assetRaw, networkRaw)) {
      res.status(400).json({ error: `Invalid network ${String(networkRaw)} for asset ${assetRaw}.` });
      return;
    }
    const netCfg = getAssetNetworkConfig(networkRaw);
    const amountUnits =
      typeof req.body?.amountUnits === 'string' && /^\d+$/.test(req.body.amountUnits.trim())
        ? BigInt(req.body.amountUnits.trim())
        : parseDecimalToUnits(amountRaw, netCfg.decimals);
    if (!amountUnits || amountUnits <= 0n) {
      res.status(400).json({
        error: `Provide a positive ${assetRaw} amount (up to ${netCfg.decimals} decimals for ${networkRaw}).`,
      });
      return;
    }

    const feed = await fetchAssetUsdPriceSample(assetRaw);

    await withIcoLock(() => {
      const state = getIcoState();
      const binding = getBindingForUser(user.uid);
      if (!binding) {
        res.status(400).json({
          error: 'Bind your SPIF address and wallet public key before requesting a deposit quote.',
        });
        return;
      }
      const batch = state.batches.find((b) => b.id === batchIdRaw);
      if (!batch || !batch.enabled || batch.status !== 'Open') {
        res.status(409).json({ error: 'Selected batch is not currently open.' });
        return;
      }
      const quoteCapScaled = parseDecimalScaled(batch.capSpx) ?? 0n;
      const quoteSellerSum = batch.sellerSources.reduce(
        (sum, s) => sum + (parseDecimalScaled(s.allocationSpx) ?? 0n),
        0n
      );
      if (batch.sellerSources.length === 0 || quoteSellerSum <= 0n || quoteSellerSum !== quoteCapScaled) {
        res.status(409).json({
          code: 'SELLER_POOLS_REQUIRED',
          error: 'This batch cannot accept quotes while its seller pool breakdown is blank or does not match the batch cap.',
        });
        return;
      }
      const metrics = computeBatchMetrics(batch.id);
      if (metrics.remainingSpxScaled <= 0n) {
        res.status(409).json({ error: 'Selected batch has no remaining SPX allocation.' });
        return;
      }

      // Enforce ZEC unpaid gap limit so unpaid transparent orders never overflow wallet gap discovery.
      if (netCfg.gapLimit) {
        const unpaidZecCount = state.orders.filter(
          (o) =>
            o.network === 'Zcash (Transparent)' &&
            o.paymentStatus === 'Pending Verification' &&
            (!o.quoteExpiresAt || new Date(o.quoteExpiresAt).getTime() > Date.now())
        ).length;
        if (unpaidZecCount >= netCfg.gapLimit) {
          res.status(429).json({
            code: 'ZEC_GAP_LIMIT_REACHED',
            error: `Transparent ZEC unpaid address gap limit (${netCfg.gapLimit}) reached. Please wait for pending quotes to settle or expire.`,
          });
          return;
        }
      }

      const xpubEnvVal = process.env[netCfg.xpubEnvVar] || '';
      const storedXpub =
        netCfg.addressFamily === 'btc_p2wpkh'
          ? state.btcWatchXpub
          : netCfg.addressFamily === 'zec_taddr'
            ? state.zecWatchXpub
            : netCfg.addressFamily === 'evm'
              ? state.evmWatchXpub
              : state.tronWatchXpub;
      const watchXpub = (xpubEnvVal || storedXpub || '').trim();
      if (!watchXpub) {
        res.status(503).json({
          code: 'TREASURY_NOT_CONFIGURED',
          error: `Not yet available: watch-only xpub for ${networkRaw} (${netCfg.xpubEnvVar}) is not configured.`,
        });
        return;
      }

      const batchKey: QuoteBatchKey =
        batchIdRaw === 'angel' ? 'batch1' : batchIdRaw === 'private' ? 'batch2' : 'batch3';
      let quote;
      try {
        quote = createLockedAssetQuote({
          batch: batchKey,
          asset: assetRaw,
          network: networkRaw,
          expectedAmountUnits: amountUnits,
          feed,
        });
      } catch (err) {
        if (err instanceof Error && err.message === 'PRICE_FEED_STALE') {
          res.status(503).json({
            code: 'PRICE_FEED_STALE',
            error: `Live ${assetRaw}/USD price feed is stale or unavailable. Please try again shortly.`,
          });
          return;
        }
        throw err;
      }

      if (!state.usedDepositAddresses) state.usedDepositAddresses = [];
      const usedSet = new Set(state.usedDepositAddresses.map((a) => a.toLowerCase()));

      let nextIndex =
        netCfg.addressFamily === 'btc_p2wpkh'
          ? state.nextBtcDerivationIndex ?? 0
          : netCfg.addressFamily === 'zec_taddr'
            ? state.nextZecDerivationIndex ?? 0
            : netCfg.addressFamily === 'evm'
              ? state.nextEvmDerivationIndex ?? 0
              : state.nextTronDerivationIndex ?? 0;

      let derived: { address: string; derivationPath: string; chainMode: 'mainnet' | 'testnet' };
      try {
        // Strictly never reuse any previously issued deposit address.
        let attempts = 0;
        do {
          derived = deriveDepositAddressForNetwork(networkRaw, watchXpub, nextIndex);
          nextIndex += 1;
          attempts += 1;
          if (attempts > 100) throw new Error('Unable to allocate a unique deposit address.');
        } while (usedSet.has(derived.address.toLowerCase()));
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : `Invalid watch-only xpub for ${networkRaw}.`,
        });
        return;
      }

      if (netCfg.addressFamily === 'btc_p2wpkh') state.nextBtcDerivationIndex = nextIndex;
      else if (netCfg.addressFamily === 'zec_taddr') state.nextZecDerivationIndex = nextIndex;
      else if (netCfg.addressFamily === 'evm') state.nextEvmDerivationIndex = nextIndex;
      else state.nextTronDerivationIndex = nextIndex;
      state.usedDepositAddresses.push(derived.address);

      const orderId = `SPX-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const lockedUsdValue = formatUsdMicro(quote.lockedUsdMicro);
      const spxStr = formatSpxUnits(quote.quotedSpxUnits);
      const priceUsdStr = formatUsdMicro(quote.priceUsdMicro);

      const order: IcoOrder = {
        id: orderId,
        uid: user.uid,
        uidHash: uidToHash(user.uid),
        investorEmail: user.email,
        investorName: cleanText(user.name, 80) || user.email.split('@')[0],
        batchId: batch.id,
        batchName: batch.name,
        network: networkRaw,
        senderWallet: derived.address,
        treasuryWallet: derived.address,
        txHash: `PENDING-${orderId}`,
        amountUsdt: lockedUsdValue,
        lockedUsdValue,
        priceUsdtSnapshot: priceUsdStr,
        spxAllocation: spxStr,
        spifAddressSnapshot: binding.spifAddress,
        publicKeyHexSnapshot: binding.publicKeyHex,
        bindingFingerprintSnapshot: binding.bindingFingerprint,
        paymentStatus: 'Pending Verification',
        claimStatus: 'Locked (Pre-Mainnet)',
        paymentAsset: assetRaw,
        assetDecimals: netCfg.decimals,
        tokenContractSnapshot: netCfg.tokenContract,
        expectedAmountUnits: amountUnits.toString(),
        rateUsdMicroSnapshot: quote.rateUsdMicro.toString(),
        confirmations: 0,
        derivationPath: derived.derivationPath,
        quoteExpiresAt: new Date(quote.expiresAtMs).toISOString(),
        settlementFlag: 'none',
        submittedAt: new Date(quote.createdAtMs).toISOString(),
      };
      if (assetRaw === 'BTC') {
        order.btcExpectedSats = amountUnits.toString();
        order.btcUsdMicroSnapshot = quote.rateUsdMicro.toString();
        order.btcDerivationPath = derived.derivationPath;
        order.btcConfirmations = 0;
      }

      binding.locked = true;
      state.orders.unshift(order);
      appendAudit(
        user.email,
        user.isOwner ? 'owner' : 'investor',
        'ASSET_QUOTE_CREATED',
        orderId,
        `Locked ${assetRaw} quote on ${networkRaw}: amountUnits=${amountUnits} rateUsdMicro=${quote.rateUsdMicro} lockedUsd=${lockedUsdValue} spx=${spxStr} path=${derived.derivationPath}`
      );
      persistIcoState();

      res.status(201).json({
        order: mapOrderForInvestor(order),
        depositAddress: derived.address,
        derivationPath: derived.derivationPath,
        asset: assetRaw,
        network: networkRaw,
        assetDecimals: netCfg.decimals,
        tokenContract: netCfg.tokenContract,
        minConfirmations: netCfg.minConfirmations,
        reorgRule: netCfg.reorgRule,
        requiresDualSource: netCfg.requiresDualSource,
        publicVisibilityNotice: netCfg.publicVisibilityNotice || null,
        expectedAmountUnits: amountUnits.toString(),
        lockedRateUsdMicro: quote.rateUsdMicro.toString(),
        lockedUsdValue,
        quotedSpx: spxStr,
        expiresAt: order.quoteExpiresAt,
      });
    });
  });

  // ── Investor: Verify Multi-Asset Deposit On-Chain ──
  router.post('/investor/orders/:orderId/verify', rateLimitIco('asset-verify', 12), async (req, res) => {
    const user = req.user!;
    const orderId = cleanText(req.params.orderId, 40);
    const txid = cleanText(req.body?.txid ?? req.body?.txHash, 128).toLowerCase();
    const observedNetworkRaw = req.body?.observedNetwork;
    const txFirstSeenAtMs =
      typeof req.body?.txFirstSeenAtMs === 'number' && Number.isFinite(req.body.txFirstSeenAtMs)
        ? req.body.txFirstSeenAtMs
        : Date.now();

    const stateSnapshot = getIcoState();
    const preOrder = stateSnapshot.orders.find((o) => o.id === orderId && o.uid === user.uid);
    if (!preOrder) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (!preOrder.paymentAsset || !preOrder.expectedAmountUnits || !preOrder.rateUsdMicroSnapshot) {
      res.status(400).json({ error: 'Order is not a multi-asset quoted order.' });
      return;
    }
    if (!isValidTxHashForNetwork(preOrder.network, txid)) {
      res.status(400).json({ error: `Invalid transaction hash format for ${preOrder.network}.` });
      return;
    }

    const netCfg = getAssetNetworkConfig(preOrder.network);
    let check;
    try {
      check = await verifyDepositOnChain({
        txid,
        network: preOrder.network,
        asset: preOrder.paymentAsset,
        expectedAddress: preOrder.treasuryWallet,
        expectedTokenContract: netCfg.tokenContract,
      });
    } catch (err) {
      res.status(503).json({
        error: err instanceof Error ? err.message : 'On-chain verifier temporarily unavailable.',
      });
      return;
    }

    await withIcoLock(() => {
      const state = getIcoState();
      const order = state.orders.find((o) => o.id === orderId && o.uid === user.uid);
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      const duplicate = state.orders.find(
        (o) =>
          o.id !== order.id &&
          o.network === order.network &&
          o.txHash.toLowerCase() === txid
      );
      if (duplicate) {
        res.status(409).json({
          code: 'DUPLICATE_TXID',
          error: 'This transaction hash has already been credited or submitted to another order.',
        });
        return;
      }

      const batchKey: QuoteBatchKey =
        order.batchId === 'angel' ? 'batch1' : order.batchId === 'private' ? 'batch2' : 'batch3';
      const remainingExcludingOrder = (() => {
        const m = computeBatchMetrics(order.batchId);
        const ownSpx = parseDecimalScaled(order.spxAllocation) ?? 0n;
        return m.remainingSpxScaled + (order.paymentStatus === 'Pending Verification' ? ownSpx : 0n);
      })();

      const lockedUsdMicro =
        (BigInt(order.expectedAmountUnits!) * BigInt(order.rateUsdMicroSnapshot!)) /
        10n ** BigInt(netCfg.decimals);

      const outcome = evaluateMultiAssetSettlement({
        quote: {
          batch: batchKey,
          asset: order.paymentAsset!,
          network: order.network,
          assetDecimals: netCfg.decimals,
          tokenContract: netCfg.tokenContract,
          priceUsdMicro: BATCH_PRICE_USD_MICRO[batchKey],
          rateUsdMicro: BigInt(order.rateUsdMicroSnapshot!),
          expectedAmountUnits: BigInt(order.expectedAmountUnits!),
          lockedUsdMicro,
          quotedSpxUnits: parseDecimalScaled(order.spxAllocation) ?? 0n,
          createdAtMs: new Date(order.submittedAt).getTime(),
          expiresAtMs: order.quoteExpiresAt ? new Date(order.quoteExpiresAt).getTime() : 0,
        },
        observedNetwork:
          isValidPaymentNetwork(observedNetworkRaw) ? observedNetworkRaw : check.network,
        observedAsset: check.asset,
        observedTokenContract: check.tokenContract,
        receivedUnits: check.receivedUnits,
        confirmations: check.confirmations,
        txFirstSeenAtMs,
        remainingBatchCapSpxUnits: remainingExcludingOrder,
        previouslyConfirmed: order.paymentStatus === 'Verified',
        sourcesAgreed: check.sourcesAgreed,
        sourceCount: check.sourceCount,
      });

      order.txHash = txid;
      order.confirmations = check.confirmations;
      order.receivedAmountUnits = check.receivedUnits.toString();
      order.sourceCount = check.sourceCount;
      order.sourcesAgreed = check.sourcesAgreed;
      if (order.paymentAsset === 'BTC') {
        order.btcConfirmations = check.confirmations;
        order.btcReceivedSats = check.receivedUnits.toString();
      }

      if (outcome.status === 'wrong_network' || outcome.status === 'wrong_token') {
        order.paymentStatus = 'Rejected';
        order.spxAllocation = '0';
        order.settlementFlag = outcome.status;
        order.refundUnits = outcome.refundUnits.toString();
        order.rejectionReason =
          outcome.status === 'wrong_network'
            ? `Deposit observed on wrong network (expected ${order.network}).`
            : `Deposit token contract does not match verified ${order.paymentAsset} contract on ${order.network}.`;
      } else if (outcome.status === 'pending_confirmations') {
        order.paymentStatus = 'Pending Verification';
        order.settlementFlag = 'none';
      } else if (outcome.status === 'reorg_revoked') {
        order.paymentStatus = 'Pending Verification';
        order.spxAllocation = '0';
        order.settlementFlag = 'reorg_revoked';
        order.claimStatus = 'Locked (Pre-Mainnet)';
      } else if (outcome.status === 'late_transfer') {
        order.paymentStatus = 'Rejected';
        order.spxAllocation = '0';
        order.settlementFlag = 'late_transfer';
        order.refundUnits = outcome.refundUnits.toString();
        order.rejectionReason = 'Deposit arrived after 15-minute quote lock expired. Flagged for refund/requote.';
      } else if (outcome.status === 'underpaid') {
        order.paymentStatus = 'Rejected';
        order.spxAllocation = '0';
        order.settlementFlag = 'underpaid';
        order.refundUnits = outcome.refundUnits.toString();
        order.rejectionReason = 'Deposit was below quoted amount. Flagged for refund.';
      } else if (outcome.status === 'confirmed_cap_partial_fill_refund_excess') {
        order.paymentStatus = 'Verified';
        order.spxAllocation = formatSpxUnits(outcome.creditSpxUnits);
        order.settlementFlag = 'cap_partial_fill_refund_excess';
        order.refundUnits = outcome.refundUnits.toString();
        order.claimStatus =
          state.mainnet.mainnetLaunched && state.mainnet.claimEnabled
            ? 'Eligible'
            : 'Locked (Pre-Mainnet)';
      } else if (outcome.status === 'confirmed_overpaid_refund_excess') {
        order.paymentStatus = 'Verified';
        order.spxAllocation = formatSpxUnits(outcome.creditSpxUnits);
        order.settlementFlag = 'overpaid_refund_excess';
        order.refundUnits = outcome.refundUnits.toString();
        order.claimStatus =
          state.mainnet.mainnetLaunched && state.mainnet.claimEnabled
            ? 'Eligible'
            : 'Locked (Pre-Mainnet)';
      } else {
        order.paymentStatus = 'Verified';
        order.spxAllocation = formatSpxUnits(outcome.creditSpxUnits);
        order.settlementFlag = 'none';
        order.refundUnits = undefined;
        order.claimStatus =
          state.mainnet.mainnetLaunched && state.mainnet.claimEnabled
            ? 'Eligible'
            : 'Locked (Pre-Mainnet)';
      }

      appendAudit(
        user.email,
        user.isOwner ? 'owner' : 'investor',
        'ASSET_ORDER_VERIFIED',
        order.id,
        `asset=${order.paymentAsset} net=${order.network} tx=${txid.slice(0, 12)}… conf=${check.confirmations} sources=${check.sourceCount} outcome=${outcome.status} spx=${order.spxAllocation}`
      );
      persistIcoState();

      res.json({
        outcome: outcome.status,
        awaitingDualSource:
          outcome.status === 'pending_confirmations' ? Boolean(outcome.awaitingDualSource) : false,
        order: mapOrderForInvestor(order),
      });
    });
  });

  // ── Investor: Submit Pre-Mainnet SPX Purchase Order ──
  router.post('/investor/orders', rateLimitIco('create-order', 10), async (req, res) => {
    const user = req.user!;
    const batchIdRaw = String(req.body?.batchId ?? '').trim() as IcoBatchId;
    const networkRaw = req.body?.network;
    const senderWallet = cleanText(req.body?.senderWallet, 128);
    const txHash = cleanText(req.body?.txHash, 128);
    const amountRaw = String(req.body?.amountUsdt ?? '').trim();

    if (!ALLOWED_BATCH_IDS.has(batchIdRaw)) {
      res.status(400).json({ error: 'Invalid sale batch selected.' });
      return;
    }
    if (!isValidPaymentNetwork(networkRaw)) {
      res.status(400).json({ error: 'Invalid payment network selected.' });
      return;
    }
    if (!isValidWalletForNetwork(networkRaw, senderWallet)) {
      res.status(400).json({ error: `Sender wallet address is invalid for ${networkRaw}.` });
      return;
    }
    if (!isValidTxHashForNetwork(networkRaw, txHash)) {
      res.status(400).json({ error: `Transaction hash format is invalid for ${networkRaw}.` });
      return;
    }
    const amountUsdtScaled = parseDecimalScaled(amountRaw);
    if (!amountUsdtScaled || amountUsdtScaled <= 0n) {
      res.status(400).json({ error: 'Enter a valid positive USDT amount (up to 6 decimal places).' });
      return;
    }

    await withIcoLock(() => {
      const state = getIcoState();
      if (!canAcceptMoreOrders()) {
        res.status(503).json({ error: 'Order ledger has reached its current capacity.' });
        return;
      }

      const binding = getBindingForUser(user.uid);
      if (!binding) {
        res.status(400).json({
          error: 'Bind your SPIF address and public key before purchasing SPX.',
        });
        return;
      }

      const batch = state.batches.find((b) => b.id === batchIdRaw);
      if (!batch || !batch.enabled || batch.status !== 'Open') {
        res.status(400).json({ error: 'Selected sale batch is not currently open for purchases.' });
        return;
      }
      {
        const ordCapScaled = parseDecimalScaled(batch.capSpx) ?? 0n;
        const ordSellerSum = batch.sellerSources.reduce(
          (sum, s) => sum + (parseDecimalScaled(s.allocationSpx) ?? 0n),
          0n
        );
        if (batch.sellerSources.length === 0 || ordSellerSum <= 0n || ordSellerSum !== ordCapScaled) {
          res.status(409).json({
            code: 'SELLER_POOLS_REQUIRED',
            error: 'This batch cannot accept orders while its seller pool breakdown is blank or does not match the batch cap.',
          });
          return;
        }
      }
      const scheduleState = getBatchScheduleState(batch);
      if (scheduleState === 'not_started') {
        res.status(400).json({
          error: `${batch.name} has not started yet (active from ${batch.startDate} UTC).`,
        });
        return;
      }
      if (scheduleState === 'ended') {
        res.status(400).json({
          error: `${batch.name} active period ended on ${batch.endDate} UTC.`,
        });
        return;
      }

      const treasuryNet = state.treasury[networkRaw];
      if (!treasuryNet || !treasuryNet.address?.trim()) {
        res.status(503).json({
          code: 'TREASURY_NOT_CONFIGURED',
          error: `Not yet available: treasury wallet for ${networkRaw} is not configured.`,
        });
        return;
      }

      const minScaled = parseDecimalScaled(batch.minUsdt) ?? 0n;
      const maxScaled = parseDecimalScaled(batch.maxUsdt) ?? 0n;
      if (amountUsdtScaled < minScaled) {
        res.status(400).json({ error: `Minimum participation for ${batch.name} is ${batch.minUsdt} USDT.` });
        return;
      }
      if (maxScaled > 0n && amountUsdtScaled > maxScaled) {
        res.status(400).json({ error: `Maximum participation per order for ${batch.name} is ${batch.maxUsdt} USDT.` });
        return;
      }

      // Enforce global uniqueness on canonicalized txHash to prevent double-crediting/replay (including TRON 0x variants)
      const normalizedTxHash = canonicalizeTxHash(networkRaw, txHash);
      if (
        state.orders.some(
          (o) => canonicalizeTxHash(o.network, o.txHash) === normalizedTxHash
        )
      ) {
        res.status(409).json({ error: 'This transaction hash has already been submitted.' });
        return;
      }

      // Server-side authoritative fixed-point calculation (never trusts client math/price)
      const priceUsdtScaled = parseDecimalScaled(batch.priceUsdt);
      if (!priceUsdtScaled || priceUsdtScaled <= 0n) {
        res.status(500).json({ error: 'Batch price is misconfigured. Please contact the owner.' });
        return;
      }
      const spxAllocationScaled = computeSpxAllocationScaled(amountUsdtScaled, priceUsdtScaled);
      if (!spxAllocationScaled || spxAllocationScaled <= 0n) {
        res.status(400).json({ error: 'Purchase amount is too small to allocate SPX.' });
        return;
      }

      const metrics = computeBatchMetrics(batch.id);
      if (spxAllocationScaled > metrics.remainingSpxScaled) {
        res.status(409).json({
          error: `Insufficient allocation left in ${batch.name}. Remaining: ${formatDecimalScaled(metrics.remainingSpxScaled)} SPX.`,
        });
        return;
      }

      const now = new Date().toISOString();
      const order: IcoOrder = {
        id: `SPX-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        uid: user.uid,
        uidHash: uidToHash(user.uid),
        investorEmail: user.email,
        investorName: cleanText(user.name, 80) || user.email.split('@')[0],
        batchId: batch.id,
        batchName: batch.name,
        network: networkRaw,
        senderWallet,
        treasuryWallet: treasuryNet.address,
        txHash: normalizedTxHash,
        amountUsdt: formatDecimalScaled(amountUsdtScaled),
        priceUsdtSnapshot: batch.priceUsdt,
        spxAllocation: formatDecimalScaled(spxAllocationScaled),
        spifAddressSnapshot: binding.spifAddress,
        publicKeyHexSnapshot: binding.publicKeyHex,
        bindingFingerprintSnapshot: binding.bindingFingerprint,
        paymentStatus: 'Pending Verification',
        claimStatus: 'Locked (Pre-Mainnet)',
        submittedAt: now,
      };

      // Lock investor's key binding as soon as an active allocation is created so it cannot be silently swapped.
      binding.locked = true;
      binding.updatedAt = now;
      state.orders.push(order);

      appendAudit(
        user.email,
        user.isOwner ? 'owner' : 'investor',
        'ORDER_SUBMITTED',
        order.id,
        `${batch.shortName}: ${order.amountUsdt} USDT -> ${order.spxAllocation} SPX (FP: ${binding.bindingFingerprint})`
      );
      persistIcoState();

      res.status(201).json({ order: mapOrderForInvestor(order) });
    });
  });

  // ── Investor: Request Mainnet SPX Claim to Bound Public Key ──
  router.post('/investor/claim', rateLimitIco('claim', 8), async (req, res) => {
    const user = req.user!;
    const confirmFingerprint = String(req.body?.bindingFingerprint ?? '').trim().toUpperCase();

    await withIcoLock(() => {
      const state = getIcoState();
      if (!state.mainnet.mainnetLaunched || !state.mainnet.claimEnabled) {
        res.status(403).json({
          error: 'SPX claims are not open yet. Mainnet Genesis must be launched and claiming enabled by the owner.',
        });
        return;
      }
      const binding = getBindingForUser(user.uid);
      if (!binding) {
        res.status(400).json({ error: 'You must have a bound SPIF address and public key to claim SPX.' });
        return;
      }
      if (!confirmFingerprint || confirmFingerprint !== binding.bindingFingerprint) {
        res.status(400).json({
          error: 'Please confirm your exact key binding fingerprint before requesting a mainnet claim.',
        });
        return;
      }

      syncOrderClaimEligibility();
      const eligible = state.orders.filter(
        (o) =>
          o.uid === user.uid &&
          o.paymentStatus === 'Verified' &&
          o.claimStatus === 'Eligible'
      );
      if (eligible.length === 0) {
        res.status(409).json({ error: 'No eligible unclaimed verified SPX allocations found.' });
        return;
      }
      const mismatchedOrder = eligible.find(
        (o) => o.bindingFingerprintSnapshot !== binding.bindingFingerprint
      );
      if (mismatchedOrder) {
        res.status(409).json({
          error:
            `Order ${mismatchedOrder.id} is bound to an earlier key fingerprint (${mismatchedOrder.bindingFingerprintSnapshot}). Contact the Owner to reconcile before claiming.`,
        });
        return;
      }

      const now = new Date().toISOString();
      let claimedTotalScaled = 0n;
      for (const order of eligible) {
        order.claimStatus = 'Claim Requested';
        order.claimRequestedAt = now;
        claimedTotalScaled += parseDecimalScaled(order.spxAllocation) ?? 0n;
      }

      const claimedSpx = formatDecimalScaled(claimedTotalScaled);
      appendAudit(
        user.email,
        user.isOwner ? 'owner' : 'investor',
        'CLAIM_REQUESTED',
        binding.bindingFingerprint,
        `Requested ${claimedSpx} SPX across ${eligible.length} order(s) to ${binding.spifAddress.slice(0, 14)}…`
      );
      persistIcoState();

      res.json({
        ok: true,
        claimedOrders: eligible.length,
        claimedSpx,
        destinationSpif: binding.spifAddress,
        bindingFingerprint: binding.bindingFingerprint,
      });
    });
  });

  // ════════════════════════════════════════════════════════════════════════
  // TREASURY TWO-APPROVAL TIMELOCK ROUTES (Distinct Approvers + 24h Delay)
  // ════════════════════════════════════════════════════════════════════════
  router.get('/owner/treasury/proposals', requireTreasuryApprover, (_req, res) => {
    const state = getIcoState();
    res.json({ proposals: state.treasuryProposals || [] });
  });

  router.post('/owner/treasury/proposals', requireTreasuryApprover, rateLimitIco('owner-treasury-prop', 10), async (req, res) => {
    const wallets = req.body?.wallets;
    const rawXpub = typeof req.body?.btcWatchXpub === 'string' ? req.body.btcWatchXpub.trim() : undefined;
    const rawZecXpub = typeof req.body?.zecWatchXpub === 'string' ? req.body.zecWatchXpub.trim() : undefined;
    const rawEvmXpub = typeof req.body?.evmWatchXpub === 'string' ? req.body.evmWatchXpub.trim() : undefined;
    const rawTronXpub = typeof req.body?.tronWatchXpub === 'string' ? req.body.tronWatchXpub.trim() : undefined;
    const reason = cleanText(req.body?.reason, 300);

    if (wallets !== undefined && !isPlainObject(wallets)) {
      res.status(400).json({ error: 'wallets must be an object map.' });
      return;
    }

    const stagedWallets: Partial<Record<IcoPaymentNetwork, string>> = {};
    if (wallets) {
      for (const net of ALLOWED_PAYMENT_NETWORKS) {
        if (!(net in wallets)) continue;
        const addr = cleanText(wallets[net], 128);
        if (addr && !isValidWalletForNetwork(net, addr)) {
          res.status(400).json({ error: `Invalid treasury wallet format for ${net}.` });
          return;
        }
        stagedWallets[net] = addr;
      }
    }

    const validateOptionalXpub = (raw: string | undefined, label: string): string | undefined => {
      if (raw === undefined || raw === '') return undefined;
      return normalizeWatchOnlyXpub(raw).extendedKey;
    };

    let normalizedXpub: string | undefined;
    let normalizedZecXpub: string | undefined;
    let normalizedEvmXpub: string | undefined;
    let normalizedTronXpub: string | undefined;
    try {
      normalizedXpub = validateOptionalXpub(rawXpub, 'BTC');
      normalizedZecXpub = validateOptionalXpub(rawZecXpub, 'ZEC');
      normalizedEvmXpub = validateOptionalXpub(rawEvmXpub, 'EVM');
      normalizedTronXpub = validateOptionalXpub(rawTronXpub, 'TRON');
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid watch-only xpub.' });
      return;
    }

    if (
      Object.keys(stagedWallets).length === 0 &&
      !normalizedXpub &&
      !normalizedZecXpub &&
      !normalizedEvmXpub &&
      !normalizedTronXpub
    ) {
      res.status(400).json({ error: 'Provide at least one wallet address or watch-only xpub to propose.' });
      return;
    }

    await withIcoLock(() => {
      const state = getIcoState();
      if (!state.treasuryProposals) state.treasuryProposals = [];
      const now = new Date().toISOString();
      const proposal: IcoTreasuryProposal = {
        id: `TPROP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        status: 'pending_second_approval',
        wallets: stagedWallets,
        btcWatchXpub: normalizedXpub,
        zecWatchXpub: normalizedZecXpub,
        evmWatchXpub: normalizedEvmXpub,
        tronWatchXpub: normalizedTronXpub,
        proposedByEmail: req.user!.email,
        proposedAt: now,
        approvals: [{ email: req.user!.email, approvedAt: now }],
        executableAtMs: null,
        executableAt: null,
        reason: reason || undefined,
      };
      state.treasuryProposals.unshift(proposal);
      appendAudit(
        req.user!.email,
        'owner',
        'TREASURY_PROPOSED',
        proposal.id,
        `Proposed treasury change (1/2 approvals). Networks: ${Object.keys(stagedWallets).join(', ') || 'xpub only'}`
      );
      persistIcoState();
      res.status(201).json({ proposal });
    });
  });

  router.post('/owner/treasury/proposals/:proposalId/approve', requireTreasuryApprover, rateLimitIco('owner-treasury-approve', 10), async (req, res) => {
    const proposalId = cleanText(req.params.proposalId, 40);
    await withIcoLock(() => {
      const state = getIcoState();
      const proposal = (state.treasuryProposals || []).find((p) => p.id === proposalId);
      if (!proposal) {
        res.status(404).json({ error: 'Treasury proposal not found.' });
        return;
      }
      if (proposal.status !== 'pending_second_approval') {
        res.status(409).json({ error: `Proposal cannot be approved in status ${proposal.status}.` });
        return;
      }
      const actorEmail = req.user!.email.toLowerCase();
      if (proposal.approvals.some((a) => a.email.toLowerCase() === actorEmail)) {
        res.status(409).json({ error: 'A second, distinct approver is required for treasury changes.' });
        return;
      }
      const nowMs = Date.now();
      const now = new Date(nowMs).toISOString();
      proposal.approvals.push({ email: req.user!.email, approvedAt: now });
      proposal.status = 'timelocked';
      proposal.executableAtMs = nowMs + TREASURY_TIMELOCK_MS;
      proposal.executableAt = new Date(proposal.executableAtMs).toISOString();

      appendAudit(
        req.user!.email,
        'owner',
        'TREASURY_APPROVED',
        proposal.id,
        `Second approval recorded (2/2). 24-hour timelock expires at ${proposal.executableAt}.`
      );
      persistIcoState();
      res.json({ proposal });
    });
  });

  router.post('/owner/treasury/proposals/:proposalId/execute', requireTreasuryApprover, rateLimitIco('owner-treasury-exec', 10), async (req, res) => {
    const proposalId = cleanText(req.params.proposalId, 40);
    await withIcoLock(() => {
      const state = getIcoState();
      const proposal = (state.treasuryProposals || []).find((p) => p.id === proposalId);
      if (!proposal) {
        res.status(404).json({ error: 'Treasury proposal not found.' });
        return;
      }
      if (proposal.approvals.length < 2) {
        res.status(409).json({ error: 'Treasury proposal requires two distinct approvals before execution.' });
        return;
      }
      if (proposal.status !== 'timelocked') {
        res.status(409).json({ error: `Treasury proposal cannot be executed in status ${proposal.status}.` });
        return;
      }
      if (!proposal.executableAtMs || Date.now() < proposal.executableAtMs) {
        res.status(423).json({
          code: 'TREASURY_TIMELOCK_ACTIVE',
          executableAt: proposal.executableAt,
          error: `24-hour treasury timelock is active until ${proposal.executableAt}.`,
        });
        return;
      }
      for (const [net, addr] of Object.entries(proposal.wallets) as Array<[IcoPaymentNetwork, string]>) {
        if (state.treasury[net]) state.treasury[net].address = addr;
      }
      if (proposal.btcWatchXpub) {
        state.btcWatchXpub = proposal.btcWatchXpub;
      }
      if (proposal.zecWatchXpub) {
        state.zecWatchXpub = proposal.zecWatchXpub;
      }
      if (proposal.evmWatchXpub) {
        state.evmWatchXpub = proposal.evmWatchXpub;
      }
      if (proposal.tronWatchXpub) {
        state.tronWatchXpub = proposal.tronWatchXpub;
      }
      proposal.status = 'executed';
      proposal.executedAt = new Date().toISOString();
      appendAudit(
        req.user!.email,
        'owner',
        'TREASURY_EXECUTED',
        proposal.id,
        `Executed treasury update after 2 approvals and 24-hour delay.`
      );
      persistIcoState();
      res.json({ proposal, treasury: state.treasury });
    });
  });

  router.post('/owner/treasury/proposals/:proposalId/cancel', requireTreasuryApprover, rateLimitIco('owner-treasury-cancel', 10), async (req, res) => {
    const proposalId = cleanText(req.params.proposalId, 40);
    await withIcoLock(() => {
      const state = getIcoState();
      const proposal = (state.treasuryProposals || []).find((p) => p.id === proposalId);
      if (!proposal) {
        res.status(404).json({ error: 'Treasury proposal not found.' });
        return;
      }
      if (proposal.status === 'executed' || proposal.status === 'cancelled') {
        res.status(409).json({ error: `Treasury proposal is already ${proposal.status}.` });
        return;
      }
      proposal.status = 'cancelled';
      proposal.cancelledAt = new Date().toISOString();
      proposal.cancelledByEmail = req.user!.email;
      appendAudit(
        req.user!.email,
        'owner',
        'TREASURY_PROPOSAL_CANCELLED',
        proposal.id,
        `Cancelled treasury proposal.`
      );
      persistIcoState();
      res.json({ proposal });
    });
  });

  // ════════════════════════════════════════════════════════════════════════
  // OWNER-ONLY ENDPOINTS (Strict owner@example.test + Passkey MFA session)
  // ════════════════════════════════════════════════════════════════════════
  router.use('/owner', requireOwner);

  router.get('/owner/overview', rateLimitIco('owner-get', 60), (_req, res) => {
    const state = getIcoState();
    syncOrderClaimEligibility();

    let totalVerifiedSpxScaled = 0n;
    let totalPendingSpxScaled = 0n;
    let totalRaisedUsdtScaled = 0n;
    let totalClaimRequestedSpxScaled = 0n;
    let totalDistributedSpxScaled = 0n;
    let pendingOrdersCount = 0;

    for (const o of state.orders) {
      const spx = parseDecimalScaled(o.spxAllocation) ?? 0n;
      const usdt = parseDecimalScaled(o.amountUsdt) ?? 0n;
      if (o.paymentStatus === 'Verified') {
        totalVerifiedSpxScaled += spx;
        totalRaisedUsdtScaled += usdt;
        if (o.claimStatus === 'Claim Requested') totalClaimRequestedSpxScaled += spx;
        if (o.claimStatus === 'Distributed') totalDistributedSpxScaled += spx;
      } else if (o.paymentStatus === 'Pending Verification') {
        totalPendingSpxScaled += spx;
        pendingOrdersCount += 1;
      }
    }

    // Aggregate per-investor distribution ledger keyed by UID + bound public key
    const investorLedger = state.keyBindings.map((binding) => {
      const orders = state.orders.filter((o) => o.uid === binding.uid);
      let verifiedScaled = 0n;
      let pendingScaled = 0n;
      let claimRequestedScaled = 0n;
      let distributedScaled = 0n;
      for (const o of orders) {
        const spx = parseDecimalScaled(o.spxAllocation) ?? 0n;
        if (o.paymentStatus === 'Verified') {
          verifiedScaled += spx;
          if (o.claimStatus === 'Claim Requested') claimRequestedScaled += spx;
          if (o.claimStatus === 'Distributed') distributedScaled += spx;
        } else if (o.paymentStatus === 'Pending Verification') {
          pendingScaled += spx;
        }
      }
      return {
        uidHash: binding.uidHash,
        email: binding.email,
        displayName: binding.displayName,
        spifAddress: binding.spifAddress,
        publicKeyHex: binding.publicKeyHex,
        bindingFingerprint: binding.bindingFingerprint,
        boundAt: binding.boundAt,
        locked: binding.locked,
        orderCount: orders.length,
        verifiedSpx: formatDecimalScaled(verifiedScaled),
        pendingSpx: formatDecimalScaled(pendingScaled),
        claimRequestedSpx: formatDecimalScaled(claimRequestedScaled),
        distributedSpx: formatDecimalScaled(distributedScaled),
      };
    });

    res.json({
      batches: state.batches.map(serializeBatchWithMetrics),
      orders: [...state.orders].sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1)),
      investorLedger,
      treasury: state.treasury,
      mainnet: state.mainnet,
      auditEvents: state.auditEvents.slice(0, 100),
      sellerPoolCatalog: SELLER_POOL_CATALOG,
      sellerPoolSummary: computeGenesisSellerSummary(),
      totals: {
        totalRaisedUsdt: formatDecimalScaled(totalRaisedUsdtScaled),
        totalVerifiedSpx: formatDecimalScaled(totalVerifiedSpxScaled),
        totalPendingSpx: formatDecimalScaled(totalPendingSpxScaled),
        totalClaimRequestedSpx: formatDecimalScaled(totalClaimRequestedSpxScaled),
        totalDistributedSpx: formatDecimalScaled(totalDistributedSpxScaled),
        pendingOrdersCount,
        boundInvestorsCount: state.keyBindings.length,
      },
    });
  });

  // ── Owner: Update one of the 3 sale batches ──
  router.patch('/owner/batches/:batchId', rateLimitIco('owner-batch', 20), async (req, res) => {
    const batchId = String(req.params.batchId) as IcoBatchId;
    if (!ALLOWED_BATCH_IDS.has(batchId)) {
      res.status(404).json({ error: 'Sale batch not found.' });
      return;
    }

    await withIcoLock(() => {
      const state = getIcoState();
      const batch = state.batches.find((b) => b.id === batchId);
      if (!batch) {
        res.status(404).json({ error: 'Sale batch not found.' });
        return;
      }

      // Stage updates first so a failed validation never partially mutates the batch in memory.
      let nextEnabled = batch.enabled;
      let nextStatus = batch.status;
      let nextPriceUsdt = batch.priceUsdt;
      let nextCapSpx = batch.capSpx;
      let nextMinUsdt = batch.minUsdt;
      let nextMaxUsdt = batch.maxUsdt;
      let nextStartDate = batch.startDate;
      let nextEndDate = batch.endDate;
      const changes: string[] = [];

      if (typeof req.body?.enabled === 'boolean') {
        nextEnabled = req.body.enabled;
        changes.push(`enabled=${nextEnabled}`);
      }
      if (typeof req.body?.status === 'string') {
        if (!ALLOWED_BATCH_STATUSES.has(req.body.status as IcoBatchStatus)) {
          res.status(400).json({ error: 'Invalid batch status.' });
          return;
        }
        nextStatus = req.body.status as IcoBatchStatus;
        if (nextStatus === 'Open') {
          const otherOpen = state.batches.find((b) => b.id !== batch.id && b.status === 'Open');
          if (otherOpen) {
            res.status(409).json({
              error: `Only one sale batch can be Open at a time. Pause or close ${otherOpen.shortName} first.`,
            });
            return;
          }
        }
        changes.push(`status=${nextStatus}`);
      }
      if (req.body?.priceUsdt !== undefined) {
        const parsedPrice = parseDecimalScaled(String(req.body.priceUsdt));
        if (!parsedPrice || parsedPrice <= 0n || parsedPrice > 1000n * UNIT_SCALE) {
          res.status(400).json({ error: 'Invalid priceUsdt (must be a positive decimal up to 1000).' });
          return;
        }
        const formattedPrice = formatDecimalScaled(parsedPrice);
        const hasOrders = state.orders.some((o) => o.batchId === batch.id);
        if (
          formattedPrice !== batch.priceUsdt &&
          (batch.priceLocked || batch.status === 'Open' || hasOrders)
        ) {
          res.status(409).json({
            error: 'Batch price is locked once a batch opens or accepts orders.',
          });
          return;
        }
        nextPriceUsdt = formattedPrice;
        if (formattedPrice !== batch.priceUsdt) {
          changes.push(`price=${nextPriceUsdt}`);
        }
      }
      if (req.body?.capSpx !== undefined) {
        const parsedCap = parseDecimalScaled(String(req.body.capSpx));
        if (!parsedCap || parsedCap <= 0n) {
          res.status(400).json({ error: 'Invalid capSpx.' });
          return;
        }
        const metrics = computeBatchMetrics(batch.id);
        if (parsedCap < metrics.verifiedSpxScaled + metrics.pendingSpxScaled) {
          res.status(409).json({
            error: 'Batch cap cannot be reduced below already verified + pending SPX allocations.',
          });
          return;
        }
        nextCapSpx = formatDecimalScaled(parsedCap);
        changes.push(`cap=${nextCapSpx}`);
      }
      if (req.body?.minUsdt !== undefined) {
        const parsedMin = parseDecimalScaled(String(req.body.minUsdt));
        if (!parsedMin || parsedMin <= 0n) {
          res.status(400).json({ error: 'Invalid minUsdt.' });
          return;
        }
        nextMinUsdt = formatDecimalScaled(parsedMin);
        changes.push(`min=${nextMinUsdt}`);
      }
      if (req.body?.maxUsdt !== undefined) {
        const parsedMax = parseDecimalScaled(String(req.body.maxUsdt));
        if (!parsedMax || parsedMax <= 0n) {
          res.status(400).json({ error: 'Invalid maxUsdt.' });
          return;
        }
        nextMaxUsdt = formatDecimalScaled(parsedMax);
        changes.push(`max=${nextMaxUsdt}`);
      }
      const minNow = parseDecimalScaled(nextMinUsdt) ?? 0n;
      const maxNow = parseDecimalScaled(nextMaxUsdt) ?? 0n;
      if (maxNow < minNow) {
        res.status(400).json({ error: 'Maximum purchase must be greater than or equal to minimum.' });
        return;
      }
      if (req.body?.startDate !== undefined) {
        const rawStart = cleanText(req.body.startDate, 32);
        if (rawStart && !isValidIsoDate(rawStart)) {
          res.status(400).json({ error: 'Start date must be a valid YYYY-MM-DD calendar date.' });
          return;
        }
        nextStartDate = rawStart;
        changes.push(`start=${nextStartDate || 'unset'}`);
      }
      if (req.body?.endDate !== undefined) {
        const rawEnd = cleanText(req.body.endDate, 32);
        if (rawEnd && !isValidIsoDate(rawEnd)) {
          res.status(400).json({ error: 'End date must be a valid YYYY-MM-DD calendar date.' });
          return;
        }
        nextEndDate = rawEnd;
        changes.push(`end=${nextEndDate || 'unset'}`);
      }
      if (nextStartDate && nextEndDate && nextEndDate < nextStartDate) {
        res.status(400).json({ error: 'End date must be on or after the start date.' });
        return;
      }

      let nextSellerSources: IcoBatchSellerAllocation[] = batch.sellerSources;
      if (req.body?.sellerSources !== undefined) {
        if (!Array.isArray(req.body.sellerSources)) {
          res.status(400).json({ error: 'sellerSources must be an array of seller pool allocations.' });
          return;
        }
        const seenPools = new Set<IcoSellerPoolId>();
        const parsedSources: IcoBatchSellerAllocation[] = [];
        let sellerTotalScaled = 0n;

        for (const item of req.body.sellerSources) {
          if (!isPlainObject(item) || !isValidSellerPoolId(item.poolId)) {
            res.status(400).json({
              error: 'Invalid seller pool selected. Allowed pools: Founder (Lead), Co-founders (4), Development Fund, Contributors, Campaigns, and Public ICO Pool (SPHINX Foundation is never sold).',
            });
            return;
          }
          if (seenPools.has(item.poolId)) {
            res.status(400).json({ error: `Duplicate seller pool entry: ${SELLER_POOL_CATALOG[item.poolId].label}.` });
            return;
          }
          seenPools.add(item.poolId);
          const allocScaled = parseDecimalScaled(String(item.allocationSpx ?? '0'));
          if (allocScaled === null || allocScaled < 0n) {
            res.status(400).json({
              error: `Invalid SPX amount for ${SELLER_POOL_CATALOG[item.poolId].label}.`,
            });
            return;
          }
          if (allocScaled > 0n) {
            sellerTotalScaled += allocScaled;
            parsedSources.push({
              poolId: item.poolId,
              label: SELLER_POOL_CATALOG[item.poolId].label,
              allocationSpx: formatDecimalScaled(allocScaled),
            });
          }
        }

        if (parsedSources.length === 0 || sellerTotalScaled <= 0n) {
          res.status(400).json({ error: 'At least one seller pool must allocate SPX > 0 in this batch.' });
          return;
        }

        const capScaled = parseDecimalScaled(nextCapSpx) ?? 0n;
        if (sellerTotalScaled !== capScaled) {
          res.status(400).json({
            error: `Seller allocations (${formatDecimalScaled(sellerTotalScaled)} SPX) must match Batch Cap (${nextCapSpx} SPX).`,
          });
          return;
        }

        // Enforce cross-batch ceiling: no pool may commit more SPX across all 3 batches than its Genesis supply
        for (const poolId of ALLOWED_SELLER_POOL_IDS) {
          const otherBatchesTotal = state.batches
            .filter((b) => b.id !== batch.id)
            .reduce(
              (sum, b) =>
                sum +
                b.sellerSources
                  .filter((s) => s.poolId === poolId)
                  .reduce((acc, s) => acc + (parseDecimalScaled(s.allocationSpx) ?? 0n), 0n),
              0n
            );
          const thisBatchTotal =
            parseDecimalScaled(
              parsedSources.find((s) => s.poolId === poolId)?.allocationSpx ?? '0'
            ) ?? 0n;
          const genesisCeiling = parseDecimalScaled(SELLER_POOL_CATALOG[poolId].genesisSpx) ?? 0n;
          if (otherBatchesTotal + thisBatchTotal > genesisCeiling) {
            res.status(400).json({
              error: `${SELLER_POOL_CATALOG[poolId].label} total across all batches (${formatDecimalScaled(otherBatchesTotal + thisBatchTotal)} SPX) exceeds its Genesis allocation (${SELLER_POOL_CATALOG[poolId].genesisSpx} SPX).`,
            });
            return;
          }
        }

        nextSellerSources = parsedSources;
        changes.push(
          `sellers=[${parsedSources.map((s) => `${s.label}:${s.allocationSpx}`).join(', ')}]`
        );
      } else if (req.body?.capSpx !== undefined) {
        const capScaled = parseDecimalScaled(nextCapSpx) ?? 0n;
        const currentSellerSum = batch.sellerSources.reduce(
          (sum, s) => sum + (parseDecimalScaled(s.allocationSpx) ?? 0n),
          0n
        );
        if (capScaled !== currentSellerSum) {
          res.status(400).json({
            error: `Please update seller pool allocations so their total matches the new Batch Cap (${nextCapSpx} SPX).`,
          });
          return;
        }
      }

      // Enforce fail-closed seller pool invariant: NO batch may be Open while seller pools are blank or mismatched.
      if (nextStatus === 'Open') {
        const capScaledCheck = parseDecimalScaled(nextCapSpx) ?? 0n;
        const sellerSumCheck = nextSellerSources.reduce(
          (sum, s) => sum + (parseDecimalScaled(s.allocationSpx) ?? 0n),
          0n
        );
        if (nextSellerSources.length === 0 || sellerSumCheck <= 0n) {
          res.status(409).json({
            code: 'SELLER_POOLS_REQUIRED',
            error:
              'Cannot open this batch while its seller pools are blank. Assign approved seller pool allocations summing to the batch cap first.',
          });
          return;
        }
        if (sellerSumCheck !== capScaledCheck) {
          res.status(409).json({
            code: 'SELLER_POOLS_MISMATCH',
            error: `Cannot open this batch because seller allocations (${formatDecimalScaled(sellerSumCheck)} SPX) do not match the batch cap (${nextCapSpx} SPX).`,
          });
          return;
        }
      }

      const nowIso = new Date().toISOString();
      batch.enabled = nextEnabled;
      batch.status = nextStatus;
      batch.priceUsdt = nextPriceUsdt;
      if (nextStatus === 'Open' && !batch.priceLocked) {
        batch.priceLocked = true;
        batch.priceLockedAt = nowIso;
        changes.push('priceLocked=true');
      }
      batch.capSpx = nextCapSpx;
      batch.minUsdt = nextMinUsdt;
      batch.maxUsdt = nextMaxUsdt;
      batch.startDate = nextStartDate;
      batch.endDate = nextEndDate;
      batch.sellerSources = nextSellerSources;
      batch.updatedAt = nowIso;

      appendAudit(
        req.user!.email,
        'owner',
        'BATCH_UPDATED',
        batch.id,
        `Updated ${batch.shortName}: ${changes.join(', ') || 'no changes'}`
      );
      persistIcoState();
      res.json({ batch: serializeBatchWithMetrics(batch) });
    });
  });

  // ── Owner: Verify or Reject an Investor Order ──
  router.post('/owner/orders/:orderId/review', rateLimitIco('owner-review', 30), async (req, res) => {
    const orderId = cleanText(req.params.orderId, 40);
    const decision = String(req.body?.decision ?? '').trim();
    const note = cleanText(req.body?.note, 300);

    if (decision !== 'verify' && decision !== 'reject') {
      res.status(400).json({ error: 'Decision must be "verify" or "reject".' });
      return;
    }

    await withIcoLock(() => {
      const state = getIcoState();
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      if (order.paymentStatus !== 'Pending Verification') {
        res.status(409).json({ error: `Order has already been ${order.paymentStatus}.` });
        return;
      }

      const now = new Date().toISOString();
      order.reviewedByEmail = req.user!.email;
      order.reviewedAt = now;

      if (decision === 'verify') {
        order.paymentStatus = 'Verified';
        order.claimStatus =
          state.mainnet.mainnetLaunched && state.mainnet.claimEnabled
            ? 'Eligible'
            : 'Locked (Pre-Mainnet)';
        order.adminNotes = note || undefined;
        appendAudit(
          req.user!.email,
          'owner',
          'ORDER_VERIFIED',
          order.id,
          `Verified ${order.amountUsdt} USDT (${order.spxAllocation} SPX) for ${order.investorEmail} (FP: ${order.bindingFingerprintSnapshot})`
        );
      } else {
        order.paymentStatus = 'Rejected';
        order.claimStatus = 'Locked (Pre-Mainnet)';
        order.rejectionReason = note || 'Payment could not be verified on-chain.';
        appendAudit(
          req.user!.email,
          'owner',
          'ORDER_REJECTED',
          order.id,
          `Rejected ${order.id} for ${order.investorEmail}: ${order.rejectionReason}`
        );
      }

      persistIcoState();
      res.json({ order });
    });
  });

  // ── Owner: Mark a Claim Requested Order as Distributed on Mainnet ──
  router.post('/owner/orders/:orderId/disburse', rateLimitIco('owner-disburse', 30), async (req, res) => {
    const orderId = cleanText(req.params.orderId, 40);
    const claimTxHash = cleanText(req.body?.claimTxHash, 128);

    if (!isValidMainnetTxHash(claimTxHash)) {
      res.status(400).json({ error: 'Provide a valid 64-character hex Mainnet transaction hash.' });
      return;
    }

    await withIcoLock(() => {
      const state = getIcoState();
      if (!state.mainnet.mainnetLaunched || !state.mainnet.claimEnabled) {
        res.status(409).json({ error: 'Mainnet and claim distribution must be enabled first.' });
        return;
      }
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      if (order.paymentStatus !== 'Verified' || order.claimStatus !== 'Claim Requested') {
        res.status(409).json({ error: 'Order must be verified and have an active claim request.' });
        return;
      }

      const canonicalClaimHash = canonicalizeMainnetTxHash(claimTxHash);
      const duplicateClaim = state.orders.some(
        (o) =>
          o.id !== order.id &&
          o.claimTxHash &&
          canonicalizeMainnetTxHash(o.claimTxHash) === canonicalClaimHash
      );
      if (duplicateClaim) {
        res.status(409).json({ error: 'That Mainnet distribution transaction hash has already been recorded.' });
        return;
      }

      order.claimStatus = 'Distributed';
      order.claimTxHash = claimTxHash.trim().toLowerCase();
      order.distributedAt = new Date().toISOString();

      appendAudit(
        req.user!.email,
        'owner',
        'CLAIM_DISTRIBUTED',
        order.id,
        `Disbursed ${order.spxAllocation} SPX to ${order.spifAddressSnapshot.slice(0, 14)}… (tx: ${claimTxHash.slice(0, 14)}…)`
      );
      persistIcoState();
      res.json({ order });
    });
  });

  // ── Owner: Unlock an Investor Key Binding (Audited Recovery) ──
  router.post('/owner/investors/:uidHash/unlock-key', rateLimitIco('owner-unlock-key', 10), async (req, res) => {
    const uidHash = cleanText(req.params.uidHash, 64);
    await withIcoLock(() => {
      const state = getIcoState();
      const binding = state.keyBindings.find((b) => b.uidHash === uidHash);
      if (!binding) {
        res.status(404).json({ error: 'Investor key binding not found.' });
        return;
      }
      const hasDistributed = state.orders.some(
        (o) => o.uid === binding.uid && o.claimStatus === 'Distributed'
      );
      if (hasDistributed) {
        res.status(409).json({
          error: 'Cannot unlock key binding after Mainnet SPX has already been distributed.',
        });
        return;
      }
      const hasClaimInFlight = state.orders.some(
        (o) => o.uid === binding.uid && o.claimStatus === 'Claim Requested'
      );
      if (hasClaimInFlight) {
        res.status(409).json({
          error: 'Cannot unlock key binding while a Mainnet claim request is awaiting disbursement.',
        });
        return;
      }
      binding.locked = false;
      binding.unlockedByOwnerAt = new Date().toISOString();
      binding.updatedAt = binding.unlockedByOwnerAt;

      appendAudit(
        req.user!.email,
        'owner',
        'KEY_UNLOCKED',
        uidHash,
        `Unlocked public key binding for ${binding.email} to allow recovery update.`
      );
      persistIcoState();
      res.json({ ok: true });
    });
  });

  // ── Owner: Direct Treasury Update Disabled (Use 2-Approval 24-Hour Timelock) ──
  router.put('/owner/treasury', rateLimitIco('owner-treasury', 15), (_req, res) => {
    res.status(409).json({
      code: 'TREASURY_TIMELOCK_REQUIRED',
      error:
        'Direct treasury updates are disabled. Submit a proposal via POST /api/ico/owner/treasury/proposals, obtain a second approval, and wait 24 hours before executing.',
    });
  });

  // ── Owner: Update Mainnet Launch & Claim State ──
  router.put('/owner/mainnet', rateLimitIco('owner-mainnet', 10), async (req, res) => {
    await withIcoLock(() => {
      const state = getIcoState();
      const nextLaunched =
        typeof req.body?.mainnetLaunched === 'boolean'
          ? req.body.mainnetLaunched
          : state.mainnet.mainnetLaunched;
      const nextClaimEnabled =
        typeof req.body?.claimEnabled === 'boolean'
          ? req.body.claimEnabled
          : state.mainnet.claimEnabled;

      if (nextClaimEnabled && !nextLaunched) {
        res.status(400).json({
          error: 'Mainnet Genesis must be marked launched before enabling SPX claims.',
        });
        return;
      }

      const now = new Date().toISOString();
      if (nextLaunched && !state.mainnet.mainnetLaunched) {
        state.mainnet.launchedAt = now;
      }
      state.mainnet.mainnetLaunched = nextLaunched;
      state.mainnet.claimEnabled = nextClaimEnabled;
      if (req.body?.networkLabel !== undefined) {
        state.mainnet.networkLabel = cleanText(req.body.networkLabel, 80) || state.mainnet.networkLabel;
      }
      if (req.body?.genesisBlockRef !== undefined) {
        state.mainnet.genesisBlockRef = cleanText(req.body.genesisBlockRef, 128);
      }
      if (req.body?.announcement !== undefined) {
        state.mainnet.announcement = cleanText(req.body.announcement, 300);
      }
      state.mainnet.updatedAt = now;
      syncOrderClaimEligibility();

      appendAudit(
        req.user!.email,
        'owner',
        'MAINNET_CONFIG_UPDATED',
        'mainnet',
        `mainnetLaunched=${nextLaunched}, claimEnabled=${nextClaimEnabled}`
      );
      persistIcoState();
      res.json({ mainnet: state.mainnet });
    });
  });

  // ── Owner: Export Safe Genesis Distribution CSV (Formula-Injection Hardened) ──
  router.get('/owner/export/distribution.csv', rateLimitIco('owner-export', 15), (req, res) => {
    const state = getIcoState();
    const header = [
      'UID Hash',
      'Investor Email',
      'SPIF Address',
      'Public Key (Hex)',
      'Binding Fingerprint',
      'Key Locked',
      'Verified SPX',
      'Claim Requested SPX',
      'Distributed SPX',
    ];
    const rows = state.keyBindings.map((b) => {
      const orders = state.orders.filter((o) => o.uid === b.uid);
      let verified = 0n;
      let requested = 0n;
      let distributed = 0n;
      for (const o of orders) {
        const spx = parseDecimalScaled(o.spxAllocation) ?? 0n;
        if (o.paymentStatus === 'Verified') {
          verified += spx;
          if (o.claimStatus === 'Claim Requested') requested += spx;
          if (o.claimStatus === 'Distributed') distributed += spx;
        }
      }
      return [
        b.uidHash,
        b.email,
        b.spifAddress,
        b.publicKeyHex,
        b.bindingFingerprint,
        b.locked ? 'Yes' : 'No',
        formatDecimalScaled(verified),
        formatDecimalScaled(requested),
        formatDecimalScaled(distributed),
      ];
    });

    const csv = [header, ...rows]
      .map((cols) => cols.map(escapeCsvCell).join(','))
      .join('\r\n');

    appendAudit(
      req.user!.email,
      'owner',
      'DISTRIBUTION_CSV_EXPORTED',
      'export',
      `Exported ${rows.length} bound investor row(s)`
    );
    persistIcoState();

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="sphinx-genesis-distribution.csv"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(csv);
  });

  return router;
}
