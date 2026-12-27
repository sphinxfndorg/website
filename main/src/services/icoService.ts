import type { User } from 'firebase/auth';
import { hardenedFetch } from '../lib/hardenedAuthSession';

export type IcoBatchId = 'angel' | 'private' | 'public';
export type IcoBatchStatus = 'Draft' | 'Upcoming' | 'Open' | 'Paused' | 'Closed' | 'Sold Out';
export type IcoDisplayStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Claimable'
  | 'Claimed'
  | 'Rejected'
  | 'Refund Required'
  | 'Expired'
  | 'Reorg Hold';
export type IcoAssetSymbol = 'BTC' | 'ETH' | 'ZEC' | 'USDT';
export type IcoPaymentNetwork =
  | 'Bitcoin (Native SegWit)'
  | 'Zcash (Transparent)'
  | 'Ethereum (ETH)'
  | 'Ethereum (ERC-20)'
  | 'Arbitrum One'
  | 'BNB Smart Chain (BEP-20)'
  | 'Polygon (POS)'
  | 'TRON (TRC-20)';

export type IcoSellerPoolId =
  | 'founder_lead'
  | 'cofounders'
  | 'development_fund'
  | 'contributors'
  | 'campaigns'
  | 'public_ico_pool';

export const SELLER_POOL_ORDER: IcoSellerPoolId[] = [
  'founder_lead',
  'cofounders',
  'development_fund',
  'contributors',
  'campaigns',
  'public_ico_pool',
];

export interface IcoBatchSellerView {
  poolId: IcoSellerPoolId;
  label: string;
  allocationSpx: string;
  soldSpx: string;
  pendingSpx: string;
  remainingSpx: string;
  percentOfBatch: number;
  percentSoldOfSource: number;
  percentOfGenesisPool: number;
}

export interface IcoGenesisSellerSummaryRow {
  poolId: IcoSellerPoolId;
  label: string;
  genesisSpx: string;
  vestingNote: string;
  committedToSalesSpx: string;
  verifiedSoldSpx: string;
  pendingSpx: string;
  plannedKeptSpx: string;
  currentKeptSpx: string;
  percentCommittedOfGenesis: number;
  percentSoldOfGenesis: number;
  batchBreakdown: string[];
}

export interface IcoBatchView {
  id: IcoBatchId;
  batchNumber: 1 | 2 | 3;
  name: string;
  shortName: string;
  status: IcoBatchStatus;
  enabled: boolean;
  priceUsdt: string;
  capSpx: string;
  minUsdt: string;
  maxUsdt: string;
  vestingTerms: string;
  description: string;
  sellerSources: IcoBatchSellerView[];
  startDate: string;
  endDate: string;
  scheduleState?: 'unscheduled' | 'not_started' | 'active' | 'ended';
  withinActivePeriod?: boolean;
  verifiedSpx: string;
  pendingSpx: string;
  remainingSpx: string;
  raisedUsdt: string;
  raisedUsdValue?: string;
  pendingUsdt: string;
  pendingUsdValue?: string;
  verifiedOrderCount: number;
  pendingOrderCount: number;
  percentFilled: number;
}

export interface IcoTreasuryEntry {
  network: IcoPaymentNetwork;
  address: string;
  assetSymbol: IcoAssetSymbol;
  decimals?: number;
  tokenContract?: string | null;
  confirmationsRequired: number;
  reorgRule?: string;
  requiresDualSource?: boolean;
  publicVisibilityNotice?: string;
  explorerBaseUrl: string;
  configured?: boolean;
  availabilityLabel?: string;
}

export interface IcoTreasuryProposal {
  id: string;
  status: 'pending_second_approval' | 'timelocked' | 'executed' | 'cancelled';
  wallets: Partial<Record<IcoPaymentNetwork, string>>;
  btcWatchXpub?: string;
  zecWatchXpub?: string;
  evmWatchXpub?: string;
  tronWatchXpub?: string;
  proposedByEmail: string;
  proposedAt: string;
  approvals: Array<{ email: string; approvedAt: string }>;
  executableAtMs: number | null;
  executableAt: string | null;
  executedAt?: string;
  cancelledAt?: string;
  cancelledByEmail?: string;
  reason?: string;
}

