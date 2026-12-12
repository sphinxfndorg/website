import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSpxStore } from '../../store/useSpxStore';
import { formatDateTime } from '../../utils/formatters';

export function AdminAuditLogsPage() {
  const auditLogs = useSpxStore((s) => s.auditLogs);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (category !== 'all' && log.category !== category) return false;
      if (
        q &&
        !log.action.toLowerCase().includes(q) &&
        !log.details.toLowerCase().includes(q) &&
        !log.targetId.toLowerCase().includes(q) &&
        !log.actor.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [auditLogs, search, category]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white">Administrator Audit Logs</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Append-only record of administrator payment reviews, stage changes, investor changes, and configuration updates.
        </p>
      </div>

      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search action, target, or actor..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-white"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
          >
            <option value="all">All Categories</option>
            <option value="Payment">Payment</option>
            <option value="Stage">Stage</option>
            <option value="Investor">Investor</option>
            <option value="Mainnet">Mainnet</option>
            <option value="System">System</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-medium text-slate-400 bg-slate-900/40">
                <th className="py-3 px-4">Log ID</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Target</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-slate-800/35">
                  <td className="py-3 px-4 font-mono text-white whitespace-nowrap">{log.id}</td>
                  <td className="py-3 px-4 font-mono text-slate-400 whitespace-nowrap">
                    {formatDateTime(log.timestamp)}
                  </td>
                  <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{log.category}</td>
                  <td className="py-3 px-4 font-medium text-white whitespace-nowrap">
                    {log.action}
                  </td>
                  <td className="py-3 px-4 font-mono text-blue-300 whitespace-nowrap">
                    {log.targetId}
                  </td>
                  <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{log.actor}</td>
                  <td className="py-3 px-4 text-slate-400 min-w-[260px]">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
