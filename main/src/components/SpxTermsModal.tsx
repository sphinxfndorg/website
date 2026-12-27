import { AlertTriangle, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { SPX_PAGE_I18N } from '../data/pagesEcoI18n';

interface SpxTermsModalProps {
  open: boolean;
  contextTitle?: string;
  onClose: () => void;
}

export function SpxTermsModal({ open, contextTitle, onClose }: SpxTermsModalProps) {
  const { language } = useLanguage();
  const copy = SPX_PAGE_I18N[language];

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="spx-terms-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[var(--accent-gold)]" aria-hidden="true" />
            <h2 id="spx-terms-title" className="text-base font-semibold text-[var(--text-primary)]">
              {copy.modalTitlePrefix} {contextTitle || copy.modalContext}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.modalCloseLabel}
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-3 max-h-[68vh] overflow-y-auto">
          {copy.disclaimers.map((text, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-sm text-[var(--text-secondary)] leading-relaxed"
            >
              {text}
            </div>
          ))}
        </div>

        <div className="px-6 py-4 border-t border-[var(--border-subtle)] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 cursor-pointer"
          >
            {copy.modalAcknowledge}
          </button>
        </div>
      </div>
    </div>
  );
}
