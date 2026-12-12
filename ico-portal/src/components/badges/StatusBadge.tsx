import {
  AlertCircle,
  CheckCircle2,
  Clock,
  PauseCircle,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { ReactNode } from 'react';

type BadgeTone = 'emerald' | 'amber' | 'blue' | 'violet' | 'rose' | 'slate';

const TONE_CLASSES: Record<BadgeTone, string> = {
  emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
  amber: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
  blue: 'bg-blue-500/10 text-blue-400 border-blue-500/25',
  violet: 'bg-violet-500/10 text-violet-400 border-violet-500/25',
  rose: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
  slate: 'bg-slate-800/80 text-slate-300 border-slate-700',
};

function getToneAndIcon(status: string): { tone: BadgeTone; icon: ReactNode } {
  switch (status) {
    case 'Verified':
    case 'Confirmed':
    case 'Active':
    case 'Live':
      return { tone: 'emerald', icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> };
    case 'Confirming':
    case 'Submitted':
      return { tone: 'blue', icon: <RefreshCw className="w-3.5 h-3.5 shrink-0" /> };
    case 'Pending':
    case 'Pending Verification':
    case 'Pending KYC':
    case 'Pre-Launch Locked':
    case 'Coming Soon':
    case 'Upcoming':
      return { tone: 'amber', icon: <Clock className="w-3.5 h-3.5 shrink-0" /> };
    case 'Paused':
      return { tone: 'violet', icon: <PauseCircle className="w-3.5 h-3.5 shrink-0" /> };
    case 'Rejected':
    case 'Cancelled':
    case 'Suspended':
      return { tone: 'rose', icon: <XCircle className="w-3.5 h-3.5 shrink-0" /> };
    case 'Refunded':
      return { tone: 'slate', icon: <AlertCircle className="w-3.5 h-3.5 shrink-0" /> };
    case 'Closed':
    case 'Completed':
    case 'Not Eligible':
      return { tone: 'slate', icon: <ShieldCheck className="w-3.5 h-3.5 shrink-0" /> };
    default:
      return { tone: 'slate', icon: <Clock className="w-3.5 h-3.5 shrink-0" /> };
  }
}

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const { tone, icon } = getToneAndIcon(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 ${TONE_CLASSES[tone]} ${className}`}
    >
      {icon}
      <span>{status}</span>
    </span>
  );
}
