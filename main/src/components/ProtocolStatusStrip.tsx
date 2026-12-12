import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { fetchNetworkStatus, NetworkStatusResponse } from '../services/blockchainAdapter';
import { StatusLabel } from './StatusLabel';

export function ProtocolStatusStrip() {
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
      aria-label="Protocol status"
      className="border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-6 items-start">
          <div>
            <p className="font-mono text-xs text-[var(--text-muted)] mb-1">Protocol Status</p>
            <StatusLabel status="Under Development" />
          </div>

          <div>
            <p className="font-mono text-xs text-[var(--text-muted)] mb-1">Network Status</p>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {loading
                ? 'Checking endpoint...'
                : status?.connected
                  ? 'RPC Connected'
                  : 'Pre-Devnet (Go Core)'}
            </p>
          </div>

          <div>
            <p className="font-mono text-xs text-[var(--text-muted)] mb-1">Latest Block</p>
            <p className="font-mono text-sm font-medium text-[var(--text-primary)] tabular-nums">
              {status?.connected && status.latestBlockHeight !== null
                ? `#${status.latestBlockHeight.toLocaleString()}`
                : 'Awaiting Devnet'}
            </p>
          </div>

          <div>
            <p className="font-mono text-xs text-[var(--text-muted)] mb-1">Consensus</p>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              PBFT + Class-Group VDF
            </p>
          </div>

          <div>
            <p className="font-mono text-xs text-[var(--text-muted)] mb-1">Open Source</p>
            <p className="text-sm font-medium text-[var(--text-primary)]">MIT License (Go)</p>
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-3">
            <a
              href="https://github.com/sphinxfndorg/protocol"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-[var(--accent-cyan)] hover:underline whitespace-nowrap"
            >
              GitHub Repository
            </a>
            <button
              type="button"
              onClick={() => void loadStatus()}
              disabled={loading}
              aria-label="Refresh protocol status"
              title="Refresh protocol status"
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
