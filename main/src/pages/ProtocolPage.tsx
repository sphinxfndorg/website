import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { SPHINX_LINKS } from '../config/brand';
import { PROBLEM_CARDS, SOLUTION_PILLARS } from '../data/protocol';
import { PageMeta } from '../components/PageMeta';
import { StatusLabel } from '../components/StatusLabel';
import { useLanguage } from '../context/LanguageContext';
import { PROBLEM_CARDS_I18N, SOLUTION_PILLARS_I18N } from '../data/i18nContent';
import { PROTOCOL_PAGE_I18N } from '../data/pagesTechI18n';

export function ProtocolPage() {
  const { language } = useLanguage();
  const copy = PROTOCOL_PAGE_I18N[language];

  return (
    <>
      <PageMeta title={copy.metaTitle} description={copy.metaDescription} />

      <section className="py-16 lg:py-20 border-b border-[var(--border-subtle)] bg-protocol-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
            {copy.eyebrow}
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] max-w-4xl">
            {copy.title}
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-3xl leading-relaxed">
            {copy.subtitle}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={SPHINX_LINKS.whitepaper}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90"
            >
              <span>{copy.readWhitepaper}</span>
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
            <Link
              to="/technology"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)]"
            >
              <span>{copy.inspectArchitecture}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 space-y-4">
              <p className="font-mono text-xs uppercase tracking-wider text-[var(--accent-cyan)]">
                {copy.visionLabel}
              </p>
              <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
                {copy.visionTitle}
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                {copy.visionBody}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 space-y-4">
              <p className="font-mono text-xs uppercase tracking-wider text-[var(--accent-gold)]">
                {copy.missionLabel}
              </p>
              <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
                {copy.missionTitle}
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                {copy.missionBody}
              </p>
            </div>
          </div>

          <div className="space-y-6">
            <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
              {copy.challengesHeading}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {PROBLEM_CARDS.map((card) => {
                const loc = PROBLEM_CARDS_I18N[language][card.id];
                return (
                  <div
                    key={card.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-3"
                  >
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                      {loc?.title || card.title}
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      {loc?.summary || card.summary}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      {loc?.technicalContext || card.technicalContext}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {SOLUTION_PILLARS.map((pillar) => {
              const loc = SOLUTION_PILLARS_I18N[language][pillar.id];
              return (
                <div
                  key={pillar.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-[var(--text-muted)]">
                      {copy.pillarPrefix} {pillar.index}
                    </span>
                    <StatusLabel status={pillar.status} />
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                    {loc?.title || pillar.title}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {loc?.description || pillar.description}
                  </p>
                  <p className="font-mono text-xs text-[var(--text-muted)] pt-2 border-t border-[var(--border-subtle)]">
                    {pillar.primitives}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
