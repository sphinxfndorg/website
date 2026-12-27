import { CheckCircle2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { StatusBadge } from '../../components/badges/StatusBadge';
import { CopyButton } from '../../components/common/CopyButton';
import { addDecimals } from '../../services/calculation/tokenMath';
import { useSpxStore } from '../../store/useSpxStore';
import { SaleStage, SaleStageStatus } from '../../types/spx';
import { createSaleStageUrl } from '../../utils/portalLinks';
import { formatDateTime, formatSpx } from '../../utils/formatters';

function StageConfigCard({ stage }: { stage: SaleStage }) {
  const investments = useSpxStore((s) => s.investments);
  const updateSaleStage = useSpxStore((s) => s.updateSaleStage);

  const [enabled, setEnabled] = useState(stage.enabled);
  const [status, setStatus] = useState<SaleStageStatus>(stage.status);
  const [tokenPrice, setTokenPrice] = useState(stage.tokenPrice);
  const [minInvestmentUsdt, setMinInvestmentUsdt] = useState(stage.minInvestmentUsdt);
  const [maxInvestmentUsdt, setMaxInvestmentUsdt] = useState(stage.maxInvestmentUsdt);
  const [tokenAllocationCap, setTokenAllocationCap] = useState(stage.tokenAllocationCap);
  const [startDate, setStartDate] = useState(stage.startDate);
  const [endDate, setEndDate] = useState(stage.endDate);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  const allocatedSpx = addDecimals(
    investments
      .filter((i) => i.saleStageId === stage.id && i.paymentStatus === 'Verified')
      .map((i) => i.spxAllocation)
  );

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaveError('');
    setSavedNotice(false);
    if (startDate && endDate && endDate < startDate) {
      setSaveError('End date must be on or after the start date.');
      return;
    }
    setSaving(true);
    try {
      const result = await updateSaleStage(stage.id, {
        enabled,
        status,
        tokenPrice: tokenPrice.trim(),
        minInvestmentUsdt: minInvestmentUsdt.trim(),
        maxInvestmentUsdt: maxInvestmentUsdt.trim(),
        tokenAllocationCap: tokenAllocationCap.trim(),
        startDate,
        endDate,
      });
      if (result.ok) {
        setSavedNotice(true);
        window.setTimeout(() => setSavedNotice(false), 2500);
      } else {
        setSaveError(result.error || 'Unable to save stage.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div>
          <h3 className="text-sm font-semibold text-white">{stage.name}</h3>
          <div className="text-[11px] font-mono text-slate-400">
            Verified Allocated: {formatSpx(allocatedSpx, 0)}
          </div>
        </div>
        <StatusBadge status={enabled ? status : 'Paused'} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-500/20 bg-cyan-500/5 p-3">
        <div className="min-w-0">
          <div className="text-xs font-medium text-cyan-100">Public phase link</div>
          <div className="mt-1 break-all font-mono text-[10px] text-slate-400">{createSaleStageUrl(stage.id)}</div>
        </div>
        <CopyButton value={createSaleStageUrl(stage.id)} label="Copy phase link" compact />
      </div>

      <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/70 border border-slate-800 text-xs">
        <span className="text-slate-300 font-medium">Enable Sale Stage</span>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          className="accent-violet-500 w-4 h-4"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="space-y-1">
          <label className="block text-slate-400">Sale Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as SaleStageStatus)}
            className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
          >
            <option value="Upcoming">Upcoming</option>
            <option value="Active">Active</option>
            <option value="Paused">Paused</option>
            <option value="Closed">Closed</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-slate-400">Token Price (USDT)</label>
          <input
            type="text"
            value={tokenPrice}
            onChange={(e) => setTokenPrice(e.target.value)}
            className="w-full px-2.5 py-2 font-mono rounded-lg bg-slate-950 border border-slate-800 text-white"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-slate-400">Min USDT</label>
          <input
            type="text"
            value={minInvestmentUsdt}
            onChange={(e) => setMinInvestmentUsdt(e.target.value)}
            className="w-full px-2.5 py-2 font-mono rounded-lg bg-slate-950 border border-slate-800 text-white"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-slate-400">Max USDT</label>
          <input
            type="text"
            value={maxInvestmentUsdt}
            onChange={(e) => setMaxInvestmentUsdt(e.target.value)}
            className="w-full px-2.5 py-2 font-mono rounded-lg bg-slate-950 border border-slate-800 text-white"
          />
        </div>

        <div className="col-span-2 space-y-1">
          <label className="block text-slate-400">Token Allocation Cap (SPX)</label>
          <input
            type="text"
            value={tokenAllocationCap}
            onChange={(e) => setTokenAllocationCap(e.target.value)}
            className="w-full px-2.5 py-2 font-mono rounded-lg bg-slate-950 border border-slate-800 text-white"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-slate-400">Start Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full px-2.5 py-2 font-mono rounded-lg bg-slate-950 border border-slate-800 text-white"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-slate-400">End Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full px-2.5 py-2 font-mono rounded-lg bg-slate-950 border border-slate-800 text-white"
          />
        </div>
      </div>

      <div className="pt-2 flex items-center justify-between gap-2">
        <span className="text-xs">
          {saveError && (
            <span role="alert" className="text-rose-400">{saveError}</span>
          )}
          {!saveError && savedNotice && (
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Saved
            </span>
          )}
        </span>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-medium transition-colors"
        >
          {saving ? 'Updating…' : 'Update Stage'}
        </button>
      </div>
    </form>
  );
}

export function AdminSaleStagesPage() {
  const stages = useSpxStore((s) => s.stages);
  const priceChangeLogs = useSpxStore((s) => s.priceChangeLogs);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white">Sale Stage Management</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Configure each phase and copy its shareable link here. Links preselect the phase; they do not open accounts or bypass login. Price changes never alter historical investment prices.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {stages.map((stage) => (
          <StageConfigCard key={stage.id} stage={stage} />
        ))}
      </div>

      {/* Price Change Audit Log */}
      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
        <div className="p-5 border-b border-slate-800">
          <h3 className="text-sm font-semibold text-white">Stage Price Change Log</h3>
          <p className="text-xs text-slate-400">
            Immutable audit trail of token price updates (historical investments preserve original purchase price)
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-medium text-slate-400 bg-slate-900/40">
                <th className="py-3 px-4">Log ID</th>
                <th className="py-3 px-4">Sale Stage</th>
                <th className="py-3 px-4 text-right">Previous Price</th>
                <th className="py-3 px-4 text-right">New Price</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {priceChangeLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-800/35">
                  <td className="py-3 px-4 font-mono text-white">{log.id}</td>
                  <td className="py-3 px-4 text-slate-200">{log.stageName}</td>
                  <td className="py-3 px-4 text-right font-mono text-slate-400">${log.previousPrice}</td>
                  <td className="py-3 px-4 text-right font-mono text-emerald-400">${log.newPrice}</td>
                  <td className="py-3 px-4 text-slate-300">{log.actor}</td>
                  <td className="py-3 px-4 font-mono text-slate-400">{formatDateTime(log.timestamp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
