import { useState } from 'react';
import { ExternalLink, Search, ShieldCheck } from 'lucide-react';
import { SPHINX_LINKS } from '../config/brand';
import {
  ExplorerLookupResult,
  lookupExplorerQuery,
} from '../services/blockchainAdapter';
import { PageMeta } from '../components/PageMeta';

const SAMPLE_QUERIES = [
  {
    label: 'Sample SPIF Address',
    value:
      'SPIF 3234 1823 9EFE 3B5C 04FC 34CD 4F8F 3A61 B84D C3E9 6B92 4A22 7E77 642F 26AC AE8A',
  },
  {
    label: 'Genesis Block Height',
    value: '0',
  },
];

export function ExplorerPage() {
  const [query, setQuery] = useState('');
  const [customApi, setCustomApi] = useState('');
  const [result, setResult] = useState<ExplorerLookupResult | null>(null);
  const [loading, setLoading] = useState(false);

  const runSearch = async (targetQuery: string) => {
    if (!targetQuery.trim()) return;
    setLoading(true);
    const res = await lookupExplorerQuery(targetQuery, customApi);
    setResult(res);
    setLoading(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(query);
  };

  return (
    <>
      <PageMeta
        title="Blockchain Explorer Integration | Sphinx Chain"
        description="Search SPIF addresses, blocks, and transaction hashes via the Sphinx Go RPC and Explorer API integration interface."
      />

      <section className="py-16 lg:py-20 border-b border-[var(--border-subtle)] bg-protocol-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-4 max-w-3xl">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
              Explorer Integration
            </p>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)]">
              Sphinx Blockchain Explorer
            </h1>
            <p className="text-base text-[var(--text-secondary)] leading-relaxed">
              Query blocks, transaction hashes, or SPIF identities against a configured Explorer API
              or open the external Sphinx Explorer at{' '}
              <span className="font-mono text-[var(--text-primary)]">blocks.sphinxfnd.org</span>.
            </p>
          </div>

          <a
            href={SPHINX_LINKS.explorer}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 shrink-0 self-start"
          >
            <span>Open blocks.sphinxfnd.org</span>
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-5">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="explorer-query-input"
                  className="block text-sm font-medium text-[var(--text-primary)] mb-2"
                >
                  Search SPIF Address, Block Height, or Transaction Hash
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search
                      className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      id="explorer-query-input"
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="SPIF ... / Block # / 64-character hex hash"
                      className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] pl-10 pr-4 py-2.5 font-mono text-xs sm:text-sm text-[var(--text-primary)]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 cursor-pointer disabled:opacity-50"
                  >
                    {loading ? 'Querying...' : 'Search'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                <span>Try format examples:</span>
                {SAMPLE_QUERIES.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => {
                      setQuery(s.value);
                      void runSearch(s.value);
                    }}
                    className="px-2.5 py-1 rounded border border-[var(--border-subtle)] hover:border-[var(--accent-cyan)] text-[var(--text-secondary)] cursor-pointer"
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)]">
                <label
                  htmlFor="custom-explorer-api"
                  className="block font-mono text-xs text-[var(--text-muted)] mb-1.5"
                >
                  Optional Explorer API / Go RPC URL (overrides environment default)
                </label>
                <input
                  id="custom-explorer-api"
                  type="url"
                  value={customApi}
                  onChange={(e) => setCustomApi(e.target.value)}
                  placeholder="https://blocks.sphinxfnd.org/api (if enabled)"
                  className="w-full max-w-md rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </div>
            </form>

            {result && (
              <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-[var(--accent-cyan)]">
                    Detected Type: {result.queryType} · Format:{' '}
                    {result.isValidFormat ? 'Valid' : 'Invalid'}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {result.connected ? 'Live Endpoint' : 'Development Placeholder'}
                  </span>
                </div>
                {result.normalizedQuery && (
                  <p className="font-mono text-xs text-[var(--text-primary)] break-all">
                    Normalized: {result.normalizedQuery}
                  </p>
                )}
                <p className="text-sm text-[var(--text-secondary)]">{result.message}</p>
                {result.rawPayload && (
                  <pre className="p-3 rounded bg-black/40 text-xs font-mono overflow-x-auto text-[var(--text-primary)]">
                    {JSON.stringify(result.rawPayload, null, 2)}
                  </pre>
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[var(--accent-cyan)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm text-[var(--text-secondary)] leading-relaxed">
              <strong className="text-[var(--text-primary)]">Data Integrity Policy:</strong>{' '}
              This explorer view never generates mock block heights, synthetic transactions, or
              placeholder balances. Live ledger records appear exclusively when connected to a real
              Sphinx Go RPC or Explorer API endpoint, or on{' '}
              <a
                href={SPHINX_LINKS.explorer}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--accent-cyan)] underline"
              >
                blocks.sphinxfnd.org
              </a>
              .
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
