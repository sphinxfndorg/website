import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { TREASURY_DIAGRAM_I18N } from '../data/extraPageI18n';

interface TreasuryNetworkRow {
  network: string;
  asset?: string;
  decimals?: number;
  tokenContract?: string | null;
  confirmationsRequired?: number;
  reorgRule?: string;
  requiresDualSource?: boolean;
  publicVisibilityNotice?: string | null;
  amount: string;
  pendingAmount: string;
  usdValue?: string;
  pendingUsdValue?: string;
  orderCount: number;
  pendingOrderCount: number;
  configured: boolean;
  availabilityLabel?: string;
}

interface TreasuryAssetRow {
  symbol: string;
  name: string;
  amount: string;
  pendingAmount: string;
  usdValue: string;
  percentOfTreasury: number;
  orderCount: number;
  pendingOrderCount: number;
  isTrackedDefault: boolean;
  configured?: boolean;
  availabilityLabel?: string;
  networks: TreasuryNetworkRow[];
}

interface TreasuryStageSellerRow {
  poolId: string;
  label: string;
  allocationSpx: string;
  soldSpx: string;
  pendingSpx: string;
  percentOfBatch: number;
}

interface TreasuryStageRow {
  id: 'angel' | 'private' | 'public';
  name: string;
  shortName: string;
  status: string;
  enabled: boolean;
  priceUsdt: string;
  capSpx: string;
  verifiedSpx: string;
  pendingSpx: string;
  remainingSpx: string;
  raisedUsdt: string;
  raisedUsdValue?: string;
  pendingUsdt: string;
  pendingUsdValue?: string;
  percentOfStageSold: number;
  percentOfStageFilled: number;
  percentOfTotalSale: number;
  verifiedOrderCount: number;
  pendingOrderCount: number;
  sellers?: TreasuryStageSellerRow[];
  startDate: string;
  endDate: string;
}

interface PublicTreasurySnapshot {
  updatedAt: string;
  totals: {
    verifiedUsdEquivalent: string;
    pendingUsdEquivalent: string;
    verifiedSpxSold: string;
    pendingSpxReserved: string;
    totalSaleCapSpx: string;
    percentTotalSaleSold: number;
    verifiedOrderCount: number;
    pendingOrderCount: number;
  };
  assets: TreasuryAssetRow[];
  stages: TreasuryStageRow[];
}

const POLL_INTERVAL_MS = 15_000;

const ASSET_COLORS: Record<string, string> = {
  USDT: '#26a17b',
  ETH: '#627eea',
  BTC: '#f7931a',
  ZEC: '#f4b728',
};

const STAGE_COLORS: Record<TreasuryStageRow['id'], string> = {
  angel: '#f0c040',
  private: '#5c7cfa',
  public: '#4caf50',
};

function toNum(val: string | number): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

function formatNumber(val: string | number, maxFrac = 2): string {
  return toNum(val).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFrac,
  });
}

