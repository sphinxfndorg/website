import { Link } from 'react-router-dom';
import { Code2, ExternalLink, Terminal } from 'lucide-react';
import { SPHINX_LINKS } from '../config/brand';
import { PageMeta } from '../components/PageMeta';
import { StatusLabel } from '../components/StatusLabel';
import { useLanguage } from '../context/LanguageContext';
import { DEVELOPERS_PAGE_I18N } from '../data/pagesEcoI18n';

export function DevelopersPage() {
  const { language } = useLanguage();
  const copy = DEVELOPERS_PAGE_I18N[language];
  const statuses = ['Implemented', 'In Development', 'Planned'] as const;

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
          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={SPHINX_LINKS.githubRepo}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950"
            >
              <Code2 className="w-4 h-4" aria-hidden="true" />
              <span>sphinxfndorg/protocol</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <a
              href={SPHINX_LINKS.githubIssues}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)]"
            >
              <span>{copy.issuesBtn}</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {copy.cards.map((card, idx) => (
              <div
                key={card.title}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-3"
              >
                <StatusLabel status={statuses[idx]} />
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">{card.title}</h2>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{card.body}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Terminal className="w-4 h-4 text-[var(--accent-cyan)]" aria-hidden="true" />
              <span>{copy.adapterHeading}</span>
            </div>
            <p className="text-sm text-[var(--text-secondary)] max-w-3xl">{copy.adapterBody}</p>
            <pre className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 font-mono text-xs text-[var(--accent-cyan)] overflow-x-auto">
{`VITE_SPHINX_RPC_URL="https://your-sphinx-node-rpc.example.org"
VITE_SPHINX_EXPLORER_API_URL="https://your-explorer-api.example.org"`}
            </pre>
            <div className="pt-2">
              <Link to="/explorer" className="text-sm font-medium text-[var(--accent-cyan)] hover:underline">
                {copy.explorerLink}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
