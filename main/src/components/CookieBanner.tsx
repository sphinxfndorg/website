import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, X } from 'lucide-react';
import { useCookieConsent } from '../context/CookieConsentContext';

export function CookieBanner() {
  const {
    preferences,
    bannerVisible,
    settingsOpen,
    acceptAll,
    rejectOptional,
    savePreferences,
    openSettings,
    closeSettings,
  } = useCookieConsent();

  const [analytics, setAnalytics] = useState(preferences?.analytics ?? false);
  const [functional, setFunctional] = useState(preferences?.functional ?? false);
  const [marketing, setMarketing] = useState(preferences?.marketing ?? false);

  useEffect(() => {
    if (preferences) {
      setAnalytics(preferences.analytics);
      setFunctional(preferences.functional);
      setMarketing(preferences.marketing);
    }
  }, [preferences, settingsOpen]);

  return (
    <>
      {bannerVisible && !settingsOpen && (
        <aside
          aria-label="Cookie consent"
          className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:max-w-xl z-50 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 backdrop-blur-md shadow-2xl p-5"
        >
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[var(--accent-cyan)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-1">
                Privacy &amp; Cookie Preferences
              </h2>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed mb-4">
                Essential storage keeps theme and consent preferences working. Optional analytics scripts remain disabled unless you consent. See our{' '}
                <Link to="/legal/cookies" className="text-[var(--accent-cyan)] underline underline-offset-2">
                  Cookie Policy
                </Link>{' '}
                and{' '}
                <Link to="/legal/privacy" className="text-[var(--accent-cyan)] underline underline-offset-2">
                  Privacy Policy
                </Link>
                .
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={acceptAll}
                  className="px-3.5 py-2 text-xs font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Accept All
                </button>
                <button
                  type="button"
                  onClick={rejectOptional}
                  className="px-3.5 py-2 text-xs font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors cursor-pointer"
                >
                  Reject Optional
                </button>
                <button
                  type="button"
                  onClick={openSettings}
                  className="px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  Settings
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      {settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-settings-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)]">
              <h2 id="cookie-settings-title" className="text-base font-semibold text-[var(--text-primary)]">
                Cookie &amp; Storage Settings
              </h2>
              <button
                type="button"
                onClick={closeSettings}
                aria-label="Close cookie settings"
                className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">Essential</p>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Always active for core navigation, theme state, and storing your consent choice.
                  </p>
                </div>
                <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400 shrink-0">
                  Always On
                </span>
              </div>

              <label className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)] cursor-pointer">
                <div>
                  <span className="block text-sm font-medium text-[var(--text-primary)]">Analytics</span>
                  <span className="block text-xs text-[var(--text-secondary)] mt-0.5">
                    Aggregated usage measurement (Google Analytics). Never loaded prior to consent.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[var(--accent-cyan)] cursor-pointer"
                />
              </label>

              <label className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)] cursor-pointer">
                <div>
                  <span className="block text-sm font-medium text-[var(--text-primary)]">Functional</span>
                  <span className="block text-xs text-[var(--text-secondary)] mt-0.5">
                    Remembers optional Explorer RPC endpoint preferences and documentation filters.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={functional}
                  onChange={(e) => setFunctional(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[var(--accent-cyan)] cursor-pointer"
                />
              </label>

              <label className="flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <span className="block text-sm font-medium text-[var(--text-primary)]">Marketing</span>
                  <span className="block text-xs text-[var(--text-secondary)] mt-0.5">
                    Optional campaign attribution tags. Currently unused on core protocol documentation.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={marketing}
                  onChange={(e) => setMarketing(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[var(--accent-cyan)] cursor-pointer"
                />
              </label>
            </div>

            <div className="px-6 py-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-end gap-2.5 bg-[var(--bg-elevated)]/50">
              <button
                type="button"
                onClick={rejectOptional}
                className="px-3.5 py-2 text-xs font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] cursor-pointer"
              >
                Reject Optional
              </button>
              <button
                type="button"
                onClick={() => savePreferences({ analytics, functional, marketing })}
                className="px-4 py-2 text-xs font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 cursor-pointer"
              >
                Save Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
