import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { fetchNetworkStatus, NetworkStatusResponse } from '../services/blockchainAdapter';
import { StatusLabel } from './StatusLabel';
import { useLanguage } from '../context/LanguageContext';
import { COMPONENT_UI_I18N } from '../data/extraPageI18n';

export function ProtocolStatusStrip() {
  const { language, t } = useLanguage();
  const [status, setStatus] = useState<NetworkStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStatus = async () => {
    setLoading(true);
    const data = await fetchNetworkStatus();
    setStatus(data);
    setLoading(false);
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  return (
    <section
      aria-label={t.statusStrip.protocolStatus}
      className="relative z-20 border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto] gap-6 items-start">
          <div>
            <p className="font-mono text-xs text-[var(--text-muted)] mb-1">
              {t.statusStrip.protocolStatus}
            </p>
            <StatusLabel status="Under Development" />
          </div>

          <div>
            <p className="font-mono text-xs text-[var(--text-muted)] mb-1">
              {t.statusStrip.networkStatus}
            </p>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {loading
                ? t.statusStrip.checkingEndpoint
                : status?.connected
                  ? t.statusStrip.rpcConnected
                  : t.statusStrip.preDevnet}
            </p>
          </div>

          <div>
            <p className="font-mono text-xs text-[var(--text-muted)] mb-1">
              {t.statusStrip.latestBlock}
            </p>
            <p className="font-mono text-sm font-medium text-[var(--text-primary)] tabular-nums">
              {status?.connected && status.latestBlockHeight !== null
                ? `#${status.latestBlockHeight.toLocaleString()}`
                : t.statusStrip.awaitingDevnet}
            </p>
          </div>

          <div>
            <p className="font-mono text-xs text-[var(--text-muted)] mb-1">
              {t.statusStrip.consensus}
            </p>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              PBFT + Class-Group VDF
            </p>
          </div>

          <div>
            <p className="font-mono text-xs text-[var(--text-muted)] mb-1">
              {t.statusStrip.openSource}
            </p>
            <p className="text-sm font-medium text-[var(--text-primary)]">MIT License (Go)</p>
          </div>

          <div className="flex items-center justify-end lg:self-center">
            <button
              type="button"
              onClick={() => void loadStatus()}
              disabled={loading}
              aria-label={COMPONENT_UI_I18N[language].refreshStatusAria}
              title={COMPONENT_UI_I18N[language].refreshStatusAria}
              className="p-2 rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
