import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Download, ShieldCheck, Terminal, ArrowRight } from 'lucide-react';
import { PageMeta } from '../components/PageMeta';
import { PlatformLogo } from '../components/PlatformLogo';
import { useLanguage } from '../context/LanguageContext';
import {
  DOWNLOADS_PAGE_I18N,
  SOFTWARE_RELEASE_I18N,
  SOFTWARE_RELEASES,
  type SoftwareOs,
} from '../data/releases';
import { DOWNLOADS_EXTRA_I18N, localizePlatformText } from '../data/extraPageI18n';

function detectClientOs(): SoftwareOs | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('android')) return 'android';
  if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod')) return 'ios';
  if (ua.includes('win')) return 'windows';
  if (ua.includes('mac')) return 'macos';
  if (ua.includes('linux')) return 'linux';
  return null;
}

const OS_DISPLAY_NAME: Record<SoftwareOs, string> = {
  macos: 'macOS',
  windows: 'Windows',
  linux: 'Linux',
  android: 'Android',
  ios: 'iOS',
};

export function DownloadsPage() {
  const { language } = useLanguage();
  const copy = DOWNLOADS_PAGE_I18N[language];
  const extra = DOWNLOADS_EXTRA_I18N[language];
  const localizedProducts = SOFTWARE_RELEASE_I18N[language];
  const detectedOs = useMemo(() => detectClientOs(), []);
  const [selectedOs, setSelectedOs] = useState<'all' | SoftwareOs>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const osTabs: Array<{ key: 'all' | SoftwareOs; label: string }> = [
    { key: 'all', label: copy.filterAll },
    { key: 'macos', label: 'macOS' },
    { key: 'windows', label: 'Windows' },
    { key: 'linux', label: 'Linux' },
    { key: 'android', label: 'Android' },
    { key: 'ios', label: 'iOS' },
  ];

  const handleCopyHash = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Clipboard unavailable in restricted browser context.
    }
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

          <div className="pt-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-4 max-w-3xl flex gap-3">
            <ShieldCheck className="w-5 h-5 text-[var(--accent-gold)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--text-primary)]">{copy.noticeTitle}</p>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                {copy.noticeBody}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] self-start">
              {osTabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSelectedOs(tab.key)}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    selectedOs === tab.key
                      ? 'bg-[var(--accent-cyan)] text-slate-950 font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.key !== 'all' && <PlatformLogo os={tab.key} className="w-4 h-4 shrink-0" />}
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {detectedOs && (
              <p className="inline-flex items-center gap-2 font-mono text-xs text-[var(--text-muted)]">
                <span>{copy.detectedOs}:</span>
                <PlatformLogo os={detectedOs} className="w-4 h-4 shrink-0" />
                <span className="text-[var(--text-primary)]">{OS_DISPLAY_NAME[detectedOs]}</span>
              </p>
            )}
          </div>

          <div className="space-y-8">
            {SOFTWARE_RELEASES.map((release) => {
              const loc = localizedProducts[release.id];
              const visiblePlatforms =
                selectedOs === 'all'
                  ? release.platforms
                  : release.platforms.filter((p) => p.os === selectedOs);

              if (visiblePlatforms.length === 0) return null;

              const statusLabel =
                release.availability === 'available'
                  ? copy.statusAvailable
                  : release.availability === 'in_development'
                    ? copy.statusInDev
                    : copy.statusPlanned;

              const statusTone =
                release.availability === 'available'
                  ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
                  : release.availability === 'in_development'
                    ? 'text-[var(--accent-cyan)] border-[var(--accent-cyan)]/30 bg-[var(--accent-cyan)]/10'
                    : 'text-[var(--accent-gold)] border-[var(--accent-gold)]/30 bg-[var(--accent-gold)]/10';

              return (
                <article
                  key={release.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
                    <div className="space-y-2.5 max-w-3xl">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
                          {release.name}
                        </h2>
                        <span className="font-mono text-xs text-[var(--text-muted)] border border-[var(--border-subtle)] rounded px-2 py-0.5">
                          {release.version}
                        </span>
                        <span
                          className={`font-mono text-xs border rounded px-2 py-0.5 ${statusTone}`}
                        >
                          {statusLabel}
                        </span>
                      </div>
                      <p className="font-mono text-xs text-[var(--text-muted)]">
                        {loc?.targetPhase || release.targetPhase}
                        {release.releasedAt ? ` · ${release.releasedAt}` : ''}
                      </p>
                      <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                        {loc?.summary || release.summary}
                      </p>
                    </div>

                    <ul className="space-y-1.5 text-xs text-[var(--text-secondary)] lg:w-72 shrink-0">
                      {(loc?.highlights || release.highlights).map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span className="text-[var(--accent-cyan)] mt-0.5">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div
                    className={`grid grid-cols-1 gap-4 ${
                      visiblePlatforms.length === 1
                        ? 'md:grid-cols-1'
                        : 'md:grid-cols-2 lg:grid-cols-3'
                    }`}
                  >
                    {visiblePlatforms.map((platform) => {
                      const isDetected = detectedOs === platform.os;
                      const hashKey = `${release.id}-${platform.os}`;
                      const hasDownload = Boolean(platform.downloadUrl);

                      return (
                        <div
                          key={hashKey}
                          className={`rounded-lg border p-5 flex flex-col justify-between gap-4 ${
                            isDetected
                              ? 'border-[var(--accent-cyan)]/50 bg-[var(--bg-elevated)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50'
                          }`}
                        >
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-2.5 text-base font-semibold text-[var(--text-primary)]">
                                <PlatformLogo os={platform.os} className="w-6 h-6 shrink-0" />
                                <span>{platform.osLabel}</span>
                              </span>
                              {platform.fileSize && (
                                <span className="font-mono text-xs text-[var(--text-muted)]">
                                  {platform.fileSize}
                                </span>
                              )}
                            </div>

                            <dl className="space-y-1.5 text-xs">
                              <div className="flex justify-between gap-3">
                                <dt className="text-[var(--text-muted)]">{copy.architectureLabel}</dt>
                                <dd className="text-[var(--text-secondary)] text-right">
                                  {localizePlatformText(platform.architecture, language)}
                                </dd>
                              </div>
                              <div className="flex justify-between gap-3">
                                <dt className="text-[var(--text-muted)]">{copy.formatLabel}</dt>
                                <dd className="text-[var(--text-secondary)] text-right">
                                  {localizePlatformText(platform.packageFormat, language)}
                                </dd>
                              </div>
                              <div className="flex justify-between gap-3">
                                <dt className="text-[var(--text-muted)]">{copy.requirementsLabel}</dt>
                                <dd className="text-[var(--text-secondary)] text-right">
                                  {localizePlatformText(platform.minOs, language)}
                                </dd>
                              </div>
                            </dl>

                            <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                                  {copy.checksumLabel}
                                </span>
                                {platform.sha256 && (
                                  <button
                                    type="button"
                                    onClick={() => handleCopyHash(hashKey, platform.sha256!)}
                                    className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-cyan)] hover:underline cursor-pointer"
                                  >
                                    {copiedId === hashKey ? (
                                      <>
                                        <Check className="w-3 h-3" aria-hidden="true" />
                                        {copy.copiedHash}
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3 h-3" aria-hidden="true" />
                                        {copy.copyHash}
                                      </>
                                    )}
                                  </button>
                                )}
                              </div>
                              <p className="font-mono text-[11px] text-[var(--text-muted)] break-all">
                                {platform.sha256 || copy.checksumPending}
                              </p>
                            </div>
                          </div>

                          {hasDownload ? (
                            <a
                              href={platform.downloadUrl!}
                              rel="noopener noreferrer"
                              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity"
                            >
                              <Download className="w-4 h-4" aria-hidden="true" />
                              <span>
                                {copy.downloadBtn} ({platform.osLabel})
                              </span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              disabled
                              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-mono rounded-md border border-[var(--border-strong)] text-[var(--text-muted)] cursor-not-allowed"
                            >
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{copy.pendingBtn}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-[var(--accent-cyan)]">
                <Terminal className="w-4 h-4" aria-hidden="true" />
                <span className="font-mono text-xs uppercase tracking-wider">{extra.checksumTag}</span>
              </div>
              <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                {copy.verifyHeading}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {copy.verifyBody}
              </p>
            </div>
            <pre className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 font-mono text-xs text-[var(--accent-cyan)] overflow-x-auto shrink-0">
{`${extra.codeCommentWin}
Get-FileHash .\\spif-wallet-setup.exe -Algorithm SHA256

${extra.codeCommentUnix}
sha256sum ./spif-wallet-x86_64.AppImage`}
            </pre>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 text-sm text-[var(--text-secondary)]">
            <Link
              to="/blog/wallet-and-vault-desktop-security-architecture"
              className="inline-flex items-center gap-1.5 text-[var(--accent-cyan)] hover:underline"
            >
              <span>{extra.custodyLink}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link to="/security" className="hover:text-[var(--text-primary)] underline underline-offset-4">
              {extra.securityLink}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
