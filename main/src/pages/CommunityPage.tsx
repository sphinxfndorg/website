import { ExternalLink, Mail } from 'lucide-react';
import { SPHINX_LINKS } from '../config/brand';
import { PageMeta } from '../components/PageMeta';
import { useLanguage } from '../context/LanguageContext';
import { COMMUNITY_PAGE_I18N } from '../data/pagesResLegalI18n';

const CHANNEL_META = [
  { handle: 'github.com/sphinxfndorg/protocol', href: SPHINX_LINKS.githubRepo },
  { handle: 't.me/sphinxfndorg', href: SPHINX_LINKS.telegram },
  { handle: '@sphinxfnd', href: SPHINX_LINKS.twitter },
];

export function CommunityPage() {
  const { language } = useLanguage();
  const copy = COMMUNITY_PAGE_I18N[language];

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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {copy.channels.map((c, idx) => {
              const meta = CHANNEL_META[idx];
              return (
                <a
                  key={c.name}
                  href={meta.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 hover:border-[var(--accent-cyan)] transition-colors flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h2 className="text-xl font-semibold text-[var(--text-primary)]">{c.name}</h2>
                      <ExternalLink className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                    </div>
                    <p className="font-mono text-xs text-[var(--accent-cyan)] mb-3">{meta.handle}</p>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      {c.description}
                    </p>
                  </div>
                </a>
              );
            })}
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                {copy.inquiryHeading}
              </h2>
              <p className="text-sm text-[var(--text-secondary)] mt-1">{copy.inquirySubtitle}</p>
            </div>
            <a
              href={`mailto:${SPHINX_LINKS.email}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 shrink-0"
            >
              <Mail className="w-4 h-4" aria-hidden="true" />
              <span>{SPHINX_LINKS.email}</span>
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
