import { useMemo } from 'react';
import { StatusBadge } from '../../components/badges/StatusBadge';
import { addDecimals, percentageOf } from '../../services/calculation/tokenMath';
import { useSpxStore } from '../../store/useSpxStore';
import { formatSpx, formatUsdt } from '../../utils/formatters';

export function AdminAllocationsPage() {
  const investors = useSpxStore((s) => s.investors);
  const stages = useSpxStore((s) => s.stages);
  const investments = useSpxStore((s) => s.investments);

  const stageSummary = useMemo(() => {
    return stages.map((stage) => {
      const verified = investments.filter(
        (i) => i.saleStageId === stage.id && i.paymentStatus === 'Verified'
      );
      const pending = investments.filter(
        (i) =>
          i.saleStageId === stage.id &&
          (i.paymentStatus === 'Pending' ||
            i.paymentStatus === 'Submitted' ||
            i.paymentStatus === 'Confirming')
      );
      const verifiedSpx = addDecimals(verified.map((i) => i.spxAllocation));
      const pendingSpx = addDecimals(pending.map((i) => i.spxAllocation));
      const pct = percentageOf(verifiedSpx, stage.tokenAllocationCap);

      return {
        stage,
        verifiedSpx,
        pendingSpx,
        pct,
      };
    });
  }, [stages, investments]);

  const investorAllocations = useMemo(() => {
    return investors.map((inv) => {
      const invRecords = investments.filter((i) => i.investorId === inv.id);
      const verified = invRecords.filter((i) => i.paymentStatus === 'Verified');
      const pending = invRecords.filter(
        (i) =>
          i.paymentStatus === 'Pending' ||
          i.paymentStatus === 'Submitted' ||
          i.paymentStatus === 'Confirming'
      );
      return {
        investor: inv,
        verifiedUsdt: addDecimals(verified.map((i) => i.usdtAmount)),
        verifiedSpx: addDecimals(verified.map((i) => i.spxAllocation)),
        pendingSpx: addDecimals(pending.map((i) => i.spxAllocation)),
      };
    });
  }, [investors, investments]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white">Global Token Allocation Ledger</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Confirmed SPX entitlements versus cap utilization and pending unverified submissions.
        </p>
      </div>

      {/* Stage Cap Utilization */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stageSummary.map(({ stage, verifiedSpx, pendingSpx, pct }) => (
          <div key={stage.id} className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">{stage.name}</span>
              <StatusBadge status={stage.enabled ? stage.status : 'Paused'} />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Cap Utilization</span>
                <span className="font-mono text-white tabular-nums">{pct}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-500"
                  style={{ width: `${Math.min(100, pct)}%` }}
                />
              </div>
            </div>
            <dl className="pt-2 border-t border-slate-800 space-y-1 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-400">Confirmed SPX</dt>
                <dd className="font-mono text-blue-400 tabular-nums">{formatSpx(verifiedSpx, 0)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Pending Verification</dt>
                <dd className="font-mono text-amber-400 tabular-nums">{formatSpx(pendingSpx, 0)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Stage Cap</dt>
                <dd className="font-mono text-slate-300 tabular-nums">
                  {formatSpx(stage.tokenAllocationCap, 0)}
                </dd>
              </div>
            </dl>
          </div>
        ))}
      </section>

      {/* Per-Investor Allocation Table */}
      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
        <div className="p-5 border-b border-slate-800">
          <h3 className="text-sm font-semibold text-white">Investor Entitlement Breakdown</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-medium text-slate-400 bg-slate-900/40">
                <th className="py-3 px-4">Investor ID</th>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4 text-right">Verified USDT</th>
                <th className="py-3 px-4 text-right">Confirmed SPX</th>
                <th className="py-3 px-4 text-right">Pending SPX (Excluded)</th>
                <th className="py-3 px-4 text-right">Token Transfers</th>
                <th className="py-3 px-4">Account Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {investorAllocations.map((row) => (
                <tr key={row.investor.id} className="hover:bg-slate-800/35">
                  <td className="py-3 px-4 font-mono text-white whitespace-nowrap">
                    {row.investor.id}
                  </td>
                  <td className="py-3 px-4 text-slate-200 whitespace-nowrap">{row.investor.name}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-white whitespace-nowrap">
                    {formatUsdt(row.verifiedUsdt)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-400 whitespace-nowrap">
                    {formatSpx(row.verifiedSpx, 0)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-400 whitespace-nowrap">
                    {formatSpx(row.pendingSpx, 0)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-400 whitespace-nowrap">
                    Disabled
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <StatusBadge status={row.investor.accountStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
