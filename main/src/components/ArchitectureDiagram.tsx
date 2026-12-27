import { useState } from 'react';
import { ExternalLink, Layers } from 'lucide-react';
import { ARCHITECTURE_LAYERS, ArchitectureLayer } from '../data/protocol';
import { StatusLabel } from './StatusLabel';
import { useLanguage } from '../context/LanguageContext';
import { ARCHITECTURE_I18N } from '../data/i18nContent';

export function ArchitectureDiagram() {
  const { language } = useLanguage();
  const copy = ARCHITECTURE_I18N[language];
  const [activeLayer, setActiveLayer] = useState<ArchitectureLayer>(ARCHITECTURE_LAYERS[3]);
  const activeLocalized = copy.layers[activeLayer.id];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Stacked Layers */}
      <div className="lg:col-span-7 space-y-2" role="listbox" aria-label={copy.ariaLabel}>
        {ARCHITECTURE_LAYERS.map((layer) => {
          const isSelected = activeLayer.id === layer.id;
          const loc = copy.layers[layer.id];
          return (
            <button
              key={layer.id}
              type="button"
              role="option"
              aria-selected={isSelected}
              onMouseEnter={() => setActiveLayer(layer)}
              onClick={() => setActiveLayer(layer)}
              className={`w-full text-left rounded-lg border px-4 py-3.5 transition-colors cursor-pointer flex items-center justify-between gap-4 ${
                isSelected
                  ? 'border-[var(--accent-cyan)] bg-[var(--bg-elevated)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums shrink-0">
                  L{layer.layerOrder}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {loc?.name || layer.name}
                  </div>
                  <div className="font-mono text-xs text-[var(--text-muted)] truncate">
                    {layer.shortTag}
                  </div>
                </div>
              </div>
              <StatusLabel status={layer.status} />
            </button>
          );
        })}
      </div>

      {/* Inspection Panel */}
      <div className="lg:col-span-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 lg:sticky lg:top-24">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="inline-flex items-center gap-2 font-mono text-xs text-[var(--accent-cyan)]">
            <Layers className="w-4 h-4" aria-hidden="true" />
            <span>{copy.specLabel.replace('{n}', String(activeLayer.layerOrder))}</span>
          </div>
          <StatusLabel status={activeLayer.status} />
        </div>

        <h3 className="text-xl font-semibold text-[var(--text-primary)] mb-2">
          {activeLocalized?.name || activeLayer.name}
        </h3>
        <p className="font-mono text-xs text-[var(--text-muted)] mb-4">
          {activeLayer.shortTag}
        </p>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-5">
          {activeLocalized?.summary || activeLayer.summary}
        </p>

        <div className="border-t border-[var(--border-subtle)] pt-4 mb-5">
          <h4 className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)] mb-3">
            {copy.componentsHeading}
          </h4>
          <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
            {activeLayer.details.map((detail) => (
              <li key={detail} className="flex items-start gap-2">
                <span className="text-[var(--accent-cyan)] mt-1" aria-hidden="true">·</span>
                <span>{detail}</span>
              </li>
            ))}
          </ul>
        </div>

        <a
          href={activeLayer.repoRef}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--accent-cyan)] hover:underline"
        >
          <span>{copy.inspectRepo}</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
