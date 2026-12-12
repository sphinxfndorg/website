import { Eye } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusBadge } from '../../components/badges/StatusBadge';
import { InvestmentDetailModal } from '../../components/modals/InvestmentDetailModal';
import { addDecimals, toNumberSafe } from '../../services/calculation/tokenMath';
import { useSpxStore } from '../../store/useSpxStore';
import { InvestmentRecord } from '../../types/spx';
import {
  formatDateShort,
  formatSpx,
  formatUsdt,
  truncateAddress,
} from '../../utils/formatters';

const STAGE_COLORS = {
  angel: '#3B82F6',
  private: '#8B5CF6',
  public: '#10B981',
};

export function AdminOverviewPage() {
  const investors = useSpxStore((s) => s.investors);
  const stages = useSpxStore((s) => s.stages);
  const investments = useSpxStore((s) => s.investments);

  const [selectedInvestment, setSelectedInvestment] = useState<InvestmentRecord | null>(null);

  const verifiedList = useMemo(
    () => investments.filter((i) => i.paymentStatus === 'Verified'),
    [investments]
  );
  const pendingList = useMemo(
    () =>
      investments.filter(
        (i) =>
          i.paymentStatus === 'Pending' ||
          i.paymentStatus === 'Submitted' ||
          i.paymentStatus === 'Confirming'
      ),
    [investments]
  );
  const rejectedList = useMemo(
    () => investments.filter((i) => i.paymentStatus === 'Rejected'),
    [investments]
  );

  const totalUsdtRaised = addDecimals(verifiedList.map((i) => i.usdtAmount));
  const totalSpxAllocated = addDecimals(verifiedList.map((i) => i.spxAllocation));

  // Chart 1: USDT Raised Over Time (monthly cumulative)
  const usdtOverTime = useMemo(() => {
    const months = new Map<string, number>();
    const sorted = [...verifiedList].sort(
      (a, b) => new Date(a.investmentDate).getTime() - new Date(b.investmentDate).getTime()
    );
    let running = 0;
    sorted.forEach((inv) => {
      const d = new Date(inv.investmentDate);
      const key = d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
      running += toNumberSafe(inv.usdtAmount);
      months.set(key, running);
    });
    return Array.from(months.entries())
      .slice(-14)
      .map(([date, cumulativeUsdt]) => ({ date, cumulativeUsdt }));
  }, [verifiedList]);

  // Chart 2 & 4: Distribution & SPX Allocation by Stage
  const stageAnalytics = useMemo(() => {
    return stages.map((stage) => {
      const stageVerified = verifiedList.filter((i) => i.saleStageId === stage.id);
      const usdt = toNumberSafe(addDecimals(stageVerified.map((i) => i.usdtAmount)));
      const spx = toNumberSafe(addDecimals(stageVerified.map((i) => i.spxAllocation)));
      return {
        id: stage.id,
        name: stage.shortName,
        usdt,
        spx,
        color: STAGE_COLORS[stage.id],
      };
    });
  }, [stages, verifiedList]);

  // Chart 3: Investor Growth
  const investorGrowth = useMemo(() => {
    const counts = new Map<string, number>();
    const sorted = [...investors].sort(
      (a, b) => new Date(a.registrationDate).getTime() - new Date(b.registrationDate).getTime()
    );
    let total = 0;
    sorted.forEach((inv) => {
      const label = new Date(inv.registrationDate).toLocaleDateString('en-US', {
        month: 'short',
        year: '2-digit',
      });
      total += 1;
      counts.set(label, total);
    });
    return Array.from(counts.entries()).map(([month, investorsCount]) => ({
      month,
      investorsCount,
    }));
  }, [investors]);

  const recentTransactions = useMemo(() => {
    return [...investments]
      .sort((a, b) => new Date(b.investmentDate).getTime() - new Date(a.investmentDate).getTime())
      .slice(0, 8);
  }, [investments]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Administrator Overview</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Institutional treasury telemetry, ICO stage performance, and verification queue metrics.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/admin/verification"
            className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium transition-colors"
          >
            Review Pending Payments ({pendingList.length})
          </Link>
        </div>
      </div>

      {/* Six Admin Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4 space-y-1">
          <div className="text-xs text-slate-400">Total USDT Raised</div>
          <div className="text-lg font-semibold text-emerald-400 font-mono tabular-nums">
            {formatUsdt(totalUsdtRaised, 0)}
          </div>
          <div className="text-[11px] text-slate-500">Verified inflows</div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4 space-y-1">
          <div className="text-xs text-slate-400">Total Investors</div>
          <div className="text-lg font-semibold text-white font-mono tabular-nums">
            {investors.length}
          </div>
          <div className="text-[11px] text-slate-500">
            {investors.filter((i) => i.accountStatus === 'Verified').length} KYC verified
          </div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4 space-y-1">
          <div className="text-xs text-slate-400">Total SPX Allocated</div>
          <div className="text-lg font-semibold text-blue-400 font-mono tabular-nums">
            {formatSpx(totalSpxAllocated, 0)}
          </div>
          <div className="text-[11px] text-slate-500">Confirmed entitlement</div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4 space-y-1">
          <div className="text-xs text-slate-400">Pending Payments</div>
          <div className="text-lg font-semibold text-amber-400 font-mono tabular-nums">
            {pendingList.length}
          </div>
          <div className="text-[11px] text-slate-500">Awaiting review</div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4 space-y-1">
          <div className="text-xs text-slate-400">Verified Payments</div>
          <div className="text-lg font-semibold text-white font-mono tabular-nums">
            {verifiedList.length}
          </div>
          <div className="text-[11px] text-slate-500">Approved records</div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-4 space-y-1">
          <div className="text-xs text-slate-400">Rejected Payments</div>
          <div className="text-lg font-semibold text-rose-400 font-mono tabular-nums">
            {rejectedList.length}
          </div>
          <div className="text-[11px] text-slate-500">Excluded from totals</div>
        </div>
      </section>

      {/* Four Admin Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 1. USDT Raised Over Time */}
        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-white">USDT Raised Over Time</h3>
            <p className="text-xs text-slate-400">Cumulative verified USDT treasury inflows</p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={usdtOverTime}>
                <defs>
                  <linearGradient id="usdtGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="date" stroke="#64748B" fontSize={11} />
                <YAxis
                  stroke="#64748B"
                  fontSize={11}
                  tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1120',
                    border: '1px solid #1E293B',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(v) => [formatUsdt(Number(v ?? 0)), 'Cumulative USDT']}
                />
                <Area
                  type="monotone"
                  dataKey="cumulativeUsdt"
                  stroke="#10B981"
                  strokeWidth={2}
                  fill="url(#usdtGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Investment Distribution by Sale Stage */}
        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-white">Investment Distribution by Sale Stage</h3>
            <p className="text-xs text-slate-400">Verified USDT split across Angel, Private, and Public rounds</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-6 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stageAnalytics}
                    dataKey="usdt"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {stageAnalytics.map((entry) => (
                      <Cell key={entry.id} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B1120',
                      border: '1px solid #1E293B',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(v) => [formatUsdt(Number(v ?? 0)), 'Verified USDT']}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="sm:col-span-6 space-y-3 text-xs">
              {stageAnalytics.map((s) => (
                <div key={s.id} className="flex items-center justify-between pb-2.5 border-b border-slate-800/80 last:border-none">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: s.color }} />
                    <span className="text-slate-200 font-medium">{s.name}</span>
                  </div>
                  <span className="font-mono tabular-nums text-white">{formatUsdt(s.usdt, 0)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 3. Investor Growth */}
        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-white">Investor Growth</h3>
            <p className="text-xs text-slate-400">Cumulative registered investor onboarding</p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={investorGrowth}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="month" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1120',
                    border: '1px solid #1E293B',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="investorsCount" name="Registered Investors" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. SPX Allocation by Stage */}
        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-white">SPX Allocation by Stage</h3>
            <p className="text-xs text-slate-400">Approved SPX allocations across sale rounds (no tokens are distributed)</p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageAnalytics}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="name" stroke="#64748B" fontSize={11} />
                <YAxis
                  stroke="#64748B"
                  fontSize={11}
                  tickFormatter={(v) => `${(v / 1_000_000).toFixed(1)}M`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1120',
                    border: '1px solid #1E293B',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(v) => [formatSpx(Number(v ?? 0), 0), 'Verified SPX']}
                />
                <Bar dataKey="spx" name="Verified SPX">
                  {stageAnalytics.map((entry) => (
                    <Cell key={entry.id} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Recent Transactions Table */}
      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Recent ICO Transactions</h3>
            <p className="text-xs text-slate-400">Latest investor payment submissions awaiting manual review</p>
          </div>
          <Link to="/admin/investments" className="text-xs text-blue-400 hover:text-blue-300 font-medium">
            View All Investments
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-medium text-slate-400 bg-slate-900/40">
                <th className="py-3 px-4">Investment ID</th>
                <th className="py-3 px-4">Investor</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4">Tx Hash</th>
                <th className="py-3 px-4 text-right">Amount USDT</th>
                <th className="py-3 px-4 text-right">SPX Allocation</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {recentTransactions.map((row) => (
                <tr key={row.id} className="hover:bg-slate-800/35">
                  <td className="py-3 px-4 font-mono text-white whitespace-nowrap">{row.id}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-medium text-slate-200">{row.investorName}</div>
                    <div className="text-[11px] font-mono text-slate-400">{row.investorId}</div>
                  </td>
                  <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{row.saleStageName}</td>
                  <td className="py-3 px-4 font-mono text-blue-300 whitespace-nowrap">
                    {truncateAddress(row.txHash, 7, 5)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-white whitespace-nowrap">
                    {formatUsdt(row.usdtAmount)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-400 whitespace-nowrap">
                    {formatSpx(row.spxAllocation, 0)}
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
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Inspect</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <InvestmentDetailModal
        investment={selectedInvestment}
        onClose={() => setSelectedInvestment(null)}
        isAdminView
      />
    </div>
  );
}
