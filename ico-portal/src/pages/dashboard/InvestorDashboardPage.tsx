import {
  ArrowRight,
  ArrowUpDown,
  Eye,
  Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { StatusBadge } from '../../components/badges/StatusBadge';
import { InvestmentDetailModal } from '../../components/modals/InvestmentDetailModal';
import {
  addDecimals,
  percentageOf,
  toNumberSafe,
} from '../../services/calculation/tokenMath';
import { useSpxStore } from '../../store/useSpxStore';
import { InvestmentRecord, SaleStageId } from '../../types/spx';
import {
  formatDateShort,
  formatSpx,
  formatTokenPrice,
  formatUsdt,
} from '../../utils/formatters';

const STAGE_COLORS: Record<SaleStageId, string> = {
  angel: '#3B82F6',
  private: '#8B5CF6',
  public: '#10B981',
};

export function InvestorDashboardPage() {
  const session = useSpxStore((s) => s.session);
  const investors = useSpxStore((s) => s.investors);
  const stages = useSpxStore((s) => s.stages);
  const investments = useSpxStore((s) => s.investments);

  const [selectedInvestment, setSelectedInvestment] = useState<InvestmentRecord | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date' | 'amount' | 'spx'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const activeInvestor = investors.find((i) => i.id === session.activeInvestorId) ?? investors[0];

  // Strict investor scoping
  const myInvestments = useMemo(
    () => investments.filter((inv) => inv.investorId === activeInvestor.id),
    [investments, activeInvestor.id]
  );

  const verifiedInvestments = useMemo(
    () => myInvestments.filter((inv) => inv.paymentStatus === 'Verified'),
    [myInvestments]
  );

  const pendingInvestments = useMemo(
    () =>
      myInvestments.filter(
        (inv) =>
          inv.paymentStatus === 'Pending' ||
          inv.paymentStatus === 'Submitted' ||
          inv.paymentStatus === 'Confirming'
      ),
    [myInvestments]
  );

  const totalVerifiedUsdt = addDecimals(verifiedInvestments.map((i) => i.usdtAmount));
  const totalPendingUsdt = addDecimals(pendingInvestments.map((i) => i.usdtAmount));
  const totalSubmittedUsdt = addDecimals([totalVerifiedUsdt, totalPendingUsdt]);
  const totalVerifiedSpx = addDecimals(verifiedInvestments.map((i) => i.spxAllocation));


  const stageBreakdown = useMemo(() => {
    return stages.map((stage) => {
      const stageVerified = verifiedInvestments.filter((i) => i.saleStageId === stage.id);
      const usdt = addDecimals(stageVerified.map((i) => i.usdtAmount));
      const spx = addDecimals(stageVerified.map((i) => i.spxAllocation));
      const portfolioPct = percentageOf(usdt, totalVerifiedUsdt);
      return {
        id: stage.id,
        name: stage.shortName,
        tokenPrice: stage.tokenPrice,
        usdt,
        usdtNum: toNumberSafe(usdt),
        spx,
        portfolioPct,
        color: STAGE_COLORS[stage.id],
      };
    });
  }, [stages, verifiedInvestments, totalVerifiedUsdt]);

  const chartData = stageBreakdown.filter((d) => d.usdtNum > 0);

  const filteredInvestments = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = myInvestments.filter((inv) => {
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

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'date') {
        cmp = new Date(a.investmentDate).getTime() - new Date(b.investmentDate).getTime();
      } else if (sortBy === 'amount') {
        cmp = toNumberSafe(a.usdtAmount) - toNumberSafe(b.usdtAmount);
      } else {
        cmp = toNumberSafe(a.spxAllocation) - toNumberSafe(b.spxAllocation);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [myInvestments, searchTerm, stageFilter, statusFilter, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredInvestments.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedRows = filteredInvestments.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const toggleSort = (col: 'date' | 'amount' | 'spx') => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
            <span className="font-mono text-slate-300">{activeInvestor.id}</span>
            <span aria-hidden="true">·</span>
            <span>{activeInvestor.name}</span>
            <span aria-hidden="true">·</span>
            <StatusBadge status={activeInvestor.accountStatus} />
          </div>
          <h2 className="text-2xl font-semibold text-white tracking-tight">
            Welcome back, Investor
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Track your SPX investment submissions and verified ledger allocation.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/allocation"
            className="px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
          >
            View Allocation
          </Link>
          <Link
            to="/buy-spx"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors whitespace-nowrap"
          >
            <span>Buy SPX</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      {/* Four Portfolio Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-2">
          <div className="text-xs font-medium text-slate-400">Total Investment</div>
          <div className="text-2xl font-semibold text-white font-mono tabular-nums">
            {formatUsdt(totalVerifiedUsdt)}
          </div>
          <div className="text-xs text-slate-400 font-mono tabular-nums">
            USD Equivalent: {formatUsdt(totalVerifiedUsdt)}
            {toNumberSafe(totalPendingUsdt) > 0 && ` · +${formatUsdt(totalPendingUsdt)} pending`}
          </div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-2">
          <div className="text-xs font-medium text-slate-400">Total SPX Allocation</div>
          <div className="text-2xl font-semibold text-blue-400 font-mono tabular-nums">
            {formatSpx(totalVerifiedSpx)}
          </div>
          <div className="text-xs text-slate-400">
            Calculated from verified investments only
          </div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-2">
          <div className="text-xs font-medium text-slate-400">Confirmed Payments</div>
          <div className="text-2xl font-semibold text-emerald-400 font-mono tabular-nums">
            {formatUsdt(totalVerifiedUsdt)}
          </div>
          <div className="text-xs text-slate-400 tabular-nums">
            {verifiedInvestments.length} confirmed transaction{verifiedInvestments.length === 1 ? '' : 's'}
            {toNumberSafe(totalSubmittedUsdt) > toNumberSafe(totalVerifiedUsdt) &&
              ` · ${pendingInvestments.length} pending`}
          </div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-2">
          <div className="text-xs font-medium text-slate-400">Verified SPX Allocation</div>
          <div className="text-2xl font-semibold text-white font-mono tabular-nums">
            {formatSpx(totalVerifiedSpx)}
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
            <span>Allocation only; token distribution is disabled</span>
            <StatusBadge status="Pre-Launch Locked" />
          </div>
        </div>
      </section>

      {/* Verified investment breakdown and distribution status */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Investment Breakdown */}
        <div className="lg:col-span-7 rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-white">Investment Breakdown</h3>
              <p className="text-xs text-slate-400">
                Verified USDT contributions and SPX entitlement across ICO sale stages
              </p>
            </div>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              100% Verified Basis
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-5 h-52">
              {chartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-lg">
                  No verified investments yet
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      dataKey="usdtNum"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {chartData.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B1120',
                        border: '1px solid #1E293B',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                      formatter={(value) => [formatUsdt(Number(value ?? 0)), 'Verified USDT']}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="md:col-span-7 divide-y divide-slate-800/80">
              {stageBreakdown.map((stage) => (
                <div key={stage.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: stage.color }}
                      />
                      <span className="text-sm font-medium text-white">{stage.name}</span>
                      <span className="text-xs font-mono text-slate-400">
                        {formatTokenPrice(stage.tokenPrice)}/SPX
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 font-mono tabular-nums pl-4.5">
                      {formatSpx(stage.spx)}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-sm font-semibold text-white font-mono tabular-nums">
                      {formatUsdt(stage.usdt)}
                    </div>
                    <div className="text-xs text-slate-400 font-mono tabular-nums">
                      {stage.portfolioPct}% of portfolio
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Token distribution is deliberately disabled */}
        <div className="lg:col-span-5 rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-white">Token Distribution</h3>
              <StatusBadge status="Disabled" />
            </div>
            <p className="text-xs text-slate-400">
              Token claims and transfers are disabled. A verified allocation is a ledger record only; this portal does not distribute tokens.
            </p>
          </div>

          <div>
            <dl className="divide-y divide-slate-800/80 text-xs">
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-400">Token claims and transfers</dt>
                <dd className="font-medium text-white">Disabled</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-400">Total Allocated SPX</dt>
                <dd className="font-mono text-slate-100 tabular-nums">{formatSpx(totalVerifiedSpx)}</dd>
              </div>
            </dl>
          </div>

        </div>
      </section>

      {/* Investment History Table */}
      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
        <div className="p-5 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-white">Investment History</h3>
            <p className="text-xs text-slate-400">
              ICO payment submissions and manual review records
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="Search ID or hash..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <select
              value={stageFilter}
              onChange={(e) => {
                setStageFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by sale stage"
              className="px-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-blue-500"
            >
              <option value="all">All Stages</option>
              <option value="angel">Angel Sale</option>
              <option value="private">Private Sale</option>
              <option value="public">Public Sale</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by payment status"
              className="px-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-blue-500"
            >
              <option value="all">All Statuses</option>
              <option value="Verified">Verified</option>
              <option value="Pending">Pending</option>
              <option value="Submitted">Submitted</option>
              <option value="Confirming">Confirming</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-medium text-slate-400 bg-slate-900/40">
                <th className="py-3 px-4">Investment ID</th>
                <th className="py-3 px-4">Sale Stage</th>
                <th className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('amount')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    <span>Payment Amount</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right">Token Price</th>
                <th className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('spx')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    <span>SPX Allocation</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4">Payment Status</th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('date')}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    <span>Investment Date</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    No matching investment records found.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-800/35 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-white whitespace-nowrap">
                      {row.id}
                    </td>
                    <td className="py-3 px-4 text-slate-200 whitespace-nowrap">{row.saleStageName}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-white whitespace-nowrap">
                      {formatUsdt(row.usdtAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                      {formatTokenPrice(row.tokenPriceSnapshot)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-400 whitespace-nowrap">
                      {formatSpx(row.spxAllocation)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusBadge status={row.paymentStatus} />
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                      {formatDateShort(row.investmentDate)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedInvestment(row)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Details</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-5 py-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>
            Showing {paginatedRows.length} of {filteredInvestments.length} record
            {filteredInvestments.length === 1 ? '' : 's'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1 rounded-md border border-slate-800 bg-slate-900 text-slate-300 hover:text-white disabled:opacity-40"
            >
              Previous
            </button>
            <span className="font-mono tabular-nums">
              Page {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1 rounded-md border border-slate-800 bg-slate-900 text-slate-300 hover:text-white disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      <InvestmentDetailModal
        investment={selectedInvestment}
        onClose={() => setSelectedInvestment(null)}
      />
    </div>
  );
}
