import { Mail, ShieldAlert, ShieldCheck } from 'lucide-react';
import { SPHINX_LINKS } from '../config/brand';
import { PageMeta } from '../components/PageMeta';
import { useLanguage } from '../context/LanguageContext';
import { SECURITY_PAGE_I18N } from '../data/pagesTechI18n';

export function SecurityPage() {
  const { language } = useLanguage();
  const copy = SECURITY_PAGE_I18N[language];

  return (
    <>
      <PageMeta title={copy.metaTitle} description={copy.metaDescription} />

      <section className="py-16 lg:py-20 border-b border-[var(--border-subtle)] bg-protocol-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
            {copy.eyebrow}
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] max-w-3xl">
            {copy.title}
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-3xl leading-relaxed">
            {copy.subtitle}
          </p>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2.5 text-[var(--accent-cyan)]">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                {copy.assumptionsTitle}
              </h2>
            </div>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              {copy.assumptionsBody}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2.5 text-[var(--accent-gold)]">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                {copy.auditTitle}
              </h2>
            </div>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              {copy.auditBody}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
            <h2 className="text-xl font-semibold text-[var(--text-primary)]">
              {copy.reportTitle}
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              {copy.reportBody}
            </p>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              <li>
                1. {copy.reportSteps[0]}{' '}
                <a href={`mailto:${SPHINX_LINKS.email}`} className="text-[var(--accent-cyan)] underline">
                  {SPHINX_LINKS.email}
                </a>
                .
              </li>
              <li>2. {copy.reportSteps[1]}</li>
              <li>3. {copy.reportSteps[2]}</li>
            </ul>
            <div className="pt-2">
              <a
                href={`mailto:${SPHINX_LINKS.email}?subject=Security%20Disclosure`}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950"
              >
                <Mail className="w-4 h-4" aria-hidden="true" />
                <span>{copy.contactBtn}</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
