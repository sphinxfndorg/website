import { ExternalLink, Mail } from 'lucide-react';
import { SPHINX_LINKS } from '../config/brand';
import { PageMeta } from '../components/PageMeta';

const CHANNELS = [
  {
    name: 'GitHub',
    handle: 'github.com/sphinxfndorg/protocol',
    description: 'Inspect Go source code, submit pull requests, and review open engineering issues.',
    href: SPHINX_LINKS.githubRepo,
  },
  {
    name: 'Telegram',
    handle: 't.me/sphinxfndorg',
    description: 'Official community updates and ecosystem announcements.',
    href: SPHINX_LINKS.telegram,
  },
  {
    name: 'Twitter / X',
    handle: '@sphinxfnd',
    description: 'Official social channel for Sphinx Protocol milestones and briefings.',
    href: SPHINX_LINKS.twitter,
  },
];

export function CommunityPage() {
  return (
    <>
      <PageMeta
        title="Community & Participation | Sphinx Protocol"
        description="Join official Sphinx Protocol community channels on GitHub, Telegram, and X to contribute code or research."
      />

      <section className="py-16 lg:py-20 border-b border-[var(--border-subtle)] bg-protocol-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
            Community
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] max-w-3xl">
            Contribute to Open-Source Digital Sovereignty
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-3xl leading-relaxed">
            Connect through verified Sphinx Foundation channels to collaborate on cryptography
            research, Go engineering, documentation, and ecosystem tooling.
          </p>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {CHANNELS.map((c) => (
              <a
                key={c.name}
                href={c.href}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 hover:border-[var(--accent-cyan)] transition-colors flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{c.name}</h2>
                    <ExternalLink className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                  </div>
                  <p className="font-mono text-xs text-[var(--accent-cyan)] mb-3">{c.handle}</p>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {c.description}
                  </p>
                </div>
              </a>
            ))}
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                Direct Research &amp; Foundation Inquiries
              </h2>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Reach the core team directly via official Foundation email.
              </p>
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
