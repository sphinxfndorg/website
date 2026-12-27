import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, Search } from 'lucide-react';
import { RESOURCES, ResourceGroup } from '../data/resources';
import { PageMeta } from '../components/PageMeta';
import { useLanguage } from '../context/LanguageContext';
import { RESOURCE_GROUP_I18N, RESOURCES_I18N } from '../data/i18nContent';
import { RESOURCES_PAGE_I18N } from '../data/pagesResLegalI18n';

export function ResourcesPage() {
  const { language, t } = useLanguage();
  const copy = RESOURCES_PAGE_I18N[language];
  const [group, setGroup] = useState<'All' | ResourceGroup>('All');
  const [query, setQuery] = useState('');

  const filtered = RESOURCES.filter((item) => {
    const loc = RESOURCES_I18N[language][item.id];
    const title = loc?.title || item.title;
    const desc = loc?.description || item.description;
    const groupLabel = RESOURCE_GROUP_I18N[language][item.group] || item.group;
    const matchesGroup = group === 'All' || item.group === group;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      title.toLowerCase().includes(q) ||
      desc.toLowerCase().includes(q) ||
      groupLabel.toLowerCase().includes(q);
    return matchesGroup && matchesQuery;
  });

  const groupTabs: Array<{ key: 'All' | ResourceGroup; label: string }> = [
    { key: 'All', label: t.home.filterAll },
    { key: 'Research', label: t.home.filterResearch },
    { key: 'Developers', label: t.home.filterDevelopers },
    { key: 'Network', label: t.home.filterNetwork },
    { key: 'Community', label: t.home.filterCommunity },
  ];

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
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] self-start">
              {groupTabs.map((g) => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setGroup(g.key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    group === g.key
                      ? 'bg-[var(--accent-cyan)] text-slate-950 font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search
                className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                aria-label={copy.searchAriaLabel}
                className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] pl-9 pr-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-secondary)]">
              {copy.emptyState}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {filtered.map((item) => {
                const loc = RESOURCES_I18N[language][item.id];
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-5"
                  >
                    <div>
                      <p className="font-mono text-xs text-[var(--text-muted)] mb-2">
                        {RESOURCE_GROUP_I18N[language][item.group] || item.group}
                      </p>
                      <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-2">
                        {loc?.title || item.title}
                      </h2>
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                        {loc?.description || item.description}
                      </p>
                    </div>

                    {item.isExternal ? (
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-cyan)] hover:underline"
                      >
                        <span>{loc?.linkText || item.linkText}</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    ) : (
                      <Link
                        to={item.href}
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-cyan)] hover:underline"
                      >
                        <span>{loc?.linkText || item.linkText}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    )}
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
