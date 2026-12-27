import { useState } from 'react';
import { KEY_CAPABILITIES } from '../data/protocol';
import { PageMeta } from '../components/PageMeta';
import { SpifFlowDiagram } from '../components/SpifFlowDiagram';
import { useLanguage } from '../context/LanguageContext';
import { SPIF_PAGE_I18N } from '../data/pagesTechI18n';

type AudienceTab = 'all' | 'individual' | 'business' | 'developer';

export function SpifPage() {
  const { language } = useLanguage();
  const copy = SPIF_PAGE_I18N[language];
  const [audience, setAudience] = useState<AudienceTab>('all');

  const filteredCapabilities =
    audience === 'all'
      ? KEY_CAPABILITIES
      : KEY_CAPABILITIES.filter((cap) => cap.categories.includes(audience));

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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-20">
          <SpifFlowDiagram />

          <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] mb-2">
                  {copy.capabilitiesTitle}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
                  {copy.capabilitiesSubtitle}
                </p>
              </div>

              <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] self-start">
                {(['all', 'individual', 'business', 'developer'] as const).map((tabId) => (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => setAudience(tabId)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      audience === tabId
                        ? 'bg-[var(--accent-cyan)] text-slate-950 font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {copy.tabs[tabId]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredCapabilities.map((cap) => {
                const loc = copy.capabilities[cap.num];
                const indText = loc?.individualUse || cap.individualUse;
                const bizText = loc?.businessUse || cap.businessUse;
                const devText = loc?.developerUse || cap.developerUse;
                return (
                  <div
                    key={cap.num}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs font-mono text-[var(--text-muted)]">
                        <span>{cap.num}.</span>
                        <span>{cap.categories.map((c) => copy.roleLabels[c]).join(' · ')}</span>
                      </div>
                      <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                        {loc?.title || cap.title}
                      </h3>
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                        {loc?.summary || cap.summary}
                      </p>
                      <div className="space-y-2 pt-2 text-xs">
                        {indText && (
                          <div className="rounded-md bg-[var(--bg-elevated)] p-3">
                            <span className="block font-mono text-[var(--accent-cyan)] mb-0.5">
                              {copy.roleLabels.individual}
                            </span>
                            <span className="text-[var(--text-secondary)]">{indText}</span>
                          </div>
                        )}
                        {bizText && (
                          <div className="rounded-md bg-[var(--bg-elevated)] p-3">
                            <span className="block font-mono text-[var(--accent-violet)] mb-0.5">
                              {copy.roleLabels.business}
                            </span>
                            <span className="text-[var(--text-secondary)]">{bizText}</span>
                          </div>
                        )}
                        {devText && (
                          <div className="rounded-md bg-[var(--bg-elevated)] p-3">
                            <span className="block font-mono text-emerald-500 mb-0.5">
                              {copy.roleLabels.developer}
                            </span>
                            <span className="text-[var(--text-secondary)]">{devText}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <p className="font-mono text-xs text-[var(--text-muted)] pt-3 border-t border-[var(--border-subtle)]">
                      {cap.primitives.join(' · ')}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