export interface IcoMainnetConfig {
  mainnetLaunched: boolean;
  claimEnabled: boolean;
  networkLabel: string;
  genesisBlockRef: string;
  announcement: string;
  launchedAt: string | null;
  updatedAt: string;
}

export interface IcoKeyBinding {
  spifAddress: string;
  publicKeyHex: string;
  bindingFingerprint: string;
  boundAt: string;
  updatedAt: string;
  locked: boolean;
}

export interface IcoInvestorOrder {
  id: string;
  batchId: IcoBatchId;
  batchName: string;
  network: IcoPaymentNetwork;
  paymentAsset?: 'USDT' | 'BTC';
  senderWallet: string;
  treasuryWallet: string;
  txHash: string;
  amountUsdt: string;
  priceUsdtSnapshot: string;
  spxAllocation: string;
  btcExpectedSats?: string;
  btcReceivedSats?: string;
  btcUsdMicroSnapshot?: string;
  btcConfirmations?: number;
  btcDerivationPath?: string;
  quoteExpiresAt?: string;
  settlementFlag?: string;
  refundSats?: string;
  displayStatus?: IcoDisplayStatus;
  spifAddressSnapshot: string;
  bindingFingerprintSnapshot: string;
  paymentStatus: 'Pending Verification' | 'Verified' | 'Rejected';
  claimStatus: 'Locked (Pre-Mainnet)' | 'Eligible' | 'Claim Requested' | 'Distributed';
  claimRequestedAt: string | null;
  claimTxHash: string | null;
  distributedAt: string | null;
  rejectionReason: string | null;
  submittedAt: string;
}

export interface IcoOwnerOrder extends IcoInvestorOrder {
  uidHash: string;
  investorEmail: string;
  investorName: string;
  publicKeyHexSnapshot: string;
  adminNotes?: string;
  reviewedByEmail?: string;
  reviewedAt?: string;
}

export interface IcoInvestorLedgerRow {
  uidHash: string;
  email: string;
  displayName: string;
  spifAddress: string;
  publicKeyHex: string;
  bindingFingerprint: string;
  boundAt: string;
  locked: boolean;
  orderCount: number;
  verifiedSpx: string;
  pendingSpx: string;
  claimRequestedSpx: string;
  distributedSpx: string;
}

export interface IcoAuditEvent {
  id: string;
  timestamp: string;
  actorEmail: string;
  actorRole: 'owner' | 'investor';
  action: string;
  targetId: string;
  details: string;
}

export interface InvestorIcoOverview {
  batches: IcoBatchView[];
  treasury: Record<IcoPaymentNetwork, IcoTreasuryEntry>;
  mainnet: IcoMainnetConfig;
  keyBinding: IcoKeyBinding | null;
  orders: IcoInvestorOrder[];
  summary: {
    verifiedSpx: string;
    pendingSpx: string;
    claimableSpx: string;
    claimRequestedSpx: string;
    distributedSpx: string;
  };
}

export interface OwnerIcoOverview {
  batches: IcoBatchView[];
  orders: IcoOwnerOrder[];
  investorLedger: IcoInvestorLedgerRow[];
  treasury: Record<IcoPaymentNetwork, IcoTreasuryEntry>;
  mainnet: IcoMainnetConfig;
  auditEvents: IcoAuditEvent[];
  sellerPoolCatalog?: Record<IcoSellerPoolId, { label: string; genesisSpx: string; vestingNote: string }>;
  sellerPoolSummary?: IcoGenesisSellerSummaryRow[];
  totals: {
    totalRaisedUsdt: string;
    totalVerifiedSpx: string;
    totalPendingSpx: string;
    totalClaimRequestedSpx: string;
    totalDistributedSpx: string;
    pendingOrdersCount: number;
    boundInvestorsCount: number;
  };
}

