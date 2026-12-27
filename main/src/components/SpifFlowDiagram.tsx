import { useState } from 'react';
import { ArrowRight, CheckCircle2, ShieldAlert } from 'lucide-react';
import { SPIF_FLOW_STEPS } from '../data/protocol';
import { validateSpifAddress } from '../services/blockchainAdapter';
import { useLanguage } from '../context/LanguageContext';
import { SPIF_FLOW_I18N } from '../data/i18nContent';

const SAMPLE_VALID_SPIF =
  'SPIF 3234 1823 9EFE 3B5C 04FC 34CD 4F8F 3A61 B84D C3E9 6B92 4A22 7E77 642F 26AC AE8A';

export function SpifFlowDiagram() {
  const { language } = useLanguage();
  const copy = SPIF_FLOW_I18N[language];
  const [addressInput, setAddressInput] = useState(SAMPLE_VALID_SPIF);
  const validation = validateSpifAddress(addressInput);

  return (
    <div className="space-y-8">
      {/* 4-Step Verification Flow */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {SPIF_FLOW_STEPS.map((item, idx) => {
          const localized = copy.steps[idx] || item;
          return (
            <div
              key={item.step}
              className="relative rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-xs text-[var(--accent-cyan)]">{item.step}</span>
                {idx < SPIF_FLOW_STEPS.length - 1 && (
                  <ArrowRight
                    className="hidden lg:block w-4 h-4 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                )}
              </div>
              <h3 className="text-base font-semibold text-[var(--text-primary)] mb-1">
                {localized.title}
              </h3>
              <p className="font-mono text-xs text-[var(--text-muted)] mb-3">{localized.subtitle}</p>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {localized.detail}
              </p>
            </div>
          );
        })}
      </div>

      {/* Client-side Format Validator */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div>
            <label
              htmlFor="spif-format-input"
              className="block text-sm font-semibold text-[var(--text-primary)] mb-1"
            >
              {copy.checkerTitle}
            </label>
            <p className="text-xs text-[var(--text-muted)]">{copy.checkerDesc}</p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            {validation.valid ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
                <span className="text-emerald-600 dark:text-emerald-400">{copy.validLabel}</span>
              </>
            ) : (
              <>
                <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" aria-hidden="true" />
                <span className="text-rose-600 dark:text-rose-400">
                  {copy.invalidPrefix}: {validation.reason}
                </span>
              </>
            )}
          </div>
        </div>

        <textarea
          id="spif-format-input"
          rows={2}
          value={addressInput}
          onChange={(e) => setAddressInput(e.target.value)}
          spellCheck={false}
          className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 font-mono text-xs sm:text-sm text-[var(--text-primary)] focus:border-[var(--accent-cyan)] focus:outline-none"
        />
      </div>
    </div>
  );
}
