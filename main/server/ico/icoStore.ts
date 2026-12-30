import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { shake256Hex } from '../crypto/hashes.js';

import {
  ALLOWED_PAYMENT_NETWORKS,
  ASSET_NETWORK_CONFIGS,
  type IcoAssetSymbol,
  type IcoPaymentNetwork,
} from './assetConfig.js';

export type { IcoAssetSymbol, IcoPaymentNetwork };
export { ALLOWED_PAYMENT_NETWORKS, ASSET_NETWORK_CONFIGS };

export type IcoBatchId = 'angel' | 'private' | 'public';
export type IcoBatchStatus = 'Draft' | 'Upcoming' | 'Open' | 'Paused' | 'Closed' | 'Sold Out';
export type IcoOrderPaymentStatus = 'Pending Verification' | 'Verified' | 'Rejected';
export type IcoClaimStatus = 'Locked (Pre-Mainnet)' | 'Eligible' | 'Claim Requested' | 'Distributed';
export type IcoDisplayStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Claimable'
  | 'Claimed'
  | 'Rejected'
  | 'Refund Required'
  | 'Expired'
  | 'Reorg Hold';

export type IcoSellerPoolId =
  | 'founder_lead'
  | 'cofounders'
  | 'development_fund'
  | 'contributors'
  | 'campaigns'
  | 'public_ico_pool';

export const ALLOWED_SELLER_POOL_IDS: readonly IcoSellerPoolId[] = [
  'founder_lead',
  'cofounders',
  'development_fund',
  'contributors',
  'campaigns',
  'public_ico_pool',
] as const;

export const SELLER_POOL_CATALOG: Record<
  IcoSellerPoolId,
  { label: string; genesisSpx: string; vestingNote: string }
> = {
  founder_lead: {
    label: 'Founder (Lead)',
    genesisSpx: '30000000',
    vestingNote: '4-year vesting + 12-month cliff + charity',
  },
  cofounders: {
    label: 'Co-founders (4)',
    genesisSpx: '95000000',
    vestingNote: '4-year vesting + 12-month cliff + charity',
  },
  development_fund: {
    label: 'Development Fund',
    genesisSpx: '200000000',
    vestingNote: '10,000 SPX / module (3,000+ modules)',
  },
  contributors: {
    label: 'Contributors',
    genesisSpx: '90000000',
    vestingNote: 'Legal, Advisors, CSO, Partners, Managers',
  },
  campaigns: {
    label: 'Campaigns',
    genesisSpx: '35000000',
    vestingNote: 'Marketing, partnerships & awareness',
  },
  public_ico_pool: {
    label: 'Public ICO Pool',
    genesisSpx: '200000000',
    vestingNote: 'Community public rounds (pending owner confirmation)',
  },
};

export interface IcoBatchSellerAllocation {
  poolId: IcoSellerPoolId;
  label: string;
  allocationSpx: string;
}

export interface IcoBatch {
  id: IcoBatchId;
  batchNumber: 1 | 2 | 3;
  name: string;
  shortName: string;
  status: IcoBatchStatus;
  enabled: boolean;
  priceUsdt: string; // Decimal string, e.g. "0.12"
  capSpx: string; // Whole SPX integer string, e.g. "30000000"
  minUsdt: string; // Decimal string
  maxUsdt: string; // Decimal string
  vestingTerms: string;
  description: string;
  sellerSources: IcoBatchSellerAllocation[];
  startDate: string;
  endDate: string;
  priceLocked?: boolean;
  priceLockedAt?: string;
  updatedAt: string;
}

export interface InvestorKeyBinding {
  uid: string;
  uidHash: string;
  email: string;
  displayName: string;
  spifAddress: string;
  publicKeyHex: string;
  bindingFingerprint: string;
  boundAt: string;
  updatedAt: string;
  locked: boolean;
  unlockedByOwnerAt?: string;
}

