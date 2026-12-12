import { Link } from 'react-router-dom';
import { Code2, ExternalLink, Terminal } from 'lucide-react';
import { SPHINX_LINKS } from '../config/brand';
import { PageMeta } from '../components/PageMeta';
import { StatusLabel } from '../components/StatusLabel';

export function DevelopersPage() {
  return (
    <>
      <PageMeta
        title="Developer Portal | Sphinx Protocol"
        description="Build with Sphinx Protocol: Go core architecture, SPIF format validation, RPC integration endpoints, and Phase 1 SDK tooling."
      />

      <section className="py-16 lg:py-20 border-b border-[var(--border-subtle)] bg-protocol-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
            Developer Portal
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] max-w-3xl">
            Open-Source Tooling for Post-Quantum Applications
          </h1>
          <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-3xl leading-relaxed">
            Sphinx Core is implemented in Go under the MIT License. Core RPC, P2P, PBFT consensus,
            and SpxHash modules are available to inspect, while the application SDK and smart
            contract compiler are under active Phase 1 development.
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
              <span>Open Issues &amp; Proposals</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-3">
              <StatusLabel status="Implemented" />
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                Go Protocol &amp; RPC Core
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Phase 0 Go modules covering P2P networking, PBFT consensus, VDF randomness, SVM OP
                stack, and RPC endpoints.
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-3">
              <StatusLabel status="In Development" />
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                Application SDK &amp; Test Runner
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Developer SDK for SPIF identity binding, transaction signing, and contract compiler
                workflows (Phase 1).
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-3">
              <StatusLabel status="Planned" />
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                Public Devnet &amp; Faucet
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Hosted developer test network with public RPC endpoints and test SPX faucet
                scheduled for Phase 2.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Terminal className="w-4 h-4 text-[var(--accent-cyan)]" aria-hidden="true" />
              <span>Environment Adapter Configuration</span>
            </div>
            <p className="text-sm text-[var(--text-secondary)] max-w-3xl">
              This web platform connects cleanly to external Go RPC and Explorer API nodes via
              environment variables without hardcoding keys or fabricating telemetry:
            </p>
            <pre className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 font-mono text-xs text-[var(--accent-cyan)] overflow-x-auto">
{`VITE_SPHINX_RPC_URL="https://your-sphinx-node-rpc.example.org"
VITE_SPHINX_EXPLORER_API_URL="https://your-explorer-api.example.org"`}
            </pre>
            <div className="pt-2">
              <Link to="/explorer" className="text-sm font-medium text-[var(--accent-cyan)] hover:underline">
                Test endpoint integration in the Explorer view →
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
