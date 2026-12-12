import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { SPHINX_LINKS } from '../config/brand';
import { PROBLEM_CARDS, SOLUTION_PILLARS } from '../data/protocol';
import { PageMeta } from '../components/PageMeta';
import { StatusLabel } from '../components/StatusLabel';

export function ProtocolPage() {
  return (
    <>
      <PageMeta
        title="Protocol Vision & Design Principles | Sphinx Protocol"
        description="Explore the vision, design principles, and cryptographic foundations of Sphinx Protocol for post-quantum digital sovereignty."
      />

      <section className="py-16 lg:py-20 border-b border-[var(--border-subtle)] bg-protocol-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
            Protocol Overview
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] max-w-4xl">
            Privacy Mathematically Enforced. Ownership Cryptographically Proven.
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-3xl leading-relaxed">
            Sphinx Protocol is an open-source Go blockchain infrastructure designed to protect
            identity, digital authorship, and financial sovereignty in a landscape shaped by
            generative AI and emerging quantum computing capabilities.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={SPHINX_LINKS.whitepaper}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90"
            >
              <span>Read Whitepaper</span>
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
            <Link
              to="/technology"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)]"
            >
              <span>Inspect Architecture</span>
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
                Vision
              </p>
              <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
                An Open Internet Where Every Digital Asset Carries Verifiable Proof
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                Whether an asset is currency, photography, video, legal documentation, or an
                identity claim, it should carry a cryptographic fingerprint that cannot be forged or
                replicated—proving authorship and ownership without relying on centralized platforms.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 space-y-4">
              <p className="font-mono text-xs uppercase tracking-wider text-[var(--accent-gold)]">
                Mission
              </p>
              <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
                Post-Quantum Defense Built in the Open
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                A face can be synthesized, a voice cloned, and a visual signature imitated. Yet a
                valid post-quantum signature anchored to a self-custodial key cannot be fabricated
                without access to the private key. Defense of human digital identity must remain
                open-source under the MIT License.
              </p>
            </div>
          </div>

          <div className="space-y-6">
            <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
              Core Challenges &amp; Protocol Pillars
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {PROBLEM_CARDS.map((card) => (
                <div
                  key={card.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-3"
                >
                  <h3 className="text-lg font-semibold text-[var(--text-primary)]">{card.title}</h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {card.summary}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {card.technicalContext}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {SOLUTION_PILLARS.map((pillar) => (
              <div
                key={pillar.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[var(--text-muted)]">
                    Pillar {pillar.index}
                  </span>
                  <StatusLabel status={pillar.status} />
                </div>
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                  {pillar.title}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {pillar.description}
                </p>
                <p className="font-mono text-xs text-[var(--text-muted)] pt-2 border-t border-[var(--border-subtle)]">
                  {pillar.primitives}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
