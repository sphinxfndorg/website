import { configuredSpifSiteDomain } from './environment.js';
import {
  ALLOWED_PAYMENT_NETWORKS,
  ASSET_NETWORK_CONFIGS,
  MAX_PRICE_FEED_AGE_MS,
  QUOTE_LOCK_TTL_MS,
  ZEC_ADDRESS_GAP_LIMIT,
  computeSpxUnitsFromAsset,
  computeUsdMicroFromAsset,
  deriveDepositAddressForNetwork,
  evaluateMultiAssetSettlement,
  fetchAssetUsdPriceSample,
  formatFixedUnits,
  getAssetNetworkConfig,
  isPriceFeedFresh,
  parseDecimalToUnits,
  resolveConfiguredXpub,
  resolveExpectedTokenContractForNetwork,
  verifyDepositOnChain,
} from './ico-checkout.js';
import { consumeOwnerActionGrant, enforceOwnerPasskeyIfRequired, handleGovernanceRoutes } from './governance.js';
import {
  buildOpsStatusSnapshot,
  checkOpsRateLimit,
  drainAlertOutbox,
  enqueueAlert,
  getPaymentKillSwitch,
  recordErrorEvent,
  sanitizeAuditDetails,
  setPaymentKillSwitch,
} from './ops.js';

const NETWORKS = [
  'Ethereum (ERC-20)', 'Arbitrum One', 'BNB Smart Chain (BEP-20)', 'Polygon (POS)', 'TRON (TRC-20)',
];
const DEFAULT_NOTIFICATIONS = { paymentUpdates: true, stageAlerts: true, mainnetLaunch: true, securityAlerts: true };
const EXPLORERS = {
  'Ethereum (ERC-20)': ['https://etherscan.io/tx/', 12],
  'Arbitrum One': ['https://arbiscan.io/tx/', 20],
  'BNB Smart Chain (BEP-20)': ['https://bscscan.com/tx/', 15],
  'Polygon (POS)': ['https://polygonscan.com/tx/', 32],
  'TRON (TRC-20)': ['https://tronscan.org/#/transaction/', 19],
};

const json = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
});
const fail = (message, status = 400) => json({ error: message }, status);
const realPaymentsEnabled = (env) => env.PAYMENTS_ENABLED === 'true';
const nowIso = () => new Date().toISOString();
const newId = (prefix) => `${prefix}-${crypto.randomUUID()}`;
const readJson = async (request, maximumBytes = 32_768) => {
  const contentLength = request.headers.get('content-length');
  if (contentLength !== null && (!/^\d+$/.test(contentLength) || Number(contentLength) > maximumBytes)) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maximumBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
};

function safeJson(value, fallback) {
  try { return JSON.parse(value); } catch { return fallback; }
}