export interface IcoOrder {
  id: string;
  uid: string;
  uidHash: string;
  investorEmail: string;
  investorName: string;
  batchId: IcoBatchId;
  batchName: string;
  network: IcoPaymentNetwork;
  senderWallet: string;
  treasuryWallet: string;
  txHash: string;
  amountUsdt: string;
  priceUsdtSnapshot: string;
  spxAllocation: string; // Fixed-point decimal string (up to 6 decimals)
  spifAddressSnapshot: string;
  publicKeyHexSnapshot: string;
  bindingFingerprintSnapshot: string;
  paymentStatus: IcoOrderPaymentStatus;
  claimStatus: IcoClaimStatus;
  paymentAsset?: IcoAssetSymbol;
  assetDecimals?: number;
  tokenContractSnapshot?: string | null;
  expectedAmountUnits?: string;
  receivedAmountUnits?: string;
  rateUsdMicroSnapshot?: string;
  /** Locked USD value of the order computed with BigInt from the order's locked rate. */
  lockedUsdValue?: string;
  confirmations?: number;
  derivationPath?: string;
  sourceCount?: number;
  sourcesAgreed?: boolean;
  btcExpectedSats?: string;
  btcReceivedSats?: string;
  btcUsdMicroSnapshot?: string;
  btcConfirmations?: number;
  btcDerivationPath?: string;
  quoteExpiresAt?: string;
  settlementFlag?:
    | 'none'
    | 'late_transfer'
    | 'underpaid'
    | 'overpaid_refund_excess'
    | 'cap_partial_fill_refund_excess'
    | 'reorg_revoked'
    | 'wrong_network'
    | 'wrong_token';
  refundSats?: string;
  refundUnits?: string;
  claimRequestedAt?: string;
  claimTxHash?: string;
  distributedAt?: string;
  rejectionReason?: string;
  adminNotes?: string;
  reviewedByEmail?: string;
  reviewedAt?: string;
  submittedAt: string;
}

export interface IcoTreasuryNetwork {
  network: IcoPaymentNetwork;
  address: string;
  assetSymbol: IcoAssetSymbol;
  decimals: number;
  tokenContract: string | null;
  confirmationsRequired: number;
  reorgRule: string;
  requiresDualSource: boolean;
  publicVisibilityNotice?: string;
  explorerBaseUrl: string;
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

export interface IcoAuditEvent {
  id: string;
  timestamp: string;
  actorEmail: string;
  actorRole: 'owner' | 'investor';
  action: string;
  targetId: string;
  details: string;
}

export interface IcoLedgerState {
  version: 1;
  batches: IcoBatch[];
  keyBindings: InvestorKeyBinding[];
  orders: IcoOrder[];
  treasury: Record<IcoPaymentNetwork, IcoTreasuryNetwork>;
  btcWatchXpub?: string;
  zecWatchXpub?: string;
  evmWatchXpub?: string;
  tronWatchXpub?: string;
  nextBtcDerivationIndex?: number;
  nextZecDerivationIndex?: number;
  nextEvmDerivationIndex?: number;
  nextTronDerivationIndex?: number;
  /** Registry of all previously issued deposit addresses (never reuse). */
  usedDepositAddresses?: string[];
  treasuryProposals?: IcoTreasuryProposal[];
  mainnet: IcoMainnetConfig;
  auditEvents: IcoAuditEvent[];
}

// ── Fixed-Point BigInt Math (Scale 1e8 for SPX & BTC precision, zero floating point drift) ──
export const UNIT_SCALE = 100_000_000n;
const UNIT_DECIMALS = 8;
export const TREASURY_TIMELOCK_MS = 24 * 60 * 60_000;
const MAX_AUDIT_EVENTS = 500;
const MAX_ORDERS = 10_000;

export function parseDecimalScaled(raw: string, maxDecimals = UNIT_DECIMALS): bigint | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim();
  if (!/^\d{1,15}(\.\d+)?$/.test(cleaned)) return null;
  const [whole, frac = ''] = cleaned.split('.');
  if (frac.length > maxDecimals) return null;
  const padded = (frac + '0'.repeat(maxDecimals)).slice(0, maxDecimals);
  return BigInt(whole) * 10n ** BigInt(maxDecimals) + BigInt(padded || '0');
}

export function formatDecimalScaled(value: bigint, decimals = UNIT_DECIMALS): string {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const frac = (abs % base).toString().padStart(decimals, '0').replace(/0+$/, '');
  const formatted = frac ? `${whole}.${frac}` : whole.toString();
  return negative ? `-${formatted}` : formatted;
}

