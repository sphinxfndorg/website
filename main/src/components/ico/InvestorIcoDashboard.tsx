import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ASSET_NETWORK_UI_LIST,
  estimateSpxExact,
  formatNumberDisplay,
  icoService,
  PAYMENT_NETWORKS,
  type IcoAssetSymbol,
  type IcoBatchId,
  type IcoPaymentNetwork,
  type InvestorIcoOverview,
} from '../../services/icoService';

interface InvestorIcoDashboardProps {
  user: User;
  activeTab: 'buy' | 'key' | 'orders';
  onTabChange: (tab: 'buy' | 'key' | 'orders') => void;
}

export function InvestorIcoDashboard({
  user,
  activeTab,
  onTabChange,
}: InvestorIcoDashboardProps) {
  const [data, setData] = useState<InvestorIcoOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState('');

  // Key binding form
  const [spifInput, setSpifInput] = useState('');
  const [pubKeyInput, setPubKeyInput] = useState('');
  const [bindTotpCode, setBindTotpCode] = useState('');

  // Purchase form
  const [selectedBatch, setSelectedBatch] = useState<IcoBatchId>('angel');
  const [network, setNetwork] = useState<IcoPaymentNetwork>('Ethereum (ERC-20)');
  const [amountUsdt, setAmountUsdt] = useState('');
  const [senderWallet, setSenderWallet] = useState('');
  const [txHash, setTxHash] = useState('');

  // Multi-asset watch-only live quote form (BTC, ETH, ZEC, USDT)
  const [quoteNetwork, setQuoteNetwork] = useState<IcoPaymentNetwork>('Bitcoin (Native SegWit)');
  const [quoteAmount, setQuoteAmount] = useState('');
  const [activeQuote, setActiveQuote] = useState<{
    orderId: string;
    asset: IcoAssetSymbol;
    network: IcoPaymentNetwork;
    depositAddress: string;
    tokenContract: string | null;
    minConfirmations: number;
    reorgRule: string;
    publicVisibilityNotice: string | null;
    lockedUsdValue: string;
    quotedSpx: string;
    expiresAt: string;
  } | null>(null);
  const [verifyTxid, setVerifyTxid] = useState('');

  // Claim confirmation
  const [claimConfirmFp, setClaimConfirmFp] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const overview = await icoService.getInvestorOverview(user);
      setData(overview);
      if (overview.keyBinding) {
        setSpifInput(overview.keyBinding.spifAddress);
        setPubKeyInput(overview.keyBinding.publicKeyHex);
      }
      const openBatch = overview.batches.find(
        (b) => b.enabled && b.status === 'Open' && b.withinActivePeriod !== false
      );
      if (openBatch) {
        setSelectedBatch((prev) =>
          overview.batches.some(
            (b) =>
              b.id === prev &&
              b.enabled &&
              b.status === 'Open' &&
              b.withinActivePeriod !== false
          )
            ? prev
            : openBatch.id
        );
      }
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load ICO portal data.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const copyValue = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(''), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleBindKey = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await icoService.bindKey(user, spifInput, pubKeyInput, bindTotpCode.trim());
      setBindTotpCode('');
      setNotice(
        `Public key bound successfully. Fingerprint: ${res.keyBinding.bindingFingerprint}`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to bind public key.');
    } finally {
      setBusy(false);
    }
  };

  const selectedQuoteMeta =
    ASSET_NETWORK_UI_LIST.find((m) => m.network === quoteNetwork) ?? ASSET_NETWORK_UI_LIST[0];

  const handleCreateQuote = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await icoService.createAssetQuote(user, {
        batchId: selectedBatch,
        asset: selectedQuoteMeta.asset,
        network: quoteNetwork,
        amount: quoteAmount.trim(),
      });
      setActiveQuote({
        orderId: res.order.id,
        asset: res.asset,
        network: res.network,
        depositAddress: res.depositAddress,
        tokenContract: res.tokenContract,
        minConfirmations: res.minConfirmations,
        reorgRule: res.reorgRule,
        publicVisibilityNotice: res.publicVisibilityNotice,
        lockedUsdValue: res.lockedUsdValue,
        quotedSpx: res.quotedSpx,
        expiresAt: res.expiresAt,
      });
      setNotice(`Locked 15-minute quote ${res.order.id} created ($${res.lockedUsdValue} USD value → ${res.quotedSpx} SPX).`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create deposit quote.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyQuoteTx = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeQuote) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await icoService.verifyAssetOrder(user, activeQuote.orderId, verifyTxid.trim());
      setNotice(
        `Verification result: ${res.outcome}${res.awaitingDualSource ? ' (awaiting second independent ZEC source)' : ''}.`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify transaction on-chain.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitOrder = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await icoService.submitOrder(user, {
        batchId: selectedBatch,
        network,
        senderWallet: senderWallet.trim(),
        txHash: txHash.trim(),
        amountUsdt: amountUsdt.trim(),
      });
      setAmountUsdt('');
      setTxHash('');
      setNotice(
        `Order ${res.order.id} submitted (${formatNumberDisplay(res.order.spxAllocation)} SPX reserved, awaiting owner payment verification). Your public key binding is now locked.`
      );
      await loadData();
      onTabChange('orders');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit purchase order.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestClaim = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await icoService.requestClaim(user, claimConfirmFp.trim().toUpperCase());
      setClaimConfirmFp('');
      setNotice(
        `Claim submitted for ${formatNumberDisplay(res.claimedSpx)} SPX across ${res.claimedOrders} order(s) to ${res.destinationSpif}.`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit claim.');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="py-12 text-center text-sm text-[var(--text-muted)]">
        Loading ICO batches and allocation status…
      </div>
    );
  }

  if (!data) {
    return (
      <div className="py-8 text-center space-y-3">
        <p className="text-sm text-rose-500">{error || 'Unable to load investor portal.'}</p>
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

  const activeBatch = data.batches.find((b) => b.id === selectedBatch) ?? data.batches[0];
  const activeBatchOpen =
    activeBatch.enabled &&
    activeBatch.status === 'Open' &&
    activeBatch.withinActivePeriod !== false;
  const treasuryAddr = data.treasury[network]?.address?.trim() || '';
  const isQuoteNetworkConfigured = Boolean(
    data.treasury[quoteNetwork]?.configured ?? data.treasury[quoteNetwork]?.address?.trim()
  );
  const estimatedSpx = estimateSpxExact(amountUsdt, activeBatch.priceUsdt);

  const canClaim =
    data.mainnet.mainnetLaunched &&
    data.mainnet.claimEnabled &&
    Number(data.summary.claimableSpx) > 0 &&
    Boolean(data.keyBinding);

  return (
    <div className="space-y-6">
      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs text-[var(--text-muted)]">Key Binding</p>
          <p className="text-base font-semibold text-[var(--text-primary)] mt-1">
            {data.keyBinding
              ? data.keyBinding.locked
                ? 'Bound & Locked'
                : 'Bound (Editable)'
              : 'Not Bound Yet'}
          </p>
          {data.keyBinding && (
            <p className="font-mono text-[11px] text-[var(--accent-cyan)] mt-1 tabular-nums">
              FP: {data.keyBinding.bindingFingerprint}
            </p>
          )}
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs text-[var(--text-muted)]">Verified SPX</p>
          <p className="text-lg font-semibold text-[var(--text-primary)] mt-1 tabular-nums">
            {formatNumberDisplay(data.summary.verifiedSpx)} SPX
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
            Pending: {formatNumberDisplay(data.summary.pendingSpx)} SPX
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs text-[var(--text-muted)]">Claimable at Mainnet</p>
          <p className="text-lg font-semibold text-[var(--accent-cyan)] mt-1 tabular-nums">
            {formatNumberDisplay(data.summary.claimableSpx)} SPX
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-1">
            {data.mainnet.mainnetLaunched && data.mainnet.claimEnabled
              ? 'Claims Open'
              : 'Locked (Pre-Mainnet)'}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs text-[var(--text-muted)]">Claimed / Distributed</p>
          <p className="text-lg font-semibold text-[var(--text-primary)] mt-1 tabular-nums">
            {formatNumberDisplay(data.summary.distributedSpx)} SPX
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
            Requested: {formatNumberDisplay(data.summary.claimRequestedSpx)} SPX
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

      {/* TAB: Buy SPX (3 Batches) */}
      {activeTab === 'buy' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {data.batches.map((batch) => {
              const isOpen =
                batch.enabled && batch.status === 'Open' && batch.withinActivePeriod !== false;
              const isSelected = batch.id === selectedBatch;
              const statusLabel = isOpen
                ? 'Open'
                : batch.scheduleState === 'not_started' && batch.enabled && batch.status === 'Open'
                  ? 'Scheduled'
                  : batch.scheduleState === 'ended' && batch.enabled && batch.status === 'Open'
                    ? 'Ended'
                    : batch.status;
              return (
                <button
                  key={batch.id}
                  type="button"
                  onClick={() => setSelectedBatch(batch.id)}
                  className={`text-left rounded-xl border p-5 space-y-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[var(--accent-cyan)] bg-[var(--bg-surface)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-[var(--accent-cyan)]">
                      Batch {batch.batchNumber}
                    </span>
                    <span
                      className={`font-medium ${
                        isOpen
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">
                      {batch.shortName} Round
                    </h3>
                    <p className="font-mono text-lg font-semibold text-[var(--text-primary)] mt-1 tabular-nums">
                      ${batch.priceUsdt} <span className="text-xs font-normal text-[var(--text-muted)]">/ SPX</span>
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--accent-cyan)]"
                        style={{ width: `${Math.min(100, batch.percentFilled)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      {formatNumberDisplay(batch.remainingSpx)} / {formatNumberDisplay(batch.capSpx)} SPX left
                    </p>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Min {formatNumberDisplay(batch.minUsdt)} · Max {formatNumberDisplay(batch.maxUsdt)} USDT
                  </p>
                  {(batch.startDate || batch.endDate) && (
                    <p className="text-[10px] font-mono text-[var(--text-muted)]">
                      Period (UTC): {batch.startDate || 'Now'} → {batch.endDate || 'Open'}
                    </p>
                  )}
                  <p className="text-[11px] text-[var(--text-muted)]">{batch.vestingTerms}</p>
                </button>
              );
            })}
          </div>

          {/* Live Watch-Only Multi-Asset Checkout (BTC, ETH, ZEC, USDT) */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                Live Multi-Asset Checkout — {activeBatch.name}
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Accepts BTC, ETH, ZEC (transparent), and USDT across Ethereum, Arbitrum One, BNB Smart Chain (18 decimals), Polygon, and TRON. Unique deposit address per order, zero private keys on the server, 15-minute locked rate.
              </p>
            </div>

            {selectedQuoteMeta.publicVisibilityNotice && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200">
                <strong>Public visibility notice:</strong> {selectedQuoteMeta.publicVisibilityNotice}
              </div>
            )}

            <form onSubmit={handleCreateQuote} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Asset & Network</span>
                <select
                  value={quoteNetwork}
                  onChange={(e) => setQuoteNetwork(e.target.value as IcoPaymentNetwork)}
                  className="w-full h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
                >
                  {ASSET_NETWORK_UI_LIST.map((m) => {
                    const mConfigured = Boolean(
                      data.treasury[m.network]?.configured ?? data.treasury[m.network]?.address?.trim()
                    );
                    return (
                      <option key={m.network} value={m.network}>
                        {m.asset} — {m.network} ({m.decimals}d, {m.minConfirmations} conf){mConfigured ? '' : ' — Not yet available'}
                      </option>
                    );
                  })}
                </select>
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Amount ({selectedQuoteMeta.asset})
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={quoteAmount}
                  onChange={(e) => setQuoteAmount(e.target.value)}
                  placeholder={`e.g. ${selectedQuoteMeta.asset === 'USDT' ? '1000' : '1'}`}
                  className="w-full h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
                />
              </label>
              <button
                type="submit"
                disabled={busy || !data.keyBinding || !isQuoteNetworkConfigured}
                className="h-11 px-5 rounded-lg bg-[var(--accent-cyan)] text-slate-950 text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {isQuoteNetworkConfigured ? 'Lock 15m Quote & Address' : 'Not yet available'}
              </button>
            </form>

            <div className="text-[11px] text-[var(--text-muted)] space-y-1">
              <p>
                Decimals: <span className="font-mono">{selectedQuoteMeta.decimals}</span> · Min confirmations:{' '}
                <span className="font-mono">{selectedQuoteMeta.minConfirmations}</span> · {selectedQuoteMeta.reorgRule}
              </p>
              {selectedQuoteMeta.tokenContract && (
                <p className="font-mono break-all">
                  Verified token contract: {selectedQuoteMeta.tokenContract}
                </p>
              )}
            </div>

            {activeQuote && (
              <div className="rounded-lg border border-[var(--accent-cyan)]/40 bg-[var(--bg-canvas)] p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[var(--text-primary)]">
                    Order {activeQuote.orderId} · {activeQuote.asset} on {activeQuote.network}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    Expires {new Date(activeQuote.expiresAt).toLocaleTimeString()}
                  </span>
                </div>
                <p className="text-[var(--text-secondary)]">
                  Locked USD value: <strong>${activeQuote.lockedUsdValue}</strong> → <strong>{activeQuote.quotedSpx} SPX</strong>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="font-mono text-[11px] break-all text-[var(--accent-cyan)]">
                    {activeQuote.depositAddress}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copyValue('quote-addr', activeQuote.depositAddress)}
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] cursor-pointer"
                  >
                    {copiedId === 'quote-addr' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copy
                  </button>
                </div>
                {activeQuote.publicVisibilityNotice && (
                  <p className="text-[11px] text-amber-500">{activeQuote.publicVisibilityNotice}</p>
                )}
                <form onSubmit={handleVerifyQuoteTx} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    value={verifyTxid}
                    onChange={(e) => setVerifyTxid(e.target.value)}
                    placeholder="Paste deposit transaction hash / txid to verify on-chain"
                    className="flex-1 h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-mono text-[var(--text-primary)]"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-10 px-4 rounded-lg border border-[var(--accent-cyan)] text-[var(--accent-cyan)] text-xs font-semibold cursor-pointer disabled:opacity-45"
                  >
                    Verify Deposit
                  </button>
                </form>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  Submit Purchase — {activeBatch.name}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  SPX allocation is calculated on the server at the locked batch price (${activeBatch.priceUsdt} USDT/SPX).
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadData()}
                className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
            </div>

            {!data.keyBinding && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200">
                <span>
                  Bind your SPIF address and public key before submitting a purchase order so your SPX coins are tied to your receiving key.
                </span>
                <button
                  type="button"
                  onClick={() => onTabChange('key')}
                  className="px-3.5 py-2 rounded-md bg-[var(--accent-cyan)] text-slate-950 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Bind Public Key
                </button>
              </div>
            )}

            <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Payment Network (USDT)
                </span>
                <select
                  value={network}
                  onChange={(e) => setNetwork(e.target.value as IcoPaymentNetwork)}
                  className="w-full h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
                >
                  {PAYMENT_NETWORKS.map((net) => {
                    const netConfigured = Boolean(data.treasury[net]?.address?.trim());
                    return (
                      <option key={net} value={net}>
                        {net}{netConfigured ? '' : ' — Not yet available'}
                      </option>
                    );
                  })}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  USDT Amount (Estimate: <span className="font-mono text-[var(--accent-cyan)] tabular-nums">{estimatedSpx} SPX</span>)
                </span>
                <input
                  type="text"
                  required
                  inputMode="decimal"
                  value={amountUsdt}
                  onChange={(e) => setAmountUsdt(e.target.value)}
                  placeholder={`e.g. ${activeBatch.minUsdt}`}
                  className="w-full h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-sm text-[var(--text-primary)] tabular-nums"
                />
              </label>

              <div className="md:col-span-2 rounded-lg bg-[var(--bg-elevated)] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="text-[var(--text-muted)]">Official {network} Treasury Wallet: </span>
                  <span className={`font-mono break-all ${treasuryAddr ? 'text-[var(--text-primary)]' : 'text-amber-500'}`}>
                    {treasuryAddr || 'Not yet available'}
                  </span>
                </div>
                {treasuryAddr && (
                  <button
                    type="button"
                    onClick={() => void copyValue('treasury', treasuryAddr)}
                    className="inline-flex items-center gap-1 text-[var(--accent-cyan)] hover:underline cursor-pointer shrink-0"
                  >
                    {copiedId === 'treasury' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === 'treasury' ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Your Sending Wallet Address
                </span>
                <input
                  type="text"
                  required
                  value={senderWallet}
                  onChange={(e) => setSenderWallet(e.target.value)}
                  placeholder={network === 'TRON (TRC-20)' ? 'T...' : '0x...'}
                  className="w-full h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Payment Transaction Hash
                </span>
                <input
                  type="text"
                  required
                  value={txHash}
                  onChange={(e) => setTxHash(e.target.value)}
                  placeholder={network === 'TRON (TRC-20)' ? '64 hex chars' : '0x + 64 hex chars'}
                  className="w-full h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>

              <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-4 pt-1">
                <p className="text-xs text-[var(--text-muted)]">
                  {data.keyBinding
                    ? `Bound destination: ${data.keyBinding.spifAddress.slice(0, 19)}… (FP: ${data.keyBinding.bindingFingerprint})`
                    : 'Key binding required before purchase.'}
                </p>
                <button
                  type="submit"
                  disabled={
                    busy ||
                    !data.keyBinding ||
                    !activeBatchOpen ||
                    !treasuryAddr
                  }
                  className="h-11 px-6 inline-flex items-center gap-2 rounded-lg bg-[var(--accent-cyan)] text-slate-950 text-sm font-semibold hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>{busy ? 'Submitting…' : `Reserve SPX (${activeBatch.shortName})`}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB: Public Key Binding */}
      {activeTab === 'key' && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-[var(--accent-cyan)]" />
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  Sphinx Public Key & SPIF Binding
                </h2>
              </div>
              <p className="text-xs text-[var(--text-secondary)] max-w-2xl leading-relaxed">
                Bind the SPIF address and hexadecimal public key that will receive your SPX coins at Mainnet Genesis. Once an ICO order is created, this binding locks automatically so no one can redirect your allocation.
              </p>
            </div>
            {data.keyBinding?.locked && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-cyan)]">
                <Lock className="w-3.5 h-3.5" /> Locked to Allocation
              </span>
            )}
          </div>

          {data.keyBinding && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4 border-y border-[var(--border-subtle)] text-xs">
              <div>
                <p className="text-[var(--text-muted)]">Binding Fingerprint (SHAKE-256)</p>
                <p className="font-mono text-sm font-semibold text-[var(--accent-cyan)] mt-1 tabular-nums">
                  {data.keyBinding.bindingFingerprint}
                </p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Bound At</p>
                <p className="font-mono text-sm text-[var(--text-primary)] mt-1">
                  {new Date(data.keyBinding.boundAt).toLocaleString()}
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleBindKey} className="space-y-5">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                SPIF Address (SPIF + 64 hexadecimal characters)
              </span>
              <input
                type="text"
                required
                disabled={Boolean(data.keyBinding?.locked)}
                value={spifInput}
                onChange={(e) => setSpifInput(e.target.value)}
                placeholder="SPIF 0123 4567 89AB CDEF ..."
                className="w-full h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)] disabled:opacity-65"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Wallet Public Key (Hexadecimal, 64 to 4,096 chars — format check only; SPHINCS+ proof verification is planned, not live)
              </span>
              <textarea
                rows={4}
                required
                disabled={Boolean(data.keyBinding?.locked)}
                value={pubKeyInput}
                onChange={(e) => setPubKeyInput(e.target.value)}
                placeholder="Paste your hex-encoded public key (never paste a private key or seed phrase)"
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 font-mono text-xs text-[var(--text-primary)] disabled:opacity-65"
              />
            </label>

            {!data.keyBinding?.locked && (
              <label className="block space-y-1.5 max-w-xs">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Fresh Google Authenticator Code (6 digits)
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={bindTotpCode}
                  onChange={(e) => setBindTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="w-full h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-sm text-[var(--text-primary)]"
                />
              </label>
            )}

            {!data.keyBinding?.locked ? (
              <button
                type="submit"
                disabled={busy || bindTotpCode.length !== 6}
                className="h-11 px-6 rounded-lg bg-[var(--accent-cyan)] text-slate-950 text-sm font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {busy
                  ? 'Binding…'
                  : data.keyBinding
                    ? 'Update Public Key Binding'
                    : 'Bind Public Key'}
              </button>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                Your binding is locked to protect your SPX allocation. If you ever need an audited pre-mainnet key reset, contact the Owner.
              </p>
            )}
          </form>
        </div>
      )}

      {/* TAB: My Orders & Mainnet Claim */}
      {activeTab === 'orders' && (
        <div className="space-y-6">
          {/* Mainnet Claim Panel */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[var(--accent-cyan)]" />
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">
                    Mainnet SPX Claim — {data.mainnet.networkLabel}
                  </h2>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {data.mainnet.announcement}
                </p>
              </div>
              <span className="text-xs font-medium text-[var(--accent-cyan)]">
                Claimable: {formatNumberDisplay(data.summary.claimableSpx)} SPX
              </span>
            </div>

            {canClaim && (
              <form onSubmit={handleRequestClaim} className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-[var(--border-subtle)]">
                <input
                  type="text"
                  required
                  value={claimConfirmFp}
                  onChange={(e) => setClaimConfirmFp(e.target.value.toUpperCase())}
                  placeholder={`Confirm fingerprint: ${data.keyBinding?.bindingFingerprint}`}
                  className="flex-1 h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="h-11 px-6 rounded-lg bg-[var(--accent-cyan)] text-slate-950 text-sm font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {busy ? 'Submitting…' : 'Claim SPX to Bound Key'}
                </button>
              </form>
            )}
          </div>

          {/* Orders Ledger */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                My Orders ({data.orders.length})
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
                No purchase orders yet. Open the Buy SPX tab to participate once a sale batch is open.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono">
                      <th className="py-3 px-4 font-medium">Order</th>
                      <th className="py-3 px-4 font-medium">Batch</th>
                      <th className="py-3 px-4 font-medium text-right">Sent / USD</th>
                      <th className="py-3 px-4 font-medium text-right">Locked Rate</th>
                      <th className="py-3 px-4 font-medium text-right">SPX</th>
                      <th className="py-3 px-4 font-medium">Tx Hash</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium">Mainnet Claim</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {data.orders.map((order) => (
                      <tr key={order.id}>
                        <td className="py-3 px-4 font-mono text-[var(--text-primary)]">{order.id}</td>
                        <td className="py-3 px-4 text-[var(--text-secondary)]">{order.batchName}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--text-primary)]">
                          {order.paymentAsset === 'BTC' && order.btcExpectedSats
                            ? `${order.btcReceivedSats || order.btcExpectedSats} sats ($${formatNumberDisplay(order.amountUsdt)})`
                            : `${formatNumberDisplay(order.amountUsdt)} USDT`}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                          ${order.priceUsdtSnapshot}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--accent-cyan)]">
                          {formatNumberDisplay(order.spxAllocation)}
                        </td>
                        <td className="py-3 px-4 font-mono text-[var(--text-secondary)]">
                          {order.txHash ? `${order.txHash.slice(0, 12)}…` : 'Awaiting tx'}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium text-[var(--text-primary)]">
                            {order.displayStatus || order.paymentStatus}
                          </span>
                          {order.rejectionReason && (
                            <p className="text-[11px] text-rose-500 mt-0.5">{order.rejectionReason}</p>
                          )}
                          {order.refundSats && (
                            <p className="text-[11px] text-amber-500 mt-0.5">
                              Refund queued: {order.refundSats} sats
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-[var(--text-secondary)]">{order.claimStatus}</span>
                          {order.claimTxHash && (
                            <p className="font-mono text-[10px] text-[var(--accent-cyan)] mt-0.5">
                              tx: {order.claimTxHash.slice(0, 14)}…
                            </p>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
