import { ExternalLink } from 'lucide-react';
import { SPHINX_LINKS } from '../config/brand';
import { PageMeta } from '../components/PageMeta';
import { ArchitectureDiagram } from '../components/ArchitectureDiagram';
import { useLanguage } from '../context/LanguageContext';
import { TECHNOLOGY_PAGE_I18N } from '../data/pagesTechI18n';

export function TechnologyPage() {
  const { language } = useLanguage();
  const copy = TECHNOLOGY_PAGE_I18N[language];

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
          <div className="pt-2">
            <a
              href={SPHINX_LINKS.githubRepo}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90"
            >
              <span>{copy.inspectRepo}</span>
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16">
          <div>
            <h2 className="text-2xl font-semibold text-[var(--text-primary)] mb-3">
              {copy.stackHeading}
            </h2>
            <p className="text-sm text-[var(--text-secondary)] mb-8 max-w-2xl">
              {copy.stackSubtitle}
            </p>
            <ArchitectureDiagram />
          </div>

          <div className="space-y-6">
            <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
              {copy.primitivesHeading}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {copy.primitives.map((item) => (
                <div
                  key={item.name}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-4"
                >
                  <div>
                    <p className="font-mono text-xs text-[var(--accent-cyan)] mb-2">{item.tag}</p>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">
                      {item.name}
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                  <p className="font-mono text-xs text-[var(--text-muted)] pt-3 border-t border-[var(--border-subtle)]">
                    {item.status}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
