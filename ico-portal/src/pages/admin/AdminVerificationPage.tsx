import { AlertTriangle, CheckCircle2, Eye, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { StatusBadge } from '../../components/badges/StatusBadge';
import { CopyButton } from '../../components/common/CopyButton';
import { InvestmentDetailModal } from '../../components/modals/InvestmentDetailModal';
import { ModalShell } from '../../components/modals/ModalShell';
import { useSpxStore } from '../../store/useSpxStore';
import { InvestmentRecord } from '../../types/spx';
import {
  formatDateTime,
  formatSpx,
  formatUsdt,
  truncateAddress,
} from '../../utils/formatters';

export function AdminVerificationPage() {
  const investments = useSpxStore((s) => s.investments);
  const verifyPayment = useSpxStore((s) => s.verifyPayment);
  const rejectPayment = useSpxStore((s) => s.rejectPayment);

  const [statusFilter, setStatusFilter] = useState<'queue' | 'all' | 'Verified' | 'Rejected'>('queue');
  const [inspectRecord, setInspectRecord] = useState<InvestmentRecord | null>(null);
  const [actionTarget, setActionTarget] = useState<{
    mode: 'verify' | 'reject';
    record: InvestmentRecord;
  } | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const filteredRecords = useMemo(() => {
    return investments.filter((inv) => {
      if (statusFilter === 'queue') {
        return (
          inv.paymentStatus === 'Pending' ||
          inv.paymentStatus === 'Submitted' ||
          inv.paymentStatus === 'Confirming'
        );
      }
      if (statusFilter === 'all') return true;
      return inv.paymentStatus === statusFilter;
    });
  }, [investments, statusFilter]);

  const queueCount = investments.filter(
    (i) =>
      i.paymentStatus === 'Pending' ||
      i.paymentStatus === 'Submitted' ||
      i.paymentStatus === 'Confirming'
  ).length;

  const openActionModal = (mode: 'verify' | 'reject', record: InvestmentRecord) => {
    setActionTarget({ mode, record });
    setAdminNotes(record.adminNotes ?? '');
    setRejectionReason('');
  };

  const handleConfirmAction = async () => {
    if (!actionTarget || busy) return;
    setFeedback(null);

    if (actionTarget.mode === 'verify' && !adminNotes.trim()) {
      setFeedback({ type: 'err', text: 'Add a note confirming the block explorer review before approving.' });
      return;
    }
    if (actionTarget.mode === 'reject' && !rejectionReason.trim()) {
      setFeedback({ type: 'err', text: 'A rejection reason is required and will be visible to the investor.' });
      return;
    }

    setBusy(true);
    try {
      if (actionTarget.mode === 'verify') {
        const res = await verifyPayment(actionTarget.record.id, adminNotes);
        if (!res.ok) {
          setFeedback({ type: 'err', text: res.error ?? 'Verification failed.' });
        } else {
          setFeedback({
            type: 'ok',
            text: `Manual review completed for ${actionTarget.record.id}. The database and audit log were updated.`,
          });
        }
      } else {
        const res = await rejectPayment(actionTarget.record.id, rejectionReason, adminNotes);
        if (!res.ok) {
          setFeedback({ type: 'err', text: res.error ?? 'Rejection failed.' });
        } else {
          setFeedback({
            type: 'ok',
            text: `Payment ${actionTarget.record.id} marked Rejected and excluded from confirmed allocations.`,
          });
        }
      }
      setActionTarget(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Payment Verification Queue</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Review investor-submitted transfers manually. Approval records a server-calculated allocation and an audit event.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
          {(
            [
              ['queue', `Pending Queue (${queueCount})`],
              ['Verified', 'Verified'],
              ['Rejected', 'Rejected'],
              ['all', 'All'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === key
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-4 flex items-start gap-3 text-xs text-amber-200">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <p>
          Manual review only: open the transaction on the listed chain's block explorer and confirm the USDT transfer reached the recorded treasury address before approving. Approval records an allocation; it never moves funds or distributes tokens.
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-xl p-3.5 border text-xs flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/25 text-rose-300'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-medium text-slate-400 bg-slate-900/40">
                <th className="py-3 px-4">Investor ID</th>
                <th className="py-3 px-4">Investor Wallet</th>
                <th className="py-3 px-4">Transaction Hash</th>
                <th className="py-3 px-4">Network</th>
                <th className="py-3 px-4 text-right">Payment Amount</th>
                <th className="py-3 px-4">Submitted Date</th>
                <th className="py-3 px-4">Sale Stage</th>
                <th className="py-3 px-4 text-right">Calculated SPX</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    No payment records in this view.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const canReview =
                    rec.paymentStatus === 'Pending' ||
                    rec.paymentStatus === 'Submitted' ||
                    rec.paymentStatus === 'Confirming';
                  return (
                    <tr key={rec.id} className="hover:bg-slate-800/35">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono font-medium text-white">{rec.investorId}</div>
                        <div className="text-[11px] text-slate-400">{rec.id}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                        {truncateAddress(rec.senderWallet, 6, 4)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <code className="font-mono text-blue-300">
                            {truncateAddress(rec.txHash, 7, 5)}
                          </code>
                          <CopyButton value={rec.txHash} compact />
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{rec.network}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-white whitespace-nowrap">
                        {formatUsdt(rec.usdtAmount)}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                        {formatDateTime(rec.investmentDate)}
                      </td>
                      <td className="py-3 px-4 text-slate-200 whitespace-nowrap">
                        {rec.saleStageName}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-400 whitespace-nowrap">
                        {formatSpx(rec.spxAllocation)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusBadge status={rec.paymentStatus} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInspectRecord(rec)}
                            title="View Transaction"
                            className="p-1.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canReview && (
                            <>
                              <button
                                type="button"
                                onClick={() => openActionModal('verify', rec)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Verify</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openActionModal('reject', rec)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-600/90 hover:bg-rose-500 text-white font-medium"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <InvestmentDetailModal
        investment={inspectRecord}
        onClose={() => setInspectRecord(null)}
        isAdminView
      />

      <ModalShell
        open={Boolean(actionTarget)}
        onClose={() => setActionTarget(null)}
        title={
          actionTarget?.mode === 'verify'
            ? `Approve Payment · ${actionTarget.record.id}`
            : `Reject Payment · ${actionTarget?.record.id}`
        }
        subtitle={`${actionTarget?.record.investorName} (${actionTarget?.record.investorId}) · ${formatUsdt(actionTarget?.record.usdtAmount ?? '0')}`}
      >
        {actionTarget && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
              <div className="text-slate-400">
                Sale Stage: <span className="text-white">{actionTarget.record.saleStageName}</span>
              </div>
              <div className="text-slate-400">
                SPX Entitlement:{' '}
                <span className="font-mono text-blue-400">
                  {formatSpx(actionTarget.record.spxAllocation)}
                </span>
              </div>
              <div className="text-slate-400 truncate">
                Tx Hash: <code className="font-mono text-slate-200">{actionTarget.record.txHash}</code>
              </div>
            </div>

            {actionTarget.mode === 'reject' && (
              <div className="space-y-1.5">
                <label className="block text-slate-300 font-medium">
                  Rejection Reason (Required; visible to investor)
                </label>
                <input
                  type="text"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g. Transaction hash not matched in ledger check"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-slate-300 font-medium">
                {actionTarget.mode === 'verify' ? 'Block Explorer Review Note (Required)' : 'Additional Admin Notes (Optional)'}
              </label>
              <textarea
                rows={3}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Internal verification memo..."
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActionTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmAction()}
                className={`px-4 py-2 rounded-lg text-white font-medium disabled:opacity-50 ${
                  actionTarget.mode === 'verify'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {busy
                  ? 'Processing…'
                  : actionTarget.mode === 'verify'
                    ? 'Confirm Verification'
                    : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        )}
      </ModalShell>
    </div>
  );
}
