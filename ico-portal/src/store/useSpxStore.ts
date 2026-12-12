import { create } from 'zustand';
import type {
  AuditLogEntry, AuthSession, BlockchainNetwork, InvestmentRecord, Investor,
  InvestorAccountStatus, MainnetConfig, NotificationItem, NotificationPreferences,
  PaymentTransaction, PriceChangeLog, SaleStage, SaleStageId, SaleStageStatus,
  TreasuryConfig, UserRole,
} from '../types/spx';
import { portalRequest } from '../services/portalApi';

export interface SubmitInvestmentInput {
  stageId: SaleStageId;
  usdtAmount: string;
  senderWallet: string;
  txHash: string;
  network: BlockchainNetwork;
  asset: string;
  paymentDate?: string;
}

export interface PortalSnapshot {
  user: { id: string; email: string; name: string; role: UserRole; investorId: string | null };
  investors: Investor[];
  stages: SaleStage[];
  investments: InvestmentRecord[];
  transactions: PaymentTransaction[];
  mainnetConfig: MainnetConfig;
  treasuryConfig: TreasuryConfig;
  auditLogs: AuditLogEntry[];
  priceChangeLogs: PriceChangeLog[];
  notifications: NotificationItem[];
  realPaymentsEnabled: boolean;
  supportTickets: Array<{ id: string; investorId: string; investorName?: string; investorEmail?: string; category: string; subject: string; message: string; status: string; createdAt: string }>;
}

interface ApiResult { ok: boolean; error?: string; investmentId?: string; ticketId?: string; inviteUrl?: string; resetUrl?: string }
interface SpifChallengeResult extends ApiResult {
  challengeId?: string;
  challenge?: string;
  address?: string;
  expiresAt?: string;
  proofVerificationAvailable?: boolean;
  status?: 'unverified' | 'verified';
}

export interface SpxState extends PortalSnapshot {
  session: AuthSession;
  dataReady: boolean;
  dataError: string;
  authenticateUser: (user: PortalSnapshot['user']) => void;
  setPortalSnapshot: (snapshot: PortalSnapshot) => void;
  refreshPortal: () => Promise<void>;
  logout: () => void;
  submitInvestment: (input: SubmitInvestmentInput) => Promise<ApiResult>;
  updateInvestorProfile: (investorId: string, updates: Partial<Pick<Investor, 'name' | 'walletAddress' | 'preferredNetwork' | 'country'>> & { notifications?: NotificationPreferences }) => Promise<ApiResult>;
  issueSpifChallenge: (address: string) => Promise<SpifChallengeResult>;
  verifySpifAddress: (input: { challengeId: string; signature: string; publicKey: string }) => Promise<SpifChallengeResult>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  verifyPayment: (investmentId: string, note: string) => Promise<ApiResult>;
  rejectPayment: (investmentId: string, reason: string, note?: string) => Promise<ApiResult>;
  updateSaleStage: (stageId: SaleStageId, updates: Partial<Pick<SaleStage, 'enabled' | 'tokenPrice' | 'minInvestmentUsdt' | 'maxInvestmentUsdt' | 'tokenAllocationCap' | 'startDate' | 'endDate' | 'status'>>) => Promise<ApiResult>;
  adminUpdateInvestor: (investorId: string, updates: Partial<Pick<Investor, 'name' | 'walletAddress' | 'accountStatus' | 'investorType' | 'country'>>) => Promise<ApiResult>;
  toggleSuspendInvestor: (investorId: string) => Promise<ApiResult>;
  updateMainnetConfig: (updates: Partial<MainnetConfig>) => Promise<ApiResult>;
  updateTreasuryConfig: (updates: Partial<Pick<TreasuryConfig, 'supportEmail' | 'platformName'>>) => Promise<ApiResult>;
  updateNetworkWallet: (network: BlockchainNetwork, address: string, contractAddress: string) => Promise<ApiResult>;
  createInvestorInvite: (input: { name: string; email: string; country?: string; investorType?: Investor['investorType'] }) => Promise<{ ok: boolean; error?: string; inviteUrl?: string }>;
  issuePasswordReset: (investorId: string) => Promise<{ ok: boolean; error?: string; resetUrl?: string }>;
  submitSupportTicket: (input: { category: string; subject: string; message: string }) => Promise<ApiResult>;
  updateSupportTicket: (ticketId: string, status: 'Open' | 'In Progress' | 'Closed') => Promise<ApiResult>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<ApiResult>;
}

