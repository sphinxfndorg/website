import { useState } from 'react';
import { useSpxStore } from '../../store/useSpxStore';

export function AdminSupportPage() {
  const tickets = useSpxStore((state) => state.supportTickets);
  const updateTicket = useSpxStore((state) => state.updateSupportTicket);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const changeStatus = async (ticketId: string, status: 'Open' | 'In Progress' | 'Closed') => {
    setBusyId(ticketId); setError('');
    const result = await updateTicket(ticketId, status);
    if (!result.ok) setError(result.error || 'Unable to update support ticket.');
    setBusyId('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white">Support Inbox</h2>
        <p className="mt-1 text-xs text-slate-400">Investor inquiries are stored in D1. Update a ticket status after handling it through your support channel.</p>
      </div>
      {error && <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</div>}
      <section className="overflow-hidden rounded-xl border border-slate-800/90 bg-[#0F172A]">
        {tickets.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">No support tickets have been submitted.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/40 text-slate-400"><tr className="border-b border-slate-800">
                <th className="px-4 py-3">Ticket / Investor</th><th className="px-4 py-3">Inquiry</th><th className="px-4 py-3">Message</th><th className="px-4 py-3">Submitted</th><th className="px-4 py-3">Status</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-800/70">
                {tickets.map((ticket) => (
                  <tr key={ticket.id} className="align-top">
                    <td className="px-4 py-3 whitespace-nowrap"><div className="font-mono text-white">{ticket.id}</div><div className="mt-1 text-slate-300">{ticket.investorName || ticket.investorId}</div><div className="text-slate-500">{ticket.investorEmail}</div></td>
                    <td className="px-4 py-3"><div className="font-medium text-white">{ticket.subject}</div><div className="mt-1 text-slate-400">{ticket.category}</div></td>
                    <td className="max-w-lg whitespace-pre-wrap break-words px-4 py-3 text-slate-300">{ticket.message}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-400">{new Date(ticket.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-3"><select aria-label={`Status for ${ticket.id}`} disabled={busyId === ticket.id} value={ticket.status} onChange={(event) => void changeStatus(ticket.id, event.target.value as 'Open' | 'In Progress' | 'Closed')} className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-white"><option>Open</option><option>In Progress</option><option>Closed</option></select></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
