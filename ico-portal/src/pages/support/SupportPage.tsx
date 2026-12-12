import { CheckCircle2, Mail, ShieldAlert } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useSpxStore } from '../../store/useSpxStore';

export function SupportPage() {
  const session = useSpxStore((s) => s.session);
  const treasuryConfig = useSpxStore((s) => s.treasuryConfig);
  const submitSupportTicket = useSpxStore((s) => s.submitSupportTicket);

  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('Payment Verification');
  const [message, setMessage] = useState('');
  const [ticketId, setTicketId] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    const result = await submitSupportTicket({ category, subject: subject.trim(), message: message.trim() });
    if (!result.ok) return;
    setTicketId(result.ticketId || null);
    setSubject('');
    setMessage('');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-semibold text-white">Investor Support</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Assistance for USDT submission review, account questions, and allocation records.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Mail className="w-4 h-4 text-blue-400" />
            <span>Treasury Desk Contact</span>
          </div>
          <p className="text-xs text-slate-400">
            For institutional allocations or transaction hash reconciliation inquiries:
          </p>
          <div className="text-xs font-mono text-blue-300">{treasuryConfig.supportEmail}</div>
        </div>

        <div className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            <span>Security Reminder</span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            SPX Blockchain administrators will never ask for your wallet seed phrase, private keys, or remote signing access.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 sm:p-6 space-y-4"
      >
        <div className="pb-3 border-b border-slate-800">
          <h3 className="text-sm font-semibold text-white">Submit Support Inquiry</h3>
          <p className="text-xs text-slate-400">Account Reference: {session.activeInvestorId}</p>
        </div>

        {ticketId && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Support ticket <strong className="font-mono">{ticketId}</strong> saved for the support team.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="sup-cat" className="block text-xs font-medium text-slate-300">
              Topic Category
            </label>
            <select
              id="sup-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-800 text-white"
            >
              <option>Payment Verification</option>
              <option>Token Allocation Inquiry</option>
              <option>Wallet Address Change</option>
              <option>Token Allocation Record</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sup-sub" className="block text-xs font-medium text-slate-300">
              Subject
            </label>
            <input
              id="sup-sub"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief summary of your inquiry"
              className="w-full px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-800 text-white"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="sup-msg" className="block text-xs font-medium text-slate-300">
            Message & Transaction Reference
          </label>
          <textarea
            id="sup-msg"
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Include your Investment ID or transaction hash if applicable..."
            className="w-full px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-800 text-white"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors"
          >
            Submit Support Ticket
          </button>
        </div>
      </form>
    </div>
  );
}
