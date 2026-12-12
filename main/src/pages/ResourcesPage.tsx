import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, Search } from 'lucide-react';
import { RESOURCES, ResourceGroup } from '../data/resources';
import { PageMeta } from '../components/PageMeta';

export function ResourcesPage() {
  const [group, setGroup] = useState<'All' | ResourceGroup>('All');
  const [query, setQuery] = useState('');

  const filtered = RESOURCES.filter((item) => {
    const matchesGroup = group === 'All' || item.group === group;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.group.toLowerCase().includes(q);
    return matchesGroup && matchesQuery;
  });

  return (
    <>
      <PageMeta
        title="Technical Resources & Documentation | Sphinx Protocol"
        description="Access the Sphinx Protocol whitepaper, GitHub repository, developer documentation, SIPS proposals, node guides, and security policy."
      />

      <section className="py-16 lg:py-20 border-b border-[var(--border-subtle)] bg-protocol-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
            Resources Directory
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] max-w-3xl">
            Whitepaper, Documentation &amp; Repositories
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-3xl leading-relaxed">
            Centralized index of official Sphinx Protocol research publications, developer guides,
            network RPC references, and community security policies.
          </p>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] self-start">
              {(['All', 'Research', 'Developers', 'Network', 'Community'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroup(g)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    group === g
                      ? 'bg-[var(--accent-cyan)] text-slate-950 font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {g}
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
                placeholder="Filter resources..."
                aria-label="Filter resources"
                className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] pl-9 pr-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-secondary)]">
              No resources matched your filter criteria.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-5"
                >
                  <div>
                    <p className="font-mono text-xs text-[var(--text-muted)] mb-2">{item.group}</p>
                    <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-2">
                      {item.title}
                    </h2>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  {item.isExternal ? (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-cyan)] hover:underline"
                    >
                      <span>{item.linkText}</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <Link
                      to={item.href}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-cyan)] hover:underline"
                    >
                      <span>{item.linkText}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
