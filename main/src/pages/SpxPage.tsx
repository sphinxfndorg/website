import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { SPHINX_LINKS } from '../config/brand';
import {
  GENESIS_ALLOCATIONS,
  PLANNED_FUNDING_ROUNDS,
  SPX_TOKENOMICS,
} from '../data/tokenomics';
import { PageMeta } from '../components/PageMeta';
import { SpxTermsModal } from '../components/SpxTermsModal';

export function SpxPage() {
  const [termsOpen, setTermsOpen] = useState(false);

  return (
    <>
      <PageMeta
        title="SPX Coin Tokenomics & Utility | Sphinx Protocol"
        description="Authoritative SPX coin specifications: 5,000,000,000 maximum supply, 1,240,000,000 genesis allocation, vesting schedules, and network utility."
      />

      <section className="py-16 lg:py-20 border-b border-[var(--border-subtle)] bg-protocol-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
            Native Protocol Asset
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] max-w-3xl">
            SPX Tokenomics &amp; Utility Specification
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-3xl leading-relaxed">
            SPX is the planned native utility coin of Sphinx Chain. No public token sale is
            currently active, and native SPX coins are distributed only after Mainnet Genesis.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={SPHINX_LINKS.portal}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity"
            >
              <span>Join Whitelist</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => setTermsOpen(true)}
              className="px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] cursor-pointer"
            >
              Read Full SPX Terms &amp; Disclosures
            </button>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16">
          {/* Core Parameters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <p className="font-mono text-xs text-[var(--text-muted)] mb-1">Maximum Supply</p>
              <p className="font-mono text-xl font-bold text-[var(--text-primary)] tabular-nums">
                {SPX_TOKENOMICS.maxSupplyFormatted}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <p className="font-mono text-xs text-[var(--text-muted)] mb-1">Genesis Supply</p>
              <p className="font-mono text-xl font-bold text-[var(--accent-cyan)] tabular-nums">
                {SPX_TOKENOMICS.genesisSupplyFormatted}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                {SPX_TOKENOMICS.genesisPercentOfMax} of Max Supply
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <p className="font-mono text-xs text-[var(--text-muted)] mb-1">Post-Genesis Mining</p>
              <p className="font-mono text-xl font-bold text-[var(--text-primary)] tabular-nums">
                {SPX_TOKENOMICS.postGenesisMiningFormatted}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                {SPX_TOKENOMICS.postGenesisPercentOfMax} over 10+ years
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <p className="font-mono text-xs text-[var(--text-muted)] mb-1">Base Unit</p>
              <p className="font-mono text-base font-semibold text-[var(--text-primary)]">
                {SPX_TOKENOMICS.baseConversion}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">{SPX_TOKENOMICS.denominations}</p>
            </div>
          </div>

          {/* Complete Genesis Supply Table */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="px-6 py-5 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                  Complete Genesis Supply Allocation
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Authoritative breakdown of all 1,240,000,000 SPX mined at Mainnet Genesis.
                </p>
              </div>
              <span className="font-mono text-xs text-[var(--accent-cyan)] tabular-nums">
                Total: 1,240,000,000 SPX (100% Genesis)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] font-mono text-xs text-[var(--text-muted)]">
                    <th className="py-3.5 px-5 font-medium">Category</th>
                    <th className="py-3.5 px-5 font-medium text-right">SPX Amount</th>
                    <th className="py-3.5 px-5 font-medium text-right">% Genesis</th>
                    <th className="py-3.5 px-5 font-medium text-right">% Max</th>
                    <th className="py-3.5 px-5 font-medium">Allocation Status</th>
                    <th className="py-3.5 px-5 font-medium">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {GENESIS_ALLOCATIONS.map((row) => (
                    <tr key={row.category} className="hover:bg-[var(--bg-elevated)]/40">
                      <td className="py-3.5 px-5 font-medium text-[var(--text-primary)] whitespace-nowrap">
                        {row.category}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                        {row.spxFormatted}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-[var(--accent-cyan)]">
                        {row.percentOfGenesis}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                        {row.percentOfMax}
                      </td>
                      <td className="py-3.5 px-5 text-xs text-[var(--text-secondary)]">
                        {row.allocationStatus}
                      </td>
                      <td className="py-3.5 px-5 text-xs text-[var(--text-muted)]">
                        {row.notes}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 text-xs text-[var(--text-secondary)]">
              {SPX_TOKENOMICS.postGenesisEmissionSummary}
            </div>
          </div>

          {/* Planned Funding Rounds */}
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-semibold text-[var(--text-primary)] mb-2">
                Planned Pre-Mainnet Allocation Rounds
              </h2>
              <p className="text-sm text-[var(--text-secondary)] max-w-3xl">
                Documented funding rounds aligned with protocol milestones. No public token sale is
                active today; inquiries for institutional or early rounds are handled solely via{' '}
                <a href="mailto:hi@sphinxfnd.org" className="text-[var(--accent-cyan)] underline">
                  hi@sphinxfnd.org
                </a>
                .
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {PLANNED_FUNDING_ROUNDS.map((round) => (
                <div
                  key={round.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4"
                >
                  <div>
                    <p className="font-mono text-xs text-[var(--accent-gold)] mb-1">
                      {round.status}
                    </p>
                    <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                      {round.name}
                    </h3>
                  </div>

                  <dl className="space-y-2.5 text-xs border-t border-[var(--border-subtle)] pt-4">
                    <div>
                      <dt className="font-mono text-[var(--text-muted)]">Allocation</dt>
                      <dd className="text-[var(--text-primary)] font-medium mt-0.5">
                        {round.allocationSpx}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[var(--text-muted)]">Price / Reference</dt>
                      <dd className="text-[var(--text-secondary)] mt-0.5">{round.pricePerSpx}</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[var(--text-muted)]">Minimum</dt>
                      <dd className="text-[var(--text-secondary)] mt-0.5">
                        {round.minimumParticipation}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[var(--text-muted)]">Vesting Schedule</dt>
                      <dd className="text-[var(--text-secondary)] mt-0.5">{round.vestingTerms}</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[var(--text-muted)]">Source Breakdown</dt>
                      <dd className="text-[var(--text-muted)] mt-0.5">{round.sourceBreakdown}</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[var(--text-muted)]">Use of Funds</dt>
                      <dd className="text-[var(--text-muted)] mt-0.5">{round.useOfFunds}</dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
          </div>

          {/* Utility & Vesting */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">Network Utility</h2>
              <ul className="space-y-3">
                {SPX_TOKENOMICS.utilities.map((u) => (
                  <li key={u.title} className="border-b border-[var(--border-subtle)] pb-3 last:border-none last:pb-0">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{u.title}</p>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">{u.description}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                Vesting &amp; Release Rules
              </h2>
              <ul className="space-y-3 text-sm text-[var(--text-secondary)]">
                {SPX_TOKENOMICS.vestingPolicies.map((policy) => (
                  <li key={policy} className="flex items-start gap-2.5">
                    <span className="text-[var(--accent-cyan)] mt-0.5" aria-hidden="true">·</span>
                    <span>{policy}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <SpxTermsModal open={termsOpen} contextTitle="SPX Economics" onClose={() => setTermsOpen(false)} />
    </>
  );
}
