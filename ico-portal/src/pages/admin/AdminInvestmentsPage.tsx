import { Download, Eye, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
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

export function AdminInvestmentsPage() {
  const investments = useSpxStore((s) => s.investments);

  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<InvestmentRecord | null>(null);
  const pageSize = 12;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return investments.filter((inv) => {
      if (stageFilter !== 'all' && inv.saleStageId !== stageFilter) return false;
      if (statusFilter !== 'all' && inv.paymentStatus !== statusFilter) return false;
      if (
        q &&
        !inv.id.toLowerCase().includes(q) &&
        !inv.investorId.toLowerCase().includes(q) &&
        !inv.investorName.toLowerCase().includes(q) &&
        !inv.txHash.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [investments, search, stageFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const rows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handleExport = () => {
    exportToCsv(
      'spx-all-investments.csv',
      [
        'Investment ID',
        'Investor ID',
        'Investor Name',
        'Sale Stage',
        'Token Price',
        'USDT Amount',
        'SPX Allocation',
        'Payment Status',
        'Allocation Status',
        'Network',
        'Tx Hash',
        'Date',
      ],
      filtered.map((r) => [
        r.id,
        r.investorId,
        r.investorName,
        r.saleStageName,
        r.tokenPriceSnapshot,
        r.usdtAmount,
        r.spxAllocation,
        r.paymentStatus,
        r.allocationStatus,
        r.network,
        r.txHash,
        r.investmentDate,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">All ICO Investments</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Global investment ledger across all 25 registered investors and sale stages.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 self-start"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search ID, investor, or tx hash..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={stageFilter}
              onChange={(e) => {
                setStageFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
            >
              <option value="all">All Stages</option>
              <option value="angel">Angel Investor</option>
              <option value="private">Private Investor</option>
              <option value="public">Public Investor</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
            >
              <option value="all">All Statuses</option>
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
                <th className="py-3 px-4 text-right">Price</th>
                <th className="py-3 px-4 text-right">USDT</th>
                <th className="py-3 px-4 text-right">SPX Allocation</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Allocation</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {rows.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-800/35">
                  <td className="py-3 px-4 font-mono text-white whitespace-nowrap">{inv.id}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="text-slate-200">{inv.investorName}</div>
                    <div className="text-[11px] font-mono text-slate-400">{inv.investorId}</div>
                  </td>
                  <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{inv.saleStageName}</td>
                  <td className="py-3 px-4 text-right font-mono text-slate-300 whitespace-nowrap">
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
                  <td className="py-3 px-4 font-mono text-slate-400 whitespace-nowrap">
                    {formatDateShort(inv.investmentDate)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setSelected(inv)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Details</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>
            Showing {rows.length} of {filtered.length} investments
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1 rounded-md border border-slate-800 bg-slate-900 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="font-mono">
              Page {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1 rounded-md border border-slate-800 bg-slate-900 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      <InvestmentDetailModal
        investment={selected}
        onClose={() => setSelected(null)}
        isAdminView
      />
    </div>
  );
}