export function computeSpxAllocationScaled(amountUsdtScaled: bigint, priceUsdtScaled: bigint): bigint | null {
  if (amountUsdtScaled <= 0n || priceUsdtScaled <= 0n) return null;
  return (amountUsdtScaled * UNIT_SCALE) / priceUsdtScaled;
}

// ── Strict Format Validators ──
export function isValidPaymentNetwork(value: unknown): value is IcoPaymentNetwork {
  return typeof value === 'string' && (ALLOWED_PAYMENT_NETWORKS as readonly string[]).includes(value);
}

export function isValidWalletForNetwork(network: IcoPaymentNetwork, address: string): boolean {
  if (typeof address !== 'string') return false;
  const trimmed = address.trim();
  if (network === 'TRON (TRC-20)') {
    return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(trimmed);
  }
  if (network === 'Bitcoin (Native SegWit)') {
    return /^(bc1|tb1)[0-9a-z]{25,87}$/i.test(trimmed);
  }
  if (network === 'Zcash (Transparent)') {
    return /^(t1|t3|tm)[1-9A-HJ-NP-Za-km-z]{32,34}$/.test(trimmed);
  }
  return /^0x[0-9a-fA-F]{40}$/.test(trimmed);
}

export function isValidTxHashForNetwork(network: IcoPaymentNetwork, txHash: string): boolean {
  if (typeof txHash !== 'string') return false;
  const trimmed = txHash.trim();
  if (network === 'TRON (TRC-20)') {
    return /^(0x)?[0-9a-fA-F]{64}$/.test(trimmed);
  }
  if (network === 'Bitcoin (Native SegWit)' || network === 'Zcash (Transparent)') {
    return /^[0-9a-fA-F]{64}$/.test(trimmed);
  }
  return /^0x[0-9a-fA-F]{64}$/.test(trimmed);
}

export function isValidMainnetTxHash(txHash: string): boolean {
  if (typeof txHash !== 'string') return false;
  return /^(0x)?[0-9a-fA-F]{64}$/.test(txHash.trim());
}

export function canonicalizeTxHash(network: IcoPaymentNetwork, txHash: string): string {
  const trimmed = txHash.trim().toLowerCase();
  if (network === 'TRON (TRC-20)') {
    return trimmed.replace(/^0x/, '');
  }
  return trimmed;
}

