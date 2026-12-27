import { Link } from 'react-router-dom';
import { ROADMAP_MILESTONES } from '../data/roadmap';
import { PageMeta } from '../components/PageMeta';
import { StatusLabel } from '../components/StatusLabel';
import { useLanguage } from '../context/LanguageContext';
import { ROADMAP_I18N } from '../data/i18nContent';
import { ROADMAP_PAGE_I18N } from '../data/pagesEcoI18n';

export function RoadmapPage() {
  const { language } = useLanguage();
  const copy = ROADMAP_PAGE_I18N[language];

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
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
          {ROADMAP_MILESTONES.map((milestone) => {
            const loc = ROADMAP_I18N[language][milestone.id];
            return (
              <div
                key={milestone.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="font-mono text-xs text-[var(--accent-cyan)]">
                      {loc?.phase || milestone.phase}
                    </span>
                    <h2 className="text-2xl font-semibold text-[var(--text-primary)] mt-1">
                      {loc?.title || milestone.title}
                    </h2>
                  </div>
                  <StatusLabel status={milestone.status} />
                </div>

                <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                  {loc?.description || milestone.description}
                </p>

                <div className="border-t border-[var(--border-subtle)] pt-4">
                  <h3 className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)] mb-3">
                    {copy.deliverablesHeading}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm text-[var(--text-secondary)]">
                    {(loc?.deliverables || milestone.deliverables).map((d) => (
                      <div key={d} className="flex items-start gap-2">
                        <span className="text-[var(--accent-cyan)]" aria-hidden="true">·</span>
                        <span>{d}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-[var(--text-muted)]">
                    {loc?.releaseNotes || milestone.releaseNotes || copy.defaultNotes}
                  </span>
                  <Link
                    to={milestone.docLinkHref}
                    className="font-medium text-[var(--accent-cyan)] hover:underline"
                  >
                    {loc?.docLinkLabel || milestone.docLinkLabel}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
