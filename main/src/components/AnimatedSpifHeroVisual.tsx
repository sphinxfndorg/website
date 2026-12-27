import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { useLanguage } from '../context/LanguageContext';
import { COMPONENT_UI_I18N } from '../data/extraPageI18n';

const SAMPLE_PAIRS = [
  {
    pubKey: '9e4c77bd1d3ecf6086d4b6e149951d8e9a4971ba1537c56b8ad9b8ee59840f9',
    spif: 'SPIF 3234 1823 9EFE 3B5C 04FC 34CD 4F8F 3A61 B84D C3E9 6B92 4A22 7E77 642F 26AC AE8A',
  },
  {
    pubKey: '4a7f91c20b8e5314d6f2a09c8e17b542f3d8a61c9e04b7285a31d9c6e8f04b12',
    spif: 'SPIF 8B2A 9F4C 2E71 5D8A 1C3E 7B92 0D5F 8A3B 4C9E 2F6D 1A7B 3C8E 5F2A 9D4C 7E1B 6A3F',
  },
  {
    pubKey: 'c310f8a9724e6b159d03c8f4a271e9b65d80a34c7f12e6b94a05d8c3f7e12a94',
    spif: 'SPIF C7F1 4A9B 3E8D 6C2F 5A1B 8E4C 9D2F 7B5A 1C8E 4F3D 6A9B 2C7E 8D1F 5A4C 3B6E 7F2A',
  },
];

export function AnimatedSpifHeroVisual() {
  const { language, t } = useLanguage();
  const prefersReducedMotion = useReducedMotion();
  const [sampleIndex, setSampleIndex] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setSampleIndex((prev) => (prev + 1) % SAMPLE_PAIRS.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion]);

  const current = SAMPLE_PAIRS[sampleIndex];

  return (
    <div className="relative w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-5 shadow-lg shadow-black/15">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-[var(--text-muted)]">
        <span className="font-mono font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          {t.hero.spifDemoLabel}
        </span>
        <div className="flex items-center gap-2">
          {SAMPLE_PAIRS.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setSampleIndex(i)}
              aria-label={`${COMPONENT_UI_I18N[language].sampleKeypairAria} ${i + 1}`}
              className={`px-3 py-1.5 font-mono text-xs sm:text-sm font-semibold rounded-md border transition-colors cursor-pointer ${
                sampleIndex === i
                  ? 'border-[var(--accent-cyan)] text-[var(--accent-cyan)] bg-[var(--bg-elevated)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              0{i + 1}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/92 p-5 sm:p-6">
        <div>
          <span className="block font-mono text-xs sm:text-sm font-medium text-[var(--text-muted)] mb-2">
            {t.hero.spifInputLabel}
          </span>
          <p className="font-mono text-sm sm:text-base text-[var(--text-secondary)] break-all leading-relaxed tracking-[0.02em]">
            {current.pubKey}
          </p>
        </div>
        <div className="border-t border-[var(--border-subtle)] pt-4">
          <span className="block font-mono text-xs sm:text-sm font-medium text-[var(--accent-cyan)] mb-2">
            {t.hero.spifOutputLabel}
          </span>
          <p className="font-mono text-base sm:text-lg lg:text-[1.15rem] font-semibold text-[var(--text-primary)] break-words leading-relaxed tracking-[0.04em]">
            {current.spif}
          </p>
        </div>
      </div>
    </div>
  );
}
