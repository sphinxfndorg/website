import { ExternalLink, Mail } from 'lucide-react';
import { SPHINX_BRAND, SPHINX_LINKS } from '../config/brand';
import { PageMeta } from '../components/PageMeta';
import { FoundationCommunityVector } from '../components/FoundationCommunityVector';

export function FoundationPage() {
  return (
    <>
      <PageMeta
        title="Sphinx Foundation | Open Infrastructure & Governance"
        description="Learn about the Sphinx Foundation mission, open-source stewardship, research focus, governance principles, and transparency commitments."
      />

      <section className="py-16 lg:py-20 border-b border-[var(--border-subtle)] bg-protocol-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
            Sphinx Foundation
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] max-w-3xl">
            Building Open Infrastructure for a Sovereign Digital Future
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-3xl leading-relaxed">
            Sphinx Foundation stewards open-source protocol development, post-quantum cryptography
            research, and transparent ecosystem coordination under the MIT License.
          </p>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6">
              <FoundationCommunityVector className="h-72 sm:h-80" />
            </div>
            <div className="lg:col-span-6 space-y-4">
              <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
                Foundation Mission &amp; Stewardship
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                Founded in 2024 (Inventor &amp; Co-Founder: {SPHINX_BRAND.founder}), the Sphinx
                initiative maintains that cryptographic defense for human identity cannot be
                proprietary. Open code enables collective verification, independent security review,
                and broad institutional adoption without vendor lock-in.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <a
                  href={SPHINX_LINKS.foundation}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950"
                >
                  <span>foundation.sphinxfnd.org</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
                <a
                  href={`mailto:${SPHINX_LINKS.email}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)]"
                >
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  <span>{SPHINX_LINKS.email}</span>
                </a>
              </div>
            </div>
          </div>

          <div id="governance" className="grid grid-cols-1 md:grid-cols-2 gap-6 scroll-mt-24">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 space-y-3">
              <p className="font-mono text-xs text-[var(--accent-cyan)] uppercase tracking-wider">
                Governance &amp; Participation
              </p>
              <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                Open Proposal &amp; Maintainer Process
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Protocol specifications, consensus parameter adjustments, and improvement proposals
                are tracked publicly via GitHub repositories and issue discussions. Participation is
                open to researchers, node operators, and software contributors.
              </p>
            </div>

            <div id="transparency" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 space-y-3 scroll-mt-24">
              <p className="font-mono text-xs text-[var(--accent-cyan)] uppercase tracking-wider">
                Transparency
              </p>
              <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                Allocation &amp; Licensing Commitments
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                The Foundation allocation (300,000,000 SPX, 24.19% of Genesis Supply) is designated
                exclusively for ecosystem development, open-source research, and community
                stewardship—0% sold. Core codebases are released under the permissive MIT License.
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
