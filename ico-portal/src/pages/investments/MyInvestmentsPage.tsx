import { Download, Eye, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../../components/badges/StatusBadge';
import { InvestmentDetailModal } from '../../components/modals/InvestmentDetailModal';
import { useSpxStore } from '../../store/useSpxStore';
import { InvestmentRecord } from '../../types/spx';
import { exportToCsv } from '../../utils/csvExport';
import {
  formatDateShort,
  formatSpx,
  formatTokenPrice,
  formatUsdt,
} from '../../utils/formatters';

export function MyInvestmentsPage() {
  const session = useSpxStore((s) => s.session);
  const investments = useSpxStore((s) => s.investments);

  const [selected, setSelected] = useState<InvestmentRecord | null>(null);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const myInvestments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return investments.filter((inv) => {
      if (inv.investorId !== session.activeInvestorId) return false;
      if (stageFilter !== 'all' && inv.saleStageId !== stageFilter) return false;
      if (statusFilter !== 'all' && inv.paymentStatus !== statusFilter) return false;
      if (
        q &&
        !inv.id.toLowerCase().includes(q) &&
        !inv.txHash.toLowerCase().includes(q) &&
        !inv.saleStageName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [investments, session.activeInvestorId, search, stageFilter, statusFilter]);

  const handleExport = () => {
    exportToCsv(
      `spx-investments-${session.activeInvestorId}.csv`,
      [
        'Investment ID',
        'Investor',
        'Sale Stage',
        'Token Price',
        'USDT Investment',
        'SPX Allocation',
        'Payment Status',
        'Allocation Status',
        'Token Transfer Status',
        'Investment Date',
        'Transaction Hash',
      ],
      myInvestments.map((r) => [
        r.id,
        r.investorId,
        r.saleStageName,
        r.tokenPriceSnapshot,
        r.usdtAmount,
        r.spxAllocation,
        r.paymentStatus,
        r.allocationStatus,
        r.distributionStatus,
        r.investmentDate,
        r.txHash,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">My Investments</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Complete ledger of your SPX ICO participation records and verification statuses.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <Link
            to="/buy-spx"
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors"
          >
            New Investment
          </Link>
        </div>
      </div>

      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search investment ID or hash..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
            >
              <option value="all">All Sale Stages</option>
              <option value="angel">Angel Investor</option>
              <option value="private">Private Investor</option>
              <option value="public">Public Investor</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
            >
              <option value="all">All Payment Statuses</option>
              <option value="Verified">Verified</option>
              <option value="Pending">Pending</option>
              <option value="Submitted">Submitted</option>
              <option value="Confirming">Confirming</option>
              <option value="Rejected">Rejected</option>
              <option value="Refunded">Refunded</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-medium text-slate-400 bg-slate-900/40">
                <th className="py-3 px-4">Investment ID</th>
                <th className="py-3 px-4">Investor</th>
                <th className="py-3 px-4">Sale Stage</th>
                <th className="py-3 px-4 text-right">Token Price</th>
                <th className="py-3 px-4 text-right">USDT Investment</th>
                <th className="py-3 px-4 text-right">SPX Allocation</th>
                <th className="py-3 px-4">Payment Status</th>
                <th className="py-3 px-4">Allocation Status</th>
                <th className="py-3 px-4">Investment Date</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {myInvestments.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    No investment records match your current filters.
                  </td>
                </tr>
              ) : (
                myInvestments.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-800/35 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-white whitespace-nowrap">
                      {inv.id}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                      {inv.investorId}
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
                      <StatusBadge status={inv.paymentStatus} />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusBadge status={inv.allocationStatus} />
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                      {formatDateShort(inv.investmentDate)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelected(inv)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Details</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <InvestmentDetailModal investment={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