export interface AssetNetworkUiMeta {
  network: IcoPaymentNetwork;
  asset: IcoAssetSymbol;
  decimals: number;
  tokenContract: string | null;
  minConfirmations: number;
  reorgRule: string;
  requiresDualSource: boolean;
  publicVisibilityNotice?: string;
}

export const ASSET_NETWORK_UI_LIST: AssetNetworkUiMeta[] = [
  {
    network: 'Bitcoin (Native SegWit)',
    asset: 'BTC',
    decimals: 8,
    tokenContract: null,
    minConfirmations: 3,
    reorgRule: 'Reorg hold below 3 confirmations',
    requiresDualSource: false,
  },
  {
    network: 'Zcash (Transparent)',
    asset: 'ZEC',
    decimals: 8,
    tokenContract: null,
    minConfirmations: 10,
    reorgRule: 'Reorg hold below 10 confirmations (2 independent sources or own node)',
    requiresDualSource: true,
    publicVisibilityNotice: 'Transparent ZEC deposits (t1...) are publicly visible on-chain.',
  },
  {
    network: 'Ethereum (ETH)',
    asset: 'ETH',
    decimals: 18,
    tokenContract: null,
    minConfirmations: 12,
    reorgRule: 'Reorg hold below 12 confirmations',
    requiresDualSource: false,
  },
  {
    network: 'Ethereum (ERC-20)',
    asset: 'USDT',
    decimals: 6,
    tokenContract: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    minConfirmations: 12,
    reorgRule: 'Reorg hold below 12 confirmations',
    requiresDualSource: false,
  },
  {
    network: 'Arbitrum One',
    asset: 'USDT',
    decimals: 6,
    tokenContract: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9',
    minConfirmations: 20,
    reorgRule: 'Reorg hold below 20 confirmations',
    requiresDualSource: false,
  },
  {
    network: 'BNB Smart Chain (BEP-20)',
    asset: 'USDT',
    decimals: 18,
    tokenContract: '0x55d398326f99059fF775485246999027B3197955',
    minConfirmations: 15,
    reorgRule: 'Reorg hold below 15 confirmations',
    requiresDualSource: false,
  },
  {
    network: 'Polygon (POS)',
    asset: 'USDT',
    decimals: 6,
    tokenContract: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F',
    minConfirmations: 32,
    reorgRule: 'Reorg hold below 32 confirmations',
    requiresDualSource: false,
  },
  {
    network: 'TRON (TRC-20)',
    asset: 'USDT',
    decimals: 6,
    tokenContract: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
    minConfirmations: 19,
    reorgRule: 'Reorg hold below 19 solidified confirmations',
    requiresDualSource: false,
  },
];

export const PAYMENT_NETWORKS: IcoPaymentNetwork[] = [
  'Ethereum (ERC-20)',
  'Arbitrum One',
  'BNB Smart Chain (BEP-20)',
  'Polygon (POS)',
  'TRON (TRC-20)',
];

export const ALL_TREASURY_NETWORKS: IcoPaymentNetwork[] = ASSET_NETWORK_UI_LIST.map((m) => m.network);

