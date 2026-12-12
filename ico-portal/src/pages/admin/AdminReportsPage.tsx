import { Download, FileSpreadsheet } from 'lucide-react';
import { addDecimals } from '../../services/calculation/tokenMath';
import { useSpxStore } from '../../store/useSpxStore';
import { exportToCsv } from '../../utils/csvExport';
import { formatSpx, formatTokenPrice, formatUsdt } from '../../utils/formatters';

export function AdminReportsPage() {
  const investors = useSpxStore((s) => s.investors);
  const stages = useSpxStore((s) => s.stages);
  const investments = useSpxStore((s) => s.investments);
  const transactions = useSpxStore((s) => s.transactions);
  const auditLogs = useSpxStore((s) => s.auditLogs);

  const exportInvestors = () => {
    exportToCsv(
      'spx-report-investors.csv',
      ['Investor ID', 'Name', 'Email', 'Wallet', 'Country', 'Type', 'Status', 'Registered'],
      investors.map((i) => [
        i.id,
        i.name,
        i.email,
        i.walletAddress,
        i.country,
        i.investorType,
        i.accountStatus,
        i.registrationDate,
      ])
    );
  };

  const exportVerifiedInvestments = () => {
    const verified = investments.filter((i) => i.paymentStatus === 'Verified');
    exportToCsv(
      'spx-report-verified-investments.csv',
      ['Investment ID', 'Investor ID', 'Stage', 'Price', 'USDT', 'SPX', 'Network', 'Tx Hash', 'Date'],
      verified.map((r) => [
        r.id,
        r.investorId,
        r.saleStageName,
        r.tokenPriceSnapshot,
        r.usdtAmount,
        r.spxAllocation,
        r.network,
        r.txHash,
        r.investmentDate,
      ])
    );
  };

  const exportAllTransactions = () => {
    exportToCsv(
      'spx-report-transactions.csv',
      ['Tx ID', 'Investment ID', 'Investor ID', 'Hash', 'Network', 'Amount USDT', 'Status', 'Timestamp'],
      transactions.map((t) => [
        t.id,
        t.investmentId,
        t.investorId,
        t.txHash,
        t.network,
        t.amountUsdt,
        t.status,
        t.timestamp,
      ])
    );
  };

  const exportAuditTrail = () => {
    exportToCsv(
      'spx-report-audit-logs.csv',
      ['Log ID', 'Timestamp', 'Actor', 'Category', 'Action', 'Target', 'Details'],
      auditLogs.map((a) => [a.id, a.timestamp, a.actor, a.category, a.action, a.targetId, a.details])
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white">Financial Reports & Exports</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Generate CSV exports and stage reconciliation summaries from the portal database.
        </p>
      </div>

      {/* Downloadable CSV Report Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            title: 'Verified Investments',
            desc: `${investments.filter((i) => i.paymentStatus === 'Verified').length} confirmed records`,
            onClick: exportVerifiedInvestments,
          },
          {
            title: 'Payment Transactions',
            desc: `${transactions.length} investor-submitted payment records`,
            onClick: exportAllTransactions,
          },
          {
            title: 'Investor Roster',
            desc: `${investors.length} registered accounts`,
            onClick: exportInvestors,
          },
          {
            title: 'Admin Audit Logs',
            desc: `${auditLogs.length} recorded actions`,
            onClick: exportAuditTrail,
          },
        ].map((card) => (
          <div
            key={card.title}
            className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <FileSpreadsheet className="w-4 h-4 text-violet-400" />
                <span>{card.title}</span>
              </div>
              <p className="text-xs text-slate-400">{card.desc}</p>
            </div>
            <button
              type="button"
              onClick={card.onClick}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        ))}
      </section>

      {/* Stage Reconciliation Summary */}
      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
        <div className="p-5 border-b border-slate-800">
          <h3 className="text-sm font-semibold text-white">Stage Reconciliation Summary</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-medium text-slate-400 bg-slate-900/40">
                <th className="py-3 px-4">Sale Stage</th>
                <th className="py-3 px-4 text-right">Current Price</th>
                <th className="py-3 px-4 text-right">Verified Count</th>
                <th className="py-3 px-4 text-right">Verified USDT</th>
                <th className="py-3 px-4 text-right">Verified SPX</th>
                <th className="py-3 px-4 text-right">Pending USDT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {stages.map((stage) => {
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
                return (
                  <tr key={stage.id} className="hover:bg-slate-800/35">
                    <td className="py-3 px-4 font-medium text-white">{stage.name}</td>
                    <td className="py-3 px-4 text-right font-mono text-slate-300">
                      {formatTokenPrice(stage.tokenPrice)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-300">
                      {verified.length}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-400">
                      {formatUsdt(addDecimals(verified.map((i) => i.usdtAmount)))}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-400">
                      {formatSpx(addDecimals(verified.map((i) => i.spxAllocation)), 0)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-400">
                      {formatUsdt(addDecimals(pending.map((i) => i.usdtAmount)))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