function parseUnits(value, decimals) {
  if (typeof value !== 'string' || !/^\d+(\.\d+)?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  if (fraction.length > decimals) return null;
  return BigInt(whole) * (10n ** BigInt(decimals)) + BigInt((fraction + '0'.repeat(decimals)).slice(0, decimals) || '0');
}

function formatUnits(value, decimals) {
  const base = 10n ** BigInt(decimals);
  const whole = value / base;
  const fraction = (value % base).toString().padStart(decimals, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : String(whole);
}

function allocationUnits(amountMicros, price) {
  const priceUnits = parseUnits(price, 18);
  if (!priceUnits || priceUnits <= 0n) return null;
  return (amountMicros * 10n ** 20n) / priceUnits;
}

function isValidWallet(network, address) {
  if (typeof address !== 'string') return false;
  if (network === 'TRON (TRC-20)') return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address);
  return /^0x[a-f0-9]{40}$/i.test(address);
}

function isNetworkTreasuryConfigured(network, entry, env, treasuryCfg) {
  const hasStaticUsdt = Boolean(
    NETWORKS.includes(network) &&
    entry?.address?.trim() &&
    entry?.contractAddress?.trim() &&
    isValidWallet(network, entry.address.trim()) &&
    isValidWallet(network, entry.contractAddress.trim())
  );
  if (hasStaticUsdt) return true;
  if (env && resolveConfiguredXpub(network, env, treasuryCfg)) return true;
  return false;
}

function rowToOrder(row) {
  return {
    id: row.id,
    investorId: row.investor_id,
    saleStageId: row.sale_stage_id,
    asset: row.asset,
    network: row.network,
    assetDecimals: row.asset_decimals,
    tokenContract: row.token_contract || null,
    depositAddress: row.deposit_address,
    derivationPath: row.derivation_path,
    chainMode: row.chain_mode,
    minConfirmations: row.min_confirmations,
    requiresDualSource: Boolean(row.requires_dual_source),
    expectedAmount: formatFixedUnits(BigInt(row.expected_amount_units), row.asset_decimals),
    receivedAmount: formatFixedUnits(BigInt(row.received_amount_units || '0'), row.asset_decimals),
    refundAmount: formatFixedUnits(BigInt(row.refund_amount_units || '0'), row.asset_decimals),
    rateUsd: formatFixedUnits(BigInt(row.rate_usd_micro), 6),
    tokenPriceUsd: formatFixedUnits(BigInt(row.token_price_usd_micro), 6),
    lockedUsd: formatFixedUnits(BigInt(row.locked_usd_micro), 6),
    reservedSpx: formatFixedUnits(BigInt(row.reserved_spx_units), 8),
    creditedSpx: formatFixedUnits(BigInt(row.credited_spx_units || '0'), 8),
    quoteCreatedAt: new Date(row.quote_created_at_ms).toISOString(),
    quoteExpiresAt: new Date(row.quote_expires_at_ms).toISOString(),
    txHash: row.tx_hash || null,
    blockHeight: row.block_height ?? null,
    blockHash: row.block_hash || null,
    confirmations: row.confirmations,
    sourceCount: row.source_count,
    sourcesAgreed: Boolean(row.sources_agreed),
    paymentStatus: row.payment_status,
    settlementOutcome: row.settlement_outcome || null,
    previouslyConfirmed: Boolean(row.previously_confirmed),
    lastVerifiedAt: row.last_verified_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildPublicCheckoutRoutes(env, treasuryCfg) {
  return ALLOWED_PAYMENT_NETWORKS.map((network) => {
    const cfg = ASSET_NETWORK_CONFIGS[network];
    const configured = isNetworkTreasuryConfigured(network, treasuryCfg?.networks?.[network], env, treasuryCfg);
    return {
      network: cfg.network,
      asset: cfg.asset,
      name: cfg.name,
      decimals: cfg.decimals,
      tokenStandard: cfg.tokenStandard,
      minConfirmations: cfg.minConfirmations,
      requiresDualSource: cfg.requiresDualSource,
      publicVisibilityNotice: cfg.publicVisibilityNotice || null,
      xpubEnvVar: cfg.xpubEnvVar,
      configured,
      availabilityLabel: configured ? 'Available' : 'Not yet available',
    };
  });
}

function normalizeSpifAddress(value) {
  if (typeof value !== 'string') return null;
  const compact = value.trim().toUpperCase().replace(/[\s-]/g, '');
  if (!/^SPIF[0-9A-F]{64}$/.test(compact)) return null;
  return `SPIF ${compact.slice(4).match(/.{4}/g).join(' ')}`;
}

function spifVerifierUrl(env) {
  if (typeof env.SPIF_VERIFIER_URL !== 'string' || !env.SPIF_VERIFIER_URL.trim()) return null;
  try {
    const url = new URL(env.SPIF_VERIFIER_URL);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return null;
    return url.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

async function rateLimit(env, key, maximum, windowSeconds = 900) {
  const keyHash = await digestToken(key);
  const now = Math.floor(Date.now() / 1000);
  const previous = await env.DB.prepare('SELECT attempts,window_started_at AS started,locked_until AS locked FROM login_attempts WHERE key_hash=?').bind(keyHash).first();
  if (previous?.locked > now) return false;
  const started = previous && now - previous.started < windowSeconds ? previous.started : now;
  const attempts = started === previous?.started ? previous.attempts + 1 : 1;
  await env.DB.prepare(`INSERT INTO login_attempts (key_hash,attempts,window_started_at,locked_until) VALUES (?,?,?,?)
    ON CONFLICT(key_hash) DO UPDATE SET attempts=excluded.attempts,window_started_at=excluded.window_started_at,locked_until=excluded.locked_until`)
    .bind(keyHash, attempts, started, attempts >= maximum ? now + windowSeconds : 0).run();
  return attempts <= maximum;
}

function rowToInvestor(row) {
  return {
    id: row.id, name: row.name, email: row.email, walletAddress: row.wallet_address,
    spifAddress: row.spif_address || '', spifStatus: row.spif_status || 'unverified',
    preferredNetwork: row.preferred_network, registrationDate: row.registration_date,
    accountStatus: row.account_status, twoFactorEnabled: Boolean(row.two_factor_enabled),
    notifications: safeJson(row.notifications_json, DEFAULT_NOTIFICATIONS), country: row.country,
    investorType: row.investor_type,
    allowedStageId: row.allowed_stage_id || 'public',
  };
}

function rowToStage(row) {
  return {
    id: row.id, name: row.name, shortName: row.short_name, tokenPrice: row.token_price,
    status: row.status, enabled: Boolean(row.enabled), minInvestmentUsdt: row.min_investment_usdt,
    maxInvestmentUsdt: row.max_investment_usdt, tokenAllocationCap: row.token_allocation_cap,
    startDate: row.start_date, endDate: row.end_date, description: row.description,
  };
}

function rowToInvestment(row) {
  const history = [{
    timestamp: row.submitted_at, status: 'Pending Verification', actor: row.investor_id,
    note: 'Payment submitted by investor; awaiting manual review.',
  }];
  if (row.reviewed_at) history.push({
    timestamp: row.reviewed_at, status: row.payment_status, actor: row.reviewed_by_email || 'admin',
    note: row.rejection_reason || row.admin_notes || '',
  });
  return {
    id: row.id, investorId: row.investor_id, investorName: row.investor_name,
    saleStageId: row.sale_stage_id, saleStageName: row.stage_name,
    tokenPriceSnapshot: row.token_price_snapshot, usdtAmount: row.amount_usdt,
    spxAllocation: row.allocation_spx, paymentStatus: row.payment_status,
    allocationStatus: row.payment_status === 'Verified' ? 'Confirmed' : row.payment_status === 'Rejected' ? 'Cancelled' : 'Pending Verification',
    distributionStatus: 'Disabled', investmentDate: row.submitted_at, network: row.chain,
    senderWallet: row.sender_wallet, treasuryWallet: row.treasury_wallet || '', txHash: row.tx_hash,
    adminNotes: row.admin_notes || undefined, rejectionReason: row.rejection_reason || undefined,
    verificationHistory: history,
  };
}

async function getConfig(env) {
  const rows = await env.DB.prepare('SELECT key, value_json FROM portal_config').all();
  return Object.fromEntries(rows.results.map((row) => [row.key, safeJson(row.value_json, {})]));
}

function auditStatement(env, user, action, targetId, details, timestamp = nowIso()) {
  return env.DB.prepare(`INSERT INTO audit_events (timestamp, actor_user_id, actor_email, action, target_id, details)
    VALUES (?, ?, ?, ?, ?, ?)`).bind(timestamp, user.id, user.email, action, targetId, sanitizeAuditDetails(details, 1000));
}

async function writeAudit(env, user, action, targetId, details) {
  await auditStatement(env, user, action, targetId, details).run();
}

async function isAdmin(user) {
  return user?.role === 'admin';
}

const ASSET_DISPLAY_NAMES = {
  ZEC: 'Zcash',
  BTC: 'Bitcoin',
  ETH: 'Ethereum',
  USDT: 'Tether USD',
};
const ALLOWED_TREASURY_ASSETS = ['USDT', 'ETH', 'BTC', 'ZEC'];
const ALLOWED_TREASURY_ASSET_SET = new Set(ALLOWED_TREASURY_ASSETS);

const STAGE_SELLER_DEFAULTS = {
  angel: [],
  private: [],
  public: [],
};

let stageSellersOverrideForTests = null;
export function setStageSellersForTests(override) {
  stageSellersOverrideForTests = override;
}
function activeStageSellers(stageId) {
  const source = stageSellersOverrideForTests || STAGE_SELLER_DEFAULTS;
  return source[stageId] || [];
}

const SELLER_GENESIS_SPX = {
  founder_lead: '30000000',
  cofounders: '95000000',
  development_fund: '200000000',
  contributors: '90000000',
  campaigns: '35000000',
  public_ico_pool: '200000000',
};

function pctScaled(numerator, denominator) {
  if (denominator <= 0n || numerator <= 0n) return 0;
  const basis = Number((numerator * 10000n) / denominator) / 100;
  return basis > 100 ? 100 : basis;
}

function computeStageSellers(stageId, verifiedSpxScaled, pendingSpxScaled) {
  const sources = STAGE_SELLER_DEFAULTS[stageId] || [];
  const totalAllocScaled = sources.reduce(
    (sum, [, , alloc]) => sum + (parseUnits(alloc, 8) ?? 0n),
    0n,
  );
  let verifiedRemainder = verifiedSpxScaled;
  let pendingRemainder = pendingSpxScaled;

  return sources.map(([poolId, label, allocText], idx) => {
    const allocScaled = parseUnits(allocText, 8) ?? 0n;
    const isLast = idx === sources.length - 1;
    const verifiedFromPool =
      totalAllocScaled <= 0n || allocScaled <= 0n
        ? 0n
        : isLast
          ? verifiedRemainder
          : (verifiedSpxScaled * allocScaled) / totalAllocScaled;
    const pendingFromPool =
      totalAllocScaled <= 0n || allocScaled <= 0n
        ? 0n
        : isLast
          ? pendingRemainder
          : (pendingSpxScaled * allocScaled) / totalAllocScaled;
    verifiedRemainder -= verifiedFromPool;
    pendingRemainder -= pendingFromPool;
    const remainingFromPool = allocScaled - verifiedFromPool - pendingFromPool;
    const genesisScaled = parseUnits(SELLER_GENESIS_SPX[poolId] || '0', 8) ?? 0n;

    return {
      poolId,
      label,
      allocationSpx: formatUnits(allocScaled, 8),
      soldSpx: formatUnits(verifiedFromPool, 8),
      pendingSpx: formatUnits(pendingFromPool, 8),
      remainingSpx: formatUnits(remainingFromPool > 0n ? remainingFromPool : 0n, 8),
      percentOfBatch: pctScaled(allocScaled, totalAllocScaled),
      percentSoldOfSource: pctScaled(verifiedFromPool, allocScaled),
      percentOfGenesisPool: pctScaled(allocScaled, genesisScaled),
    };
  });
}

async function buildPublicTreasurySnapshot(env) {
  const [stageRows, invRows, orderRows, treasuryRow] = await Promise.all([
    env.DB.prepare("SELECT id, name, short_name, token_price, status, enabled, token_allocation_cap, start_date, end_date FROM sale_stages ORDER BY CASE id WHEN 'angel' THEN 1 WHEN 'private' THEN 2 ELSE 3 END").all(),
    env.DB.prepare("SELECT sale_stage_id, chain, asset, amount_usdt, token_price_snapshot, allocation_spx, payment_status FROM investments WHERE payment_status IN ('Verified', 'Pending')").all(),
    env.DB.prepare("SELECT sale_stage_id, network, asset, asset_decimals, expected_amount_units, received_amount_units, token_price_usd_micro, reserved_spx_units, credited_spx_units, payment_status FROM ico_orders WHERE payment_status IN ('Confirmed', 'Pending Verification')").all(),
    env.DB.prepare("SELECT value_json FROM portal_config WHERE key='treasury'").first(),
  ]);

  const treasuryCfg = safeJson(treasuryRow?.value_json, { networks: {} });
  const stageAgg = new Map();
  for (const row of stageRows.results || []) {
    stageAgg.set(row.id, {
      verifiedSpx: 0n,
      pendingSpx: 0n,
      raisedUsdt: 0n,
      pendingUsdt: 0n,
      verifiedOrders: 0,
      pendingOrders: 0,
    });
  }

  const assetMap = new Map();
  for (const symbol of ALLOWED_TREASURY_ASSETS) {
    const networks = new Map();
    for (const network of ALLOWED_PAYMENT_NETWORKS) {
      if (ASSET_NETWORK_CONFIGS[network].asset === symbol) {
        networks.set(network, { verified: 0n, pending: 0n, orderCount: 0, pendingOrderCount: 0 });
      }
    }
    assetMap.set(symbol, {
      symbol,
      name: ASSET_DISPLAY_NAMES[symbol],
      verifiedAmount: 0n,
      pendingAmount: 0n,
      verifiedUsd: 0n,
      orderCount: 0,
      pendingOrderCount: 0,
      networks,
    });
  }

  let totalVerifiedUsd = 0n;
  let totalPendingUsd = 0n;
  let totalVerifiedSpx = 0n;
  let totalPendingSpx = 0n;
  let totalVerifiedOrderCount = 0;
  let totalPendingOrderCount = 0;

  for (const row of invRows.results || []) {
    const rawSymbol = String(row.asset || 'USDT').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!ALLOWED_TREASURY_ASSET_SET.has(rawSymbol)) continue;
    const assetEntry = assetMap.get(rawSymbol);
    const amountScaled = parseUnits(String(row.amount_usdt ?? '0'), 8) ?? 0n;
    const spxScaled = parseUnits(String(row.allocation_spx ?? '0'), 8) ?? 0n;
    const priceScaled = parseUnits(String(row.token_price_snapshot ?? '0'), 6) ?? 0n;
    const usdScaled = rawSymbol === 'USDT'
      ? (parseUnits(String(row.amount_usdt ?? '0'), 6) ?? (spxScaled * priceScaled) / 100_000_000n)
      : (spxScaled * priceScaled) / 100_000_000n;
    const network = String(row.chain || 'Unknown').slice(0, 64);
    const netEntry = assetEntry.networks.get(network) || { verified: 0n, pending: 0n, orderCount: 0, pendingOrderCount: 0 };
    const stageEntry = stageAgg.get(row.sale_stage_id);

    if (row.payment_status === 'Verified') {
      assetEntry.verifiedAmount += amountScaled;
      assetEntry.verifiedUsd += usdScaled;
      totalVerifiedUsd += usdScaled;
      assetEntry.orderCount += 1;
      netEntry.verified += amountScaled;
      netEntry.orderCount += 1;
      totalVerifiedSpx += spxScaled;
      totalVerifiedOrderCount += 1;
      if (stageEntry) {
        stageEntry.verifiedSpx += spxScaled;
        stageEntry.raisedUsdt += usdScaled;
        stageEntry.verifiedOrders += 1;
      }
    } else if (row.payment_status === 'Pending') {
      assetEntry.pendingAmount += amountScaled;
      totalPendingUsd += usdScaled;
      assetEntry.pendingOrderCount += 1;
      netEntry.pending += amountScaled;
      netEntry.pendingOrderCount += 1;
      totalPendingSpx += spxScaled;
      totalPendingOrderCount += 1;
      if (stageEntry) {
        stageEntry.pendingSpx += spxScaled;
        stageEntry.pendingUsdt += usdScaled;
        stageEntry.pendingOrders += 1;
      }
    }
    assetEntry.networks.set(network, netEntry);
  }

  for (const row of orderRows.results || []) {
    const rawSymbol = String(row.asset || '').trim().toUpperCase();
    if (!ALLOWED_TREASURY_ASSET_SET.has(rawSymbol)) continue;
    const assetEntry = assetMap.get(rawSymbol);
    const decimals = Number(row.asset_decimals || 8);
    const rawAmt = row.payment_status === 'Confirmed'
      ? BigInt(row.received_amount_units || row.expected_amount_units || '0')
      : BigInt(row.expected_amount_units || '0');
    const amountScaled = decimals === 8
      ? rawAmt
      : decimals < 8
        ? rawAmt * 10n ** BigInt(8 - decimals)
        : rawAmt / 10n ** BigInt(decimals - 8);
    const spxScaled = row.payment_status === 'Confirmed'
      ? BigInt(row.credited_spx_units || '0')
      : BigInt(row.reserved_spx_units || '0');
    const priceScaled = BigInt(row.token_price_usd_micro || '0');
    const usdScaled = (spxScaled * priceScaled) / 100_000_000n;
    const network = String(row.network || 'Unknown').slice(0, 64);
    const netEntry = assetEntry.networks.get(network) || { verified: 0n, pending: 0n, orderCount: 0, pendingOrderCount: 0 };
    const stageEntry = stageAgg.get(row.sale_stage_id);

    if (row.payment_status === 'Confirmed') {
      assetEntry.verifiedAmount += amountScaled;
      assetEntry.verifiedUsd += usdScaled;
      totalVerifiedUsd += usdScaled;
      assetEntry.orderCount += 1;
      netEntry.verified += amountScaled;
      netEntry.orderCount += 1;
      totalVerifiedSpx += spxScaled;
      totalVerifiedOrderCount += 1;
      if (stageEntry) {
        stageEntry.verifiedSpx += spxScaled;
        stageEntry.raisedUsdt += usdScaled;
        stageEntry.verifiedOrders += 1;
      }
    } else if (row.payment_status === 'Pending Verification') {
      assetEntry.pendingAmount += amountScaled;
      totalPendingUsd += usdScaled;
      assetEntry.pendingOrderCount += 1;
      netEntry.pending += amountScaled;
      netEntry.pendingOrderCount += 1;
      totalPendingSpx += spxScaled;
      totalPendingOrderCount += 1;
      if (stageEntry) {
        stageEntry.pendingSpx += spxScaled;
        stageEntry.pendingUsdt += usdScaled;
        stageEntry.pendingOrders += 1;
      }
    }
    assetEntry.networks.set(network, netEntry);
  }

  let totalSaleCapSpx = 0n;
  const stagePrep = (stageRows.results || []).map((row) => {
    const capScaled = parseUnits(String(row.token_allocation_cap ?? '0'), 8) ?? 0n;
    totalSaleCapSpx += capScaled;
    const agg = stageAgg.get(row.id) || { verifiedSpx: 0n, pendingSpx: 0n, raisedUsdt: 0n, pendingUsdt: 0n, verifiedOrders: 0, pendingOrders: 0 };
    const remaining = capScaled - agg.verifiedSpx - agg.pendingSpx;
    const effectiveStatus = capScaled > 0n && agg.verifiedSpx >= capScaled ? 'Sold Out' : row.status;
    return {
      id: row.id,
      name: row.name,
      shortName: row.short_name,
      status: effectiveStatus,
      enabled: Boolean(row.enabled),
      priceUsdt: String(row.token_price ?? '0'),
      capSpx: String(row.token_allocation_cap ?? '0'),
      verifiedSpx: formatUnits(agg.verifiedSpx, 8),
      pendingSpx: formatUnits(agg.pendingSpx, 8),
      remainingSpx: formatUnits(remaining > 0n ? remaining : 0n, 8),
      raisedUsdt: formatUnits(agg.raisedUsdt, 6),
      raisedUsdValue: formatUnits(agg.raisedUsdt, 6),
      pendingUsdt: formatUnits(agg.pendingUsdt, 6),
      pendingUsdValue: formatUnits(agg.pendingUsdt, 6),
      percentOfStageSold: pctScaled(agg.verifiedSpx, capScaled),
      percentOfStageFilled: pctScaled(agg.verifiedSpx + agg.pendingSpx, capScaled),
      verifiedOrderCount: agg.verifiedOrders,
      pendingOrderCount: agg.pendingOrders,
      sellers: computeStageSellers(row.id, agg.verifiedSpx, agg.pendingSpx),
      startDate: row.start_date || '',
      endDate: row.end_date || '',
      _verifiedSpx: agg.verifiedSpx,
    };
  });

  const stages = stagePrep.map(({ _verifiedSpx, ...rest }) => ({
    ...rest,
    percentOfTotalSale: pctScaled(_verifiedSpx, totalSaleCapSpx),
  }));

  const assets = Array.from(assetMap.values()).map((entry) => {
    const networks = Array.from(entry.networks.entries()).map(([network, net]) => {
      const configured = isNetworkTreasuryConfigured(network, treasuryCfg?.networks?.[network], env, treasuryCfg);
      return {
        network,
        amount: formatUnits(net.verified, 8),
        pendingAmount: formatUnits(net.pending, 8),
        orderCount: net.orderCount,
        pendingOrderCount: net.pendingOrderCount,
        configured,
        availabilityLabel: configured ? 'Available' : 'Not yet available',
      };
    });
    const assetConfigured = networks.some((n) => n.configured);
    return {
      symbol: entry.symbol,
      name: entry.name,
      amount: formatUnits(entry.verifiedAmount, 8),
      pendingAmount: formatUnits(entry.pendingAmount, 8),
      usdValue: formatUnits(entry.verifiedUsd, 6),
      percentOfTreasury: pctScaled(entry.verifiedUsd, totalVerifiedUsd),
      orderCount: entry.orderCount,
      pendingOrderCount: entry.pendingOrderCount,
      isTrackedDefault: true,
      configured: assetConfigured,
      availabilityLabel: assetConfigured ? 'Available' : 'Not yet available',
      networks,
    };
  });

  return {
    updatedAt: nowIso(),
    totals: {
      verifiedUsdEquivalent: formatUnits(totalVerifiedUsd, 6),
      pendingUsdEquivalent: formatUnits(totalPendingUsd, 6),
      verifiedSpxSold: formatUnits(totalVerifiedSpx, 8),
      pendingSpxReserved: formatUnits(totalPendingSpx, 8),
      totalSaleCapSpx: formatUnits(totalSaleCapSpx, 8),
      percentTotalSaleSold: pctScaled(totalVerifiedSpx, totalSaleCapSpx),
      verifiedOrderCount: totalVerifiedOrderCount,
      pendingOrderCount: totalPendingOrderCount,
    },
    assets,
    stages,
  };
}

export async function handlePortalData(request, env, url, user) {
  if (url.pathname === '/api/public/treasury' && request.method === 'GET') {
    return json(await buildPublicTreasurySnapshot(env));
  }
  const admin = await isAdmin(user);
  if (url.pathname === '/api/portal' && request.method === 'GET') {
    if (!user) return fail('Authentication required.', 401);
    const config = await getConfig(env);
    const investorRows = await env.DB.prepare(admin
      ? `SELECT i.*, EXISTS(SELECT 1 FROM users u JOIN investor_auth_credentials c ON c.user_id=u.id WHERE u.investor_id=i.id AND c.enrolled_at IS NOT NULL) AS two_factor_enabled
           FROM investors i ORDER BY i.registration_date DESC`
      : `SELECT i.*, EXISTS(SELECT 1 FROM users u JOIN investor_auth_credentials c ON c.user_id=u.id WHERE u.investor_id=i.id AND c.enrolled_at IS NOT NULL) AS two_factor_enabled
           FROM investors i WHERE i.id = ?`).bind(...(admin ? [] : [user.investorId])).all();
    const stageRows = await env.DB.prepare('SELECT * FROM sale_stages ORDER BY CASE id WHEN \'angel\' THEN 1 WHEN \'private\' THEN 2 ELSE 3 END').all();
    const investmentQuery = admin
      ? `SELECT i.*, p.name AS investor_name, s.name AS stage_name, u.email AS reviewed_by_email,
           t.value_json AS treasury_json
           FROM investments i JOIN investors p ON p.id=i.investor_id JOIN sale_stages s ON s.id=i.sale_stage_id
           LEFT JOIN users u ON u.id=i.reviewed_by LEFT JOIN portal_config t ON t.key='treasury'
           ORDER BY i.submitted_at DESC`
      : `SELECT i.*, p.name AS investor_name, s.name AS stage_name, u.email AS reviewed_by_email,
           t.value_json AS treasury_json
           FROM investments i JOIN investors p ON p.id=i.investor_id JOIN sale_stages s ON s.id=i.sale_stage_id
           LEFT JOIN users u ON u.id=i.reviewed_by LEFT JOIN portal_config t ON t.key='treasury'
           WHERE i.investor_id=? ORDER BY i.submitted_at DESC`;
    const investmentRows = await env.DB.prepare(investmentQuery).bind(...(admin ? [] : [user.investorId])).all();
    const investments = investmentRows.results.map((row) => {
      const treasury = safeJson(row.treasury_json, { networks: {} });
      return rowToInvestment({ ...row, treasury_wallet: treasury.networks?.[row.chain]?.address || '' });
    });
    const txns = investmentRows.results.map((row) => ({
      id: `TXN-${row.id}`, investmentId: row.id, investorId: row.investor_id, txHash: row.tx_hash,
      fromWallet: row.sender_wallet, toWallet: safeJson(row.treasury_json, { networks: {} }).networks?.[row.chain]?.address || '',
      network: row.chain, amountUsdt: row.amount_usdt, saleStageId: row.sale_stage_id,
      saleStageName: row.stage_name, status: row.payment_status, timestamp: row.submitted_at,
    }));
    const auditRows = admin
      ? await env.DB.prepare('SELECT id, timestamp, actor_email AS actor, action, target_id AS targetId, details, \'System\' AS category FROM audit_events ORDER BY id DESC LIMIT 200').all()
      : { results: [] };
    const notificationRows = await env.DB.prepare(admin
      ? "SELECT * FROM notifications WHERE recipient_role='admin' ORDER BY created_at DESC LIMIT 100"
      : "SELECT * FROM notifications WHERE investor_id=? ORDER BY created_at DESC LIMIT 100").bind(...(admin ? [] : [user.investorId])).all();
    const networkRows = Object.fromEntries(NETWORKS.map((network) => {
      const merged = {
        network, address: '', contractAddress: '', assetSymbol: 'USDT',
        confirmationsRequired: EXPLORERS[network][1], explorerBaseUrl: EXPLORERS[network][0],
        ...(config.treasury?.networks?.[network] || {}),
      };
      const configured = isNetworkTreasuryConfigured(network, merged, env, config.treasury);
      return [network, { ...merged, configured, availabilityLabel: configured ? 'Available' : 'Not yet available' }];
    }));
    const orderRows = await env.DB.prepare(admin
      ? 'SELECT * FROM ico_orders ORDER BY created_at DESC LIMIT 200'
      : 'SELECT * FROM ico_orders WHERE investor_id=? ORDER BY created_at DESC LIMIT 200')
      .bind(...(admin ? [] : [user.investorId])).all();
    const publicTreasuryConfig = {
      platformName: config.treasury?.platformName || '',
      supportEmail: config.treasury?.supportEmail || '',
      networks: networkRows,
      xpubConfigured: {
        btc_p2wpkh: Boolean(resolveConfiguredXpub('Bitcoin (Native SegWit)', env, config.treasury)),
        zec_taddr: Boolean(resolveConfiguredXpub('Zcash (Transparent)', env, config.treasury)),
        evm: Boolean(resolveConfiguredXpub('Ethereum (ETH)', env, config.treasury)),
        tron: Boolean(resolveConfiguredXpub('TRON (TRC-20)', env, config.treasury)),
      },
    };
    const investor = investorRows.results[0] ? rowToInvestor(investorRows.results[0]) : null;
    return json({
      user: { id: user.id, email: user.email, name: user.name, role: user.role, investorId: user.investorId },
      investors: investorRows.results.map(rowToInvestor), stages: stageRows.results.map(rowToStage), investments,
      orders: (orderRows.results || []).map(rowToOrder),
      checkoutRoutes: buildPublicCheckoutRoutes(env, config.treasury),
      transactions: txns, auditLogs: auditRows.results, priceChangeLogs: [],
      notifications: notificationRows.results.map((row) => ({
        id: row.id, investorId: row.investor_id, recipientRole: row.recipient_role,
        title: row.title, message: row.message, category: row.category, timestamp: row.created_at,
        read: Boolean(row.read_at),
      })),
      mainnetConfig: { mainnetStatus: 'Coming Soon', distributionStatus: 'Pre-Launch Locked', claimAvailable: false, spxTokenContract: '', launchAnnouncement: 'Token claiming and distribution are disabled.', distributionStartDate: null },
      treasuryConfig: publicTreasuryConfig,
      realPaymentsEnabled: realPaymentsEnabled(env),
      paymentKillSwitch: await getPaymentKillSwitch(env),
      supportTickets: admin ? (await env.DB.prepare(`SELECT t.id,t.investor_id AS investorId,i.name AS investorName,i.email AS investorEmail,
        t.category,t.subject,t.message,t.status,t.created_at AS createdAt FROM support_tickets t
        JOIN investors i ON i.id=t.investor_id ORDER BY t.created_at DESC LIMIT 200`).all()).results : [],
      currentInvestor: investor,
    });
  }

  if (url.pathname === '/api/auth/me') return null;
  if (user?.role === 'admin' && url.pathname.startsWith('/api/admin/') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method.toUpperCase())) {
    const stepUp = await consumeOwnerActionGrant(request, env, user);
    if (!stepUp.ok) return stepUp.response;
  }
  if (
    url.pathname.startsWith('/api/auth/recovery-hold') ||
    url.pathname.startsWith('/api/auth/passkey') ||
    url.pathname.startsWith('/api/admin/treasury/proposals') ||
    url.pathname.startsWith('/api/admin/recovery-holds')
  ) {
    const govRes = await handleGovernanceRoutes(request, env, url, user, readJson);
    if (govRes) return govRes;
  }
  if (url.pathname.startsWith('/api/auth/')) return null;
  if (!user) return fail('Authentication required.', 401);
  if (url.pathname.startsWith('/api/admin/') && !admin) return fail('Administrator access required.', 403);

  if (url.pathname === '/api/investor/spif/challenge' && request.method === 'POST') {
    if (admin || !user.investorId) return fail('Investor access required.', 403);
    if (!await rateLimit(env, `spif-challenge:${user.id}`, 5)) return fail('Too many SPIF link challenges. Try again later.', 429);
    const body = await readJson(request);
    const address = normalizeSpifAddress(body?.address);
    if (!address) return fail('Enter a valid SPIF address copied from USI.');
    const investor = await env.DB.prepare('SELECT id,spif_address,spif_status FROM investors WHERE id=? AND user_id=?')
      .bind(user.investorId, user.id).first();
    if (!investor) return fail('Investor account not found.', 404);
    if (investor.spif_status === 'verified' && investor.spif_address?.toUpperCase() !== address.toUpperCase()) {
      return fail('A verified SPIF address cannot be changed from this screen. Contact portal support.', 409);
    }
    if (investor.spif_status === 'verified') return fail('This SPIF address is already verified.', 409);
    const claimed = await env.DB.prepare('SELECT id FROM investors WHERE spif_address=? COLLATE NOCASE AND id<>?')
      .bind(address, investor.id).first();
    if (claimed) return fail('That SPIF address is already linked to another investor.', 409);

    const id = crypto.randomUUID();
    const nonce = base64url(crypto.getRandomValues(new Uint8Array(32)));
    const created = Math.floor(Date.now() / 1000);
    const expires = created + 15 * 60;
    const chainId = String(env.SPHINX_CHAIN_ID || '7331');
    if (!/^\d{1,20}$/.test(chainId) || BigInt(chainId) === 0n) return fail('Sphinx chain ID is not configured correctly.', 503);
    const siteDomain = configuredSpifSiteDomain(env);
    if (!siteDomain) return fail('The SPIF site domain is not configured for this Worker environment.', 503);
    const challenge = [
      'SPHINX:SPIF-OWNERSHIP:V1',
      `site=${siteDomain}`,
      `chain_id=${chainId}`,
      `investor_id=${investor.id}`,
      `spif_address=${address}`,
      `challenge_id=${id}`,
      `nonce=${nonce}`,
      `expires_at=${expires}`,
    ].join('\n');
    try {
      await env.DB.batch([
        env.DB.prepare(`UPDATE investors SET spif_address=?,spif_status='unverified' WHERE id=? AND user_id=?`)
          .bind(address, investor.id, user.id),
        env.DB.prepare(`UPDATE spif_link_challenges SET used_at=? WHERE investor_id=? AND used_at IS NULL`)
          .bind(created, investor.id),
        env.DB.prepare(`INSERT INTO spif_link_challenges (id,investor_id,address,challenge_text,created_at,expires_at)
          VALUES (?,?,?,?,?,?)`).bind(id, investor.id, address, challenge, created, expires),
        auditStatement(env, user, 'Issued SPIF Ownership Challenge', investor.id, 'Issued a 15-minute single-use SPIF address ownership challenge.'),
      ]);
    } catch (error) {
      if (String(error?.message).includes('UNIQUE')) return fail('That SPIF address is already linked to another investor.', 409);
      throw error;
    }
    return json({ ok: true, challengeId: id, address, challenge, expiresAt: new Date(expires * 1000).toISOString(),
      proofVerificationAvailable: Boolean(spifVerifierUrl(env) && typeof env.SPIF_VERIFIER_TOKEN === 'string' && env.SPIF_VERIFIER_TOKEN.length >= 32) }, 201);
  }

  if (url.pathname === '/api/investor/spif/verify' && request.method === 'POST') {
    if (admin || !user.investorId) return fail('Investor access required.', 403);
    if (!await rateLimit(env, `spif-proof:${user.id}`, 10)) return fail('Too many SPIF proof attempts. Try again later.', 429);
    const body = await readJson(request);
    const challengeId = typeof body?.challengeId === 'string' && body.challengeId.length <= 64 ? body.challengeId : '';
    const signature = typeof body?.signature === 'string' && body.signature.length <= 200_000 ? body.signature : '';
    const publicKey = typeof body?.publicKey === 'string' && body.publicKey.length <= 20_000 ? body.publicKey : '';
    if (!challengeId || !signature || !publicKey) return fail('Challenge ID, signature, and public key are required.');
    const challenge = await env.DB.prepare(`SELECT id,investor_id,address,challenge_text,expires_at,used_at
      FROM spif_link_challenges WHERE id=? AND investor_id=?`).bind(challengeId, user.investorId).first();
    if (!challenge || challenge.used_at || challenge.expires_at <= Math.floor(Date.now() / 1000)) {
      return fail('This SPIF challenge is invalid, expired, or already used.', 409);
    }
    const verifierUrl = spifVerifierUrl(env);
    if (!verifierUrl || typeof env.SPIF_VERIFIER_TOKEN !== 'string' || env.SPIF_VERIFIER_TOKEN.length < 32) {
      return fail('Authenticated SPIF proof verification is not configured. The address remains unverified.', 503);
    }

    let verdict;
    try {
      const result = await fetch(`${verifierUrl}/v1/verify-ownership`, {
        method: 'POST', headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${env.SPIF_VERIFIER_TOKEN}`,
        },
        redirect: 'error',
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({ challenge: challenge.challenge_text, signature, publicKey, expectedAddress: challenge.address }),
      });
      if (!result.ok) return fail('SPIF verifier is unavailable. The address remains unverified.', 503);
      verdict = await result.json();
    } catch {
      return fail('SPIF verifier is unavailable. The address remains unverified.', 503);
    }
    const usedAt = Math.floor(Date.now() / 1000);
    const consumed = await env.DB.prepare(`UPDATE spif_link_challenges SET used_at=? WHERE id=? AND investor_id=? AND used_at IS NULL AND expires_at>?`)
      .bind(usedAt, challengeId, user.investorId, usedAt).run();
    if (!consumed.meta.changes) return fail('The SPIF challenge could not be consumed. Request a new challenge.', 409);

    const derivedAddress = normalizeSpifAddress(verdict?.address);
    if (verdict?.valid !== true || !derivedAddress || derivedAddress.toUpperCase() !== challenge.address.toUpperCase()) {
      return fail('The SPIF signature could not be verified for this address. The challenge has been used.', 400);
    }

    const results = await env.DB.batch([
      env.DB.prepare(`UPDATE investors SET spif_status='verified' WHERE id=? AND user_id=? AND spif_address=? COLLATE NOCASE
        AND EXISTS (SELECT 1 FROM spif_link_challenges WHERE id=? AND used_at=?)`)
        .bind(user.investorId, user.id, challenge.address, challengeId, usedAt),
      env.DB.prepare(`INSERT INTO audit_events (timestamp,actor_user_id,actor_email,action,target_id,details)
        SELECT ?,?,?, 'Verified SPIF Address', ?, 'USI SPHINCS+ ownership proof verified by the configured protocol verifier.'
        WHERE EXISTS (SELECT 1 FROM spif_link_challenges WHERE id=? AND used_at=?)`)
        .bind(nowIso(), user.id, user.email, user.investorId, challengeId, usedAt),
    ]);
    if (!results[0]?.meta?.changes || !results[1]?.meta?.changes) return fail('The SPIF challenge could not be consumed. Request a new challenge.', 409);
    return json({ ok: true, address: challenge.address, status: 'verified' });
  }

  if (url.pathname === '/api/claims' || url.pathname.startsWith('/api/claims/')) {
    return fail('SPX claims are disabled. A verified SPIF link and an implemented, enabled claim system are required.', 403);
  }

  if (url.pathname === '/api/investor/orders' && request.method === 'GET') {
    const rows = await env.DB.prepare(admin
      ? 'SELECT * FROM ico_orders ORDER BY created_at DESC LIMIT 200'
      : 'SELECT * FROM ico_orders WHERE investor_id=? ORDER BY created_at DESC LIMIT 200')
      .bind(...(admin ? [] : [user.investorId])).all();
    return json({ orders: (rows.results || []).map(rowToOrder) });
  }

  if (
    (url.pathname === '/api/quote' ||
      url.pathname === '/api/quotes' ||
      url.pathname === '/api/investor/quote' ||
      url.pathname === '/api/investor/btc-quote') &&
    request.method === 'POST'
  ) {
    if (admin || !user.investorId) return fail('Investor access required.', 403);
    if (!await checkOpsRateLimit(env, `quote:${user.id}`, 20, 900)) {
      return json({ code: 'RATE_LIMITED', error: 'Too many quote requests. Try again later.' }, 429);
    }
    const killSwitch = await getPaymentKillSwitch(env);
    if (killSwitch.engaged) {
      return json({ code: 'PAYMENT_KILL_SWITCH_ENGAGED', error: 'Payments are temporarily halted by emergency kill switch.' }, 503);
    }
    if (!realPaymentsEnabled(env)) {
      return json({ code: 'PAYMENTS_DISABLED', error: 'Not yet available: payments are closed.' }, 403);
    }
    const body = await readJson(request);
    if (!body) return fail('Invalid request body.');
    const config = await getConfig(env);
    const requestedChain = typeof body.network === 'string' && body.network.trim()
      ? body.network.trim()
      : typeof body.chain === 'string' && body.chain.trim()
        ? body.chain.trim()
        : (url.pathname === '/api/investor/btc-quote' ? 'Bitcoin (Native SegWit)' : '');
    const cfg = getAssetNetworkConfig(requestedChain);
    if (!cfg) {
      return json({
        code: 'TREASURY_NOT_CONFIGURED',
        error: 'Not yet available: no treasury address or watch-only xpub is configured for this asset or network.',
      }, 503);
    }
    const requestedAsset = typeof body.asset === 'string' && body.asset.trim()
      ? body.asset.trim().toUpperCase()
      : cfg.asset;
    if (requestedAsset !== cfg.asset) {
      return fail(`Asset ${requestedAsset} is not valid for ${cfg.network}. Expected ${cfg.asset}.`, 400);
    }
    const xpub = resolveConfiguredXpub(cfg.network, env, config.treasury);
    if (!xpub) {
      return json({
        code: 'TREASURY_NOT_CONFIGURED',
        error: 'Not yet available: no treasury address or watch-only xpub is configured for this asset or network.',
      }, 503);
    }

    const investor = await env.DB.prepare("SELECT * FROM investors WHERE id=? AND user_id=? AND account_status!='Suspended'")
      .bind(user.investorId, user.id).first();
    if (!investor || investor.account_status !== 'Verified') {
      return fail('Your investor account must be verified before requesting a quote.', 403);
    }
    if (investor.spif_status !== 'verified' || !investor.spif_address) {
      return fail('Link and verify your SPIF address in Account Settings before purchasing SPX.', 403);
    }

    const stageId = typeof body.stageId === 'string' ? body.stageId.trim().toLowerCase() : 'public';
    if (!['angel', 'private', 'public'].includes(stageId)) {
      return fail('Invalid sale stage.', 400);
    }
    const allowedStageId = investor.allowed_stage_id || 'public';
    if (stageId !== allowedStageId) {
      return json({
        code: 'STAGE_NOT_ELIGIBLE',
        error: 'Your account is not eligible for the selected sale stage.',
      }, 403);
    }
    const stageSellers = activeStageSellers(stageId);
    if (stageSellers.length === 0) {
      return json({ code: 'SELLER_POOLS_REQUIRED', error: 'Cannot open quote while stage seller pools are blank.' }, 409);
    }
    const stage = await env.DB.prepare("SELECT * FROM sale_stages WHERE id=? AND enabled=1 AND status='Active'").bind(stageId).first();
    if (!stage) return fail('Selected sale stage is not active.', 409);
    const today = new Date().toISOString().slice(0, 10);
    if (!stage.start_date || !stage.end_date || today < stage.start_date || today > stage.end_date) {
      return fail('Selected sale stage is outside its configured sale dates.', 409);
    }

    let expectedTokenContract = null;
    try {
      expectedTokenContract = resolveExpectedTokenContractForNetwork(cfg.network, cfg.tokenContract, env);
    } catch (err) {
      return json({ code: 'TESTNET_TOKEN_CONTRACT_REQUIRED', error: err?.message || 'Testnet token contract is not configured.' }, 503);
    }

    const rawAmount = body.amount ?? body.assetAmount ?? body.btcAmount ?? body.usdtAmount;
    let amountUnits;
    try {
      amountUnits = parseDecimalToUnits(String(rawAmount ?? ''), cfg.decimals);
    } catch {
      return fail(`Enter a valid decimal amount for ${cfg.asset} (up to ${cfg.decimals} decimals).`, 400);
    }
    if (amountUnits <= 0n) return fail('Quote amount must be greater than zero.', 400);

    if (cfg.network === 'Zcash (Transparent)') {
      const recentZec = await env.DB.prepare(
        "SELECT tx_hash, payment_status FROM ico_orders WHERE network='Zcash (Transparent)' ORDER BY derivation_index DESC LIMIT ?",
      ).bind(ZEC_ADDRESS_GAP_LIMIT).all();
      const rows = recentZec.results || [];
      const unpaidStreak = rows.length >= ZEC_ADDRESS_GAP_LIMIT && rows.every((r) => !r.tx_hash && (r.payment_status === 'Pending Payment' || r.payment_status === 'Expired'));
      if (unpaidStreak) {
        return json({ code: 'ZEC_GAP_LIMIT_REACHED', error: `Zcash transparent address gap limit (${ZEC_ADDRESS_GAP_LIMIT}) reached. Complete or reconcile pending orders first.` }, 429);
      }
    }

    const nowMs = Date.now();
    const priceSample = await fetchAssetUsdPriceSample(cfg.asset);
    if (!isPriceFeedFresh(priceSample, nowMs, MAX_PRICE_FEED_AGE_MS)) {
      await enqueueAlert(env, {
        eventType: 'price_feed_stale',
        severity: 'high',
        subject: `[HIGH] Stale Price Feed Detected (${cfg.asset}/USD)`,
        payload: {
          asset: cfg.asset,
          network: cfg.network,
          sourceHealthy: Boolean(priceSample?.sourceHealthy),
          fetchedAtMs: Number.isFinite(priceSample?.fetchedAtMs) ? priceSample.fetchedAtMs : null,
          ageMs: Number.isFinite(priceSample?.fetchedAtMs) ? nowMs - priceSample.fetchedAtMs : null,
        },
        attemptNow: true,
      });
      return json({ code: 'PRICE_FEED_STALE', error: `Live ${cfg.asset}/USD price feed is stale or unavailable. Quotes are paused.` }, 503);
    }

    let tokenPriceUsdMicro;
    let minUsdMicro;
    let maxUsdMicro;
    let capSpxUnits;
    try {
      tokenPriceUsdMicro = parseDecimalToUnits(String(stage.token_price), 6);
      minUsdMicro = parseDecimalToUnits(String(stage.min_investment_usdt), 6);
      maxUsdMicro = parseDecimalToUnits(String(stage.max_investment_usdt), 6);
      capSpxUnits = parseDecimalToUnits(String(stage.token_allocation_cap), 8);
    } catch {
      return fail('Sale stage pricing or cap configuration is invalid.', 503);
    }
    if (tokenPriceUsdMicro <= 0n || capSpxUnits <= 0n) return fail('Sale stage pricing or cap configuration is invalid.', 503);

    const lockedUsdMicro = computeUsdMicroFromAsset(amountUnits, cfg.decimals, priceSample.rateUsdMicro);
    if (lockedUsdMicro < minUsdMicro || lockedUsdMicro > maxUsdMicro) {
      return fail(`Order USD value ($${formatFixedUnits(lockedUsdMicro, 6)}) is outside stage limits ($${stage.min_investment_usdt} - $${stage.max_investment_usdt}).`, 400);
    }
    const reservedSpxUnits = computeSpxUnitsFromAsset(amountUnits, cfg.decimals, priceSample.rateUsdMicro, tokenPriceUsdMicro);
    if (reservedSpxUnits <= 0n) return fail('Quote amount is too small to allocate SPX.', 400);

    // Atomically allocate a strictly monotonic, never-reused derivation index for this family
    const counterRow = await env.DB.prepare(
      `UPDATE ico_derivation_counters
          SET next_index = next_index + 1, updated_at = ?
        WHERE family = ?
        RETURNING next_index - 1 AS allocated_index`,
    ).bind(nowIso(), cfg.addressFamily).first();
    if (!counterRow || typeof counterRow.allocated_index !== 'number') {
      return fail('Address derivation counter is unavailable.', 503);
    }
    const derivationIndex = counterRow.allocated_index;
    const derived = deriveDepositAddressForNetwork(cfg.network, xpub, derivationIndex);

    const orderId = newId('ORD');
    const quoteExpiresAtMs = nowMs + QUOTE_LOCK_TTL_MS;
    const timestamp = nowIso();

    const batchResults = await env.DB.batch([
      env.DB.prepare(`INSERT INTO ico_orders (
        id, investor_id, user_id, sale_stage_id, asset, network, asset_decimals, token_contract,
        deposit_address, derivation_family, derivation_index, derivation_path, chain_mode,
        min_confirmations, requires_dual_source, expected_amount_units, rate_usd_micro,
        token_price_usd_micro, locked_usd_micro, reserved_spx_units, quote_created_at_ms,
        quote_expires_at_ms, price_fetched_at_ms, payment_status, created_at, updated_at
      ) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Payment', ?, ?
        WHERE CAST(? AS INTEGER)
          + COALESCE((SELECT SUM(allocation_units) FROM investments WHERE sale_stage_id=? AND payment_status!='Rejected'), 0)
          + COALESCE((SELECT SUM(CAST(reserved_spx_units AS INTEGER)) FROM ico_orders WHERE sale_stage_id=? AND (
              payment_status IN ('Pending Verification', 'Confirmed')
              OR (payment_status = 'Pending Payment' AND quote_expires_at_ms > ?)
            )), 0)
          <= CAST(? AS INTEGER)`).bind(
        orderId, investor.id, user.id, stage.id, cfg.asset, cfg.network, cfg.decimals, expectedTokenContract,
        derived.address, cfg.addressFamily, derivationIndex, derived.derivationPath, derived.chainMode,
        cfg.minConfirmations, cfg.requiresDualSource ? 1 : 0, amountUnits.toString(), priceSample.rateUsdMicro.toString(),
        tokenPriceUsdMicro.toString(), lockedUsdMicro.toString(), reservedSpxUnits.toString(), nowMs,
        quoteExpiresAtMs, priceSample.fetchedAtMs, timestamp, timestamp,
        reservedSpxUnits.toString(), stage.id, stage.id, nowMs, capSpxUnits.toString(),
      ),
      env.DB.prepare(`INSERT INTO ico_used_deposit_addresses (address, family, derivation_index, order_id, created_at)
        SELECT ?, ?, ?, ?, ?
        WHERE EXISTS (SELECT 1 FROM ico_orders WHERE id=?)`)
        .bind(derived.address, cfg.addressFamily, derivationIndex, orderId, timestamp, orderId),
      env.DB.prepare(`INSERT INTO audit_events (timestamp, actor_user_id, actor_email, action, target_id, details)
        SELECT ?, ?, ?, 'Created Watch-Only Quote', ?, ?
        WHERE EXISTS (SELECT 1 FROM ico_orders WHERE id=?)`)
        .bind(timestamp, user.id, user.email, orderId, `Quoted ${formatFixedUnits(amountUnits, cfg.decimals)} ${cfg.asset} on ${cfg.network} (index ${derivationIndex}) for ${formatFixedUnits(reservedSpxUnits, 8)} SPX.`, orderId),
    ]);

    if (!batchResults[0]?.meta?.changes) {
      return json({ code: 'STAGE_CAP_EXCEEDED', error: 'Requested allocation exceeds this stage remaining cap.' }, 409);
    }
    const created = await env.DB.prepare('SELECT * FROM ico_orders WHERE id=?').bind(orderId).first();
    return json({ ok: true, order: rowToOrder(created) }, 201);
  }

  const verifyOrderMatch = url.pathname.match(/^\/api\/investor\/orders\/([^/]+)\/verify$/);
  if (verifyOrderMatch && request.method === 'POST') {
    const orderId = verifyOrderMatch[1];
    if (!await checkOpsRateLimit(env, `order-verify:${user.id}`, 30, 900)) {
      return json({ code: 'RATE_LIMITED', error: 'Too many verification attempts. Try again later.' }, 429);
    }
    const order = await env.DB.prepare('SELECT * FROM ico_orders WHERE id=?').bind(orderId).first();
    if (!order) return fail('Order not found.', 404);
    if (!admin && order.investor_id !== user.investorId) return fail('Order access denied.', 403);
    if (!order.previously_confirmed) {
      const killSwitch = await getPaymentKillSwitch(env);
      if (killSwitch.engaged) {
        return json({ code: 'PAYMENT_KILL_SWITCH_ENGAGED', error: 'Payments are temporarily halted by emergency kill switch.' }, 503);
      }
      if (!realPaymentsEnabled(env)) {
        return json({ code: 'PAYMENTS_DISABLED', error: 'Not yet available: payments are closed.' }, 403);
      }
    }
    const body = await readJson(request);
    const rawTxHash = typeof body?.txHash === 'string' && body.txHash.trim()
      ? body.txHash.trim()
      : (order.tx_hash || '');
    const isEvm = ['Ethereum (ETH)', 'Ethereum (ERC-20)', 'Arbitrum One', 'BNB Smart Chain (BEP-20)', 'Polygon (POS)'].includes(order.network);
    const txHash = rawTxHash.toLowerCase();
    const txPattern = isEvm ? /^0x[0-9a-f]{64}$/ : /^[0-9a-f]{64}$/;
    if (!txPattern.test(txHash)) return fail(`Enter a valid transaction hash for ${order.network}.`, 400);
    if (order.tx_hash && order.tx_hash.toLowerCase() !== txHash) {
      return json({ code: 'ORDER_TX_LOCKED', error: 'This order is already bound to a different transaction hash.' }, 409);
    }

    let check;
    try {
      check = await verifyDepositOnChain({
        txid: txHash,
        network: order.network,
        asset: order.asset,
        expectedAddress: order.deposit_address,
        expectedTokenContract: order.token_contract || null,
      }, env);
    } catch (err) {
      await recordErrorEvent(env, {
        route: url.pathname,
        method: request.method,
        statusCode: 503,
        errorCode: 'VERIFIER_UNAVAILABLE',
        error: err,
      });
      await enqueueAlert(env, {
        eventType: 'verification_failed',
        severity: 'high',
        subject: `[HIGH] Deposit Verification Failed (${order.network})`,
        payload: { orderId: order.id, network: order.network, asset: order.asset, txHash, reason: sanitizeAuditDetails(err?.message || 'Verifier error', 240) },
        attemptNow: true,
      });
      return json({ code: 'VERIFIER_UNAVAILABLE', error: err?.message || 'On-chain verifier is temporarily unavailable.' }, 503);
    }

    if (!check.found) {
      return json({ ok: false, status: order.payment_status, message: 'Transaction not yet found on-chain.' }, 404);
    }

    const stage = await env.DB.prepare('SELECT token_allocation_cap FROM sale_stages WHERE id=?').bind(order.sale_stage_id).first();
    const capSpxUnits = stage ? parseDecimalToUnits(String(stage.token_allocation_cap), 8) : 0n;
    const nowMs = Date.now();
    const usedInvRow = await env.DB.prepare("SELECT COALESCE(SUM(allocation_units), 0) AS total FROM investments WHERE sale_stage_id=? AND payment_status!='Rejected'")
      .bind(order.sale_stage_id).first();
    const usedOrdersRow = await env.DB.prepare(
      `SELECT COALESCE(SUM(CAST(CASE WHEN payment_status='Confirmed' THEN credited_spx_units ELSE reserved_spx_units END AS INTEGER)), 0) AS total
         FROM ico_orders
        WHERE sale_stage_id=? AND id<>? AND (
          payment_status IN ('Pending Verification', 'Confirmed')
          OR (payment_status = 'Pending Payment' AND quote_expires_at_ms > ?)
        )`,
    ).bind(order.sale_stage_id, order.id, nowMs).first();
    const usedTotal = BigInt(usedInvRow?.total ?? 0) + BigInt(usedOrdersRow?.total ?? 0);
    const remainingCapSpxUnits = capSpxUnits > usedTotal ? capSpxUnits - usedTotal : 0n;

    const settlement = evaluateMultiAssetSettlement({
      network: order.network,
      asset: order.asset,
      observedNetwork: check.network,
      tokenContract: order.token_contract || null,
      observedTokenContract: check.tokenContract || null,
      expectedAmountUnits: BigInt(order.expected_amount_units),
      receivedUnits: BigInt(check.receivedUnits ?? 0n),
      reservedSpxUnits: BigInt(order.reserved_spx_units),
      remainingCapSpxUnits,
      tokenPriceUsdMicro: BigInt(order.token_price_usd_micro),
      rateUsdMicro: BigInt(order.rate_usd_micro),
      quoteExpiresAtMs: order.quote_expires_at_ms,
      observedAtMs: nowMs,
      confirmations: check.confirmations,
      minConfirmations: order.min_confirmations,
      requiresDualSource: Boolean(order.requires_dual_source),
      sourceCount: check.sourceCount,
      sourcesAgreed: check.sourcesAgreed,
      previouslyConfirmed: Boolean(order.previously_confirmed),
      previousBlockHash: order.block_hash || null,
      observedBlockHash: check.blockHash || null,
    });

    const timestamp = nowIso();
    const statements = [];

    if (settlement.paymentStatus === 'Confirmed' && !order.previously_confirmed) {
      const refs = Array.isArray(check.outputRefs) && check.outputRefs.length > 0
        ? check.outputRefs
        : [{ outputRef: 'tx:aggregate', amountUnits: BigInt(check.receivedUnits ?? 0n) }];
      for (const ref of refs) {
        statements.push(
          env.DB.prepare(
            `INSERT INTO ico_credited_outputs (network, tx_hash, output_ref, order_id, amount_units, spx_units, block_height, block_hash, status, credited_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
          ).bind(
            order.network,
            txHash,
            String(ref.outputRef),
            order.id,
            BigInt(ref.amountUnits ?? 0n).toString(),
            settlement.creditedSpxUnits.toString(),
            check.blockHeight ?? null,
            check.blockHash ?? null,
            timestamp,
          ),
        );
      }
      statements.push(
        env.DB.prepare(`UPDATE ico_orders SET
          tx_hash=?, received_amount_units=?, refund_amount_units=?, credited_spx_units=?,
          block_height=?, block_hash=?, confirmations=?, source_count=?, sources_agreed=?,
          payment_status='Confirmed', settlement_outcome=?, previously_confirmed=1,
          last_verified_at=?, updated_at=?
          WHERE id=? AND previously_confirmed=0`).bind(
          txHash, BigInt(check.receivedUnits ?? 0n).toString(), settlement.refundAssetUnits.toString(), settlement.creditedSpxUnits.toString(),
          check.blockHeight ?? null, check.blockHash ?? null, check.confirmations, check.sourceCount, check.sourcesAgreed ? 1 : 0,
          settlement.outcome, timestamp, timestamp, order.id,
        ),
        auditStatement(env, user, 'Confirmed Watch-Only Order', order.id, `${settlement.outcome}: ${settlement.reason}`, timestamp),
      );
      try {
        const res = await env.DB.batch(statements);
        const orderUpdateIdx = refs.length;
        if (!res[orderUpdateIdx]?.meta?.changes) {
          return json({ code: 'ORDER_CONCURRENT_UPDATE', error: 'Order was concurrently updated.' }, 409);
        }
      } catch (err) {
        if (String(err?.message).includes('UNIQUE') || String(err?.message).includes('PRIMARY KEY')) {
          return json({ code: 'OUTPUT_ALREADY_CREDITED', error: 'One or more outputs from this transaction have already been credited.' }, 409);
        }
        throw err;
      }
    } else if (settlement.paymentStatus === 'Reorg Hold' && order.previously_confirmed) {
      await env.DB.batch([
        env.DB.prepare(`UPDATE ico_orders SET
          credited_spx_units='0', block_height=?, block_hash=?, confirmations=?, source_count=?, sources_agreed=?,
          payment_status='Reorg Hold', settlement_outcome='reorg_revoked', last_verified_at=?, updated_at=?
          WHERE id=?`).bind(
          check.blockHeight ?? null, check.blockHash ?? null, check.confirmations, check.sourceCount, check.sourcesAgreed ? 1 : 0,
          timestamp, timestamp, order.id,
        ),
        env.DB.prepare(`UPDATE ico_credited_outputs SET status='revoked', revoked_at=?, revoke_reason=? WHERE order_id=? AND status='active'`)
          .bind(timestamp, settlement.reason, order.id),
        auditStatement(env, user, 'Reorg Hold Triggered', order.id, settlement.reason, timestamp),
      ]);
      await enqueueAlert(env, {
        eventType: 'reorg_hold_triggered',
        severity: 'critical',
        subject: `[CRITICAL] Reorg Hold Triggered (${order.id})`,
        payload: { orderId: order.id, network: order.network, asset: order.asset, txHash, reason: settlement.reason },
        attemptNow: true,
      });
    } else {
      const nextPreviouslyConfirmed = order.previously_confirmed ? 1 : 0;
      const nextCredited = settlement.paymentStatus === 'Confirmed' ? settlement.creditedSpxUnits.toString() : '0';
      await env.DB.batch([
        env.DB.prepare(`UPDATE ico_orders SET
          tx_hash=?, received_amount_units=?, refund_amount_units=?, credited_spx_units=?,
          block_height=?, block_hash=?, confirmations=?, source_count=?, sources_agreed=?,
          payment_status=?, settlement_outcome=?, previously_confirmed=?, last_verified_at=?, updated_at=?
          WHERE id=?`).bind(
          txHash, BigInt(check.receivedUnits ?? 0n).toString(), settlement.refundAssetUnits.toString(), nextCredited,
          check.blockHeight ?? null, check.blockHash ?? null, check.confirmations, check.sourceCount, check.sourcesAgreed ? 1 : 0,
          settlement.paymentStatus, settlement.outcome, nextPreviouslyConfirmed, timestamp, timestamp, order.id,
        ),
        auditStatement(env, user, 'Verified Watch-Only Order', order.id, `${settlement.paymentStatus} (${settlement.outcome}): ${settlement.reason}`, timestamp),
      ]);
    }

    const updatedOrder = await env.DB.prepare('SELECT * FROM ico_orders WHERE id=?').bind(order.id).first();
    return json({ ok: true, order: rowToOrder(updatedOrder), settlement: { outcome: settlement.outcome, reason: settlement.reason } });
  }

  if (url.pathname === '/api/payments' && request.method === 'POST') {
    if (admin || !user.investorId) return fail('Investor access required.', 403);
    if (!await checkOpsRateLimit(env, `payment-submit:${user.id}`, 15, 900)) {
      return json({ code: 'RATE_LIMITED', error: 'Too many payment submissions. Try again later.' }, 429);
    }
    const config = await getConfig(env);
    const killSwitch = await getPaymentKillSwitch(env);
    if (killSwitch.engaged) {
      return json({ code: 'PAYMENT_KILL_SWITCH_ENGAGED', error: 'Payments are temporarily halted by emergency kill switch.' }, 503);
    }
    if (!realPaymentsEnabled(env)) return fail('Payments are closed. Payment submissions are disabled.', 403);
    const investorIdentity = await env.DB.prepare('SELECT spif_address,spif_status FROM investors WHERE id=? AND user_id=?')
      .bind(user.investorId, user.id).first();
    if (!investorIdentity || investorIdentity.spif_status !== 'verified' || !investorIdentity.spif_address) {
      return fail('Link and verify your SPIF address in Account Settings before purchasing SPX.', 403);
    }
    const body = await readJson(request);
    if (!body) return fail('Invalid request body.');
    const stageId = typeof body.stageId === 'string' ? body.stageId.trim().toLowerCase() : '';
    if (!['angel', 'private', 'public'].includes(stageId)) return fail('Invalid sale stage.');
    const investorForStage = await env.DB.prepare('SELECT allowed_stage_id FROM investors WHERE id=? AND user_id=?')
      .bind(user.investorId, user.id).first();
    const allowedStageId = investorForStage?.allowed_stage_id || 'public';
    if (stageId !== allowedStageId) {
      return json({
        code: 'STAGE_NOT_ELIGIBLE',
        error: 'Your account is not eligible for the selected sale stage.',
      }, 403);
    }
    const stage = await env.DB.prepare('SELECT * FROM sale_stages WHERE id=? AND enabled=1 AND status=\'Active\'').bind(stageId).first();
    if (!stage) return fail('Selected sale stage is not active.');
    const today = new Date().toISOString().slice(0, 10);
    if (!stage.start_date || !stage.end_date || today < stage.start_date || today > stage.end_date) return fail('Selected sale stage is outside its configured sale dates.');
    if (!NETWORKS.includes(body.chain)) {
      if (ALLOWED_PAYMENT_NETWORKS.includes(body.chain) || ['BTC', 'ETH', 'ZEC'].includes(String(body.asset || '').toUpperCase())) {
        return json({
          code: 'TREASURY_NOT_CONFIGURED',
          error: 'Not yet available: use the watch-only quote endpoint once a watch-only xpub is configured for this asset or network.',
        }, 503);
      }
      return fail('Unsupported payment network.');
    }
    const treasury = config.treasury?.networks?.[body.chain];
    if (!treasury?.address?.trim() || !treasury?.contractAddress?.trim()) {
      return json({
        code: 'TREASURY_NOT_CONFIGURED',
        error: 'Not yet available: no treasury address is configured for this asset or network.',
      }, 503);
    }
    if (!isValidWallet(body.chain, treasury.address) || !isValidWallet(body.chain, treasury.contractAddress)) return fail('This payment network has an invalid receiving address configuration.', 503);
    if (body.asset !== (treasury.assetSymbol || 'USDT')) return fail('Unsupported payment asset for this network.');
    const hash = typeof body.txHash === 'string' ? body.txHash.trim().toLowerCase() : '';
    const hashPattern = body.chain === 'TRON (TRC-20)' ? /^[a-f\d]{64}$/i : /^0x[a-f\d]{64}$/i;
    if (!hashPattern.test(hash)) return fail('Enter a valid transaction hash for the selected network.');
    if (!isValidWallet(body.chain, body.senderWallet)) return fail('Enter a valid sender wallet for the selected network.');
    const amount = parseUnits(String(body.usdtAmount), 6);
    const minimum = parseUnits(stage.min_investment_usdt, 6);
    const maximum = parseUnits(stage.max_investment_usdt, 6);
    if (amount === null || amount <= 0n || minimum === null || maximum === null || amount < minimum || amount > maximum) return fail('Payment amount is invalid or outside this sale stage limits.');
    const allocation = allocationUnits(amount, stage.token_price);
    const cap = parseUnits(stage.token_allocation_cap, 8);
    if (allocation === null || cap === null || allocation > 9_000_000_000_000_000_000n || cap > 9_000_000_000_000_000_000n) return fail('Sale stage allocation configuration is invalid.', 503);
    const investor = await env.DB.prepare('SELECT * FROM investors WHERE id=? AND user_id=? AND account_status!=\'Suspended\'').bind(user.investorId, user.id).first();
    if (!investor) return fail('Investor record is unavailable or suspended.', 403);
    if (investor.account_status !== 'Verified') return fail('Your investor account must be verified before submitting a payment.', 403);
    const id = newId('INV');
    const timestamp = nowIso();
    const allocationText = formatUnits(allocation, 8);
    const amountText = formatUnits(amount, 6);
    try {
      const batchResults = await env.DB.batch([
        env.DB.prepare(`INSERT INTO investments (id, investor_id, sale_stage_id, chain, asset, tx_hash, amount_usdt,
          amount_usdt_micros, token_price_snapshot, allocation_spx, allocation_units, payment_status,
          treasury_wallet, sender_wallet, submitted_at) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CAST(? AS INTEGER), 'Pending', ?, ?, ?
          WHERE CAST(? AS INTEGER) + COALESCE((SELECT SUM(allocation_units) FROM investments WHERE sale_stage_id=? AND payment_status!='Rejected'),0) <= CAST(? AS INTEGER)`)
          .bind(id, investor.id, stage.id, body.chain, body.asset, hash, amountText, Number(amount), stage.token_price, allocationText, allocation.toString(), treasury.address, String(body.senderWallet).slice(0, 128), timestamp, allocation.toString(), stage.id, cap.toString()),
        env.DB.prepare(`INSERT INTO notifications (id, investor_id, recipient_role, title, message, category, created_at)
          SELECT ?, ?, 'investor', 'Payment submitted', ?, 'payment', ?
          WHERE EXISTS (SELECT 1 FROM investments WHERE id=?)`)
          .bind(newId('NTF'), investor.id, `Submission ${id} is pending manual review.`, timestamp, id),
        env.DB.prepare(`INSERT INTO notifications (id, recipient_role, title, message, category, created_at)
          SELECT ?, 'admin', 'Payment awaiting review', ?, 'payment', ?
          WHERE EXISTS (SELECT 1 FROM investments WHERE id=?)`)
          .bind(newId('NTF'), `${investor.name} submitted ${amountText} ${body.asset} on ${body.chain}.`, timestamp, id),
        env.DB.prepare(`INSERT INTO audit_events (timestamp, actor_user_id, actor_email, action, target_id, details)
          SELECT ?, ?, ?, 'Submitted Payment', ?, ?
          WHERE EXISTS (SELECT 1 FROM investments WHERE id=?)`)
          .bind(timestamp, user.id, user.email, id, `Submitted ${amountText} ${body.asset} on ${body.chain}; pending manual review.`, id),
      ]);
      if (!batchResults[0]?.meta?.changes) return fail('Requested allocation exceeds this stage remaining cap.', 409);
    } catch (error) {
      if (String(error?.message).includes('UNIQUE')) return fail('This chain and transaction hash have already been submitted.', 409);
      throw error;
    }
    return json({ ok: true, investmentId: id, allocation: allocationText, paymentStatus: 'Pending' }, 201);
  }

  const reviewMatch = url.pathname.match(/^\/api\/admin\/investments\/([^/]+)\/review$/);
  if (reviewMatch && request.method === 'POST') {
    const body = await readJson(request);
    if (!body || !['Verified', 'Rejected'].includes(body.decision)) return fail('Choose an approval or rejection decision.');
    if (body.decision === 'Verified') {
      const killSwitch = await getPaymentKillSwitch(env);
      if (killSwitch.engaged) return json({ code: 'PAYMENT_KILL_SWITCH_ENGAGED', error: 'Payments are temporarily halted by emergency kill switch.' }, 503);
      if (!realPaymentsEnabled(env)) return fail('Payments are closed. Payment approvals are disabled.', 403);
    }
    const note = String(body.note || '').trim().slice(0, 1000);
    if (!note) return fail('A review note is required.');
    const timestamp = nowIso();
    const update = env.DB.prepare(`UPDATE investments SET payment_status=?, reviewed_at=?, reviewed_by=?,
      admin_notes=?, rejection_reason=? WHERE id=? AND payment_status='Pending'`)
      .bind(body.decision, timestamp, user.id, note, body.decision === 'Rejected' ? note : null, reviewMatch[1]);
    const actor = body.decision === 'Verified' ? 'Approved Payment' : 'Rejected Payment';
    const audit = env.DB.prepare(`INSERT INTO audit_events (timestamp,actor_user_id,actor_email,action,target_id,details)
      SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM investments WHERE id=? AND reviewed_at=? AND reviewed_by=?)`)
      .bind(timestamp, user.id, user.email, actor, reviewMatch[1], note, reviewMatch[1], timestamp, user.id);
    const notification = env.DB.prepare(`INSERT INTO notifications (id,investor_id,recipient_role,title,message,category,created_at)
      SELECT ?,investor_id,'investor',?,?, 'payment',? FROM investments WHERE id=? AND reviewed_at=? AND reviewed_by=?`)
      .bind(newId('NTF'), `Payment ${body.decision === 'Verified' ? 'approved' : 'rejected'}`, `Payment ${reviewMatch[1]}: ${note}`, timestamp, reviewMatch[1], timestamp, user.id);
    const reviewResults = await env.DB.batch([update, audit, notification]);
    if (!reviewResults[0].meta.changes) return fail('Pending payment not found or already reviewed.', 409);
    return json({ ok: true });
  }

  if (url.pathname === '/api/admin/investors' && request.method === 'POST') {
    if (!await rateLimit(env, `invite:${user.id}`, 8)) return fail('Too many investor invites were created. Try again later.', 429);
    const body = await readJson(request);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254 || !name || name.length > 120) return fail('Enter a valid investor name and email.');
    const id = `SPX-INV-${crypto.randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase()}`;
    const userId = crypto.randomUUID();
    const timestamp = nowIso();
    try {
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO users (id,email,name,role,investor_id,firebase_uid,status,created_at)
          VALUES (?,?,?,'investor',?,NULL,'invited',?)`).bind(userId, email, name, id, Math.floor(Date.now() / 1000)),
        env.DB.prepare(`INSERT INTO investors (id,user_id,name,email,country,investor_type,allowed_stage_id,registration_date)
          VALUES (?,?,?,?,?,?,?,?)`).bind(
          id, userId, name, email, String(body.country || '').slice(0, 100),
          ['Individual', 'Institutional', 'Syndicate'].includes(body.investorType) ? body.investorType : 'Individual',
          ['angel', 'private', 'public'].includes(body.allowedStageId) ? body.allowedStageId : 'public',
          timestamp,
        ),
        env.DB.prepare(`INSERT INTO audit_events (timestamp,actor_user_id,actor_email,action,target_id,details)
          VALUES (?, ?, ?, 'Created Investor Invite', ?, ?)`)
          .bind(timestamp, user.id, user.email, id, `Created an email allowlist invite for ${email}.`),
      ]);
    } catch (error) {
      if (String(error?.message).includes('UNIQUE')) return fail('An account already exists for this email.', 409);
      throw error;
    }
    const portalOrigin = env.PORTAL_ORIGIN || 'https://investor.sphinxfnd.org';
    return json({ investorId: id, inviteUrl: `${portalOrigin}/register?email=${encodeURIComponent(email)}` }, 201);
  }

  if (url.pathname === '/api/investor/profile' && request.method === 'PATCH') {
    if (admin || !user.investorId) return fail('Investor access required.', 403);
    if (!await checkOpsRateLimit(env, `profile-update:${user.id}`, 20, 900)) return fail('Too many profile updates. Try again later.', 429);
    const body = await readJson(request);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const wallet = typeof body?.walletAddress === 'string' ? body.walletAddress.trim() : '';
    const network = body?.preferredNetwork;
    if (!name || name.length > 120 || wallet.length > 128 || !NETWORKS.includes(network)) return fail('Profile fields are invalid.');
    const notifications = JSON.stringify(Object.fromEntries(Object.entries(DEFAULT_NOTIFICATIONS).map(([key, fallback]) => [key, Boolean(body.notifications?.[key] ?? fallback)])));
    await env.DB.prepare(`UPDATE investors SET name=?,country=?,wallet_address=?,preferred_network=?,notifications_json=?
      WHERE id=? AND user_id=?`).bind(name, String(body.country || '').slice(0,100), wallet, network, notifications, user.investorId, user.id).run();
    await writeAudit(env, user, 'Updated Investor Profile', user.investorId, 'Investor updated own profile details.');
    return json({ ok: true });
  }

  const adminInvestorMatch = url.pathname.match(/^\/api\/admin\/investors\/([^/]+)$/);
  if (adminInvestorMatch && request.method === 'PATCH') {
    const body = await readJson(request);
    const allowedStatuses = ['Verified', 'Pending KYC', 'Suspended'];
    const allowedTypes = ['Individual', 'Institutional', 'Syndicate'];
    const existing = await env.DB.prepare('SELECT id,user_id FROM investors WHERE id=?').bind(adminInvestorMatch[1]).first();
    if (!existing) return fail('Investor not found.', 404);
    if (body?.accountStatus && !allowedStatuses.includes(body.accountStatus)) return fail('Investor status is invalid.');
    if (body?.investorType && !allowedTypes.includes(body.investorType)) return fail('Investor type is invalid.');
    if (body?.allowedStageId && !['angel', 'private', 'public'].includes(body.allowedStageId)) return fail('Allowed sale stage is invalid.');
    const statements = [env.DB.prepare(`UPDATE investors SET name=COALESCE(?,name),wallet_address=COALESCE(?,wallet_address),
      country=COALESCE(?,country),account_status=COALESCE(?,account_status),investor_type=COALESCE(?,investor_type),
      allowed_stage_id=COALESCE(?,allowed_stage_id)
      WHERE id=?`).bind(
      body?.name ? String(body.name).trim().slice(0,120) : null,
      body?.walletAddress !== undefined ? String(body.walletAddress).trim().slice(0,128) : null,
      body?.country !== undefined ? String(body.country).trim().slice(0,100) : null,
      body?.accountStatus || null, body?.investorType || null, body?.allowedStageId || null, existing.id,
    )];
    if (body?.accountStatus === 'Suspended') {
      statements.push(env.DB.prepare("UPDATE users SET status='disabled' WHERE id=?").bind(existing.user_id));
      statements.push(env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(existing.user_id));
    } else if (body?.accountStatus && body.accountStatus !== 'Suspended') {
      statements.push(env.DB.prepare("UPDATE users SET status='active' WHERE id=? AND status='disabled'").bind(existing.user_id));
    }
    statements.push(auditStatement(env, user, 'Updated Investor Record', existing.id, 'Administrator updated investor profile or access status.'));
    await env.DB.batch(statements);
    return json({ ok: true });
  }

  const oneNotification = url.pathname.match(/^\/api\/notifications\/([^/]+)\/read$/);
  if (oneNotification && request.method === 'POST') {
    if (admin) {
      await env.DB.prepare("UPDATE notifications SET read_at=? WHERE id=? AND recipient_role='admin'").bind(nowIso(), oneNotification[1]).run();
    } else {
      await env.DB.prepare("UPDATE notifications SET read_at=? WHERE id=? AND investor_id=? AND recipient_role='investor'").bind(nowIso(), oneNotification[1], user.investorId).run();
    }
    return json({ ok: true });
  }

  if (url.pathname === '/api/notifications/read-all' && request.method === 'POST') {
    if (admin) await env.DB.prepare("UPDATE notifications SET read_at=? WHERE recipient_role='admin' AND read_at IS NULL").bind(nowIso()).run();
    else await env.DB.prepare("UPDATE notifications SET read_at=? WHERE investor_id=? AND recipient_role='investor' AND read_at IS NULL").bind(nowIso(), user.investorId).run();
    return json({ ok: true });
  }

  if (url.pathname === '/api/support' && request.method === 'POST') {
    if (admin || !user.investorId) return fail('Investor access required.', 403);
    if (!await checkOpsRateLimit(env, `support:${user.id}`, 10, 900)) return fail('Too many support tickets submitted. Try again later.', 429);
    const body = await readJson(request);
    const subject = typeof body?.subject === 'string' ? body.subject.trim() : '';
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    const category = typeof body?.category === 'string' ? body.category : '';
    if (!subject || subject.length > 160 || message.length < 3 || message.length > 5000 || subject.includes('\0')) return fail('Support request is invalid.');
    const id = newId('SUP');
    const timestamp = nowIso();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO support_tickets (id,investor_id,category,subject,message,created_at) VALUES (?,?,?,?,?,?)')
        .bind(id, user.investorId, category.slice(0,80), subject, message, timestamp),
      env.DB.prepare(`INSERT INTO notifications (id,recipient_role,title,message,category,created_at)
        VALUES (?,'admin','New support ticket',?,'support',?)`).bind(newId('NTF'), `${id}: ${subject}`, timestamp),
    ]);
    return json({ ticketId: id, createdAt: timestamp }, 201);
  }

  const supportMatch = url.pathname.match(/^\/api\/admin\/support\/([^/]+)$/);
  if (supportMatch && request.method === 'PATCH') {
    const body = await readJson(request);
    if (!['Open', 'In Progress', 'Closed'].includes(body?.status)) return fail('Support ticket status is invalid.');
    const result = await env.DB.batch([
      env.DB.prepare('UPDATE support_tickets SET status=? WHERE id=?').bind(body.status, supportMatch[1]),
      env.DB.prepare(`INSERT INTO audit_events (timestamp,actor_user_id,actor_email,action,target_id,details)
        SELECT ?,?,?, 'Updated Support Ticket',?,? WHERE EXISTS (SELECT 1 FROM support_tickets WHERE id=? AND status=?)`)
        .bind(nowIso(), user.id, user.email, supportMatch[1], `Set support ticket status to ${body.status}.`, supportMatch[1], body.status),
    ]);
    if (!result[0].meta.changes) return fail('Support ticket not found.', 404);
    return json({ ok: true });
  }

  if (url.pathname === '/api/admin/stages' && request.method === 'PUT') {
    const body = await readJson(request);
    if (!['angel', 'private', 'public'].includes(body?.id) || !['Upcoming', 'Active', 'Paused', 'Closed'].includes(body.status)) return fail('Sale stage is invalid.');
    const price = parseUnits(String(body.tokenPrice), 18);
    const min = parseUnits(String(body.minInvestmentUsdt), 6);
    const max = parseUnits(String(body.maxInvestmentUsdt), 6);
    const cap = parseUnits(String(body.tokenAllocationCap), 8);
    const isRealIsoDate = (value) => {
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const [y, m, d] = value.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
    };
    if (!price || price <= 0n || min === null || max === null || max > 1_000_000_000_000_000n || cap === null || cap > 9_000_000_000_000_000_000n || min > max || !isRealIsoDate(body.startDate) || !isRealIsoDate(body.endDate) || body.endDate < body.startDate) return fail('Stage price, limits, cap, or dates are invalid.');
    if (body.status === 'Active') {
      const stageSellers = STAGE_SELLER_DEFAULTS[body.id] || [];
      if (stageSellers.length === 0) {
        return json({ code: 'SELLER_POOLS_REQUIRED', error: 'Cannot activate this stage while its seller pools are blank.' }, 409);
      }
    }
    const reservedRow = await env.DB.prepare("SELECT COALESCE(SUM(allocation_units), 0) AS total FROM investments WHERE sale_stage_id=? AND payment_status!='Rejected'").bind(body.id).first();
    const reservedUnits = BigInt(reservedRow?.total ?? 0);
    if (cap < reservedUnits) return fail(`Stage cap cannot be lowered below already reserved/verified allocations (${formatUnits(reservedUnits, 8)} SPX).`, 409);
    await env.DB.batch([env.DB.prepare(`INSERT INTO sale_stages (id,name,short_name,token_price,status,enabled,min_investment_usdt,
      max_investment_usdt,token_allocation_cap,start_date,end_date,description) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET token_price=excluded.token_price,status=excluded.status,enabled=excluded.enabled,
      min_investment_usdt=excluded.min_investment_usdt,max_investment_usdt=excluded.max_investment_usdt,
      token_allocation_cap=excluded.token_allocation_cap,start_date=excluded.start_date,end_date=excluded.end_date,
      description=excluded.description`).bind(body.id, String(body.name || body.id).slice(0,100), String(body.shortName || body.id).slice(0,60), String(body.tokenPrice), body.status, body.enabled ? 1 : 0, String(body.minInvestmentUsdt), String(body.maxInvestmentUsdt), String(body.tokenAllocationCap), body.startDate, body.endDate, String(body.description || '').slice(0,1000)),
      auditStatement(env, user, 'Updated Sale Stage', body.id, 'Updated sale price, caps, dates, or status.'),
    ]);
    return json({ ok: true });
  }

  if (url.pathname === '/api/admin/config' && request.method === 'PUT') {
    const body = await readJson(request);
    if (!body || Object.hasOwn(body, 'realPaymentsEnabled')) return fail('Payment availability is controlled by the PAYMENTS_ENABLED Worker environment variable.');
    let treasury = await env.DB.prepare("SELECT value_json FROM portal_config WHERE key='treasury'").first();
    treasury = safeJson(treasury?.value_json, { networks: {} });
    if (body.treasury !== undefined) {
      if (!body.treasury || typeof body.treasury !== 'object' || Array.isArray(body.treasury)) return fail('Treasury configuration is invalid.');
      const incomingNetworks = body.treasury.networks;
      if (incomingNetworks !== undefined && (!incomingNetworks || typeof incomingNetworks !== 'object' || Array.isArray(incomingNetworks))) {
        return fail('Treasury networks configuration is invalid.');
      }
      for (const [network, config] of Object.entries(incomingNetworks || {})) {
        if (!NETWORKS.includes(network)) return fail('Unsupported treasury network.');
        if (!config || typeof config !== 'object' || Array.isArray(config)) return fail('Treasury address configuration is invalid.');
        if (typeof config.address !== 'string' || config.address.length > 128 || typeof config.contractAddress !== 'string' || config.contractAddress.length > 128) return fail('Treasury address configuration is invalid.');
        if ((config.address && !isValidWallet(network, config.address)) || (config.contractAddress && !isValidWallet(network, config.contractAddress))) return fail(`Treasury wallet or token contract is invalid for ${network}.`);
      }
      const touchesWalletsOrXpubs =
        (incomingNetworks && Object.keys(incomingNetworks).length > 0) ||
        ['btcWatchXpub', 'zecWatchXpub', 'evmWatchXpub', 'tronWatchXpub'].some((k) => body.treasury[k] !== undefined);
      if (touchesWalletsOrXpubs) {
        return json({
          code: 'TREASURY_TIMELOCK_REQUIRED',
          error: 'Direct treasury wallet, contract, and xpub edits are disabled. Submit a proposal via /api/admin/treasury/proposals (2 distinct approvers + 24-hour timelock required).',
        }, 409);
      }
      treasury = {
        ...treasury,
        platformName: typeof body.treasury.platformName === 'string' ? body.treasury.platformName.slice(0,120) : treasury.platformName,
        supportEmail: typeof body.treasury.supportEmail === 'string' ? body.treasury.supportEmail.slice(0,254) : treasury.supportEmail,
      };
    }
    await env.DB.batch([
      env.DB.prepare("UPDATE portal_config SET value_json=?,updated_at=?,updated_by=? WHERE key='treasury'")
        .bind(JSON.stringify(treasury), nowIso(), user.id),
      auditStatement(env, user, 'Updated Treasury Configuration', 'treasury', 'Updated public treasury metadata.'),
    ]);
    return json({ ok: true });
  }

  if (url.pathname === '/api/admin/ops/status' && request.method === 'GET') {
    return json(await buildOpsStatusSnapshot(env));
  }

  if (url.pathname === '/api/admin/ops/kill-switch' && request.method === 'POST') {
    const passkeyGate = await enforceOwnerPasskeyIfRequired(env, user);
    if (!passkeyGate.ok) return passkeyGate.response;
    const body = await readJson(request);
    if (!body || typeof body.engaged !== 'boolean') return fail('Specify engaged (true or false).');
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 400) : '';
    if (reason.length < 5) return fail('Provide a brief reason (at least 5 characters) for toggling the payment kill switch.');
    const state = await setPaymentKillSwitch(env, user, { engaged: body.engaged, reason });
    return json({ ok: true, paymentKillSwitch: state });
  }

  if (url.pathname === '/api/admin/ops/alerts/drain' && request.method === 'POST') {
    if (!await checkOpsRateLimit(env, `ops-drain:${user.id}`, 10, 300)) return fail('Too many alert drain requests. Try again shortly.', 429);
    const result = await drainAlertOutbox(env, { limit: 25 });
    return json({ ok: true, ...result });
  }

  if (url.pathname.startsWith('/api/admin/')) return fail('Admin API route not found.', 404);
  return fail('API route not found.', 404);
}

function base64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

async function digestToken(token) {
  const result = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  let binary = '';
  for (const byte of new Uint8Array(result)) binary += String.fromCharCode(byte);
  return btoa(binary);
}
