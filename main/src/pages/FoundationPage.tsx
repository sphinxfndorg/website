import { ExternalLink, Mail } from 'lucide-react';
import { SPHINX_BRAND, SPHINX_LINKS } from '../config/brand';
import { PageMeta } from '../components/PageMeta';
import { FoundationCommunityVector } from '../components/FoundationCommunityVector';
import { LiveTreasuryDiagram } from '../components/LiveTreasuryDiagram';
import { useLanguage } from '../context/LanguageContext';
import { FOUNDATION_PAGE_I18N } from '../data/pagesResLegalI18n';
import { FOUNDATION_PREVIEW_BTN_I18N } from '../data/extraPageI18n';

export function FoundationPage() {
  const { language } = useLanguage();
  const copy = FOUNDATION_PAGE_I18N[language];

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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16">
          <LiveTreasuryDiagram />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6">
              <FoundationCommunityVector className="h-72 sm:h-80" />
            </div>
            <div className="lg:col-span-6 space-y-4">
              <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
                {copy.missionHeading}
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                {copy.missionBodyPrefix} {SPHINX_BRAND.founder}
                {copy.missionBodySuffix}
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <a
                  href="/fnd/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity"
                >
                  <span>{FOUNDATION_PREVIEW_BTN_I18N[language]}</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
                <a
                  href={SPHINX_LINKS.foundation}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors"
                >
                  <span>foundation.sphinxfnd.org</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
                <a
                  href={`mailto:${SPHINX_LINKS.email}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)]"
                >
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  <span>{SPHINX_LINKS.email}</span>
                </a>
              </div>
            </div>
          </div>

          <div id="governance" className="grid grid-cols-1 md:grid-cols-2 gap-6 scroll-mt-24">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 space-y-3">
              <p className="font-mono text-xs text-[var(--accent-cyan)] uppercase tracking-wider">
                {copy.govEyebrow}
              </p>
              <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                {copy.govTitle}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {copy.govBody}
              </p>
            </div>

            <div
              id="transparency"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 space-y-3 scroll-mt-24"
            >
              <p className="font-mono text-xs text-[var(--accent-cyan)] uppercase tracking-wider">
                {copy.transEyebrow}
              </p>
              <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                {copy.transTitle}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {copy.transBody}
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