function formatUsd(val: string | number): string {
  return `$${toNum(val).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatPct(val: number): string {
  const num = Number.isFinite(val) ? val : 0;
  if (num > 0 && num < 0.01) return '<0.01%';
  return `${num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}%`;
}

function formatTime(iso?: string, justNowLabel = 'Just now'): string {
  if (!iso) return justNowLabel;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return justNowLabel;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function assetStroke(symbol: string, index: number): string {
  if (ASSET_COLORS[symbol]) return ASSET_COLORS[symbol];
  const fallbacks = ['#d4a017', '#5c7cfa', '#4caf50', '#e67700'];
  return fallbacks[index % fallbacks.length];
}

export function LiveTreasuryDiagram() {
  const { language } = useLanguage();
  const copy = TREASURY_DIAGRAM_I18N[language];
  const [data, setData] = useState<PublicTreasurySnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [activeSymbol, setActiveSymbol] = useState<string | null>(null);
  const [showNetworks, setShowNetworks] = useState(false);
  const inFlightRef = useRef(false);

  const loadSnapshot = useCallback(async (manual = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (manual) setRefreshing(true);

    try {
      const res = await fetch('/api/public/treasury', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        credentials: 'same-origin',
      });
      if (!res.ok) {
        throw new Error(`Status ${res.status}`);
      }
      const payload = (await res.json()) as PublicTreasurySnapshot;
      if (!payload?.totals || !Array.isArray(payload.assets) || !Array.isArray(payload.stages)) {
        throw new Error('Unexpected response shape');
      }
      setData(payload);
      setHasError(false);
      setActiveSymbol((prev) =>
        prev && payload.assets.some((a) => a.symbol === prev) ? prev : null
      );
    } catch {
      setHasError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
      inFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    void loadSnapshot(false);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadSnapshot(false);
      }
    }, POLL_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void loadSnapshot(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [loadSnapshot]);

  const radius = 82;
  const circumference = 2 * Math.PI * radius;

  const donutSegments = useMemo(() => {
    if (!data) return [];
    const positives = data.assets.filter(
      (a) => toNum(a.usdValue) > 0 && a.percentOfTreasury > 0
    );
    let offset = 0;
    return positives.map((asset, idx) => {
      const pct = Math.max(0, Math.min(100, asset.percentOfTreasury));
      const dashLen = (pct / 100) * circumference;
      const seg = { asset, dashLen, offset, stroke: assetStroke(asset.symbol, idx) };
      offset += dashLen;
      return seg;
    });
  }, [circumference, data]);

  const activeAsset = useMemo(
    () => (activeSymbol && data ? data.assets.find((a) => a.symbol === activeSymbol) ?? null : null),
    [activeSymbol, data]
  );

  const activeStage = useMemo(
    () => data?.stages.find((s) => s.enabled && (s.status === 'Open' || s.status === 'Active')) ?? null,
    [data]
  );

  const usdtAsset = useMemo(
    () => data?.assets.find((a) => a.symbol === 'USDT') ?? null,
    [data]
  );

  const totalUsd = data ? toNum(data.totals.verifiedUsdEquivalent) : 0;

  return (
    <section id="treasury-balance" className="space-y-6 scroll-mt-24">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
            {copy.eyebrow}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            {copy.title}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            {copy.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <span
            aria-live="polite"
            className="text-xs font-mono text-[var(--text-muted)] whitespace-nowrap"
          >
            {data
              ? `${copy.updatedPrefix} ${formatTime(data.updatedAt, copy.justNow)} · ${copy.autoSuffix}`
              : loading
                ? copy.connecting
                : copy.paused}
          </span>
          <button
            type="button"
            onClick={() => void loadSnapshot(true)}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)]"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{refreshing ? copy.refreshing : copy.refreshNow}</span>
          </button>
        </div>
      </div>

      {hasError ? (
        <div
          role="status"
          className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-[var(--text-primary)]"
        >
          {copy.errorText}
        </div>
      ) : null}

      {!data ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-secondary)]">
          {loading ? copy.loadingBalances : copy.noData}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-1.5 min-w-0">
              <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
                {copy.kpiValue}
              </p>
              <p className="font-mono text-2xl font-bold text-[var(--accent-cyan)] tabular-nums truncate">
                {formatUsd(data.totals.verifiedUsdEquivalent)}
              </p>
              <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                {data.totals.verifiedOrderCount}{' '}
                {data.totals.verifiedOrderCount === 1
                  ? copy.verifiedTxSingular
                  : copy.verifiedTxPlural}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-1.5 min-w-0">
              <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
                {copy.kpiSold}
              </p>
              <p className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums truncate">
                {formatNumber(data.totals.verifiedSpxSold, 2)} SPX
              </p>
              <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                {formatPct(data.totals.percentTotalSaleSold)} {copy.ofCap}{' '}
                {toNum(data.totals.totalSaleCapSpx) > 0
                  ? `${formatNumber(data.totals.totalSaleCapSpx, 0)} SPX`
                  : 'To be announced'}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-1.5 min-w-0">
              <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
                {copy.kpiPending}
              </p>
              <p className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums truncate">
                {formatUsd(data.totals.pendingUsdEquivalent)}
              </p>
              <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                {formatNumber(data.totals.pendingSpxReserved, 2)} {copy.reserved} ·{' '}
                {data.totals.pendingOrderCount} tx
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-1.5 min-w-0">
              <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
                {copy.kpiStage}
              </p>
              <p className="font-mono text-2xl font-bold text-[var(--text-primary)] truncate">
                {activeStage ? activeStage.shortName : copy.noneOpen}
              </p>
              <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                {activeStage
                  ? `${toNum(activeStage.priceUsdt) > 0 ? `$${activeStage.priceUsdt} / SPX` : 'To be announced'} · ${formatPct(activeStage.percentOfStageSold)} ${copy.soldShort}`
                  : copy.noStageOpen}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-6 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col gap-5 min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  {copy.chartTitle}
                </h3>
                <span className="text-xs text-[var(--text-muted)]">{copy.chartSub}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[210px_minmax(0,1fr)] gap-6 items-center">
                <div className="relative w-[210px] h-[210px] mx-auto">
                  <svg
                    viewBox="0 0 220 220"
                    className="w-full h-full -rotate-90 block"
                    role="img"
                    aria-label={copy.chartAria}
                  >
                    <circle
                      cx={110}
                      cy={110}
                      r={radius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={24}
                      className="text-[var(--border-subtle)]"
                    />
                    {totalUsd > 0 &&
                      donutSegments.map(({ asset, dashLen, offset, stroke }) => (
                        <circle
                          key={asset.symbol}
                          cx={110}
                          cy={110}
                          r={radius}
                          fill="none"
                          stroke={stroke}
                          strokeWidth={activeSymbol === asset.symbol ? 28 : 24}
                          strokeDasharray={`${dashLen.toFixed(2)} ${circumference.toFixed(2)}`}
                          strokeDashoffset={(-offset).toFixed(2)}
                          tabIndex={0}
                          role="button"
                          aria-label={`${asset.symbol}: ${formatNumber(asset.amount, 6)} (${formatPct(asset.percentOfTreasury)})`}
                          className="cursor-pointer transition-[stroke-width] duration-200 focus-visible:outline-none"
                          onMouseEnter={() => setActiveSymbol(asset.symbol)}
                          onFocus={() => setActiveSymbol(asset.symbol)}
                          onClick={() =>
                            setActiveSymbol((prev) => (prev === asset.symbol ? null : asset.symbol))
                          }
                        />
                      ))}
                  </svg>
                  <div className="absolute inset-8 flex flex-col items-center justify-center text-center pointer-events-none gap-0.5">
                    {activeAsset ? (
                      <>
                        <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                          {activeAsset.symbol} {copy.receivedSuffix}
                        </span>
                        <span className="font-mono text-base font-bold text-[var(--accent-cyan)] tabular-nums">
                          {formatNumber(activeAsset.amount, 4)} {activeAsset.symbol}
                        </span>
                        <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                          {formatPct(activeAsset.percentOfTreasury)} {copy.ofTreasury}
                        </span>
                      </>
                    ) : totalUsd > 0 ? (
                      <>
                        <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                          {copy.verifiedTotal}
                        </span>
                        <span className="font-mono text-lg font-bold text-[var(--accent-cyan)] tabular-nums">
                          {formatUsd(totalUsd)}
                        </span>
                        <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                          {data.totals.verifiedOrderCount} {copy.verifiedTxShort}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                          {copy.verifiedTotal}
                        </span>
                        <span className="font-mono text-lg font-bold text-[var(--text-primary)] tabular-nums">
                          $0.00
                        </span>
                        <span className="text-xs text-[var(--text-muted)]">{copy.awaitingDeposits}</span>
                      </>
                    )}
                  </div>
                </div>

                <ul className="space-y-2.5 min-w-0">
                  {data.assets.map((asset, idx) => {
                    const isSelected = activeSymbol === asset.symbol;
                    const pendingNum = toNum(asset.pendingAmount);
                    return (
                      <li key={asset.symbol}>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveSymbol((prev) => (prev === asset.symbol ? null : asset.symbol))
                          }
                          className={`w-full text-left rounded-lg border px-3.5 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)] ${
                            isSelected
                              ? 'border-[var(--accent-cyan)] bg-[var(--bg-elevated)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: assetStroke(asset.symbol, idx) }}
                                aria-hidden="true"
                              />
                              <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
                                {asset.symbol}
                              </span>
                              <span className="text-xs text-[var(--text-muted)] truncate">
                                {asset.name}
                              </span>
                            </span>
                            <span className="font-mono text-sm font-semibold text-[var(--accent-cyan)] tabular-nums shrink-0">
                              {formatPct(asset.percentOfTreasury)}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)] tabular-nums">
                            <span>
                              {formatNumber(asset.amount, 6)} {asset.symbol}
                            </span>
                            <span className="text-[var(--text-muted)]">
                              {asset.configured === false
                                ? (asset.availabilityLabel || copy.notYetAvailable)
                                : pendingNum > 0
                                  ? `${copy.pendingLabel}: ${formatNumber(asset.pendingAmount, 4)} ${asset.symbol}`
                                  : asset.orderCount > 0
                                    ? `${asset.orderCount} ${copy.verifiedTxShort}`
                                    : copy.noDepositsYet}
                            </span>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {data.assets.some((a) => a.networks.length > 0) ? (
                <div className="pt-4 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    aria-expanded={showNetworks}
                    onClick={() => setShowNetworks((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-cyan)] hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)] rounded"
                  >
                    <span>
                      {showNetworks ? copy.hideRoutes : copy.showRoutes} (
                      {data.assets.reduce((sum, a) => sum + a.networks.length, 0)} {copy.routesSuffix})
                    </span>
                    {showNetworks ? (
                      <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>

                  {showNetworks ? (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] uppercase tracking-wider">
                            <th className="text-left py-2 pr-3 font-semibold">{copy.colAssetNetwork}</th>
                            <th className="text-left py-2 px-3 font-semibold">{copy.colDecConfs}</th>
                            <th className="text-right py-2 px-3 font-semibold">{copy.colVerified}</th>
                            <th className="text-right py-2 px-3 font-semibold">{copy.colUsdValue}</th>
                            <th className="text-right py-2 pl-3 font-semibold">{copy.colTx}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.assets.flatMap((asset) =>
                            asset.networks.map((net) => (
                              <tr
                                key={`${asset.symbol}-${net.network}`}
                                className="border-b border-[var(--border-subtle)] last:border-0 text-[var(--text-primary)] align-top"
                              >
                                <td className="py-2 pr-3">
                                  <div className="font-medium flex flex-wrap items-center gap-2">
                                    <span>{asset.symbol} · {net.network}</span>
                                    {!net.configured && (
                                      <span className="text-[10px] font-normal text-amber-500">
                                        {net.availabilityLabel || copy.notYetAvailable}
                                      </span>
                                    )}
                                  </div>
                                  {net.tokenContract && (
                                    <div className="font-mono text-[10px] text-[var(--text-muted)] break-all">
                                      {copy.contractPrefix}: {net.tokenContract}
                                    </div>
                                  )}
                                  {net.publicVisibilityNotice && (
                                    <div className="text-[10px] text-amber-500 mt-0.5">
                                      {net.publicVisibilityNotice}
                                    </div>
                                  )}
                                  {net.reorgRule && (
                                    <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                                      {net.reorgRule}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2 px-3 whitespace-nowrap font-mono text-[11px] text-[var(--text-secondary)]">
                                  {net.decimals ?? '—'}d / {net.confirmationsRequired ?? '—'} conf
                                  {net.requiresDualSource ? ` (${copy.dualSources})` : ''}
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                                  {formatNumber(net.amount, 6)} {asset.symbol}
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap text-[var(--text-secondary)]">
                                  {formatUsd(net.usdValue ?? '0')}
                                </td>
                                <td className="py-2 pl-3 text-right font-mono tabular-nums">
                                  {net.orderCount}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="lg:col-span-6 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col gap-5 min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  {copy.stageTitle}
                </h3>
                <span className="text-xs text-[var(--text-muted)]">
                  {copy.stageSub}
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)] tabular-nums">
                  <span>
                    {copy.totalPoolSold}: {formatNumber(data.totals.verifiedSpxSold, 2)} /{' '}
                    {formatNumber(data.totals.totalSaleCapSpx, 0)} SPX
                  </span>
                  <span className="font-mono font-semibold text-[var(--accent-cyan)]">
                    {formatPct(data.totals.percentTotalSaleSold)} {copy.ofTotalPool}
                  </span>
                </div>
                <div className="flex h-3.5 w-full overflow-hidden rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                  {data.stages.map((stage) => (
                    <div
                      key={stage.id}
                      title={`${stage.name}: ${formatPct(stage.percentOfTotalSale)} ${copy.ofTotalPool}`}
                      className="h-full transition-[width] duration-300"
                      style={{
                        width: `${Math.max(0, Math.min(100, stage.percentOfTotalSale))}%`,
                        backgroundColor: STAGE_COLORS[stage.id] ?? '#22d3ee',
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {data.stages.map((stage) => {
                  const meta = [stage.status];
                  meta.push(toNum(stage.priceUsdt) > 0 ? `$${stage.priceUsdt} / SPX` : 'To be announced');
                  if (stage.startDate || stage.endDate) {
                    meta.push(`${stage.startDate || 'TBD'} to ${stage.endDate || 'TBD'} UTC`);
                  }
                  return (
                    <div
                      key={stage.id}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                          {stage.name}
                        </h4>
                        <span className="text-xs text-[var(--text-muted)]">{meta.join(' · ')}</span>
                      </div>
                      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                        <div
                          className="absolute inset-y-0 left-0 bg-amber-400/25 transition-[width] duration-300"
                          style={{
                            width: `${Math.max(0, Math.min(100, stage.percentOfStageFilled))}%`,
                          }}
                        />
                        <div
                          className="absolute inset-y-0 left-0 transition-[width] duration-300"
                          style={{
                            width: `${Math.max(0, Math.min(100, stage.percentOfStageSold))}%`,
                            backgroundColor: STAGE_COLORS[stage.id] ?? '#22d3ee',
                          }}
                        />
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                        <div>
                          <span className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                            {copy.statVerifiedSpx}
                          </span>
                          <span className="font-mono font-semibold text-[var(--text-primary)]">
                            {formatNumber(stage.verifiedSpx, 2)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                            {copy.statStageSold}
                          </span>
                          <span className="font-mono font-semibold text-[var(--text-primary)]">
                            {formatPct(stage.percentOfStageSold)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                            {copy.statPoolShare}
                          </span>
                          <span className="font-mono font-semibold text-[var(--text-primary)]">
                            {formatPct(stage.percentOfTotalSale)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                            {copy.statRaisedUsd}
                          </span>
                          <span className="font-mono font-semibold text-[var(--text-primary)]">
                            {formatUsd(stage.raisedUsdValue ?? stage.raisedUsdt)}
                          </span>
                        </div>
                      </div>
                      {stage.sellers && stage.sellers.length > 0 ? (
                        <div className="pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
                          <span className="text-[var(--text-muted)] mr-1.5">{copy.sellersLabel}</span>
                          {stage.sellers.map((s, idx) => (
                            <span key={s.poolId}>
                              {idx > 0 ? ' · ' : ''}
                              {s.label} ({formatNumber(s.allocationSpx, 0)} SPX
                              {toNum(s.soldSpx) > 0 ? ` / ${formatNumber(s.soldSpx, 2)} ${copy.soldShort}` : ''})
                            </span>
                          ))}
                        </div>
                      ) : (
                        <div className="pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                          {copy.sellersPending}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            {copy.footerNote}
          </p>
        </>
      )}
    </section>
  );
}
