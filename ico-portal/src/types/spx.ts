export type SaleStageId = 'angel' | 'private' | 'public';

export type SaleStageStatus = 'Upcoming' | 'Active' | 'Paused' | 'Closed';

export type BlockchainNetwork =
  | 'Ethereum (ERC-20)'
  | 'BNB Smart Chain (BEP-20)'
  | 'TRON (TRC-20)'
  | 'Polygon (POS)'
  | 'Arbitrum One';

export type PaymentStatus =
  | 'Pending'
  | 'Submitted'
  | 'Confirming'
  | 'Verified'
  | 'Rejected'
  | 'Refunded';

export type AllocationStatus =
  | 'Confirmed'
  | 'Pending Verification'
  | 'Cancelled';

export type DistributionStatus = 'Disabled';

export type InvestorAccountStatus = 'Verified' | 'Pending KYC' | 'Suspended';

export type UserRole = 'investor' | 'admin';

export interface SaleStage {
  id: SaleStageId;
  name: string;
  shortName: string;
  tokenPrice: string; // Stored as decimal string for exact arithmetic
  status: SaleStageStatus;
  enabled: boolean;
  minInvestmentUsdt: string;
  maxInvestmentUsdt: string;
  tokenAllocationCap: string;
  startDate: string;
  endDate: string;
  description: string;
}

export interface NotificationPreferences {
  paymentUpdates: boolean;
  stageAlerts: boolean;
  mainnetLaunch: boolean;
  securityAlerts: boolean;
}

export interface Investor {
  id: string;
  name: string;
  email: string;
  walletAddress: string;
  spifAddress: string;
  spifStatus: 'unverified' | 'verified';
  preferredNetwork: BlockchainNetwork;
  registrationDate: string;
  accountStatus: InvestorAccountStatus;
  twoFactorEnabled: boolean;
  notifications: NotificationPreferences;
  country: string;
  investorType: 'Individual' | 'Institutional' | 'Syndicate';
  allowedStageId?: SaleStageId;
}

export interface VerificationHistoryEvent {
  timestamp: string;
  status: string;
  actor: string;
  note: string;
}

export interface InvestmentRecord {
  id: string;
  investorId: string;
  investorName: string;
  saleStageId: SaleStageId;
  saleStageName: string;
  tokenPriceSnapshot: string; // Immutable historical price at purchase time
  usdtAmount: string;
  spxAllocation: string;
  paymentStatus: PaymentStatus;
  allocationStatus: AllocationStatus;
  distributionStatus: DistributionStatus;
  investmentDate: string;
  network: BlockchainNetwork;
  senderWallet: string;
  treasuryWallet: string;
  txHash: string;
  screenshotName?: string;
  adminNotes?: string;
  rejectionReason?: string;
  verificationHistory: VerificationHistoryEvent[];
}

export interface PaymentTransaction {
  id: string;
  investmentId: string;
  investorId: string;
  txHash: string;
  fromWallet: string;
  toWallet: string;
  network: BlockchainNetwork;
  amountUsdt: string;
  saleStageId: SaleStageId;
  saleStageName: string;
  status: PaymentStatus;
  timestamp: string;
}

export interface MainnetConfig {
  mainnetStatus: 'Coming Soon' | 'Live';
  distributionStatus: 'Pre-Launch Locked' | 'Active Claiming' | 'Paused' | 'Completed';
  claimAvailable: boolean;
  spxTokenContract: string;
  launchAnnouncement: string;
  distributionStartDate: string | null;
}

export interface NetworkTreasuryInfo {
  network: BlockchainNetwork;
  address: string;
  contractAddress: string;
  confirmationsRequired: number;
  explorerBaseUrl: string;
  configured?: boolean;
  availabilityLabel?: string;
}

export interface TreasuryConfig {
  networks: Record<BlockchainNetwork, NetworkTreasuryInfo>;
  supportEmail: string;
  platformName: string;
  autoConfirmNotice: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  targetId: string;
  category: 'Payment' | 'Stage' | 'Investor' | 'Mainnet' | 'System';
  details: string;
}

export interface PriceChangeLog {
  id: string;
  timestamp: string;
  stageId: SaleStageId;
  stageName: string;
  previousPrice: string;
  newPrice: string;
  actor: string;
}

export interface NotificationItem {
  id: string;
  recipientRole: UserRole;
  investorId?: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  category: 'payment' | 'allocation' | 'mainnet' | 'admin';
}

export interface AuthSession {
  isAuthenticated: boolean;
  role: UserRole;
  activeInvestorId: string;
  adminName: string;
  adminEmail: string;
  userId?: string;
}
