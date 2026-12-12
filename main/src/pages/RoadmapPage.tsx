import { Link } from 'react-router-dom';
import { ROADMAP_MILESTONES } from '../data/roadmap';
import { PageMeta } from '../components/PageMeta';
import { StatusLabel } from '../components/StatusLabel';

export function RoadmapPage() {
  return (
    <>
      <PageMeta
        title="Development Roadmap | Sphinx Protocol"
        description="Track Sphinx Protocol engineering milestones from completed Phase 0 Go core modules through Phase 1 tooling and planned Devnet, Testnet, and Mainnet releases."
      />

      <section className="py-16 lg:py-20 border-b border-[var(--border-subtle)] bg-protocol-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
            Development Roadmap
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] max-w-3xl">
            Protocol Milestones Without Speculative Timelines
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-3xl leading-relaxed">
            Every phase lists concrete engineering deliverables and verified status labels
            (Completed, In Progress, Planned) rather than fabricated launch dates.
          </p>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
          {ROADMAP_MILESTONES.map((milestone) => (
            <div
              key={milestone.id}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="font-mono text-xs text-[var(--accent-cyan)]">
                    {milestone.phase}
                  </span>
                  <h2 className="text-2xl font-semibold text-[var(--text-primary)] mt-1">
                    {milestone.title}
                  </h2>
                </div>
                <StatusLabel status={milestone.status} />
              </div>

              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                {milestone.description}
              </p>

              <div className="border-t border-[var(--border-subtle)] pt-4">
                <h3 className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)] mb-3">
                  Technical Deliverables
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm text-[var(--text-secondary)]">
                  {milestone.deliverables.map((d) => (
                    <div key={d} className="flex items-start gap-2">
                      <span className="text-[var(--accent-cyan)]" aria-hidden="true">·</span>
                      <span>{d}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-[var(--text-muted)]">
                  {milestone.releaseNotes || 'Milestone tracked in open-source engineering workflow.'}
                </span>
                <Link
                  to={milestone.docLinkHref}
                  className="font-medium text-[var(--accent-cyan)] hover:underline"
                >
                  {milestone.docLinkLabel}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
