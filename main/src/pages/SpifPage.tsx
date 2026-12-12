import { useState } from 'react';
import { KEY_CAPABILITIES } from '../data/protocol';
import { PageMeta } from '../components/PageMeta';
import { SpifFlowDiagram } from '../components/SpifFlowDiagram';

type AudienceTab = 'all' | 'individual' | 'business' | 'developer';

export function SpifPage() {
  const [audience, setAudience] = useState<AudienceTab>('all');

  const filteredCapabilities =
    audience === 'all'
      ? KEY_CAPABILITIES
      : KEY_CAPABILITIES.filter((cap) => cap.categories.includes(audience));

  return (
    <>
      <PageMeta
        title="SPIF & Universal Sovereign Identity | Sphinx Protocol"
        description="Learn how SPIF addresses bind digital assets, authorship, private messaging, and authentication to post-quantum cryptographic keys."
      />

      <section className="py-16 lg:py-20 border-b border-[var(--border-subtle)] bg-protocol-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
            Universal Sovereign Identity (USI)
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] max-w-3xl">
            Your Identity. Your Ownership. Your Sovereignty.
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-3xl leading-relaxed">
            SPIF (Sphinx Protocol Identity Fingerprint) extends cryptographic ownership beyond
            currency transfers—providing an unforgeable format for raw file signatures, encrypted
            storage, private messaging, and passwordless authentication.
          </p>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-20">
          <SpifFlowDiagram />

          <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] mb-2">
                  What You Can Do With a Self-Custodial Key
                </h2>
                <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
                  Filter documented capabilities across individual, business, and developer
                  workflows. Note that wallet, SDK, and on-chain registry tooling are in Phase 1/5
                  development.
                </p>
              </div>

              <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] self-start">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'individual', label: 'Individual' },
                    { id: 'business', label: 'Business' },
                    { id: 'developer', label: 'Developer' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAudience(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      audience === tab.id
                        ? 'bg-[var(--accent-cyan)] text-slate-950 font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredCapabilities.map((cap) => (
                <div
                  key={cap.num}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-mono text-[var(--text-muted)]">
                      <span>{cap.num}.</span>
                      <span>{cap.categories.join(' · ')}</span>
                    </div>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">{cap.title}</h3>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      {cap.summary}
                    </p>
                    <div className="space-y-2 pt-2 text-xs">
                      {cap.individualUse && (
                        <div className="rounded-md bg-[var(--bg-elevated)] p-3">
                          <span className="block font-mono text-[var(--accent-cyan)] mb-0.5">
                            Individual
                          </span>
                          <span className="text-[var(--text-secondary)]">{cap.individualUse}</span>
                        </div>
                      )}
                      {cap.businessUse && (
                        <div className="rounded-md bg-[var(--bg-elevated)] p-3">
                          <span className="block font-mono text-[var(--accent-violet)] mb-0.5">
                            Business
                          </span>
                          <span className="text-[var(--text-secondary)]">{cap.businessUse}</span>
                        </div>
                      )}
                      {cap.developerUse && (
                        <div className="rounded-md bg-[var(--bg-elevated)] p-3">
                          <span className="block font-mono text-emerald-500 mb-0.5">
                            Developer
                          </span>
                          <span className="text-[var(--text-secondary)]">{cap.developerUse}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <p className="font-mono text-xs text-[var(--text-muted)] pt-3 border-t border-[var(--border-subtle)]">
                    {cap.primitives.join(' · ')}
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
