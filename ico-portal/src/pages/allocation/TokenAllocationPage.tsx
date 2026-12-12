import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../../components/badges/StatusBadge';
import {
  addDecimals,
  toNumberSafe,
} from '../../services/calculation/tokenMath';
import { useSpxStore } from '../../store/useSpxStore';
import { formatSpx, formatTokenPrice, formatUsdt } from '../../utils/formatters';

export function TokenAllocationPage() {
  const session = useSpxStore((s) => s.session);
  const investments = useSpxStore((s) => s.investments);

  const myInvestments = useMemo(
    () => investments.filter((inv) => inv.investorId === session.activeInvestorId),
    [investments, session.activeInvestorId]
  );

  const verifiedInvestments = myInvestments.filter((i) => i.paymentStatus === 'Verified');
  const pendingInvestments = myInvestments.filter(
    (i) =>
      i.paymentStatus === 'Pending' ||
      i.paymentStatus === 'Submitted' ||
      i.paymentStatus === 'Confirming'
  );

  // Confirmed allocations strictly from Verified investments
  const angelAllocation = addDecimals(
    verifiedInvestments.filter((i) => i.saleStageId === 'angel').map((i) => i.spxAllocation)
  );
  const privateAllocation = addDecimals(
    verifiedInvestments.filter((i) => i.saleStageId === 'private').map((i) => i.spxAllocation)
  );
  const publicAllocation = addDecimals(
    verifiedInvestments.filter((i) => i.saleStageId === 'public').map((i) => i.spxAllocation)
  );

  const totalSpxPurchased = addDecimals(verifiedInvestments.map((i) => i.spxAllocation));
  const totalVerifiedUsdt = addDecimals(verifiedInvestments.map((i) => i.usdtAmount));
  const pendingPaymentAllocation = addDecimals(pendingInvestments.map((i) => i.spxAllocation));
  const pendingPaymentUsdt = addDecimals(pendingInvestments.map((i) => i.usdtAmount));

  const eligibleTokenAllocation = totalSpxPurchased;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Token Allocation</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Your confirmed SPX token entitlement derived exclusively from verified USDT investments.
          </p>
        </div>
      </div>

      {/* Primary Confirmed Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Total SPX Purchased (Verified)</div>
          <div className="text-2xl font-semibold text-blue-400 font-mono tabular-nums">
            {formatSpx(totalSpxPurchased)}
          </div>
          <div className="text-xs text-slate-400 font-mono tabular-nums">
            Total Verified Investment: {formatUsdt(totalVerifiedUsdt)}
          </div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Verified Allocation (Ledger Only)</div>
          <div className="text-2xl font-semibold text-white font-mono tabular-nums">
            {formatSpx(eligibleTokenAllocation)}
          </div>
          <div className="text-xs text-slate-400 font-mono tabular-nums">
            Token claims and transfers are disabled; SPIF ownership must be verified first
          </div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Pending Payment Allocation (Excluded)</div>
          <div className="text-2xl font-semibold text-amber-400 font-mono tabular-nums">
            {formatSpx(pendingPaymentAllocation)}
          </div>
          <div className="text-xs text-slate-400 font-mono tabular-nums">
            {toNumberSafe(pendingPaymentUsdt) > 0
              ? `${formatUsdt(pendingPaymentUsdt)} awaiting admin verification`
              : 'No unverified payments pending'}
          </div>
        </div>
      </section>

      {/* Stage Breakdown & Distribution Breakdown */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4 space-y-1">
          <div className="text-[11px] text-slate-400">Angel Allocation</div>
          <div className="text-sm font-semibold font-mono tabular-nums text-white">
            {formatSpx(angelAllocation)}
          </div>
        </div>
        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4 space-y-1">
          <div className="text-[11px] text-slate-400">Private Allocation</div>
          <div className="text-sm font-semibold font-mono tabular-nums text-white">
            {formatSpx(privateAllocation)}
          </div>
        </div>
        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4 space-y-1">
          <div className="text-[11px] text-slate-400">Public Allocation</div>
          <div className="text-sm font-semibold font-mono tabular-nums text-white">
            {formatSpx(publicAllocation)}
          </div>
        </div>
        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4 space-y-1">
          <div className="text-[11px] text-slate-400">Verified Investment</div>
          <div className="text-sm font-semibold font-mono tabular-nums text-emerald-400">
            {formatUsdt(totalVerifiedUsdt)}
          </div>
        </div>
        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4 space-y-1">
          <div className="text-[11px] text-slate-400">Token Transfers</div>
          <div className="text-sm font-semibold font-mono tabular-nums text-emerald-400">
            Disabled
          </div>
        </div>
        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4 space-y-1">
          <div className="text-[11px] text-slate-400">Distribution</div>
          <div className="text-sm font-semibold font-mono tabular-nums text-blue-400">
            Disabled
          </div>
        </div>
      </section>

      {/* Integrity Rule Notice */}
      <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-4 flex items-start gap-3 text-xs text-slate-300">
        {toNumberSafe(pendingPaymentAllocation) > 0 ? (
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        )}
        <p>
          Allocation integrity rule: Only investments with <strong className="text-white">Verified</strong> payment status contribute toward your server-recorded SPX allocation. Pending and rejected payments do not count. SPIF addresses remain unverified until a real protocol verifier checks USI proof, and the portal does not offer token claims or transfers.
        </p>
      </div>

      {/* Detailed Allocation Table */}
      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-white">Allocation Ledger</h3>
            <p className="text-xs text-slate-400">
              Itemized allocation records showing immutable purchase prices
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {myInvestments.length} record{myInvestments.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-medium text-slate-400 bg-slate-900/40">
                <th className="py-3 px-4">Allocation ID</th>
                <th className="py-3 px-4">Sale Stage</th>
                <th className="py-3 px-4 text-right">Purchase Price</th>
                <th className="py-3 px-4 text-right">USDT Amount</th>
                <th className="py-3 px-4 text-right">SPX Amount</th>
                <th className="py-3 px-4">Allocation Status</th>
                <th className="py-3 px-4">Token Transfers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {myInvestments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No allocation records found.
                  </td>
                </tr>
              ) : (
                myInvestments.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-800/35 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-white whitespace-nowrap">
                      {inv.id.replace('INV', 'ALC')}
                    </td>
                    <td className="py-3 px-4 text-slate-200 whitespace-nowrap">{inv.saleStageName}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                      {formatTokenPrice(inv.tokenPriceSnapshot)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-white whitespace-nowrap">
                      {formatUsdt(inv.usdtAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-400 whitespace-nowrap">
                      {formatSpx(inv.spxAllocation)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusBadge status={inv.allocationStatus} />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusBadge status="Disabled" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
