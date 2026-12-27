import { ExternalLink, ShieldAlert } from 'lucide-react';
import { InvestmentRecord } from '../../types/spx';
import { useSpxStore } from '../../store/useSpxStore';
import {
  formatDateTime,
  formatSpx,
  formatTokenPrice,
  formatUsdt,
} from '../../utils/formatters';
import { StatusBadge } from '../badges/StatusBadge';
import { CopyButton } from '../common/CopyButton';
import { ModalShell } from './ModalShell';

interface InvestmentDetailModalProps {
  investment: InvestmentRecord | null;
  onClose: () => void;
  isAdminView?: boolean;
}

export function InvestmentDetailModal({
  investment,
  onClose,
  isAdminView = false,
}: InvestmentDetailModalProps) {
  const treasuryConfig = useSpxStore((s) => s.treasuryConfig);

  if (!investment) return null;

  const networkInfo = treasuryConfig.networks[investment.network];
  const explorerUrl = (() => {
    if (!networkInfo?.explorerBaseUrl) return null;
    try {
      const parsed = new URL(`${networkInfo.explorerBaseUrl}${encodeURIComponent(investment.txHash)}`);
      return parsed.protocol === 'https:' ? parsed.href : null;
    } catch {
      return null;
    }
  })();

  return (
    <ModalShell
      open={Boolean(investment)}
      onClose={onClose}
      title={`Investment Record · ${investment.id}`}
      subtitle={`${investment.saleStageName} · Submitted ${formatDateTime(investment.investmentDate)}`}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-6">
        {/* Top Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-slate-800">
          <div>
            <div className="text-xs text-slate-400">USDT Investment</div>
            <div className="mt-1 text-lg font-semibold text-white font-mono tabular-nums">
              {formatUsdt(investment.usdtAmount)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Historical Token Price</div>
            <div className="mt-1 text-lg font-semibold text-slate-100 font-mono tabular-nums">
              {formatTokenPrice(investment.tokenPriceSnapshot)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Calculated SPX Allocation</div>
            <div className="mt-1 text-lg font-semibold text-blue-400 font-mono tabular-nums">
              {formatSpx(investment.spxAllocation)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Payment Status</div>
            <div className="mt-1.5">
              <StatusBadge status={investment.paymentStatus} />
            </div>
          </div>
        </div>

        {/* Formula & Allocation Record */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-5 border-b border-slate-800">
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-white">Payment Information</h3>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">Investor</dt>
                <dd className="text-slate-200 font-medium text-right">
                  {isAdminView ? `${investment.investorName} (${investment.investorId})` : investment.investorId}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">Sale Stage</dt>
                <dd className="text-slate-200">{investment.saleStageName}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">Blockchain Network</dt>
                <dd className="text-slate-200">{investment.network}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">Token Calculation</dt>
                <dd className="text-slate-200 font-mono tabular-nums text-xs">
                  {investment.usdtAmount} / {investment.tokenPriceSnapshot} = {investment.spxAllocation} SPX
                </dd>
              </div>
              {investment.screenshotName && (
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-400">Attachment</dt>
                  <dd className="text-slate-300 font-mono text-xs">{investment.screenshotName}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-white">Allocation & Distribution</h3>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between items-center gap-4">
                <dt className="text-slate-400">Allocation Record</dt>
                <dd>
                  <StatusBadge status={investment.allocationStatus} />
                </dd>
              </div>
              <div className="flex justify-between items-center gap-4">
                <dt className="text-slate-400">Token Transfers</dt>
                <dd>
                  <StatusBadge status={investment.distributionStatus} />
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">Ledger Type</dt>
                <dd className="text-slate-300">Server recorded · Manual review</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Wallet Addresses & Transaction Hash */}
        <div className="space-y-3 pb-5 border-b border-slate-800">
          <h3 className="text-sm font-semibold text-white">Investor-Submitted Transaction</h3>
          <div className="space-y-2.5 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 border-b border-slate-800/60">
              <span className="text-slate-400 shrink-0">Investor Sender Wallet</span>
              <div className="flex items-center gap-2 min-w-0">
                <code className="font-mono text-slate-200 truncate">{investment.senderWallet}</code>
                <CopyButton value={investment.senderWallet} compact />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 border-b border-slate-800/60">
              <span className="text-slate-400 shrink-0">Treasury Receiving Address</span>
              <div className="flex items-center gap-2 min-w-0">
                <code className={`font-mono truncate ${investment.treasuryWallet?.trim() ? 'text-slate-200' : 'text-amber-300'}`}>
                  {investment.treasuryWallet?.trim() || 'Not yet available'}
                </code>
                {investment.treasuryWallet?.trim() ? <CopyButton value={investment.treasuryWallet} compact /> : null}
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2">
              <span className="text-slate-400 shrink-0">Transaction Hash</span>
              <div className="flex items-center gap-2 min-w-0">
                <code className="font-mono text-blue-300 truncate">{investment.txHash}</code>
                <CopyButton value={investment.txHash} compact />
                {explorerUrl && <a
                  href={explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                  title="Open transaction in the configured block explorer"
                >
                  <span>Explorer</span>
                  <ExternalLink className="w-3 h-3" />
                </a>}
              </div>
            </div>
          </div>
        </div>

        {/* Rejection or Admin Notes */}
        {(investment.rejectionReason || investment.adminNotes) && (
          <div className="pb-5 border-b border-slate-800 space-y-2">
            {investment.rejectionReason && (
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-500/10 border border-rose-500/25 text-xs text-rose-200">
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-rose-300">Rejection Reason: </span>
                  {investment.rejectionReason}
                </div>
              </div>
            )}
            {investment.adminNotes && (
              <div className="text-xs text-slate-300 bg-slate-900/70 border border-slate-800 rounded-lg p-3">
                <span className="font-semibold text-slate-200">Verification Note: </span>
                {investment.adminNotes}
              </div>
            )}
          </div>
        )}

        {/* Verification History Timeline */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-white">Payment Verification History</h3>
          <div className="space-y-3">
            {investment.verificationHistory.map((ev, index) => (
              <div
                key={`${ev.timestamp}-${index}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/60 last:border-none last:pb-0 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-100">{ev.status}</span>
                    <span className="text-slate-500">·</span>
                    <span className="text-slate-400">by {ev.actor}</span>
                  </div>
                  <p className="text-slate-400">{ev.note}</p>
                </div>
                <div className="font-mono text-slate-500 tabular-nums shrink-0">
                  {formatDateTime(ev.timestamp)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