export function canonicalizeMainnetTxHash(txHash: string): string {
  return txHash.trim().toLowerCase().replace(/^0x/, '');
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export type IcoScheduleState = 'unscheduled' | 'not_started' | 'active' | 'ended';

export function getBatchScheduleState(
  batch: Pick<IcoBatch, 'startDate' | 'endDate'>,
  nowDateUtc = new Date().toISOString().slice(0, 10)
): IcoScheduleState {
  const start = (batch.startDate || '').trim();
  const end = (batch.endDate || '').trim();
  if (!start && !end) return 'unscheduled';
  if (start && isValidIsoDate(start) && nowDateUtc < start) return 'not_started';
  if (end && isValidIsoDate(end) && nowDateUtc > end) return 'ended';
  return 'active';
}

export function normalizeSpifAddress(input: string): string | null {
  if (typeof input !== 'string') return null;
  const compact = input.trim().toUpperCase().replace(/[\s-]+/g, '');
  if (!/^SPIF[0-9A-F]{64}$/.test(compact)) return null;
  const hex = compact.slice(4);
  const grouped = hex.match(/.{1,4}/g)?.join(' ') ?? hex;
  return `SPIF ${grouped}`;
}

export const SPHINXHASH_128S_ROBUST_PUBKEY_BYTES = 32;
const SPHINXHASH_128S_ROBUST_PUBKEY_HEX_LEN = SPHINXHASH_128S_ROBUST_PUBKEY_BYTES * 2;

export function normalizePublicKeyHex(input: string): string | null {
  if (typeof input !== 'string') return null;
  const cleaned = input.trim().replace(/^0x/i, '').replace(/\s+/g, '').toLowerCase();
  if (cleaned.length !== SPHINXHASH_128S_ROBUST_PUBKEY_HEX_LEN) return null;
  if (!/^[0-9a-f]{64}$/.test(cleaned)) return null;
  return cleaned;
}

export function computeKeyBindingFingerprint(spifAddress: string, publicKeyHex: string): string {
  return shake256Hex(`sphinx-ico-key:${spifAddress}:${publicKeyHex}`, 8).toUpperCase();
}

export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  // Neutralize spreadsheet formula injection, including whitespace-prefixed payloads.
  const neutralized = /^\s*[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function uidToHash(uid: string): string {
  return shake256Hex(`sphinx-ico-uid:${uid}`, 12);
}

// ── Persistence Path Confinement (non-secret ledger only) ──
const __dirname = path.dirname(fileURLToPath(import.meta.url));
function resolveIcoDataDir(): string {
  const configured = process.env.SPHINX_DATA_DIR?.trim();
  return configured ? path.resolve(configured) : path.resolve(__dirname, '../../.data');
}
function resolveIcoLedgerFile(): { dataDir: string; ledgerFile: string } {
  const dataDir = resolveIcoDataDir();
  const ledgerFile = path.resolve(dataDir, 'ico-ledger.json');
  return { dataDir, ledgerFile };
}

function createDefaultState(): IcoLedgerState {
  const now = new Date().toISOString();
  return {
    version: 1,
    batches: [
      {
        id: 'angel',
        batchNumber: 1,
        name: 'Batch 1 — Angel Round',
        shortName: 'Batch 1',
        status: 'Draft',
        enabled: false,
        priceUsdt: '0.06',
        capSpx: '200000000',
        minUsdt: '100',
        maxUsdt: '250000',
        vestingTerms: '6-month cliff + 18-month linear vesting (post-mainnet)',
        description: 'Batch 1 allocation at $0.06 USD per SPX (200,000,000 SPX cap). Seller breakdown pending owner confirmation.',
        sellerSources: [],
        startDate: '',
        endDate: '',
        updatedAt: now,
      },
      {
        id: 'private',
        batchNumber: 2,
        name: 'Batch 2 — Private Sale',
        shortName: 'Batch 2',
        status: 'Draft',
        enabled: false,
        priceUsdt: '0.24',
        capSpx: '250000000',
        minUsdt: '100',
        maxUsdt: '500000',
        vestingTerms: '3-month cliff + 12-month linear vesting (post-mainnet)',
        description: 'Batch 2 allocation at $0.24 USD per SPX (250,000,000 SPX cap). Seller breakdown pending owner confirmation.',
        sellerSources: [],
        startDate: '',
        endDate: '',
        updatedAt: now,
      },
      {
        id: 'public',
        batchNumber: 3,
        name: 'Batch 3 — Public ICO',
        shortName: 'Batch 3',
        status: 'Draft',
        enabled: false,
        priceUsdt: '0.528',
        capSpx: '300000000',
        minUsdt: '100',
        maxUsdt: '100000',
        vestingTerms: 'No vesting — unlocked at post-mainnet Token Generation Event (TGE)',
        description: 'Batch 3 allocation at $0.528 USD per SPX (300,000,000 SPX cap). Seller breakdown pending owner confirmation.',
        sellerSources: [],
        startDate: '',
        endDate: '',
        updatedAt: now,
      },
    ],
    keyBindings: [],
    orders: [],
    btcWatchXpub: '',
    zecWatchXpub: '',
    evmWatchXpub: '',
    tronWatchXpub: '',
    nextBtcDerivationIndex: 0,
    nextZecDerivationIndex: 0,
    nextEvmDerivationIndex: 0,
    nextTronDerivationIndex: 0,
    usedDepositAddresses: [],
    treasuryProposals: [],
    treasury: Object.fromEntries(
      ALLOWED_PAYMENT_NETWORKS.map((net) => {
        const cfg = ASSET_NETWORK_CONFIGS[net];
        return [
          net,
          {
            network: net,
            address: '',
            assetSymbol: cfg.asset,
            decimals: cfg.decimals,
            tokenContract: cfg.tokenContract,
            confirmationsRequired: cfg.minConfirmations,
            reorgRule: cfg.reorgRule,
            requiresDualSource: cfg.requiresDualSource,
            publicVisibilityNotice: cfg.publicVisibilityNotice,
            explorerBaseUrl: cfg.explorerBaseUrl,
          },
        ];
      })
    ) as Record<IcoPaymentNetwork, IcoTreasuryNetwork>,
    mainnet: {
      mainnetLaunched: false,
      claimEnabled: false,
      networkLabel: 'Sphinx Chain Pre-Mainnet',
      genesisBlockRef: '',
      announcement: 'SPX claims remain locked until Mainnet Genesis launches and claiming is enabled by the owner.',
      launchedAt: null,
      updatedAt: now,
    },
    auditEvents: [],
  };
}

function loadStateFromDisk(): IcoLedgerState {
  if (process.env.SPHINX_ICO_PERSIST === 'false') return createDefaultState();
  try {
    const { dataDir, ledgerFile } = resolveIcoLedgerFile();
    if (!ledgerFile.startsWith(dataDir + path.sep)) return createDefaultState();
    if (!fs.existsSync(ledgerFile)) return createDefaultState();
    const raw = fs.readFileSync(ledgerFile, 'utf8');
    const parsed = JSON.parse(raw) as Partial<IcoLedgerState>;
    if (
      parsed.version !== 1 ||
      !Array.isArray(parsed.batches) ||
      parsed.batches.length !== 3 ||
      !Array.isArray(parsed.keyBindings) ||
      !Array.isArray(parsed.orders) ||
      !parsed.treasury ||
      !parsed.mainnet ||
      !Array.isArray(parsed.auditEvents)
    ) {
      return createDefaultState();
    }
    const defaults = createDefaultState();
    const mergedTreasury = { ...defaults.treasury };
    for (const net of ALLOWED_PAYMENT_NETWORKS) {
      const existingNet = (parsed.treasury as Partial<Record<IcoPaymentNetwork, IcoTreasuryNetwork>>)[net];
      if (existingNet && typeof existingNet.address === 'string') {
        mergedTreasury[net] = {
          ...defaults.treasury[net],
          address: existingNet.address,
        };
      }
    }
    const mergedBatches: IcoBatch[] = defaults.batches.map((defBatch) => {
      const saved = (parsed.batches as Partial<IcoBatch>[]).find((b) => b.id === defBatch.id);
      if (!saved) return defBatch;
      const validSources = Array.isArray(saved.sellerSources)
        ? saved.sellerSources.filter(
            (s): s is IcoBatchSellerAllocation =>
              Boolean(s) &&
              typeof s.poolId === 'string' &&
              (ALLOWED_SELLER_POOL_IDS as readonly string[]).includes(s.poolId) &&
              typeof s.allocationSpx === 'string'
          ).map((s) => ({
            poolId: s.poolId,
            label: SELLER_POOL_CATALOG[s.poolId].label,
            allocationSpx: s.allocationSpx,
          }))
        : [];
      const resolvedSources = validSources.length > 0 ? validSources : defBatch.sellerSources;
      const mergedBatch: IcoBatch = {
        ...defBatch,
        ...saved,
        sellerSources: resolvedSources,
      };
      const capScaled = parseDecimalScaled(mergedBatch.capSpx) ?? 0n;
      const sellerSumScaled = mergedBatch.sellerSources.reduce(
        (sum, s) => sum + (parseDecimalScaled(s.allocationSpx) ?? 0n),
        0n
      );
      if (
        mergedBatch.status === 'Open' &&
        (mergedBatch.sellerSources.length === 0 || sellerSumScaled <= 0n || sellerSumScaled !== capScaled)
      ) {
        mergedBatch.status = 'Paused';
        mergedBatch.enabled = false;
      }
      return mergedBatch;
    });
    return {
      ...(parsed as IcoLedgerState),
      batches: mergedBatches,
      treasury: mergedTreasury,
      btcWatchXpub: typeof parsed.btcWatchXpub === 'string' ? parsed.btcWatchXpub : '',
      zecWatchXpub: typeof parsed.zecWatchXpub === 'string' ? parsed.zecWatchXpub : '',
      evmWatchXpub: typeof parsed.evmWatchXpub === 'string' ? parsed.evmWatchXpub : '',
      tronWatchXpub: typeof parsed.tronWatchXpub === 'string' ? parsed.tronWatchXpub : '',
      nextBtcDerivationIndex:
        typeof parsed.nextBtcDerivationIndex === 'number' && Number.isInteger(parsed.nextBtcDerivationIndex)
          ? parsed.nextBtcDerivationIndex
          : 0,
      nextZecDerivationIndex:
        typeof parsed.nextZecDerivationIndex === 'number' && Number.isInteger(parsed.nextZecDerivationIndex)
          ? parsed.nextZecDerivationIndex
          : 0,
      nextEvmDerivationIndex:
        typeof parsed.nextEvmDerivationIndex === 'number' && Number.isInteger(parsed.nextEvmDerivationIndex)
          ? parsed.nextEvmDerivationIndex
          : 0,
      nextTronDerivationIndex:
        typeof parsed.nextTronDerivationIndex === 'number' && Number.isInteger(parsed.nextTronDerivationIndex)
          ? parsed.nextTronDerivationIndex
          : 0,
      usedDepositAddresses: Array.isArray(parsed.usedDepositAddresses)
        ? parsed.usedDepositAddresses.filter((a): a is string => typeof a === 'string')
        : [],
      treasuryProposals: Array.isArray(parsed.treasuryProposals) ? parsed.treasuryProposals : [],
    };
  } catch {
    return createDefaultState();
  }
}

let state: IcoLedgerState = loadStateFromDisk();

export function persistIcoState(): void {
  if (process.env.SPHINX_ICO_PERSIST === 'false') return;
  try {
    const { dataDir, ledgerFile } = resolveIcoLedgerFile();
    if (!ledgerFile.startsWith(dataDir + path.sep)) return;
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const tmpFile = path.resolve(dataDir, `ico-ledger.${crypto.randomUUID()}.tmp`);
    if (!tmpFile.startsWith(dataDir + path.sep)) return;
    fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, ledgerFile);
  } catch (err) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        `Failed to persist ICO ledger state: ${err instanceof Error ? err.message : 'write error'}`
      );
    }
    console.warn('[Sphinx ICO] Failed to persist ledger state:', err instanceof Error ? err.message : 'write error');
  }
}

