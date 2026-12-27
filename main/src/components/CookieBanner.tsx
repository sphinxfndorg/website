import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cookie, SlidersHorizontal, X } from 'lucide-react';
import { useCookieConsent } from '../context/CookieConsentContext';
import { useLanguage } from '../context/LanguageContext';

export function CookieBanner() {
  const { t } = useLanguage();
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
          aria-label={t.cookies.title}
          className="fixed bottom-0 inset-x-0 z-50 border-t border-[var(--border-strong)] bg-[var(--bg-surface)]/95 backdrop-blur-md shadow-[0_-12px_36px_rgba(0,0,0,0.35)]"
        >
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 sm:py-12 md:py-16 min-h-[160px] sm:min-h-[200px] md:min-h-[240px] flex items-center">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 w-full">
              <div className="flex items-start sm:items-center gap-3.5 max-w-3xl">
                <Cookie
                  className="w-5 h-5 text-[var(--accent-cyan)] shrink-0 mt-0.5 sm:mt-0"
                  aria-hidden="true"
                />
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  {t.cookies.body}{' '}
                  <Link
                    to="/legal/cookies"
                    className="text-[var(--text-primary)] hover:text-[var(--accent-cyan)] underline underline-offset-2 font-medium transition-colors"
                  >
                    {t.cookies.findOutMore}.
                  </Link>
                </p>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={rejectOptional}
                  className="px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t.cookies.rejectOptional}
                </button>
                <button
                  type="button"
                  onClick={acceptAll}
                  className="px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t.cookies.acceptAll}
                </button>
                <button
                  type="button"
                  onClick={openSettings}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.cookies.customize}</span>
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div className="w-full max-w-2xl rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-5 border-b border-[var(--border-subtle)]">
              <h2
                id="cookie-settings-title"
                className="text-lg font-semibold text-[var(--text-primary)]"
              >
                {t.cookies.settingsTitle}
              </h2>
              <button
                type="button"
                onClick={closeSettings}
                aria-label={t.cookies.closeSettings}
                className="p-2 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[65vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {t.cookies.essential}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                    {t.cookies.essentialDesc}
                  </p>
                </div>
                <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400 shrink-0 whitespace-nowrap">
                  {t.cookies.alwaysOn}
                </span>
              </div>

              <label className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)] cursor-pointer">
                <div>
                  <span className="block text-sm font-medium text-[var(--text-primary)]">
                    {t.cookies.analytics}
                  </span>
                  <span className="block text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                    {t.cookies.analyticsDesc}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[var(--accent-cyan)] cursor-pointer shrink-0"
                />
              </label>

              <label className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)] cursor-pointer">
                <div>
                  <span className="block text-sm font-medium text-[var(--text-primary)]">
                    {t.cookies.functional}
                  </span>
                  <span className="block text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                    {t.cookies.functionalDesc}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={functional}
                  onChange={(e) => setFunctional(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[var(--accent-cyan)] cursor-pointer shrink-0"
                />
              </label>

              <label className="flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <span className="block text-sm font-medium text-[var(--text-primary)]">
                    {t.cookies.marketing}
                  </span>
                  <span className="block text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                    {t.cookies.marketingDesc}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={marketing}
                  onChange={(e) => setMarketing(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[var(--accent-cyan)] cursor-pointer shrink-0"
                />
              </label>

              <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--text-muted)]">
                <Link
                  to="/legal/cookies"
                  onClick={closeSettings}
                  className="text-[var(--accent-cyan)] hover:underline underline-offset-2"
                >
                  {t.cookies.cookiePolicy}
                </Link>
                <span aria-hidden="true">·</span>
                <Link
                  to="/legal/privacy"
                  onClick={closeSettings}
                  className="text-[var(--accent-cyan)] hover:underline underline-offset-2"
                >
                  {t.cookies.privacyPolicy}
                </Link>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-end gap-3 bg-[var(--bg-elevated)]/60">
              <button
                type="button"
                onClick={rejectOptional}
                className="px-4 py-2 min-h-[40px] text-xs sm:text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] cursor-pointer whitespace-nowrap"
              >
                {t.cookies.rejectOptional}
              </button>
              <button
                type="button"
                onClick={acceptAll}
                className="px-4 py-2 min-h-[40px] text-xs sm:text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] cursor-pointer whitespace-nowrap"
              >
                {t.cookies.acceptAll}
              </button>
              <button
                type="button"
                onClick={() => savePreferences({ analytics, functional, marketing })}
                className="px-5 py-2 min-h-[40px] text-xs sm:text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                {t.cookies.savePreferences}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
