import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  ExternalLink,
  LogIn,
  Mail,
  UserPlus,
} from 'lucide-react';
import { useFirebaseAuth } from '../../context/FirebaseAuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { AUTH_UI_I18N, localizeFirebaseAuthError } from '../../data/i18nContent';

interface AuthScreenProps {
  initialAudience?: 'user' | 'admin';
  initialMode?: 'login' | 'register';
}

type AuthTab = 'login' | 'register';

const SIPS0003_URL = 'https://github.com/sphinx-core/sips/tree/main/.github/workflows/sips0003';

export function AuthScreen({ initialMode = 'login' }: AuthScreenProps) {
  const { language, t } = useLanguage();
  const ui = AUTH_UI_I18N[language];
  const {
    signInWithGoogle,
    signInWithGoogleRedirect,
    resetPassword,
    authError,
    authErrorCode,
    clearAuthError,
  } = useFirebaseAuth();

  const [tab, setTab] = useState<AuthTab>(initialMode === 'register' ? 'register' : 'login');
  const [view, setView] = useState<'main' | 'reset'>('main');
  const [emailHint, setEmailHint] = useState('');
  const [localError, setLocalError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTab(initialMode === 'register' ? 'register' : 'login');
    setView('main');
  }, [initialMode]);

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setView('main');
    setLocalError('');
    setNotice('');
    clearAuthError();
  };

  const handleGoogleContinue = async () => {
    setLocalError('');
    setNotice('');
    clearAuthError();
    setBusy(true);
    try {
      await signInWithGoogle(emailHint);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : ui.errGenericGoogle);
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleRedirect = async () => {
    setLocalError('');
    setNotice('');
    clearAuthError();
    setBusy(true);
    try {
      await signInWithGoogleRedirect(emailHint);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : ui.errGenericGoogle);
    } finally {
      setBusy(false);
    }
  };

  const handleResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError('');
    setNotice('');
    clearAuthError();
    setBusy(true);
    try {
      await resetPassword(emailHint);
      setNotice(ui.resetNotice);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : ui.errResetEmail);
    } finally {
      setBusy(false);
    }
  };

  const errorMessage = localError || localizeFirebaseAuthError(language, authErrorCode, authError);
  const showRedirectButton =
    authErrorCode === 'auth/popup-blocked' ||
    authErrorCode === 'auth/popup-closed-by-user' ||
    authErrorCode === 'auth/operation-not-supported-in-this-environment';

  const isRegister = tab === 'register';

  return (
    <section className="min-h-[calc(100vh-4rem)] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-protocol-grid">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden shadow-xl">
        {/* Left Column: Contextual Guide */}
        <aside className="lg:col-span-5 bg-[var(--bg-elevated)] border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] p-8 sm:p-10 flex flex-col justify-between gap-10">
          <div className="space-y-8">
            <div className="space-y-3">
              <p className="text-xs font-medium tracking-wide text-[var(--accent-cyan)]">
                {isRegister ? ui.newAccountEyebrow : ui.unifiedEyebrow}
              </p>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)] leading-tight">
                {isRegister ? ui.userHeadline : ui.accessHeadline}
              </h1>
            </div>

            {isRegister ? (
              <ol className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                <li className="py-4 flex items-baseline gap-4">
                  <span className="font-mono text-xs text-[var(--accent-cyan)] tabular-nums shrink-0">
                    01
                  </span>
                  <span className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {ui.step1Hint}
                  </span>
                </li>
                <li className="py-4 flex items-baseline gap-4">
                  <span className="font-mono text-xs text-[var(--accent-cyan)] tabular-nums shrink-0">
                    02
                  </span>
                  <span className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {ui.step2Prefix}{' '}
                    <a
                      href={SIPS0003_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--text-primary)] underline decoration-[var(--accent-cyan)]/60 underline-offset-4 hover:text-[var(--accent-cyan)] transition-colors"
                    >
                      SIPS-0003
                    </a>{' '}
                    {ui.step2Suffix}
                  </span>
                </li>
                <li className="py-4 flex items-baseline gap-4">
                  <span className="font-mono text-xs text-[var(--accent-cyan)] tabular-nums shrink-0">
                    03
                  </span>
                  <span className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {ui.step3Hint}
                  </span>
                </li>
                <li className="py-4 flex items-baseline gap-4">
                  <span className="font-mono text-xs text-[var(--accent-cyan)] tabular-nums shrink-0">
                    04
                  </span>
                  <span className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {ui.step4User}
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                <li className="py-4 flex items-baseline gap-4">
                  <span className="font-mono text-xs text-[var(--accent-cyan)] tabular-nums shrink-0">
                    01
                  </span>
                  <span className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {ui.accessStep1}
                  </span>
                </li>
                <li className="py-4 flex items-baseline gap-4">
                  <span className="font-mono text-xs text-[var(--accent-cyan)] tabular-nums shrink-0">
                    02
                  </span>
                  <span className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {ui.accessStep2}
                  </span>
                </li>
                <li className="py-4 flex items-baseline gap-4">
                  <span className="font-mono text-xs text-[var(--accent-cyan)] tabular-nums shrink-0">
                    03
                  </span>
                  <span className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    {ui.accessStep3}
                  </span>
                </li>
              </ol>
            )}
          </div>

          <div className="flex items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
            <span>Sphinx Protocol</span>
            <a
              href={SIPS0003_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-colors whitespace-nowrap shrink-0"
            >
              <span>{ui.sipsSpecLink}</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </aside>

        {/* Right Column: User Access / Register Segmented Control & Form */}
        <div className="lg:col-span-7 p-8 sm:p-10 lg:p-12 flex flex-col justify-between gap-8">
          <div className="space-y-8">
            {/* Segmented Mode Switcher: User Access | Register */}
            <div
              role="tablist"
              aria-label="Account access mode"
              className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={view === 'main' && tab === 'login'}
                onClick={() => switchTab('login')}
                className={`h-10 px-4 rounded-lg inline-flex items-center justify-center gap-2 text-sm font-medium whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer ${
                  view === 'main' && tab === 'login'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{ui.tabUserAccess}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === 'main' && tab === 'register'}
                onClick={() => switchTab('register')}
                className={`h-10 px-4 rounded-lg inline-flex items-center justify-center gap-2 text-sm font-medium whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer ${
                  view === 'main' && tab === 'register'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{ui.tabRegister}</span>
              </button>
            </div>

            {/* Active Heading */}
            <div className="space-y-1.5">
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                {view === 'reset'
                  ? ui.resetTitle
                  : isRegister
                    ? ui.registerTitle
                    : t.auth.welcomeBack}
              </h2>
              {view === 'reset' && (
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-lg">
                  {ui.resetSub}
                </p>
              )}
            </div>

            {/* Primary Form / Action */}
            {view === 'main' ? (
              <div className="space-y-5">
                <label className="block space-y-2">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    {ui.emailHintLabel}{' '}
                    <span className="text-[var(--text-muted)] font-normal">{ui.optionalTag}</span>
                  </span>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="email"
                      autoComplete="email"
                      value={emailHint}
                      onChange={(e) => setEmailHint(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-cyan)] focus:outline-none transition-colors"
                    />
                  </div>
                </label>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleGoogleContinue()}
                  className="w-full h-12 px-6 inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent-cyan)] text-slate-950 text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <span>
                    {busy
                      ? ui.openingGoogle
                      : isRegister
                        ? ui.startRegisterBtn
                        : t.auth.continueGoogle}
                  </span>
                  {!busy && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
                </button>

                {showRedirectButton && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleGoogleRedirect()}
                    className="w-full h-11 px-4 inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--accent-cyan)]/50 bg-[var(--bg-elevated)] text-xs font-medium text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/10 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <span>{ui.redirectFallbackBtn}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                )}

                <p className="text-xs text-[var(--text-muted)] leading-relaxed pt-1">
                  <strong className="font-medium text-[var(--text-secondary)]">
                    {ui.policyLabel}
                  </strong>{' '}
                  {ui.policyBody}
                </p>
              </div>
            ) : (
              <form onSubmit={handleResetSubmit} className="space-y-5">
                <label className="block space-y-2">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    {ui.emailAddressLabel}
                  </span>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={emailHint}
                      onChange={(e) => setEmailHint(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-cyan)] focus:outline-none transition-colors"
                    />
                  </div>
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full h-12 px-6 inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent-cyan)] text-slate-950 text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <span>{busy ? ui.sending : ui.sendRecoveryEmail}</span>
                  {!busy && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
                </button>
              </form>
            )}

            {errorMessage && (
              <p
                role="alert"
                className="text-xs text-rose-600 dark:text-rose-400 pt-2 border-t border-rose-500/30 leading-relaxed"
              >
                {errorMessage}
              </p>
            )}

            {notice && (
              <p
                role="status"
                className="text-xs text-cyan-700 dark:text-cyan-300 pt-2 border-t border-cyan-500/30 leading-relaxed"
              >
                {notice}
              </p>
            )}
          </div>

          {/* Bottom Utility Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
            {view === 'main' ? (
              <button
                type="button"
                onClick={() => {
                  setView('reset');
                  setLocalError('');
                  setNotice('');
                  clearAuthError();
                }}
                className="hover:text-[var(--text-primary)] underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.auth.forgotPassword}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setView('main');
                  setLocalError('');
                  setNotice('');
                  clearAuthError();
                }}
                className="hover:text-[var(--text-primary)] underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.auth.backToSignIn}
              </button>
            )}

            <button
              type="button"
              onClick={() => switchTab(isRegister ? 'login' : 'register')}
              className="text-[var(--accent-cyan)] hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
            >
              {isRegister ? ui.switchToAccess : ui.switchToRegister}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