const emptyTreasury = {
  networks: {
    'Ethereum (ERC-20)': { network: 'Ethereum (ERC-20)', address: '', contractAddress: '', confirmationsRequired: 12, explorerBaseUrl: 'https://etherscan.io/tx/' },
    'Arbitrum One': { network: 'Arbitrum One', address: '', contractAddress: '', confirmationsRequired: 20, explorerBaseUrl: 'https://arbiscan.io/tx/' },
    'BNB Smart Chain (BEP-20)': { network: 'BNB Smart Chain (BEP-20)', address: '', contractAddress: '', confirmationsRequired: 15, explorerBaseUrl: 'https://bscscan.com/tx/' },
    'Polygon (POS)': { network: 'Polygon (POS)', address: '', contractAddress: '', confirmationsRequired: 32, explorerBaseUrl: 'https://polygonscan.com/tx/' },
    'TRON (TRC-20)': { network: 'TRON (TRC-20)', address: '', contractAddress: '', confirmationsRequired: 19, explorerBaseUrl: 'https://tronscan.org/#/transaction/' },
  },
  supportEmail: '', platformName: 'SPX ICO Portal',
  autoConfirmNotice: 'Payments remain pending until an administrator reviews them manually.',
} satisfies TreasuryConfig;

const emptyMainnet: MainnetConfig = {
  mainnetStatus: 'Coming Soon', distributionStatus: 'Pre-Launch Locked', claimAvailable: false,
  spxTokenContract: '', launchAnnouncement: 'Token claiming and distribution are disabled.', distributionStartDate: null,
};

const emptySnapshot: Omit<PortalSnapshot, 'user'> = {
  investors: [], stages: [], investments: [], transactions: [], mainnetConfig: emptyMainnet,
  treasuryConfig: emptyTreasury, auditLogs: [], priceChangeLogs: [], notifications: [],
  realPaymentsEnabled: false, supportTickets: [],
};

async function apiAction<T extends ApiResult = ApiResult>(path: string, method: string, body?: unknown): Promise<T> {
  try {
    return await portalRequest<T>(path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'The request could not be completed.' } as T;
  }
}

async function refresh(set: (value: Partial<SpxState>) => void) {
  const snapshot = await portalRequest<PortalSnapshot>('/api/portal');
  set({ ...snapshot, dataReady: true, dataError: '' });
}