export function getIcoState(): IcoLedgerState {
  return state;
}

export function appendAudit(
  actorEmail: string,
  actorRole: 'owner' | 'investor',
  action: string,
  targetId: string,
  details: string
): void {
  state.auditEvents.unshift({
    id: `AUD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    timestamp: new Date().toISOString(),
    actorEmail,
    actorRole,
    action: action.slice(0, 80),
    targetId: targetId.slice(0, 80),
    details: details.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 400),
  });
  if (state.auditEvents.length > MAX_AUDIT_EVENTS) {
    state.auditEvents.length = MAX_AUDIT_EVENTS;
  }
}

export function computeBatchMetrics(batchId: IcoBatchId): {
  verifiedSpxScaled: bigint;
  pendingSpxScaled: bigint;
  capSpxScaled: bigint;
  remainingSpxScaled: bigint;
  raisedUsdtScaled: bigint;
  pendingUsdtScaled: bigint;
  verifiedOrderCount: number;
  pendingOrderCount: number;
} {
  const batch = state.batches.find((b) => b.id === batchId);
  const capSpxScaled = batch ? (parseDecimalScaled(batch.capSpx) ?? 0n) : 0n;
  let verifiedSpxScaled = 0n;
  let pendingSpxScaled = 0n;
  let raisedUsdtScaled = 0n;
  let pendingUsdtScaled = 0n;
  let verifiedOrderCount = 0;
  let pendingOrderCount = 0;

  for (const order of state.orders) {
    if (order.batchId !== batchId) continue;
    const spx = parseDecimalScaled(order.spxAllocation) ?? 0n;
    // Always value each order using its locked USD value (rate locked at quote time).
    const usdVal = parseDecimalScaled(order.lockedUsdValue || order.amountUsdt) ?? 0n;
    if (order.paymentStatus === 'Verified') {
      verifiedSpxScaled += spx;
      raisedUsdtScaled += usdVal;
      verifiedOrderCount += 1;
    } else if (order.paymentStatus === 'Pending Verification') {
      pendingSpxScaled += spx;
      pendingUsdtScaled += usdVal;
      pendingOrderCount += 1;
    }
  }

  const remaining = capSpxScaled - verifiedSpxScaled - pendingSpxScaled;
  return {
    verifiedSpxScaled,
    pendingSpxScaled,
    capSpxScaled,
    remainingSpxScaled: remaining > 0n ? remaining : 0n,
    raisedUsdtScaled,
    pendingUsdtScaled,
    verifiedOrderCount,
    pendingOrderCount,
  };
}

export function isValidSellerPoolId(value: unknown): value is IcoSellerPoolId {
  return typeof value === 'string' && (ALLOWED_SELLER_POOL_IDS as readonly string[]).includes(value);
}

export function computeBatchSellerMetrics(batch: IcoBatch) {
  const m = computeBatchMetrics(batch.id);
  const sources = Array.isArray(batch.sellerSources) ? batch.sellerSources : [];
  const totalAllocScaled = sources.reduce(
    (sum, s) => sum + (parseDecimalScaled(s.allocationSpx) ?? 0n),
    0n
  );

  let verifiedRemainder = m.verifiedSpxScaled;
  let pendingRemainder = m.pendingSpxScaled;

  return sources.map((src, idx) => {
    const allocScaled = parseDecimalScaled(src.allocationSpx) ?? 0n;
    const isLast = idx === sources.length - 1;
    const verifiedFromPool =
      totalAllocScaled <= 0n || allocScaled <= 0n
        ? 0n
        : isLast
          ? verifiedRemainder
          : (m.verifiedSpxScaled * allocScaled) / totalAllocScaled;
    const pendingFromPool =
      totalAllocScaled <= 0n || allocScaled <= 0n
        ? 0n
        : isLast
          ? pendingRemainder
          : (m.pendingSpxScaled * allocScaled) / totalAllocScaled;
    verifiedRemainder -= verifiedFromPool;
    pendingRemainder -= pendingFromPool;
    const remainingFromPool = allocScaled - verifiedFromPool - pendingFromPool;
    const genesisScaled = parseDecimalScaled(SELLER_POOL_CATALOG[src.poolId].genesisSpx) ?? 0n;

    return {
      poolId: src.poolId,
      label: SELLER_POOL_CATALOG[src.poolId].label,
      allocationSpx: formatDecimalScaled(allocScaled),
      soldSpx: formatDecimalScaled(verifiedFromPool),
      pendingSpx: formatDecimalScaled(pendingFromPool),
      remainingSpx: formatDecimalScaled(remainingFromPool > 0n ? remainingFromPool : 0n),
      percentOfBatch:
        totalAllocScaled > 0n ? Number((allocScaled * 10000n) / totalAllocScaled) / 100 : 0,
      percentSoldOfSource:
        allocScaled > 0n ? Number((verifiedFromPool * 10000n) / allocScaled) / 100 : 0,
      percentOfGenesisPool:
        genesisScaled > 0n ? Number((allocScaled * 10000n) / genesisScaled) / 100 : 0,
    };
  });
}

export function computeGenesisSellerSummary() {
  const poolAgg = new Map<
    IcoSellerPoolId,
    { committedScaled: bigint; verifiedSoldScaled: bigint; pendingScaled: bigint; batches: string[] }
  >();
  for (const poolId of ALLOWED_SELLER_POOL_IDS) {
    poolAgg.set(poolId, { committedScaled: 0n, verifiedSoldScaled: 0n, pendingScaled: 0n, batches: [] });
  }

  for (const batch of state.batches) {
    const sellerRows = computeBatchSellerMetrics(batch);
    for (const row of sellerRows) {
      const entry = poolAgg.get(row.poolId)!;
      const alloc = parseDecimalScaled(row.allocationSpx) ?? 0n;
      const sold = parseDecimalScaled(row.soldSpx) ?? 0n;
      const pending = parseDecimalScaled(row.pendingSpx) ?? 0n;
      if (alloc > 0n) {
        entry.committedScaled += alloc;
        entry.verifiedSoldScaled += sold;
        entry.pendingScaled += pending;
        entry.batches.push(`${batch.shortName}: ${row.allocationSpx}`);
      }
    }
  }

  return ALLOWED_SELLER_POOL_IDS.map((poolId) => {
    const meta = SELLER_POOL_CATALOG[poolId];
    const genesisScaled = parseDecimalScaled(meta.genesisSpx) ?? 0n;
    const agg = poolAgg.get(poolId)!;
    const remainingKeptScaled = genesisScaled - agg.verifiedSoldScaled;
    const plannedKeptScaled = genesisScaled - agg.committedScaled;
    return {
      poolId,
      label: meta.label,
      genesisSpx: meta.genesisSpx,
      vestingNote: meta.vestingNote,
      committedToSalesSpx: formatDecimalScaled(agg.committedScaled),
      verifiedSoldSpx: formatDecimalScaled(agg.verifiedSoldScaled),
      pendingSpx: formatDecimalScaled(agg.pendingScaled),
      plannedKeptSpx: formatDecimalScaled(plannedKeptScaled > 0n ? plannedKeptScaled : 0n),
      currentKeptSpx: formatDecimalScaled(remainingKeptScaled > 0n ? remainingKeptScaled : 0n),
      percentCommittedOfGenesis:
        genesisScaled > 0n ? Number((agg.committedScaled * 10000n) / genesisScaled) / 100 : 0,
      percentSoldOfGenesis:
        genesisScaled > 0n ? Number((agg.verifiedSoldScaled * 10000n) / genesisScaled) / 100 : 0,
      batchBreakdown: agg.batches,
    };
  });
}

export function serializeBatchWithMetrics(batch: IcoBatch) {
  const m = computeBatchMetrics(batch.id);
  const scheduleState = getBatchScheduleState(batch);
  const withinActivePeriod = scheduleState === 'unscheduled' || scheduleState === 'active';
  const effectiveStatus: IcoBatchStatus =
    m.capSpxScaled > 0n && m.verifiedSpxScaled >= m.capSpxScaled ? 'Sold Out' : batch.status;
  return {
    ...batch,
    status: effectiveStatus,
    scheduleState,
    withinActivePeriod,
    sellerSources: computeBatchSellerMetrics(batch),
    verifiedSpx: formatDecimalScaled(m.verifiedSpxScaled),
    pendingSpx: formatDecimalScaled(m.pendingSpxScaled),
    remainingSpx: formatDecimalScaled(m.remainingSpxScaled),
    raisedUsdt: formatDecimalScaled(m.raisedUsdtScaled),
    raisedUsdValue: formatDecimalScaled(m.raisedUsdtScaled),
    pendingUsdt: formatDecimalScaled(m.pendingUsdtScaled),
    pendingUsdValue: formatDecimalScaled(m.pendingUsdtScaled),
    verifiedOrderCount: m.verifiedOrderCount,
    pendingOrderCount: m.pendingOrderCount,
    percentFilled:
      m.capSpxScaled > 0n
        ? Number(((m.verifiedSpxScaled + m.pendingSpxScaled) * 10000n) / m.capSpxScaled) / 100
        : 0,
  };
}

export function getBindingForUser(uid: string): InvestorKeyBinding | null {
  return state.keyBindings.find((b) => b.uid === uid) ?? null;
}

export function canAcceptMoreOrders(): boolean {
  return state.orders.length < MAX_ORDERS;
}

let icoMutex: Promise<void> = Promise.resolve();
export async function withIcoLock<T>(fn: () => Promise<T> | T): Promise<T> {
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  const prev = icoMutex;
  icoMutex = next;
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

export function getDisplayOrderStatus(order: IcoOrder): IcoDisplayStatus {
  if (order.settlementFlag === 'reorg_revoked') return 'Reorg Hold';
  if (order.settlementFlag === 'late_transfer') return 'Expired';
  if (
    order.settlementFlag === 'underpaid' ||
    order.settlementFlag === 'overpaid_refund_excess' ||
    order.settlementFlag === 'cap_partial_fill_refund_excess' ||
    order.settlementFlag === 'wrong_network' ||
    order.settlementFlag === 'wrong_token'
  ) {
    if (order.paymentStatus === 'Verified') {
      if (order.claimStatus === 'Distributed') return 'Claimed';
      if (order.claimStatus === 'Eligible' || order.claimStatus === 'Claim Requested') {
        return 'Claimable';
      }
      return 'Confirmed';
    }
    return 'Refund Required';
  }
  if (order.paymentStatus === 'Rejected') return 'Rejected';
  if (order.paymentStatus === 'Pending Verification') return 'Pending';
  if (order.claimStatus === 'Distributed') return 'Claimed';
  if (order.claimStatus === 'Eligible' || order.claimStatus === 'Claim Requested') {
    return 'Claimable';
  }
  return 'Confirmed';
}

export function resetIcoStoreForTests(): void {
  state = createDefaultState();
}

export function reloadIcoStateFromDiskForTests(): void {
  state = loadStateFromDisk();
}