async function icoRequest<T>(
  user: User,
  path: string,
  method = 'GET',
  body?: unknown
): Promise<T> {
  const idToken = await user.getIdToken();
  const response = await hardenedFetch(path, idToken, {
    method,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    throw new Error(data.error || 'ICO request failed. Please try again.');
  }
  return data as T;
}

export function formatNumberDisplay(raw: string): string {
  const num = Number(raw);
  if (!Number.isFinite(num)) return raw;
  return num.toLocaleString('en-US', { maximumFractionDigits: 8 });
}

const SCALE = 100_000_000n;
const DECIMALS = 8;

function parseScaledBigInt(raw: string): bigint | null {
  const cleaned = raw.trim();
  if (!/^\d{1,15}(\.\d{1,8})?$/.test(cleaned)) return null;
  const [whole, frac = ''] = cleaned.split('.');
  return BigInt(whole) * SCALE + BigInt((frac + '00000000').slice(0, DECIMALS));
}

export function estimateSpxExact(amountUsdt: string, priceUsdt: string): string {
  const amount = parseScaledBigInt(amountUsdt);
  const price = parseScaledBigInt(priceUsdt);
  if (!amount || !price || amount <= 0n || price <= 0n) return '0';
  const spxScaled = (amount * SCALE) / price;
  const whole = spxScaled / SCALE;
  const frac = (spxScaled % SCALE).toString().padStart(DECIMALS, '0').replace(/0+$/, '');
  const formattedWhole = whole.toLocaleString('en-US');
  return frac ? `${formattedWhole}.${frac}` : formattedWhole;
}

export const icoService = {
  getInvestorOverview: (user: User) =>
    icoRequest<InvestorIcoOverview>(user, '/api/ico/investor/overview'),

  bindKey: (user: User, spifAddress: string, publicKeyHex: string, totpCode: string) =>
    icoRequest<{ keyBinding: IcoKeyBinding; sphincsProofStatus?: string }>(
      user,
      '/api/ico/investor/bind-key',
      'POST',
      {
        spifAddress,
        publicKeyHex,
        totpCode,
      }
    ),

  createBtcQuote: (user: User, batchId: IcoBatchId, expectedSats: string) =>
    icoRequest<{ order: IcoInvestorOrder }>(user, '/api/ico/investor/btc-quote', 'POST', {
      batchId,
      expectedSats,
    }),

  verifyBtcOrder: (user: User, orderId: string, txid: string) =>
    icoRequest<{ outcome: string; order: IcoInvestorOrder }>(
      user,
      `/api/ico/investor/btc-orders/${encodeURIComponent(orderId)}/verify`,
      'POST',
      { txid }
    ),

  submitOrder: (
    user: User,
    payload: {
      batchId: IcoBatchId;
      network: IcoPaymentNetwork;
      senderWallet: string;
      txHash: string;
      amountUsdt: string;
    }
  ) => icoRequest<{ order: IcoInvestorOrder }>(user, '/api/ico/investor/orders', 'POST', payload),

  requestClaim: (user: User, bindingFingerprint: string) =>
    icoRequest<{
      ok: boolean;
      claimedOrders: number;
      claimedSpx: string;
      destinationSpif: string;
      bindingFingerprint: string;
    }>(user, '/api/ico/investor/claim', 'POST', { bindingFingerprint }),

  getOwnerOverview: (user: User) =>
    icoRequest<OwnerIcoOverview>(user, '/api/ico/owner/overview'),

  updateBatch: (
    user: User,
    batchId: IcoBatchId,
    payload: Partial<{
      enabled: boolean;
      status: Exclude<IcoBatchStatus, 'Sold Out'>;
      priceUsdt: string;
      capSpx: string;
      minUsdt: string;
      maxUsdt: string;
      startDate: string;
      endDate: string;
      sellerSources: Array<{ poolId: IcoSellerPoolId; allocationSpx: string }>;
    }>
  ) =>
    icoRequest<{ batch: IcoBatchView }>(
      user,
      `/api/ico/owner/batches/${encodeURIComponent(batchId)}`,
      'PATCH',
      payload
    ),

  reviewOrder: (user: User, orderId: string, decision: 'verify' | 'reject', note?: string) =>
    icoRequest<{ order: IcoOwnerOrder }>(
      user,
      `/api/ico/owner/orders/${encodeURIComponent(orderId)}/review`,
      'POST',
      { decision, note }
    ),

  disburseClaim: (user: User, orderId: string, claimTxHash: string) =>
    icoRequest<{ order: IcoOwnerOrder }>(
      user,
      `/api/ico/owner/orders/${encodeURIComponent(orderId)}/disburse`,
      'POST',
      { claimTxHash }
    ),

  unlockInvestorKey: (user: User, uidHash: string) =>
    icoRequest<{ ok: boolean }>(
      user,
      `/api/ico/owner/investors/${encodeURIComponent(uidHash)}/unlock-key`,
      'POST',
      {}
    ),

  createAssetQuote: (
    user: User,
    payload: {
      batchId: IcoBatchId;
      asset: IcoAssetSymbol;
      network: IcoPaymentNetwork;
      amount: string;
    }
  ) =>
    icoRequest<{
      order: IcoInvestorOrder;
      depositAddress: string;
      derivationPath: string;
      asset: IcoAssetSymbol;
      network: IcoPaymentNetwork;
      assetDecimals: number;
      tokenContract: string | null;
      minConfirmations: number;
      reorgRule: string;
      requiresDualSource: boolean;
      publicVisibilityNotice: string | null;
      expectedAmountUnits: string;
      lockedRateUsdMicro: string;
      lockedUsdValue: string;
      quotedSpx: string;
      expiresAt: string;
    }>(user, '/api/ico/investor/quote', 'POST', payload),

  verifyAssetOrder: (user: User, orderId: string, txid: string) =>
    icoRequest<{
      outcome: string;
      awaitingDualSource?: boolean;
      order: IcoInvestorOrder;
    }>(user, `/api/ico/investor/orders/${encodeURIComponent(orderId)}/verify`, 'POST', { txid }),

  listTreasuryProposals: (user: User) =>
    icoRequest<{ proposals: IcoTreasuryProposal[] }>(user, '/api/ico/owner/treasury/proposals'),

  proposeTreasuryChange: (
    user: User,
    payload: {
      wallets?: Partial<Record<IcoPaymentNetwork, string>>;
      btcWatchXpub?: string;
      zecWatchXpub?: string;
      evmWatchXpub?: string;
      tronWatchXpub?: string;
      reason?: string;
    }
  ) =>
    icoRequest<{ proposal: IcoTreasuryProposal }>(
      user,
      '/api/ico/owner/treasury/proposals',
      'POST',
      payload
    ),

  approveTreasuryProposal: (user: User, proposalId: string) =>
    icoRequest<{ proposal: IcoTreasuryProposal }>(
      user,
      `/api/ico/owner/treasury/proposals/${encodeURIComponent(proposalId)}/approve`,
      'POST',
      {}
    ),

  executeTreasuryProposal: (user: User, proposalId: string) =>
    icoRequest<{ proposal: IcoTreasuryProposal; treasury: Record<IcoPaymentNetwork, IcoTreasuryEntry> }>(
      user,
      `/api/ico/owner/treasury/proposals/${encodeURIComponent(proposalId)}/execute`,
      'POST',
      {}
    ),

  cancelTreasuryProposal: (user: User, proposalId: string) =>
    icoRequest<{ proposal: IcoTreasuryProposal }>(
      user,
      `/api/ico/owner/treasury/proposals/${encodeURIComponent(proposalId)}/cancel`,
      'POST',
      {}
    ),

  updateMainnet: (
    user: User,
    payload: Partial<Pick<IcoMainnetConfig, 'mainnetLaunched' | 'claimEnabled' | 'networkLabel' | 'genesisBlockRef' | 'announcement'>>
  ) => icoRequest<{ mainnet: IcoMainnetConfig }>(user, '/api/ico/owner/mainnet', 'PUT', payload),

  async downloadDistributionCsv(user: User): Promise<void> {
    const idToken = await user.getIdToken();
    const response = await hardenedFetch('/api/ico/owner/export/distribution.csv', idToken, {
      method: 'GET',
    });
    if (!response.ok) {
      const err = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error || 'Failed to export distribution CSV.');
    }
    const csv = await response.text();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sphinx-genesis-distribution.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
