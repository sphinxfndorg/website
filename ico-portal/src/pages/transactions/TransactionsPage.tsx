import { Download, ExternalLink, Eye, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { StatusBadge } from '../../components/badges/StatusBadge';
import { CopyButton } from '../../components/common/CopyButton';
import { InvestmentDetailModal } from '../../components/modals/InvestmentDetailModal';
import { useSpxStore } from '../../store/useSpxStore';
import { InvestmentRecord } from '../../types/spx';
import { exportToCsv } from '../../utils/csvExport';
import {
  formatDateTime,
  formatUsdt,
  truncateAddress,
} from '../../utils/formatters';

export function TransactionsPage() {
  const session = useSpxStore((s) => s.session);
  const transactions = useSpxStore((s) => s.transactions);
  const investments = useSpxStore((s) => s.investments);
  const treasuryConfig = useSpxStore((s) => s.treasuryConfig);

  const [hashQuery, setHashQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [networkFilter, setNetworkFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedInvestment, setSelectedInvestment] = useState<InvestmentRecord | null>(null);

  const filteredTransactions = useMemo(() => {
    const q = hashQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (tx.investorId !== session.activeInvestorId) return false;
      if (statusFilter !== 'all' && tx.status !== statusFilter) return false;
      if (networkFilter !== 'all' && tx.network !== networkFilter) return false;
      if (
        q &&
        !tx.txHash.toLowerCase().includes(q) &&
        !tx.id.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (dateFrom) {
        const txTime = new Date(tx.timestamp).getTime();
        const fromTime = new Date(dateFrom).getTime();
        if (txTime < fromTime) return false;
      }
      if (dateTo) {
        const txTime = new Date(tx.timestamp).getTime();
        const toTime = new Date(`${dateTo}T23:59:59`).getTime();
        if (txTime > toTime) return false;
      }
      return true;
    });
  }, [transactions, session.activeInvestorId, hashQuery, statusFilter, networkFilter, dateFrom, dateTo]);

  const handleExport = () => {
    exportToCsv(
      `spx-transactions-${session.activeInvestorId}.csv`,
      [
        'Transaction ID',
        'Transaction Hash',
        'From Wallet',
        'To Wallet',
        'Network',
        'Amount USDT',
        'Sale Stage',
        'Status',
        'Timestamp',
      ],
      filteredTransactions.map((tx) => [
        tx.id,
        tx.txHash,
        tx.fromWallet,
        tx.toWallet,
        tx.network,
        tx.amountUsdt,
        tx.saleStageName,
        tx.status,
        tx.timestamp,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Transactions</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Investor-submitted USDT transfers awaiting or completing manual review.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 transition-colors self-start"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={hashQuery}
              onChange={(e) => setHashQuery(e.target.value)}
              placeholder="Search by transaction hash or ID..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="px-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
          >
            <option value="all">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Submitted">Submitted</option>
            <option value="Confirming">Confirming</option>
            <option value="Verified">Verified</option>
            <option value="Rejected">Rejected</option>
            <option value="Refunded">Refunded</option>
          </select>

          <select
            value={networkFilter}
            onChange={(e) => setNetworkFilter(e.target.value)}
            aria-label="Filter by network"
            className="px-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
          >
            <option value="all">All Networks</option>
            <option value="Ethereum (ERC-20)">Ethereum (ERC-20)</option>
            <option value="Arbitrum One">Arbitrum One</option>
            <option value="BNB Smart Chain (BEP-20)">BNB Smart Chain (BEP-20)</option>
            <option value="Polygon (POS)">Polygon (POS)</option>
            <option value="TRON (TRC-20)">TRON (TRC-20)</option>
          </select>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="From date"
              className="w-full px-2 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="To date"
              className="w-full px-2 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-medium text-slate-400 bg-slate-900/40">
                <th className="py-3 px-4">Transaction ID</th>
                <th className="py-3 px-4">Transaction Hash</th>
                <th className="py-3 px-4">From Wallet</th>
                <th className="py-3 px-4">To Wallet</th>
                <th className="py-3 px-4">Network</th>
                <th className="py-3 px-4 text-right">Amount USDT</th>
                <th className="py-3 px-4">Sale Stage</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    No transaction records match your filters.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => {
                  const explorerUrl = `${treasuryConfig.networks[tx.network]?.explorerBaseUrl ?? 'https://etherscan.io/tx/'}${tx.txHash}`;
                  const linkedInv = investments.find((i) => i.id === tx.investmentId) ?? null;

                  return (
                    <tr key={tx.id} className="hover:bg-slate-800/35 transition-colors">
                      <td className="py-3 px-4 font-mono font-medium text-white whitespace-nowrap">
                        {tx.id}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <code className="font-mono text-blue-300">
                            {truncateAddress(tx.txHash, 8, 6)}
                          </code>
                          <CopyButton value={tx.txHash} compact />
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                        {truncateAddress(tx.fromWallet, 6, 4)}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                        {tx.toWallet?.trim() ? truncateAddress(tx.toWallet, 6, 4) : 'Not yet available'}
                      </td>
                      <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{tx.network}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-white whitespace-nowrap">
                        {formatUsdt(tx.amountUsdt)}
                      </td>
                      <td className="py-3 px-4 text-slate-200 whitespace-nowrap">{tx.saleStageName}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusBadge status={tx.status} />
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                        {formatDateTime(tx.timestamp)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedInvestment(linkedInv)}
                            className="p-1.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200"
                            title="View transaction details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <a
                            href={explorerUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white"
                            title="Open transaction in block explorer"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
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
        investment={selectedInvestment}
        onClose={() => setSelectedInvestment(null)}
      />
    </div>
  );
}
