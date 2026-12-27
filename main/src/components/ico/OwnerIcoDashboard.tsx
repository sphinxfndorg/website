import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Download,
  RefreshCw,
  Unlock,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ALL_TREASURY_NETWORKS,
  formatNumberDisplay,
  icoService,
  SELLER_POOL_ORDER,
  type IcoBatchId,
  type IcoBatchStatus,
  type IcoBatchView,
  type IcoPaymentNetwork,
  type IcoSellerPoolId,
  type IcoTreasuryProposal,
  type OwnerIcoOverview,
} from '../../services/icoService';

const GENESIS_DEFAULT_BATCH_SELLERS: Record<IcoBatchId, Record<IcoSellerPoolId, string>> = {
  angel: {
    founder_lead: '0',
    cofounders: '0',
    development_fund: '0',
    contributors: '0',
    campaigns: '0',
    public_ico_pool: '0',
  },
  private: {
    founder_lead: '0',
    cofounders: '0',
    development_fund: '0',
    contributors: '0',
    campaigns: '0',
    public_ico_pool: '0',
  },
  public: {
    founder_lead: '0',
    cofounders: '0',
    development_fund: '0',
    contributors: '0',
    campaigns: '0',
    public_ico_pool: '0',
  },
};

function parseWholeOrDecimal(raw: string): number {
  const n = Number(String(raw || '').trim());
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export type OwnerIcoTab = 'batches' | 'orders' | 'ledger' | 'treasury' | 'audit';

interface OwnerIcoDashboardProps {
  user: User;
  activeTab: OwnerIcoTab;
}

export function OwnerIcoDashboard({ user, activeTab }: OwnerIcoDashboardProps) {
  const [data, setData] = useState<OwnerIcoOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  // Local editable drafts
  const [batchDrafts, setBatchDrafts] = useState<Record<string, Partial<IcoBatchView>>>({});
  const [batchSellerDrafts, setBatchSellerDrafts] = useState<
    Record<string, Record<IcoSellerPoolId, string>>
  >({});
  const [treasuryDraft, setTreasuryDraft] = useState<Record<IcoPaymentNetwork, string>>({
    'Bitcoin (Native SegWit)': '',
    'Zcash (Transparent)': '',
    'Ethereum (ETH)': '',
    'Ethereum (ERC-20)': '',
    'Arbitrum One': '',
    'BNB Smart Chain (BEP-20)': '',
    'Polygon (POS)': '',
    'TRON (TRC-20)': '',
  });
  const [btcWatchXpubDraft, setBtcWatchXpubDraft] = useState('');
  const [zecWatchXpubDraft, setZecWatchXpubDraft] = useState('');
  const [evmWatchXpubDraft, setEvmWatchXpubDraft] = useState('');
  const [tronWatchXpubDraft, setTronWatchXpubDraft] = useState('');
  const [treasuryReason, setTreasuryReason] = useState('');
  const [proposals, setProposals] = useState<IcoTreasuryProposal[]>([]);
  const [mainnetDraft, setMainnetDraft] = useState({
    mainnetLaunched: false,
    claimEnabled: false,
    networkLabel: 'Sphinx Chain Pre-Mainnet',
    genesisBlockRef: '',
    announcement: '',
  });
  const [disburseTxMap, setDisburseTxMap] = useState<Record<string, string>>({});
  const [rejectNoteMap, setRejectNoteMap] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [res, propRes] = await Promise.all([
        icoService.getOwnerOverview(user),
        icoService.listTreasuryProposals(user).catch(() => ({ proposals: [] })),
      ]);
      setData(res);
      setProposals(propRes.proposals || []);
      const drafts: Record<string, Partial<IcoBatchView>> = {};
      const sellerDrafts: Record<string, Record<IcoSellerPoolId, string>> = {};
      for (const b of res.batches) {
        drafts[b.id] = {
          enabled: b.enabled,
          status: b.status === 'Sold Out' ? 'Closed' : b.status,
          priceUsdt: b.priceUsdt,
          capSpx: b.capSpx,
          minUsdt: b.minUsdt,
          maxUsdt: b.maxUsdt,
          startDate: b.startDate,
          endDate: b.endDate,
        };
        const map: Record<IcoSellerPoolId, string> = {
          founder_lead: '0',
          cofounders: '0',
          development_fund: '0',
          contributors: '0',
          campaigns: '0',
          public_ico_pool: '0',
        };
        for (const s of b.sellerSources || []) {
          map[s.poolId] = s.allocationSpx;
        }
        sellerDrafts[b.id] = map;
      }
      setBatchDrafts(drafts);
      setBatchSellerDrafts(sellerDrafts);
      setTreasuryDraft({
        'Bitcoin (Native SegWit)': res.treasury['Bitcoin (Native SegWit)']?.address || '',
        'Zcash (Transparent)': res.treasury['Zcash (Transparent)']?.address || '',
        'Ethereum (ETH)': res.treasury['Ethereum (ETH)']?.address || '',
        'Ethereum (ERC-20)': res.treasury['Ethereum (ERC-20)']?.address || '',
        'Arbitrum One': res.treasury['Arbitrum One']?.address || '',
        'BNB Smart Chain (BEP-20)': res.treasury['BNB Smart Chain (BEP-20)']?.address || '',
        'Polygon (POS)': res.treasury['Polygon (POS)']?.address || '',
        'TRON (TRC-20)': res.treasury['TRON (TRC-20)']?.address || '',
      });
      setMainnetDraft({
        mainnetLaunched: res.mainnet.mainnetLaunched,
        claimEnabled: res.mainnet.claimEnabled,
        networkLabel: res.mainnet.networkLabel,
        genesisBlockRef: res.mainnet.genesisBlockRef,
        announcement: res.mainnet.announcement,
      });
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load owner ICO console.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(id);
      window.setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      // Ignore
    }
  };

  const handleSaveBatch = async (batchId: IcoBatchId) => {
    const draft = batchDrafts[batchId];
    const sellerMap = batchSellerDrafts[batchId];
    if (!draft) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const sellerSources = sellerMap
        ? SELLER_POOL_ORDER.map((poolId) => ({
            poolId,
            allocationSpx: (sellerMap[poolId] ?? '0').trim() || '0',
          }))
        : undefined;
      await icoService.updateBatch(user, batchId, {
        enabled: draft.enabled,
        status: (draft.status === 'Sold Out' ? 'Closed' : draft.status) as Exclude<IcoBatchStatus, 'Sold Out'>,
        priceUsdt: draft.priceUsdt,
        capSpx: draft.capSpx,
        minUsdt: draft.minUsdt,
        maxUsdt: draft.maxUsdt,
        startDate: draft.startDate,
        endDate: draft.endDate,
        sellerSources,
      });
      setNotice(`Saved changes and seller allocations for ${batchId.toUpperCase()} batch.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update batch.');
    } finally {
      setBusy(false);
    }
  };

  const handleReviewOrder = async (orderId: string, decision: 'verify' | 'reject') => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await icoService.reviewOrder(user, orderId, decision, rejectNoteMap[orderId]);
      setNotice(`Order ${orderId} ${decision === 'verify' ? 'verified' : 'rejected'}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review order.');
    } finally {
      setBusy(false);
    }
  };

  const handleDisburse = async (orderId: string) => {
    const txHash = (disburseTxMap[orderId] || '').trim();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await icoService.disburseClaim(user, orderId, txHash);
      setDisburseTxMap((prev) => ({ ...prev, [orderId]: '' }));
      setNotice(`Order ${orderId} marked as distributed on Mainnet.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to disburse claim.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockKey = async (uidHash: string, email: string) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await icoService.unlockInvestorKey(user, uidHash);
      setNotice(`Unlocked public key binding for ${email}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to unlock investor key.');
    } finally {
      setBusy(false);
    }
  };

  const handleProposeTreasury = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await icoService.proposeTreasuryChange(user, {
        wallets: treasuryDraft,
        ...(btcWatchXpubDraft.trim() ? { btcWatchXpub: btcWatchXpubDraft.trim() } : {}),
        ...(zecWatchXpubDraft.trim() ? { zecWatchXpub: zecWatchXpubDraft.trim() } : {}),
        ...(evmWatchXpubDraft.trim() ? { evmWatchXpub: evmWatchXpubDraft.trim() } : {}),
        ...(tronWatchXpubDraft.trim() ? { tronWatchXpub: tronWatchXpubDraft.trim() } : {}),
        ...(treasuryReason.trim() ? { reason: treasuryReason.trim() } : {}),
      });
      setBtcWatchXpubDraft('');
      setZecWatchXpubDraft('');
      setEvmWatchXpubDraft('');
      setTronWatchXpubDraft('');
      setTreasuryReason('');
      setNotice(
        `Treasury proposal ${res.proposal.id} submitted (1/2 approvals). A second distinct approver must approve, followed by a 24-hour timelock before execution.`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to propose treasury change.');
    } finally {
      setBusy(false);
    }
  };

  const handleProposalAction = async (
    proposalId: string,
    action: 'approve' | 'execute' | 'cancel'
  ) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (action === 'approve') {
        await icoService.approveTreasuryProposal(user, proposalId);
        setNotice(`Approved proposal ${proposalId}. 24-hour timelock started.`);
      } else if (action === 'execute') {
        await icoService.executeTreasuryProposal(user, proposalId);
        setNotice(`Executed treasury proposal ${proposalId}.`);
      } else {
        await icoService.cancelTreasuryProposal(user, proposalId);
        setNotice(`Cancelled treasury proposal ${proposalId}.`);
      }
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to ${action} treasury proposal.`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMainnet = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await icoService.updateMainnet(user, mainnetDraft);
      setNotice('Mainnet launch & claim settings updated.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update mainnet settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = async () => {
    setError('');
    try {
      await icoService.downloadDistributionCsv(user);
      setNotice('Exported sphinx-genesis-distribution.csv.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  if (loading && !data) {
    return (
      <div className="py-12 text-center text-sm text-[var(--text-muted)]">
        Loading Owner ICO Console…
      </div>
    );
  }

  if (!data) {
    return (
      <div className="py-8 text-center space-y-3">
        <p className="text-sm text-rose-500">{error || 'Unable to load owner console.'}</p>
        <button
          type="button"
          onClick={() => void loadData()}
          className="px-4 py-2 rounded-lg bg-[var(--accent-cyan)] text-slate-950 text-xs font-semibold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Owner KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs text-[var(--text-muted)]">Raised (USD value)</p>
          <p className="text-xl font-semibold text-[var(--text-primary)] mt-1 tabular-nums">
            ${formatNumberDisplay(data.totals.totalRaisedUsdt)}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs text-[var(--text-muted)]">Verified SPX Allocated</p>
          <p className="text-xl font-semibold text-[var(--accent-cyan)] mt-1 tabular-nums">
            {formatNumberDisplay(data.totals.totalVerifiedSpx)}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
            Pending: {formatNumberDisplay(data.totals.totalPendingSpx)} SPX
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs text-[var(--text-muted)]">Pending Review Orders</p>
          <p className="text-xl font-semibold text-[var(--text-primary)] mt-1 tabular-nums">
            {data.totals.pendingOrdersCount}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs text-[var(--text-muted)]">Bound Investors (Keys)</p>
          <p className="text-xl font-semibold text-[var(--text-primary)] mt-1 tabular-nums">
            {data.totals.boundInvestorsCount}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
            Claims Req: {formatNumberDisplay(data.totals.totalClaimRequestedSpx)} SPX
          </p>
        </div>
      </div>

      {notice && (
        <p
          role="status"
          className="text-xs text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 bg-emerald-500/10 rounded-lg px-4 py-3"
        >
          {notice}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="text-xs text-rose-700 dark:text-rose-300 border border-rose-500/30 bg-rose-500/10 rounded-lg px-4 py-3"
        >
          {error}
        </p>
      )}

      {/* TAB: 3-Batch Sale Manager */}
      {activeTab === 'batches' && (
        <div className="space-y-6">
          {/* Genesis Seller Summary Matrix */}
          {data.sellerPoolSummary && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Genesis Supply Seller Control Matrix
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Tracks which allocation pools are selling SPX across Batch 1–3 versus kept for vesting, modules, and protocol stewardship.
                  </p>
                </div>
                <span className="text-[11px] font-mono text-[var(--accent-cyan)]">
                  SPHINX Foundation (300,000,000 SPX) is locked — 0% sold in any round
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono">
                      <th className="py-2.5 px-4 font-medium">Seller Pool</th>
                      <th className="py-2.5 px-4 font-medium text-right">Genesis Pool</th>
                      <th className="py-2.5 px-4 font-medium text-right">Allocated to Sales</th>
                      <th className="py-2.5 px-4 font-medium text-right">Verified Sold</th>
                      <th className="py-2.5 px-4 font-medium text-right">Kept Remaining</th>
                      <th className="py-2.5 px-4 font-medium text-right">Sold / Kept</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                    {data.sellerPoolSummary.map((row) => (
                      <tr key={row.poolId}>
                        <td className="py-2.5 px-4">
                          <p className="font-medium text-[var(--text-primary)]">{row.label}</p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {row.batchBreakdown.length > 0
                              ? row.batchBreakdown.join(' · ')
                              : 'Not assigned to any batch'}
                          </p>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-[var(--text-primary)]">
                          {formatNumberDisplay(row.genesisSpx)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-[var(--text-primary)]">
                          {formatNumberDisplay(row.committedToSalesSpx)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-[var(--accent-cyan)]">
                          {formatNumberDisplay(row.verifiedSoldSpx)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-[var(--text-secondary)]">
                          {formatNumberDisplay(row.plannedKeptSpx)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-[var(--text-secondary)]">
                          {row.percentCommittedOfGenesis.toFixed(1)}% / {(100 - row.percentCommittedOfGenesis).toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {data.batches.map((batch) => {
            const draft = batchDrafts[batch.id] || {};
            const sellerMap = batchSellerDrafts[batch.id] || {
              founder_lead: '0',
              cofounders: '0',
              development_fund: '0',
              contributors: '0',
              campaigns: '0',
              public_ico_pool: '0',
            };
            const sellerSum = SELLER_POOL_ORDER.reduce(
              (acc, poolId) => acc + parseWholeOrDecimal(sellerMap[poolId] ?? '0'),
              0
            );
            const capNum = parseWholeOrDecimal(String(draft.capSpx ?? batch.capSpx));
            const capDiff = Math.abs(sellerSum - capNum);
            const sellerBalanced = capNum > 0 && capDiff < 0.000001;

            return (
              <div
                key={batch.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-[var(--accent-cyan)]">
                      Batch {batch.batchNumber} of 3
                    </p>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">{batch.name}</h3>
                    <p className="text-xs text-[var(--text-muted)] tabular-nums">
                      Raised (USD value): ${formatNumberDisplay(batch.raisedUsdValue ?? batch.raisedUsdt)} · Verified: {formatNumberDisplay(batch.verifiedSpx)} SPX · Pending: {formatNumberDisplay(batch.pendingSpx)} SPX · Remaining: {formatNumberDisplay(batch.remainingSpx)} SPX
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 font-mono">
                      Active Period (UTC): {batch.startDate || 'Unset'} → {batch.endDate || 'Unset'}
                      {batch.scheduleState === 'not_started' && ' (Scheduled)'}
                      {batch.scheduleState === 'ended' && ' (Ended)'}
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.enabled)}
                      onChange={(e) =>
                        setBatchDrafts((prev) => ({
                          ...prev,
                          [batch.id]: { ...prev[batch.id], enabled: e.target.checked },
                        }))
                      }
                      className="w-4 h-4 accent-[var(--accent-cyan)]"
                    />
                    <span>Enable Batch</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-[var(--text-muted)]">Status</span>
                    <select
                      value={draft.status || 'Upcoming'}
                      onChange={(e) =>
                        setBatchDrafts((prev) => ({
                          ...prev,
                          [batch.id]: {
                            ...prev[batch.id],
                            status: e.target.value as IcoBatchStatus,
                          },
                        }))
                      }
                      className="w-full h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 text-[var(--text-primary)]"
                    >
                      <option value="Draft">Draft</option>
                      <option value="Upcoming">Upcoming</option>
                      <option value="Open">Open</option>
                      <option value="Paused">Paused</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[var(--text-muted)]">Price (USDT/SPX)</span>
                    <input
                      type="text"
                      value={draft.priceUsdt ?? ''}
                      onChange={(e) =>
                        setBatchDrafts((prev) => ({
                          ...prev,
                          [batch.id]: { ...prev[batch.id], priceUsdt: e.target.value },
                        }))
                      }
                      className="w-full h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 font-mono text-[var(--text-primary)] tabular-nums"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[var(--text-muted)]">Start Date (UTC)</span>
                    <input
                      type="date"
                      value={draft.startDate ?? ''}
                      onChange={(e) =>
                        setBatchDrafts((prev) => ({
                          ...prev,
                          [batch.id]: { ...prev[batch.id], startDate: e.target.value },
                        }))
                      }
                      className="w-full h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 font-mono text-[var(--text-primary)]"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[var(--text-muted)]">End Date (UTC)</span>
                    <input
                      type="date"
                      value={draft.endDate ?? ''}
                      onChange={(e) =>
                        setBatchDrafts((prev) => ({
                          ...prev,
                          [batch.id]: { ...prev[batch.id], endDate: e.target.value },
                        }))
                      }
                      className="w-full h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 font-mono text-[var(--text-primary)]"
                    />
                  </label>

                  <label className="space-y-1 lg:col-span-2">
                    <span className="text-[var(--text-muted)]">Cap (SPX)</span>
                    <input
                      type="text"
                      value={draft.capSpx ?? ''}
                      onChange={(e) =>
                        setBatchDrafts((prev) => ({
                          ...prev,
                          [batch.id]: { ...prev[batch.id], capSpx: e.target.value },
                        }))
                      }
                      className="w-full h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 font-mono text-[var(--text-primary)] tabular-nums"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[var(--text-muted)]">Min USDT</span>
                    <input
                      type="text"
                      value={draft.minUsdt ?? ''}
                      onChange={(e) =>
                        setBatchDrafts((prev) => ({
                          ...prev,
                          [batch.id]: { ...prev[batch.id], minUsdt: e.target.value },
                        }))
                      }
                      className="w-full h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 font-mono text-[var(--text-primary)] tabular-nums"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[var(--text-muted)]">Max USDT</span>
                    <input
                      type="text"
                      value={draft.maxUsdt ?? ''}
                      onChange={(e) =>
                        setBatchDrafts((prev) => ({
                          ...prev,
                          [batch.id]: { ...prev[batch.id], maxUsdt: e.target.value },
                        }))
                      }
                      className="w-full h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 font-mono text-[var(--text-primary)] tabular-nums"
                    />
                  </label>
                </div>

                {/* Who Is Selling SPX in This Batch */}
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        Who Is Selling SPX in Batch {batch.batchNumber} (Source Pool Breakdown)
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Assign how many SPX each pool supplies in this round. Total must equal Batch Cap ({formatNumberDisplay(String(capNum))} SPX).
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setBatchDrafts((prev) => ({
                            ...prev,
                            [batch.id]: { ...prev[batch.id], capSpx: String(sellerSum) },
                          }))
                        }
                        className="h-8 px-3 rounded border border-[var(--border-strong)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-cyan)] cursor-pointer"
                      >
                        Sync Cap to Seller Total
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const def = GENESIS_DEFAULT_BATCH_SELLERS[batch.id];
                          const defSum = SELLER_POOL_ORDER.reduce(
                            (acc, p) => acc + parseWholeOrDecimal(def[p]),
                            0
                          );
                          setBatchSellerDrafts((prev) => ({
                            ...prev,
                            [batch.id]: { ...def },
                          }));
                          setBatchDrafts((prev) => ({
                            ...prev,
                            [batch.id]: { ...prev[batch.id], capSpx: String(defSum) },
                          }));
                        }}
                        className="h-8 px-3 rounded border border-[var(--border-strong)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        Reset Genesis Mix
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono">
                          <th className="py-2 pr-3 font-medium">Seller Source</th>
                          <th className="py-2 px-3 font-medium">Allocation (SPX)</th>
                          <th className="py-2 px-3 font-medium text-right">Share %</th>
                          <th className="py-2 px-3 font-medium text-right">Verified Sold</th>
                          <th className="py-2 pl-3 font-medium text-right">Pending</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
                        {SELLER_POOL_ORDER.map((poolId) => {
                          const catalogMeta = data.sellerPoolCatalog?.[poolId];
                          const liveSeller = batch.sellerSources?.find((s) => s.poolId === poolId);
                          const valStr = sellerMap[poolId] ?? '0';
                          const valNum = parseWholeOrDecimal(valStr);
                          const pctShare = sellerSum > 0 ? (valNum / sellerSum) * 100 : 0;

                          return (
                            <tr key={poolId}>
                              <td className="py-2 pr-3">
                                <p className="font-medium text-[var(--text-primary)]">
                                  {catalogMeta?.label || poolId}
                                </p>
                                {catalogMeta && (
                                  <p className="text-[10px] text-[var(--text-muted)]">
                                    Genesis max: {formatNumberDisplay(catalogMeta.genesisSpx)} SPX
                                  </p>
                                )}
                              </td>
                              <td className="py-2 px-3">
                                <input
                                  type="text"
                                  aria-label={`${catalogMeta?.label || poolId} SPX allocation in ${batch.shortName}`}
                                  value={valStr}
                                  onChange={(e) =>
                                    setBatchSellerDrafts((prev) => ({
                                      ...prev,
                                      [batch.id]: {
                                        ...(prev[batch.id] ?? sellerMap),
                                        [poolId]: e.target.value,
                                      },
                                    }))
                                  }
                                  className="w-40 h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 font-mono text-xs text-[var(--text-primary)] tabular-nums"
                                />
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-[var(--text-secondary)]">
                                {pctShare.toFixed(1)}%
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-[var(--accent-cyan)]">
                                {formatNumberDisplay(liveSeller?.soldSpx || '0')}
                              </td>
                              <td className="py-2 pl-3 text-right font-mono text-[var(--text-muted)]">
                                {formatNumberDisplay(liveSeller?.pendingSpx || '0')}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-mono">
                    <span className={sellerBalanced ? 'text-emerald-400' : 'text-amber-400'}>
                      Seller Total: {formatNumberDisplay(String(sellerSum))} SPX / Batch Cap: {formatNumberDisplay(String(capNum))} SPX
                      {sellerBalanced ? ' (Matched)' : ' (Mismatch — adjust allocations or sync cap)'}
                    </span>
                    <span className="text-[var(--text-muted)]">
                      SPHINX Foundation (300M SPX) excluded from sale
                    </span>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={busy || !sellerBalanced}
                    onClick={() => void handleSaveBatch(batch.id)}
                    className="h-10 px-5 rounded-lg bg-[var(--accent-cyan)] text-slate-950 text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    Save Batch {batch.batchNumber}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB: Orders & Verification */}
      {activeTab === 'orders' && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              All Investor Orders ({data.orders.length})
            </h3>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
          {data.orders.length === 0 ? (
            <p className="p-8 text-center text-xs text-[var(--text-muted)]">
              No orders submitted yet.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {data.orders.map((order) => (
                <div key={order.id} className="p-5 space-y-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="font-mono font-semibold text-[var(--text-primary)]">
                        {order.id} · {order.batchName}
                      </p>
                      <p className="text-[var(--text-secondary)]">
                        {order.investorEmail} · {formatNumberDisplay(order.amountUsdt)} USDT →{' '}
                        <strong className="text-[var(--accent-cyan)] tabular-nums">
                          {formatNumberDisplay(order.spxAllocation)} SPX
                        </strong>{' '}
                        (@ ${order.priceUsdtSnapshot})
                      </p>
                      <p className="font-mono text-[11px] text-[var(--text-muted)] break-all">
                        {order.network} · Tx: {order.txHash}
                      </p>
                      <p className="font-mono text-[11px] text-[var(--text-muted)]">
                        Bound SPIF: {order.spifAddressSnapshot} · FP: {order.bindingFingerprintSnapshot}
                      </p>
                    </div>
                    <div className="text-right space-y-1 shrink-0">
                      <p className="font-semibold text-[var(--text-primary)]">{order.paymentStatus}</p>
                      <p className="text-[var(--text-secondary)]">{order.claimStatus}</p>
                    </div>
                  </div>

                  {order.paymentStatus === 'Pending Verification' && (
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <input
                        type="text"
                        value={rejectNoteMap[order.id] || ''}
                        onChange={(e) =>
                          setRejectNoteMap((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        placeholder="Optional verification note or rejection reason"
                        className="flex-1 min-w-[200px] h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)]"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReviewOrder(order.id, 'verify')}
                        className="h-9 px-4 rounded-lg bg-[var(--accent-cyan)] text-slate-950 font-semibold cursor-pointer"
                      >
                        Verify Payment
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReviewOrder(order.id, 'reject')}
                        className="h-9 px-4 rounded-lg border border-rose-500/40 text-rose-500 font-medium cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  )}

                  {order.paymentStatus === 'Verified' && order.claimStatus === 'Claim Requested' && (
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <input
                        type="text"
                        value={disburseTxMap[order.id] || ''}
                        onChange={(e) =>
                          setDisburseTxMap((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        placeholder="Mainnet Genesis distribution tx hash (64 hex chars)"
                        className="flex-1 min-w-[220px] h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)]"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDisburse(order.id)}
                        className="h-9 px-4 rounded-lg bg-[var(--accent-cyan)] text-slate-950 font-semibold cursor-pointer"
                      >
                        Mark Distributed
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: Investor Public Key Distribution Ledger */}
      {activeTab === 'ledger' && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Investor Public Key Distribution Ledger ({data.investorLedger.length})
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Verified recipients mapped to their bound SPIF address and hexadecimal public key for Mainnet Genesis distribution.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleExportCsv()}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[var(--accent-cyan)] text-slate-950 text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" /> Export Genesis CSV
            </button>
          </div>
          {data.investorLedger.length === 0 ? (
            <p className="p-8 text-center text-xs text-[var(--text-muted)]">
              No investors have bound a public key yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono">
                    <th className="py-3 px-4 font-medium">Investor</th>
                    <th className="py-3 px-4 font-medium">Bound SPIF / Public Key</th>
                    <th className="py-3 px-4 font-medium">FP</th>
                    <th className="py-3 px-4 font-medium text-right">Verified SPX</th>
                    <th className="py-3 px-4 font-medium text-right">Claim Req</th>
                    <th className="py-3 px-4 font-medium text-right">Distributed</th>
                    <th className="py-3 px-4 font-medium">Key Lock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {data.investorLedger.map((row) => (
                    <tr key={row.uidHash}>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[var(--text-primary)]">{row.email}</p>
                        <p className="font-mono text-[10px] text-[var(--text-muted)]">{row.uidHash}</p>
                      </td>
                      <td className="py-3 px-4 space-y-1">
                        <p className="font-mono text-[11px] text-[var(--text-primary)]">
                          {row.spifAddress}
                        </p>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] text-[var(--text-muted)]">
                            {row.publicKeyHex.slice(0, 20)}…{row.publicKeyHex.slice(-8)}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyText(row.uidHash, row.publicKeyHex)}
                            className="inline-flex items-center gap-0.5 text-[var(--accent-cyan)] hover:underline cursor-pointer"
                          >
                            {copiedKey === row.uidHash ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedKey === row.uidHash ? 'Copied' : 'Copy Key'}</span>
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[var(--accent-cyan)]">
                        {row.bindingFingerprint}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--text-primary)]">
                        {formatNumberDisplay(row.verifiedSpx)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                        {formatNumberDisplay(row.claimRequestedSpx)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--accent-cyan)]">
                        {formatNumberDisplay(row.distributedSpx)}
                      </td>
                      <td className="py-3 px-4">
                        {row.locked ? (
                          Number(row.distributedSpx) === 0 ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleUnlockKey(row.uidHash, row.email)}
                              className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] underline cursor-pointer"
                            >
                              <Unlock className="w-3 h-3" /> Unlock
                            </button>
                          ) : (
                            <span className="text-[var(--text-muted)]">Finalized</span>
                          )
                        ) : (
                          <span className="text-[var(--text-muted)]">Unlocked</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: Treasury & Mainnet Launch Controls */}
      {activeTab === 'treasury' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-6">
            <form
              onSubmit={handleProposeTreasury}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4"
            >
              <div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Propose Treasury Change (2 Approvals + 24h Timelock)
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Direct edits are disabled. Every change requires two distinct approvers and a 24-hour waiting period before execution.
                </p>
              </div>
              {ALL_TREASURY_NETWORKS.map((net) => (
                <label key={net} className="block space-y-1">
                  <span className="text-xs text-[var(--text-secondary)]">{net}</span>
                  <input
                    type="text"
                    value={treasuryDraft[net] || ''}
                    onChange={(e) =>
                      setTreasuryDraft((prev) => ({ ...prev, [net]: e.target.value }))
                    }
                    placeholder={
                      net === 'TRON (TRC-20)'
                        ? 'T...'
                        : net === 'Bitcoin (Native SegWit)'
                          ? 'bc1q...'
                          : net === 'Zcash (Transparent)'
                            ? 't1... (publicly visible)'
                            : '0x...'
                    }
                    className="w-full h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)]"
                  />
                </label>
              ))}
              <label className="block space-y-1">
                <span className="text-xs text-[var(--text-secondary)]">
                  Watch-Only Bitcoin Extended Public Key (xpub/zpub/tpub/vpub, optional)
                </span>
                <input
                  type="text"
                  value={btcWatchXpubDraft}
                  onChange={(e) => setBtcWatchXpubDraft(e.target.value)}
                  placeholder="xpub... (private keys rejected)"
                  className="w-full h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[var(--text-secondary)]">
                  Watch-Only Zcash Transparent Extended Public Key (xpub/tpub, optional)
                </span>
                <input
                  type="text"
                  value={zecWatchXpubDraft}
                  onChange={(e) => setZecWatchXpubDraft(e.target.value)}
                  placeholder="xpub... (derives t1... transparent addresses; private keys rejected)"
                  className="w-full h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[var(--text-secondary)]">
                  Watch-Only EVM Extended Public Key (ETH/Arbitrum/BSC/Polygon, optional)
                </span>
                <input
                  type="text"
                  value={evmWatchXpubDraft}
                  onChange={(e) => setEvmWatchXpubDraft(e.target.value)}
                  placeholder="xpub... (derives 0x... addresses; private keys rejected)"
                  className="w-full h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[var(--text-secondary)]">
                  Watch-Only TRON Extended Public Key (TRC-20, optional)
                </span>
                <input
                  type="text"
                  value={tronWatchXpubDraft}
                  onChange={(e) => setTronWatchXpubDraft(e.target.value)}
                  placeholder="xpub... (derives T... addresses; private keys rejected)"
                  className="w-full h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[var(--text-secondary)]">Reason (optional)</span>
                <input
                  type="text"
                  value={treasuryReason}
                  onChange={(e) => setTreasuryReason(e.target.value)}
                  placeholder="e.g. Hardware multisig rotation"
                  className="w-full h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)]"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="h-10 px-5 rounded-lg bg-[var(--accent-cyan)] text-slate-950 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Submit Proposal (1/2)
              </button>
            </form>

            {proposals.length > 0 && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-3">
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                  Treasury Proposals ({proposals.length})
                </h4>
                <div className="divide-y divide-[var(--border-subtle)] text-xs">
                  {proposals.map((prop) => (
                    <div key={prop.id} className="py-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-[var(--text-primary)]">
                          {prop.id} · {prop.status}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          Approvals: {prop.approvals.length}/2
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        Proposed by {prop.proposedByEmail}
                        {prop.executableAt
                          ? ` · Executable after ${new Date(prop.executableAt).toLocaleString()}`
                          : ''}
                      </p>
                      {(prop.status === 'pending_second_approval' || prop.status === 'timelocked') && (
                        <div className="flex flex-wrap gap-2">
                          {prop.status === 'pending_second_approval' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleProposalAction(prop.id, 'approve')}
                              className="h-8 px-3 rounded-md border border-[var(--accent-cyan)] text-[var(--accent-cyan)] font-medium cursor-pointer"
                            >
                              Approve (2/2)
                            </button>
                          )}
                          {prop.status === 'timelocked' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleProposalAction(prop.id, 'execute')}
                              className="h-8 px-3 rounded-md bg-[var(--accent-cyan)] text-slate-950 font-semibold cursor-pointer"
                            >
                              Execute
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleProposalAction(prop.id, 'cancel')}
                            className="h-8 px-3 rounded-md border border-rose-500/40 text-rose-500 font-medium cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={handleSaveMainnet}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Mainnet Genesis & Claim Controls
            </h3>
            <label className="flex items-center gap-2.5 text-xs text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={mainnetDraft.mainnetLaunched}
                onChange={(e) =>
                  setMainnetDraft((prev) => ({
                    ...prev,
                    mainnetLaunched: e.target.checked,
                    claimEnabled: e.target.checked ? prev.claimEnabled : false,
                  }))
                }
                className="w-4 h-4 accent-[var(--accent-cyan)]"
              />
              <span>Mainnet Genesis Launched</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                disabled={!mainnetDraft.mainnetLaunched}
                checked={mainnetDraft.claimEnabled}
                onChange={(e) =>
                  setMainnetDraft((prev) => ({ ...prev, claimEnabled: e.target.checked }))
                }
                className="w-4 h-4 accent-[var(--accent-cyan)] disabled:opacity-40"
              />
              <span>Enable Investor SPX Claiming</span>
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[var(--text-secondary)]">Network Label</span>
              <input
                type="text"
                value={mainnetDraft.networkLabel}
                onChange={(e) =>
                  setMainnetDraft((prev) => ({ ...prev, networkLabel: e.target.value }))
                }
                className="w-full h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[var(--text-secondary)]">Genesis Block Reference (optional)</span>
              <input
                type="text"
                value={mainnetDraft.genesisBlockRef}
                onChange={(e) =>
                  setMainnetDraft((prev) => ({ ...prev, genesisBlockRef: e.target.value }))
                }
                className="w-full h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[var(--text-secondary)]">Claim Status Announcement</span>
              <textarea
                rows={3}
                value={mainnetDraft.announcement}
                onChange={(e) =>
                  setMainnetDraft((prev) => ({ ...prev, announcement: e.target.value }))
                }
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="h-10 px-5 rounded-lg bg-[var(--accent-cyan)] text-slate-950 text-xs font-semibold cursor-pointer"
            >
              Save Mainnet Settings
            </button>
          </form>
        </div>
      )}

      {/* TAB: Audit Log */}
      {activeTab === 'audit' && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--border-subtle)]">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              ICO Audit Trail ({data.auditEvents.length})
            </h3>
          </div>
          {data.auditEvents.length === 0 ? (
            <p className="p-8 text-center text-xs text-[var(--text-muted)]">No audit events yet.</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              {data.auditEvents.map((ev) => (
                <div key={ev.id} className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <p className="font-mono text-[11px] text-[var(--accent-cyan)]">
                      {ev.action} · {ev.targetId}
                    </p>
                    <p className="text-[var(--text-secondary)]">{ev.details}</p>
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] sm:text-right shrink-0">
                    <p>{ev.actorEmail} ({ev.actorRole})</p>
                    <p className="font-mono">{new Date(ev.timestamp).toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
