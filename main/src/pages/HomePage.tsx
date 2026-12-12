import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Code2,
  ExternalLink,
  Search,
  Shield,
  Users,
} from 'lucide-react';
import { SPHINX_LINKS } from '../config/brand';
import { PROBLEM_CARDS, SOLUTION_PILLARS } from '../data/protocol';
import { ECOSYSTEM_PRODUCTS } from '../data/ecosystem';
import { ROADMAP_MILESTONES } from '../data/roadmap';
import { GENESIS_ALLOCATIONS, SPX_TOKENOMICS } from '../data/tokenomics';
import { RESOURCES, ResourceGroup } from '../data/resources';
import {
  fetchPublishedPosts,
  getBaselineBlogPosts,
  UnifiedBlogPost,
} from '../services/blogService';
import {
  ExplorerLookupResult,
  lookupExplorerQuery,
} from '../services/blockchainAdapter';
import { PageMeta } from '../components/PageMeta';
import { AnimatedSpifHeroVisual } from '../components/AnimatedSpifHeroVisual';
import { ProtocolStatusStrip } from '../components/ProtocolStatusStrip';
import { SpifFlowDiagram } from '../components/SpifFlowDiagram';
import { ArchitectureDiagram } from '../components/ArchitectureDiagram';
import { StatusLabel } from '../components/StatusLabel';
import { SpxTermsModal } from '../components/SpxTermsModal';
import { FoundationCommunityVector } from '../components/FoundationCommunityVector';
import { HeroQuantumBackground } from '../components/HeroQuantumBackground';

