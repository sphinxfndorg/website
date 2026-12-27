import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { ECOSYSTEM_PRODUCTS, EcosystemStatus } from '../data/ecosystem';
import { PageMeta } from '../components/PageMeta';
import { StatusLabel } from '../components/StatusLabel';
import { useLanguage } from '../context/LanguageContext';
import { ECOSYSTEM_I18N, STATUS_LABELS } from '../data/i18nContent';
import { ECOSYSTEM_PAGE_I18N } from '../data/pagesEcoI18n';

export function EcosystemPage() {
  const { language } = useLanguage();
  const copy = ECOSYSTEM_PAGE_I18N[language];
  const [statusFilter, setStatusFilter] = useState<'All' | EcosystemStatus>('All');

  const items =
    statusFilter === 'All'
      ? ECOSYSTEM_PRODUCTS
      : ECOSYSTEM_PRODUCTS.filter((p) => p.status === statusFilter);

  const filterLabel = (s: 'All' | EcosystemStatus) =>
    s === 'All' ? copy.allFilter : STATUS_LABELS[language][s] || s;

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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {(['All', 'Available', 'In Development', 'Research', 'Planned'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  statusFilter === s
                    ? 'bg-[var(--accent-cyan)] text-slate-950 font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {filterLabel(s)}
              </button>
            ))}
          </div>

          {items.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-secondary)]">
              {copy.emptyFilter.replace('{filter}', filterLabel(statusFilter))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {items.map((product) => {
                const loc = ECOSYSTEM_I18N[language][product.id];
                return (
                  <div
                    key={product.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <span className="font-mono text-xs text-[var(--text-muted)]">
                          {loc?.category || product.category}
                        </span>
                        <StatusLabel status={product.status} />
                      </div>
                      <h2 className="text-xl font-semibold text-[var(--text-primary)] mb-2">
                        {product.name}
                      </h2>
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-4">
                        {loc?.description || product.description}
                      </p>
                      <ul className="space-y-1.5 text-xs text-[var(--text-muted)]">
                        {(loc?.capabilities || product.capabilities).map((cap) => (
                          <li key={cap} className="flex items-start gap-2">
                            <span className="text-[var(--accent-cyan)]" aria-hidden="true">·</span>
                            <span>{cap}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                      <span className="font-mono text-[var(--text-muted)]">
                        {loc?.phase || product.phase}
                      </span>
                      {product.linkHref &&
                        (product.isExternal ? (
                          <a
                            href={product.linkHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-[var(--accent-cyan)] hover:underline"
                          >
                            {loc?.linkLabel || product.linkLabel}
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        ) : (
                          <Link
                            to={product.linkHref}
                            className="font-medium text-[var(--accent-cyan)] hover:underline"
                          >
                            {loc?.linkLabel || product.linkLabel}
                          </Link>
                        ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
