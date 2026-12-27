import { useState } from 'react';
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
import { SPX_TOKENOMICS } from '../data/tokenomics';
import { investorPortalLoginUrl } from '../config/brand';
import { RESOURCES, ResourceGroup } from '../data/resources';
import { getBaselineBlogPosts } from '../services/blogService';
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
import { SphincsTree3D } from '../components/sphincs-tree/SphincsTree3D';
import { useLanguage } from '../context/LanguageContext';
import {
  BLOG_ARTICLES_I18N,
  BLOG_CATEGORIES_I18N,
  ECOSYSTEM_I18N,
  EXPLORER_UI_I18N,
  PROBLEM_CARDS_I18N,
  RESOURCE_GROUP_I18N,
  RESOURCES_I18N,
  ROADMAP_I18N,
  SOLUTION_PILLARS_I18N,
} from '../data/i18nContent';
import {
  localizeExplorerMessage,
  PAGE_META_I18N,
  QUERY_TYPE_LABELS,
} from '../data/extraPageI18n';

export function HomePage() {
  const { language, t } = useLanguage();
  const [resourceFilter, setResourceFilter] = useState<'All' | ResourceGroup>('All');
  const [explorerQuery, setExplorerQuery] = useState('');
  const [explorerResult, setExplorerResult] = useState<ExplorerLookupResult | null>(null);
  const [explorerLoading, setExplorerLoading] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const latestArticles = getBaselineBlogPosts().slice(0, 3);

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
        title={PAGE_META_I18N[language].homeTitle}
        description={PAGE_META_I18N[language].homeDescription}
      />

      <SphincsTree3D followScroll />

      <div className="relative z-10">
      {/* SECTION 1: HERO */}
      <section className="relative min-h-[600px] lg:min-h-[660px] flex items-stretch">
        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-16 flex">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center w-full">
            <div className="lg:col-span-6 space-y-6 flex flex-col justify-center">
              <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] xl:text-[3.85rem] font-bold tracking-[-0.025em] leading-[1.06] text-[var(--text-primary)] max-w-2xl lg:min-h-[2.15em]">
                {t.hero.title}
              </h1>

              <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-xl sm:min-h-[6.5rem] lg:min-h-[7rem]">
                {t.hero.subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/protocol"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <span>{t.hero.exploreProtocol}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>

                <a
                  href={SPHINX_LINKS.whitepaper}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-5 py-3 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors whitespace-nowrap"
                >
                  <span>{t.hero.readWhitepaper}</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>

                <Link
                  to="/technology"
                  className="inline-flex items-center px-5 py-3 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors whitespace-nowrap"
                >
                  {t.hero.exploreTech}
                </Link>

                <Link
                  to="/explorer"
                  className="inline-flex items-center px-4 py-3 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors whitespace-nowrap"
                >
                  {t.hero.openExplorer}
                </Link>
              </div>
            </div>

            <div className="hidden lg:block lg:col-span-6 min-h-[440px]" aria-hidden="true" />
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
              {t.home.problemEyebrow}
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)] mb-4">
              {t.home.problemTitle}
            </h2>
            <p className="text-base text-[var(--text-secondary)] leading-relaxed">
              {t.home.problemSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {PROBLEM_CARDS.map((card) => {
              const loc = PROBLEM_CARDS_I18N[language][card.id];
              return (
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
                        {loc?.title || card.title}
                      </h3>
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-3">
                        {loc?.summary || card.summary}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        {loc?.technicalContext || card.technicalContext}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[var(--border-subtle)]">
                      <Link
                        to={card.docPath}
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-cyan)] hover:underline"
                      >
                        <span>{loc?.docLabel || card.docLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 4: THE SPHINX SOLUTION */}
      <section className="py-20 lg:py-24 border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-12">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)] mb-3">
              {t.home.solutionEyebrow}
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)] mb-4">
              {t.home.solutionTitle}
            </h2>
            <p className="text-base text-[var(--text-secondary)] leading-relaxed">
              {t.home.solutionSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {SOLUTION_PILLARS.map((pillar) => {
              const loc = SOLUTION_PILLARS_I18N[language][pillar.id];
              return (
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
                      {loc?.title || pillar.title}
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      {loc?.description || pillar.description}
                    </p>
                  </div>
                  <p className="font-mono text-xs text-[var(--text-muted)] pt-4 border-t border-[var(--border-subtle)]">
                    {pillar.primitives}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 5: SPIF IDENTITY */}
      <section className="py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)] mb-3">
                {t.home.spifEyebrow}
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)] mb-4">
                {t.home.spifTitle}
              </h2>
              <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                {t.home.spifSubtitle}
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                to="/spif"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                {t.home.exploreSpif}
              </Link>
              <Link
                to="/resources"
                className="inline-flex items-center px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors whitespace-nowrap"
              >
                {t.home.readDocs}
              </Link>
            </div>
          </div>

          <SpifFlowDiagram />

          <AnimatedSpifHeroVisual />
        </div>
      </section>

      {/* SECTION 6: TECHNOLOGY ARCHITECTURE */}
      <section className="py-20 lg:py-24 border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)] mb-3">
                {t.home.archEyebrow}
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)] mb-4">
                {t.home.archTitle}
              </h2>
              <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                {t.home.archSubtitle}
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                to="/technology"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                {t.home.exploreArch}
              </Link>
              <a
                href={SPHINX_LINKS.whitepaper}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors whitespace-nowrap"
              >
                <span>{t.hero.readWhitepaper}</span>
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
                {t.home.ecosystemEyebrow}
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)] mb-4">
                {t.home.ecosystemTitle}
              </h2>
              <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                {t.home.ecosystemSubtitle}
              </p>
            </div>
            <Link
              to="/ecosystem"
              className="text-sm font-medium text-[var(--accent-cyan)] hover:underline whitespace-nowrap"
            >
              {t.home.viewEcosystem}
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {ECOSYSTEM_PRODUCTS.map((product) => {
              const loc = ECOSYSTEM_I18N[language][product.id];
              return (
                <div
                  key={product.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        {loc?.category || product.category}
                      </span>
                      <StatusLabel status={product.status} />
                    </div>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">
                      {product.name}
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-4">
                      {loc?.description || product.description}
                    </p>
                    <ul className="space-y-1.5 text-xs text-[var(--text-muted)]">
                      {(loc?.capabilities || product.capabilities).map((cap) => (
                        <li key={cap} className="flex items-start gap-2">
                          <span className="text-[var(--accent-cyan)]" aria-hidden="true">·</span>
                          <span>{cap}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3 text-xs">
                    <span className="font-mono text-[var(--text-muted)]">
                      {loc?.phase || product.phase}
                    </span>
                    {product.linkHref &&
                      (product.isExternal ? (
                        <a
                          href={product.linkHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[var(--accent-cyan)] hover:underline"
                        >
                          {loc?.linkLabel || product.linkLabel}
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      ) : (
                        <Link
                          to={product.linkHref}
                          className="font-medium text-[var(--accent-cyan)] hover:underline"
                        >
                          {loc?.linkLabel || product.linkLabel}
                        </Link>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 8: BLOCKCHAIN EXPLORER */}
      <section className="py-20 lg:py-24 border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
                {t.home.explorerEyebrow}
              </p>
              <h2 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
                {t.home.explorerTitle}
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                {t.home.explorerSubtitle}
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  to="/explorer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity"
                >
                  {t.hero.openExplorer}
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
                  {t.home.explorerPlaceholder}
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
                    placeholder={t.home.explorerPlaceholder}
                    className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] pl-10 pr-4 py-2.5 font-mono text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-cyan)] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={explorerLoading}
                  className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {explorerLoading ? t.home.explorerChecking : t.home.explorerLookup}
                </button>
              </form>

              {explorerResult ? (
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2 font-mono">
                    <span className="text-[var(--accent-cyan)]">
                      {EXPLORER_UI_I18N[language].queryType}{' '}
                      {QUERY_TYPE_LABELS[language][explorerResult.queryType]}
                    </span>
                    <span className="text-[var(--text-muted)]">
                      {explorerResult.connected
                        ? EXPLORER_UI_I18N[language].liveNode
                        : EXPLORER_UI_I18N[language].integrationReady}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--text-secondary)]">
                    {localizeExplorerMessage(explorerResult, language)}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[var(--border-subtle)] text-xs">
                  <div>
                    <p className="font-mono text-[var(--text-muted)] mb-1">{t.home.latestBlocks}</p>
                    <p className="text-[var(--text-secondary)]">
                      {t.home.latestBlocksDesc}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[var(--text-muted)] mb-1">{t.home.addressLookup}</p>
                    <p className="text-[var(--text-secondary)]">
                      {t.home.addressLookupDesc}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[var(--text-muted)] mb-1">{t.home.externalExplorer}</p>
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
                {t.home.roadmapEyebrow}
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)] mb-4">
                {t.home.roadmapTitle}
              </h2>
              <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                {t.home.roadmapSubtitle}
              </p>
            </div>
            <Link
              to="/roadmap"
              className="text-sm font-medium text-[var(--accent-cyan)] hover:underline whitespace-nowrap"
            >
              {t.home.viewRoadmap}
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {ROADMAP_MILESTONES.slice(0, 6).map((milestone) => {
              const loc = ROADMAP_I18N[language][milestone.id];
              return (
                <div
                  key={milestone.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        {loc?.phase || milestone.phase}
                      </span>
                      <StatusLabel status={milestone.status} />
                    </div>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">
                      {loc?.title || milestone.title}
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-4">
                      {loc?.description || milestone.description}
                    </p>
                    <ul className="space-y-1.5 text-xs text-[var(--text-muted)]">
                      {(loc?.deliverables || milestone.deliverables).slice(0, 4).map((del) => (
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
                      {loc?.docLinkLabel || milestone.docLinkLabel}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 10: SPX TOKEN */}
      <section className="py-20 lg:py-24 border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-5xl space-y-8">
            <div className="space-y-4 max-w-3xl">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
                {t.home.spxEyebrow}
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)]">
                {t.home.spxTitle}
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                {t.home.spxSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <p className="font-mono text-xs text-[var(--text-muted)] mb-1">{t.home.maxSupply}</p>
                <p className="font-mono text-base font-semibold text-[var(--text-primary)] tabular-nums">
                  To be announced
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <p className="font-mono text-xs text-[var(--text-muted)] mb-1">{t.home.genesisSupply}</p>
                <p className="font-mono text-base font-semibold text-[var(--accent-cyan)] tabular-nums">
                  To be announced
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <p className="font-mono text-xs text-[var(--text-muted)] mb-1">{t.home.baseUnit}</p>
                <p className="font-mono text-sm font-medium text-[var(--text-primary)]">
                  {SPX_TOKENOMICS.baseConversion}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <p className="font-mono text-xs text-[var(--text-muted)] mb-1">{t.home.saleStatus}</p>
                <p className="font-mono text-sm font-medium text-[var(--accent-gold)]">
                  To be announced
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href={investorPortalLoginUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity"
              >
                <span>{t.nav.joinWhitelist}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
              <Link
                to="/spx"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors"
              >
                {t.home.exploreSpx}
              </Link>
              <button
                type="button"
                onClick={() => setTermsOpen(true)}
                className="px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors cursor-pointer"
              >
                {t.home.disclosuresTerms}
              </button>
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
                {t.home.foundationEyebrow}
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)]">
                {t.home.foundationTitle}
              </h2>
              <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                {t.home.foundationSubtitle}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-sm">
                <div className="border border-[var(--border-subtle)] rounded-lg p-4 bg-[var(--bg-surface)]">
                  <p className="font-semibold text-[var(--text-primary)] mb-1">{t.home.openResearch}</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {t.home.openResearchDesc}
                  </p>
                </div>
                <div className="border border-[var(--border-subtle)] rounded-lg p-4 bg-[var(--bg-surface)]">
                  <p className="font-semibold text-[var(--text-primary)] mb-1">{t.home.transparentGov}</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {t.home.transparentGovDesc}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  to="/foundation"
                  className="px-4 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity"
                >
                  {t.home.aboutFoundation}
                </Link>
                <Link
                  to="/foundation#governance"
                  className="px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors"
                >
                  {t.home.governance}
                </Link>
                <Link
                  to="/foundation#transparency"
                  className="px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors"
                >
                  {t.home.transparency}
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
                {t.home.resourcesEyebrow}
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)]">
                {t.home.resourcesTitle}
              </h2>
            </div>

            <div className="flex flex-wrap gap-1 p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {([
                { key: 'All', label: t.home.filterAll },
                { key: 'Research', label: t.home.filterResearch },
                { key: 'Developers', label: t.home.filterDevelopers },
                { key: 'Network', label: t.home.filterNetwork },
                { key: 'Community', label: t.home.filterCommunity },
              ] as const).map((group) => (
                <button
                  key={group.key}
                  type="button"
                  onClick={() => setResourceFilter(group.key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    resourceFilter === group.key
                      ? 'bg-[var(--accent-cyan)] text-slate-950 font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {group.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {visibleResources.map((item) => {
              const loc = RESOURCES_I18N[language][item.id];
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <p className="font-mono text-xs text-[var(--text-muted)] mb-2">
                      {RESOURCE_GROUP_I18N[language][item.group]}
                    </p>
                    <h3 className="text-base font-semibold text-[var(--text-primary)] mb-2">
                      {loc?.title || item.title}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {loc?.description || item.description}
                    </p>
                  </div>

                  {item.isExternal ? (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-cyan)] hover:underline"
                    >
                      <span>{loc?.linkText || item.linkText}</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  ) : (
                    <Link
                      to={item.href}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-cyan)] hover:underline"
                    >
                      <span>{loc?.linkText || item.linkText}</span>
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 13: BLOG AND NEWS */}
      <section className="py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)] mb-3">
                {t.home.blogEyebrow}
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--text-primary)]">
                {t.home.blogTitle}
              </h2>
            </div>
            <Link
              to="/blog"
              className="text-sm font-medium text-[var(--accent-cyan)] hover:underline whitespace-nowrap"
            >
              {t.home.browseAllArticles}
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {latestArticles.map((article) => {
              const loc = BLOG_ARTICLES_I18N[language][article.slug];
              return (
                <article
                  key={article.slug}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col justify-between gap-5"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mb-3">
                      <span>{BLOG_CATEGORIES_I18N[language][article.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{loc?.publishedLabel || article.publishedLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{loc?.readingTime || article.readingTime}</span>
                    </div>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2.5">
                      <Link
                        to={`/blog/${article.slug}`}
                        className="hover:text-[var(--accent-cyan)] transition-colors"
                      >
                        {loc?.title || article.title}
                      </Link>
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      {loc?.summary || article.summary}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                    <span className="text-[var(--text-muted)]">{article.author}</span>
                    <Link
                      to={`/blog/${article.slug}`}
                      className="inline-flex items-center gap-1 font-medium text-[var(--accent-cyan)] hover:underline"
                    >
                      <span>{t.home.read}</span>
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 14: COMMUNITY */}
      <section className="py-20 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-2xl space-y-3">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
                {t.home.communityEyebrow}
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
                {t.home.communityTitle}
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                {t.home.communitySubtitle}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row flex-wrap gap-3 shrink-0">
              <Link
                to="/community"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <Users className="w-4 h-4" aria-hidden="true" />
                <span>{t.home.joinEcosystem}</span>
              </Link>
              <a
                href={SPHINX_LINKS.githubRepo}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors whitespace-nowrap"
              >
                <Code2 className="w-4 h-4" aria-hidden="true" />
                <span>{t.home.contributeSphinx}</span>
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
                <p className="text-xs text-[var(--text-muted)]">{t.home.telegramSub}</p>
              </div>
              <ExternalLink className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
            </a>
            <Link
              to="/security"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 flex items-center justify-between hover:border-[var(--accent-cyan)] transition-colors"
            >
              <div>
                <p className="font-semibold text-[var(--text-primary)]">{t.home.securityResearch}</p>
                <p className="text-xs text-[var(--text-muted)]">{t.home.securityResearchSub}</p>
              </div>
              <Shield className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
      </div>

      <SpxTermsModal
        open={termsOpen}
        onClose={() => setTermsOpen(false)}
      />
    </>
  );
}
