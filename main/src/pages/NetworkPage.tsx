import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Server } from 'lucide-react';
import { fetchNetworkStatus, NetworkStatusResponse } from '../services/blockchainAdapter';
import { SPHINX_LINKS } from '../config/brand';
import { PageMeta } from '../components/PageMeta';
import { StatusLabel } from '../components/StatusLabel';
import { useLanguage } from '../context/LanguageContext';
import { NETWORK_PAGE_I18N } from '../data/pagesEcoI18n';
import { localizeNetworkNotice } from '../data/extraPageI18n';

export function NetworkPage() {
  const { language } = useLanguage();
  const copy = NETWORK_PAGE_I18N[language];
  const [rpcEndpoint, setRpcEndpoint] = useState('');
  const [status, setStatus] = useState<NetworkStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const checkNode = async (override?: string) => {
    setLoading(true);
    const res = await fetchNetworkStatus(override);
    setStatus(res);
    setLoading(false);
  };

  useEffect(() => {
    void checkNode();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void checkNode(rpcEndpoint);
  };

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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <p className="font-mono text-xs text-[var(--text-muted)] mb-2">
                {copy.protocolStageLabel}
              </p>
              <StatusLabel status="Under Development" />
              <p className="text-xs text-[var(--text-muted)] mt-2">{copy.protocolStageNote}</p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <p className="font-mono text-xs text-[var(--text-muted)] mb-2">
                {copy.rpcConnLabel}
              </p>
              <p className="text-lg font-semibold text-[var(--text-primary)]">
                {loading ? copy.checking : status?.connected ? copy.connected : copy.notConnected}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                {status?.endpointConfigured ? copy.endpointSet : copy.noEndpoint}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <p className="font-mono text-xs text-[var(--text-muted)] mb-2">
                {copy.latestHeightLabel}
              </p>
              <p className="font-mono text-lg font-semibold text-[var(--text-primary)] tabular-nums">
                {status?.connected && status.latestBlockHeight !== null
                  ? status.latestBlockHeight.toLocaleString()
                  : copy.unavailableHeight}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <p className="font-mono text-xs text-[var(--text-muted)] mb-2">
                {copy.consensusLabel}
              </p>
              <p className="text-lg font-semibold text-[var(--text-primary)]">PBFT + VDF</p>
              <p className="text-xs text-[var(--text-muted)] mt-1">{copy.consensusSub}</p>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Server className="w-4 h-4 text-[var(--accent-cyan)]" aria-hidden="true" />
              <span>{copy.probeHeading}</span>
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
              {copy.probeDescPrefix} <code className="font-mono text-xs">/status</code>
              {copy.probeDescSuffix}
            </p>
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 max-w-2xl">
              <label htmlFor="rpc-endpoint-input" className="sr-only">
                {copy.inputSrLabel}
              </label>
              <input
                id="rpc-endpoint-input"
                type="url"
                value={rpcEndpoint}
                onChange={(e) => setRpcEndpoint(e.target.value)}
                placeholder="https://rpc.example.org"
                className="flex-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 font-mono text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                <span>{copy.probeBtn}</span>
              </button>
            </form>
            {status && (
              <p className="text-xs font-mono text-[var(--text-muted)]">
                {localizeNetworkNotice(status, language)}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {copy.ctaHeading}
              </h2>
              <p className="text-sm text-[var(--text-secondary)] mt-1">{copy.ctaSubtitle}</p>
            </div>
            <div className="flex gap-3">
              <Link
                to="/explorer"
                className="px-4 py-2 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950"
              >
                {copy.openExplorer}
              </Link>
              <a
                href={SPHINX_LINKS.explorer}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)]"
              >
                blocks.sphinxfnd.org
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