export function HomePage() {
  const [resourceFilter, setResourceFilter] = useState<'All' | ResourceGroup>('All');
  const [explorerQuery, setExplorerQuery] = useState('');
  const [explorerResult, setExplorerResult] = useState<ExplorerLookupResult | null>(null);
  const [explorerLoading, setExplorerLoading] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [latestArticles, setLatestArticles] = useState<UnifiedBlogPost[]>(() =>
    getBaselineBlogPosts().slice(0, 3)
  );

  useEffect(() => {
    let active = true;
    fetchPublishedPosts(6)
      .then((posts) => {
        if (active && posts.length > 0) {
          setLatestArticles(posts.slice(0, 3));
        }
      })
      .catch(() => {
        // Retain baseline briefings if the public blog API is unreachable.
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleResources =
    resourceFilter === 'All'
      ? RESOURCES
      : RESOURCES.filter((item) => item.group === resourceFilter);

  const handleExplorerSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!explorerQuery.trim()) return;
    setExplorerLoading(true);
    const result = await lookupExplorerQuery(explorerQuery);
    setExplorerResult(result);
    setExplorerLoading(false);
  };

  return (
    <>
      <PageMeta
        title="Sphinx Protocol | Post-Quantum/AI Blockchain for Universal Sovereign Identity"
        description="Sphinx Protocol is an open-source post-quantum blockchain project developing Universal Sovereign Identity (USI), SPIF identity fingerprints, and cryptographic tools for verifying digital identity, authorship, and ownership in an AI-enabled world."
      />

      {/* SECTION 1: HERO */}
      <section className="relative overflow-hidden bg-protocol-grid">
        <HeroQuantumBackground />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <h1 className="text-4xl sm:text-5xl lg:text-[3.65rem] xl:text-[4.15rem] font-bold tracking-[-0.025em] leading-[1.05] text-[var(--text-primary)] max-w-2xl">
                Universal Sovereign Identity
              </h1>

              <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-xl">
                A cryptographic shield for humanity — It forms a resilient shield for both personal
                and financial data crucial in a digital landscape where security threats constantly
                evolve.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/protocol"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <span>Explore the Protocol</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>

                <a
                  href={SPHINX_LINKS.whitepaper}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-5 py-3 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors whitespace-nowrap"
                >
                  <span>Read Whitepaper</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>

                <Link
                  to="/technology"
                  className="inline-flex items-center px-5 py-3 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors whitespace-nowrap"
                >
                  Explore the Technology
                </Link>

                <Link
                  to="/explorer"
                  className="inline-flex items-center px-4 py-3 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors whitespace-nowrap"
                >
                  Open Block Explorer
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <AnimatedSpifHeroVisual />
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: PROTOCOL STATUS */}
      <ProtocolStatusStrip />

      {/* SECTION 3: THE PROBLEM */}
      <section className="py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-12">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)] mb-3">
              The Problem
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)] mb-4">
              Structural Threats to Digital Trust
            </h2>
            <p className="text-base text-[var(--text-secondary)] leading-relaxed">
              Legacy cryptographic assumptions, synthetic AI media, and platform-controlled custody
              expose identity and digital property to systemic failure.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {PROBLEM_CARDS.map((card) => (
              <article
                key={card.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] w-full bg-[var(--bg-elevated)] overflow-hidden border-b border-[var(--border-subtle)]">
                  <img
                    src={card.image}
                    alt={card.imageAlt}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">
                      {card.title}
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-3">
                      {card.summary}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      {card.technicalContext}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[var(--border-subtle)]">
                    <Link
                      to={card.docPath}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-cyan)] hover:underline"
                    >
                      <span>{card.docLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 4: THE SPHINX SOLUTION */}
      <section className="py-20 lg:py-24 border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-12">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)] mb-3">
              The Sphinx Solution
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)] mb-4">
              Four Foundational Engineering Pillars
            </h2>
            <p className="text-base text-[var(--text-secondary)] leading-relaxed">
              Privacy and ownership must be mathematically enforced across identity, communication,
              and ledger consensus—never left to institutional promises.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {SOLUTION_PILLARS.map((pillar) => (
              <div
                key={pillar.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 hover:border-[var(--accent-cyan)]/60 transition-colors flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <span className="font-mono text-xs text-[var(--text-muted)]">
                      {pillar.index}.
                    </span>
                    <StatusLabel status={pillar.status} />
                  </div>
                  <h3 className="text-xl font-semibold text-[var(--text-primary)] mb-2.5">
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {pillar.description}
                  </p>
                </div>
                <p className="font-mono text-xs text-[var(--text-muted)] pt-4 border-t border-[var(--border-subtle)]">
                  {pillar.primitives}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 5: SPIF IDENTITY */}
      <section className="py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)] mb-3">
                SPIF &amp; Universal Sovereign Identity
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)] mb-4">
                Your Identity. Your Ownership. Your Sovereignty.
              </h2>
              <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                SPIF is Sphinx Protocol’s cryptographic identity fingerprint specification—linking
                authorship, attribution, encrypted messaging, and asset custody to self-custodial
                post-quantum keys.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                to="/spif"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                Explore SPIF
              </Link>
              <Link
                to="/resources"
                className="inline-flex items-center px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors whitespace-nowrap"
              >
                Read Technical Documentation
              </Link>
            </div>
          </div>

          <SpifFlowDiagram />
        </div>
      </section>

      {/* SECTION 6: TECHNOLOGY ARCHITECTURE */}
      <section className="py-20 lg:py-24 border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)] mb-3">
                Technology Architecture
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)] mb-4">
                Layered Go Protocol Stack
              </h2>
              <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                Inspect each layer of Sphinx Chain—from Peer-to-Peer networking and PBFT + VDF
                consensus through SPHINCS+ cryptography and developer tooling.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                to="/technology"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                Explore Technical Architecture
              </Link>
              <a
                href={SPHINX_LINKS.whitepaper}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors whitespace-nowrap"
              >
                <span>Read Whitepaper</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <ArchitectureDiagram />
        </div>
      </section>

      {/* SECTION 7: ECOSYSTEM */}
      <section className="py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)] mb-3">
                Protocol Ecosystem
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)] mb-4">
                Applications &amp; Infrastructure Modules
              </h2>
              <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                Each ecosystem component displays its verified engineering status—distinguishing
                completed foundations from modules currently in development or research.
              </p>
            </div>
            <Link
              to="/ecosystem"
              className="text-sm font-medium text-[var(--accent-cyan)] hover:underline whitespace-nowrap"
            >
              View Full Ecosystem Registry
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {ECOSYSTEM_PRODUCTS.map((product) => (
              <div
                key={product.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <span className="font-mono text-xs text-[var(--text-muted)]">
                      {product.category}
                    </span>
                    <StatusLabel status={product.status} />
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">
                    {product.name}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-4">
                    {product.description}
                  </p>
                  <ul className="space-y-1.5 text-xs text-[var(--text-muted)]">
                    {product.capabilities.map((cap) => (
                      <li key={cap} className="flex items-start gap-2">
                        <span className="text-[var(--accent-cyan)]" aria-hidden="true">·</span>
                        <span>{cap}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3 text-xs">
                  <span className="font-mono text-[var(--text-muted)]">{product.phase}</span>
                  {product.linkHref &&
                    (product.isExternal ? (
                      <a
                        href={product.linkHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[var(--accent-cyan)] hover:underline"
                      >
                        {product.linkLabel}
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    ) : (
                      <Link
                        to={product.linkHref}
                        className="font-medium text-[var(--accent-cyan)] hover:underline"
                      >
                        {product.linkLabel}
                      </Link>
                    ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 8: BLOCKCHAIN EXPLORER */}
      <section className="py-20 lg:py-24 border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
                Blockchain Explorer
              </p>
              <h2 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
                Verify Blocks, Transactions &amp; SPIF Identities
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                Integrate directly with a configured Sphinx Go RPC endpoint or connect to the
                external Sphinx Explorer portal. No synthetic block records are ever fabricated
                when an RPC node is offline.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  to="/explorer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity"
                >
                  Open Explorer
                </Link>
                <a
                  href={SPHINX_LINKS.explorer}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors"
                >
                  <span>blocks.sphinxfnd.org</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-5">
              <form onSubmit={handleExplorerSearch} className="flex flex-col sm:flex-row gap-3">
                <label htmlFor="home-explorer-search" className="sr-only">
                  Search SPIF address, block height, or transaction hash
                </label>
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="home-explorer-search"
                    type="text"
                    value={explorerQuery}
                    onChange={(e) => setExplorerQuery(e.target.value)}
                    placeholder="Enter SPIF address, block height, or 64-char hash..."
                    className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] pl-10 pr-4 py-2.5 font-mono text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-cyan)] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={explorerLoading}
                  className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {explorerLoading ? 'Checking...' : 'Lookup'}
                </button>
              </form>

              {explorerResult ? (
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2 font-mono">
                    <span className="text-[var(--accent-cyan)]">
                      Query Type: {explorerResult.queryType}
                    </span>
                    <span className="text-[var(--text-muted)]">
                      {explorerResult.connected ? 'Live Node' : 'Integration Ready'}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--text-secondary)]">{explorerResult.message}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[var(--border-subtle)] text-xs">
                  <div>
                    <p className="font-mono text-[var(--text-muted)] mb-1">Latest Blocks</p>
                    <p className="text-[var(--text-secondary)]">
                      Awaiting Devnet RPC connection (Phase 2)
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[var(--text-muted)] mb-1">Address Lookup</p>
                    <p className="text-[var(--text-secondary)]">
                      Supports grouped SPIF 32-byte format validation
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[var(--text-muted)] mb-1">External Explorer</p>
                    <p className="text-[var(--text-secondary)]">blocks.sphinxfnd.org</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 9: ROADMAP */}
      <section className="py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)] mb-3">
                Development Roadmap
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)] mb-4">
                Path from Protocol Core to Mainnet Genesis
              </h2>
              <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                Milestones follow verified engineering stages—from completed Phase 0 Go core modules
                to active Phase 1 wallet/SDK tooling and planned Devnet, Testnet, and Mainnet launches.
              </p>
            </div>
            <Link
              to="/roadmap"
              className="text-sm font-medium text-[var(--accent-cyan)] hover:underline whitespace-nowrap"
            >
              View Full Roadmap
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {ROADMAP_MILESTONES.slice(0, 6).map((milestone) => (
              <div
                key={milestone.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <span className="font-mono text-xs text-[var(--text-muted)]">
                      {milestone.phase}
                    </span>
                    <StatusLabel status={milestone.status} />
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">
                    {milestone.title}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-4">
                    {milestone.description}
                  </p>
                  <ul className="space-y-1.5 text-xs text-[var(--text-muted)]">
                    {milestone.deliverables.slice(0, 4).map((del) => (
                      <li key={del} className="flex items-start gap-2">
                        <span className="text-[var(--accent-cyan)]" aria-hidden="true">·</span>
                        <span>{del}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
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
        </div>
      </section>

      {/* SECTION 10: SPX TOKEN */}
      <section className="py-20 lg:py-24 border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-5">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
                SPX Coin Economics
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)]">
                Native Utility &amp; Supply Architecture
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                SPX is the planned native utility coin of Sphinx Chain—powering validator staking,
                post-quantum transaction settlement, and on-chain SPIF identity registration.
                No public sale is currently active.
              </p>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                  <p className="font-mono text-xs text-[var(--text-muted)] mb-1">Maximum Supply</p>
                  <p className="font-mono text-base font-semibold text-[var(--text-primary)] tabular-nums">
                    {SPX_TOKENOMICS.maxSupplyFormatted}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                  <p className="font-mono text-xs text-[var(--text-muted)] mb-1">Genesis Supply</p>
                  <p className="font-mono text-base font-semibold text-[var(--accent-cyan)] tabular-nums">
                    {SPX_TOKENOMICS.genesisSupplyFormatted}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                  <p className="font-mono text-xs text-[var(--text-muted)] mb-1">Base Unit</p>
                  <p className="font-mono text-sm font-medium text-[var(--text-primary)]">
                    {SPX_TOKENOMICS.baseConversion}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                  <p className="font-mono text-xs text-[var(--text-muted)] mb-1">Sale Status</p>
                  <p className="font-mono text-sm font-medium text-[var(--accent-gold)]">
                    Planned (Pre-Mainnet)
                  </p>
                </div>
              </div>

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
                <Link
                  to="/spx"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors"
                >
                  Explore SPX Tokenomics
                </Link>
                <button
                  type="button"
                  onClick={() => setTermsOpen(true)}
                  className="px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors cursor-pointer"
                >
                  Disclosures &amp; Terms
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Genesis Supply Distribution (24.8% of Max Supply)
                </h3>
                <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                  1,240,000,000 SPX
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono">
                      <th className="py-3 px-4 font-medium">Allocation</th>
                      <th className="py-3 px-4 font-medium text-right">Amount (SPX)</th>
                      <th className="py-3 px-4 font-medium text-right">% Genesis</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {GENESIS_ALLOCATIONS.slice(0, 6).map((row) => (
                      <tr key={row.category}>
                        <td className="py-3 px-4 font-medium text-[var(--text-primary)]">
                          {row.category}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--text-primary)]">
                          {row.spxFormatted}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--accent-cyan)]">
                          {row.percentOfGenesis}
                        </td>
                        <td className="py-3 px-4 text-[var(--text-secondary)]">
                          {row.allocationStatus}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span>Showing primary allocations. Remaining 75.2% mined post-genesis over 10+ years.</span>
                <Link to="/spx" className="text-[var(--accent-cyan)] hover:underline font-medium">
                  View all 11 allocations
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 11: FOUNDATION */}
      <section className="py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6">
              <FoundationCommunityVector className="h-72 sm:h-96" />
            </div>

            <div className="lg:col-span-6 space-y-5">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
                Sphinx Foundation
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)]">
                Building Open Infrastructure for a Sovereign Digital Future
              </h2>
              <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                The defense of human digital identity cannot be proprietary. Sphinx Foundation
                stewards open-source protocol development, post-quantum cryptography research,
                transparent reserve stewardship (300,000,000 SPX ecosystem allocation), and public
                participation under the MIT License.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-sm">
                <div className="border border-[var(--border-subtle)] rounded-lg p-4 bg-[var(--bg-surface)]">
                  <p className="font-semibold text-[var(--text-primary)] mb-1">Open Research</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Advancing hash-based signatures, class-group VDFs, and sovereign identity standards.
                  </p>
                </div>
                <div className="border border-[var(--border-subtle)] rounded-lg p-4 bg-[var(--bg-surface)]">
                  <p className="font-semibold text-[var(--text-primary)] mb-1">Transparent Governance</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Open GitHub proposals, auditable MIT codebases, and verifiable allocation policies.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  to="/foundation"
                  className="px-4 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity"
                >
                  About the Foundation
                </Link>
                <Link
                  to="/foundation#governance"
                  className="px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors"
                >
                  Governance
                </Link>
                <Link
                  to="/foundation#transparency"
                  className="px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors"
                >
                  Transparency
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 12: RESOURCES */}
      <section className="py-20 lg:py-24 border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)] mb-3">
                Technical Resources
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)]">
                Specifications, Repositories &amp; Guides
              </h2>
            </div>

            <div className="flex flex-wrap gap-1 p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {(['All', 'Research', 'Developers', 'Network', 'Community'] as const).map((group) => (
                <button
                  key={group}
                  type="button"
                  onClick={() => setResourceFilter(group)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    resourceFilter === group
                      ? 'bg-[var(--accent-cyan)] text-slate-950 font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {group}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {visibleResources.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <p className="font-mono text-xs text-[var(--text-muted)] mb-2">{item.group}</p>
                  <h3 className="text-base font-semibold text-[var(--text-primary)] mb-2">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {item.description}
                  </p>
                </div>

                {item.isExternal ? (
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-cyan)] hover:underline"
                  >
                    <span>{item.linkText}</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                ) : (
                  <Link
                    to={item.href}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-cyan)] hover:underline"
                  >
                    <span>{item.linkText}</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 13: BLOG AND NEWS */}
      <section className="py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)] mb-3">
                Engineering &amp; Research Notes
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)]">
                Latest Technical Briefings
              </h2>
            </div>
            <Link
              to="/blog"
              className="text-sm font-medium text-[var(--accent-cyan)] hover:underline whitespace-nowrap"
            >
              Browse All Articles
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {latestArticles.map((article) => (
              <article
                key={article.slug}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mb-3">
                    <span>{article.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{article.publishedLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{article.readingTime}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2.5">
                    <Link
                      to={`/blog/${article.slug}`}
                      className="hover:text-[var(--accent-cyan)] transition-colors"
                    >
                      {article.title}
                    </Link>
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {article.summary}
                  </p>
                </div>

                <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)]">{article.author}</span>
                  <Link
                    to={`/blog/${article.slug}`}
                    className="inline-flex items-center gap-1 font-medium text-[var(--accent-cyan)] hover:underline"
                  >
                    <span>Read</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 14: COMMUNITY */}
      <section className="py-20 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-2xl space-y-3">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
                Open-Source Community
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
                Collaborate on Post-Quantum Identity Infrastructure
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                Audit the Go protocol source code, review cryptographic primitives, open technical
                issues, or join researchers and builders across official Sphinx channels.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row flex-wrap gap-3 shrink-0">
              <Link
                to="/community"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <Users className="w-4 h-4" aria-hidden="true" />
                <span>Join the Ecosystem</span>
              </Link>
              <a
                href={SPHINX_LINKS.githubRepo}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors whitespace-nowrap"
              >
                <Code2 className="w-4 h-4" aria-hidden="true" />
                <span>Contribute to Sphinx</span>
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6 text-sm">
            <a
              href={SPHINX_LINKS.telegram}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 flex items-center justify-between hover:border-[var(--accent-cyan)] transition-colors"
            >
              <div>
                <p className="font-semibold text-[var(--text-primary)]">Telegram</p>
                <p className="text-xs text-[var(--text-muted)]">Official protocol community</p>
              </div>
              <ExternalLink className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
            </a>
            <Link
              to="/security"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 flex items-center justify-between hover:border-[var(--accent-cyan)] transition-colors"
            >
              <div>
                <p className="font-semibold text-[var(--text-primary)]">Security &amp; Research</p>
                <p className="text-xs text-[var(--text-muted)]">Disclosure policy &amp; review</p>
              </div>
              <Shield className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <SpxTermsModal
        open={termsOpen}
        contextTitle="SPX Coin Architecture"
        onClose={() => setTermsOpen(false)}
      />
    </>
  );
}