export const useSpxStore = create<SpxState>()((set, get) => ({
  session: { isAuthenticated: false, role: 'investor', activeInvestorId: '', adminName: '', adminEmail: '' },
  user: { id: '', email: '', name: '', role: 'investor', investorId: null },
  ...emptySnapshot, dataReady: false, dataError: '',

  authenticateUser: (user) => set({
    user,
    session: { isAuthenticated: true, role: user.role, activeInvestorId: user.investorId || '', adminName: user.role === 'admin' ? user.name : '', adminEmail: user.email, userId: user.id },
    dataReady: false,
  }),
  setPortalSnapshot: (snapshot) => set({
    ...snapshot,
    session: { isAuthenticated: true, role: snapshot.user.role, activeInvestorId: snapshot.user.investorId || '', adminName: snapshot.user.role === 'admin' ? snapshot.user.name : '', adminEmail: snapshot.user.email, userId: snapshot.user.id },
    dataReady: true,
  }),
  refreshPortal: async () => {
    try { await refresh(set); } catch (error) { set({ dataReady: true, dataError: error instanceof Error ? error.message : 'Could not load portal data.' }); }
  },
  logout: () => {
    void portalRequest('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    set({ ...emptySnapshot, session: { isAuthenticated: false, role: 'investor', activeInvestorId: '', adminName: '', adminEmail: '' }, user: { id: '', email: '', name: '', role: 'investor', investorId: null }, dataReady: false, dataError: '' });
  },
  submitInvestment: async (input) => {
    const result = await apiAction<{ ok: boolean; error?: string; investmentId?: string }>('/api/payments', 'POST', {
      stageId: input.stageId, usdtAmount: input.usdtAmount, senderWallet: input.senderWallet,
      chain: input.network, asset: input.asset, txHash: input.txHash,
    });
    if (result.ok) await get().refreshPortal();
    return result;
  },
  updateInvestorProfile: async (_id, updates) => {
    const result = await apiAction('/api/investor/profile', 'PATCH', updates);
    if (result.ok) await get().refreshPortal();
    return result;
  },
  issueSpifChallenge: async (address) => {
    const result = await apiAction<SpifChallengeResult>('/api/investor/spif/challenge', 'POST', { address });
    if (result.ok) await get().refreshPortal();
    return result;
  },
  verifySpifAddress: async (input) => {
    const result = await apiAction<SpifChallengeResult>('/api/investor/spif/verify', 'POST', input);
    if (result.ok) await get().refreshPortal();
    return result;
  },
  markNotificationRead: async (id) => {
    const result = await apiAction(`/api/notifications/${encodeURIComponent(id)}/read`, 'POST', {});
    if (result.ok) await get().refreshPortal();
  },
  markAllNotificationsRead: async () => {
    const result = await apiAction('/api/notifications/read-all', 'POST', {});
    if (result.ok) await get().refreshPortal();
  },
  verifyPayment: async (investmentId, note) => {
    const result = await apiAction(`/api/admin/investments/${encodeURIComponent(investmentId)}/review`, 'POST', { decision: 'Verified', note });
    if (result.ok) await get().refreshPortal();
    return result;
  },
  rejectPayment: async (investmentId, rejectionReason, adminNotes) => {
    const result = await apiAction(`/api/admin/investments/${encodeURIComponent(investmentId)}/review`, 'POST', { decision: 'Rejected', note: rejectionReason || adminNotes || '' });
    if (result.ok) await get().refreshPortal();
    return result;
  },
  updateSaleStage: async (stageId, updates) => {
    const stage = get().stages.find((item) => item.id === stageId);
    if (!stage) return { ok: false, error: 'Sale stage not found.' };
    const result = await apiAction('/api/admin/stages', 'PUT', { ...stage, ...updates, id: stageId });
    if (result.ok) await get().refreshPortal();
    return result;
  },
  adminUpdateInvestor: async (investorId, updates) => {
    const result = await apiAction(`/api/admin/investors/${encodeURIComponent(investorId)}`, 'PATCH', updates);
    if (result.ok) await get().refreshPortal();
    return result;
  },
  toggleSuspendInvestor: async (investorId) => {
    const target = get().investors.find((item) => item.id === investorId);
    if (!target) return { ok: false, error: 'Investor not found.' };
    return get().adminUpdateInvestor(investorId, { accountStatus: target.accountStatus === 'Suspended' ? 'Pending KYC' : 'Suspended' });
  },
  updateMainnetConfig: async () => ({ ok: false, error: 'Mainnet setup, token claims, and token distribution are disabled.' }),
  updateTreasuryConfig: async (updates) => {
    const result = await apiAction('/api/admin/config', 'PUT', { treasury: { ...get().treasuryConfig, ...updates } });
    if (result.ok) await get().refreshPortal();
    return result;
  },
  updateNetworkWallet: async (network, address, contractAddress) => {
    const networks = { ...get().treasuryConfig.networks, [network]: { ...get().treasuryConfig.networks[network], address, contractAddress } };
    const result = await apiAction('/api/admin/config', 'PUT', { treasury: { ...get().treasuryConfig, networks } });
    if (result.ok) await get().refreshPortal();
    return result;
  },
  createInvestorInvite: async (input) => {
    const result = await apiAction<{ ok: boolean; error?: string; inviteUrl?: string }>('/api/admin/investors', 'POST', input);
    if (result.ok) await get().refreshPortal();
    return result;
  },
  issuePasswordReset: async (investorId) => apiAction(`/api/admin/investors/${encodeURIComponent(investorId)}/reset-link`, 'POST', {}),
  submitSupportTicket: async (input) => {
    const result = await apiAction<{ ok: boolean; error?: string; ticketId?: string }>('/api/support', 'POST', input);
    if (result.ok) await get().refreshPortal();
    return result;
  },
  updateSupportTicket: async (ticketId, status) => {
    const result = await apiAction(`/api/admin/support/${encodeURIComponent(ticketId)}`, 'PATCH', { status });
    if (result.ok) await get().refreshPortal();
    return result;
  },
  changePassword: async (currentPassword, newPassword) => {
    const result = await apiAction('/api/auth/password/change', 'POST', { currentPassword, newPassword });
    if (result.ok) get().logout();
    return result;
  },
}));
