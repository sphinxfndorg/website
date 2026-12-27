import { CheckCircle2, Clock, Compass, FlaskConical } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { STATUS_LABELS } from '../data/i18nContent';

export type StatusValue =
  | 'Completed'
  | 'Implemented'
  | 'Available'
  | 'In Progress'
  | 'In Development'
  | 'Under Development'
  | 'Planned'
  | 'Research';

export function StatusLabel({ status }: { status: StatusValue }) {
  const { language } = useLanguage();
  const label = STATUS_LABELS[language][status] || status;

  switch (status) {
    case 'Completed':
    case 'Implemented':
    case 'Available':
      return (
        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case 'In Progress':
    case 'In Development':
    case 'Under Development':
      return (
        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-cyan-700 dark:text-cyan-400 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case 'Research':
      return (
        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-violet-700 dark:text-violet-400 whitespace-nowrap">
          <FlaskConical className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    case 'Planned':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[var(--text-muted)] whitespace-nowrap">
          <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
  }
}
