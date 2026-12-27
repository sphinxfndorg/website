import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Fingerprint,
  KeyRound,
  LifeBuoy,
  Lock,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  downloadTextFile,
  hardenedAuthService,
  type HardenedAuthStatus,
} from '../../services/hardenedAuthService';
import { useLanguage } from '../../context/LanguageContext';
import { AUTH_UI_I18N } from '../../data/i18nContent';

interface WizardProps {
  user: User;
  isOwner?: boolean;
  onComplete: (sessionToken: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function HardenedRegistrationWizard({
  user,
  isOwner = false,
  onComplete,
  onSignOut,
}: WizardProps) {
  const { language, t } = useLanguage();
  const ui = AUTH_UI_I18N[language];
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [wordlist, setWordlist] = useState<'english' | 'bahasa'>('english');
  const [challengeId, setChallengeId] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [fingerprint, setFingerprint] = useState('');
  const [phraseDownloaded, setPhraseDownloaded] = useState(false);
  const [phraseConfirmed, setPhraseConfirmed] = useState(false);
  const [phraseReentry, setPhraseReentry] = useState('');

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [otpauthUrl, setOtpauthUrl] = useState('');
  const [totpSecret, setTotpSecret] = useState('');
  const [secretCopied, setSecretCopied] = useState(false);
  const [totpCode, setTotpCode] = useState('');

  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [codesDownloaded, setCodesDownloaded] = useState(false);
  const [codesConfirmed, setCodesConfirmed] = useState(false);
  const [pendingSessionToken, setPendingSessionToken] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleGeneratePhrase = async (selectedList: 'english' | 'bahasa' = wordlist) => {
    setError('');
    setBusy(true);
    try {
      const res = await hardenedAuthService.startPassphraseRegistration(user, selectedList);
      setChallengeId(res.challengeId);
      setPassphrase(res.passphrase);
      setFingerprint(res.passphraseFingerprint);
      setPhraseDownloaded(false);
      setPhraseConfirmed(false);
      setPhraseReentry('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate recovery phrase.');
    } finally {
      setBusy(false);
    }
  };

  // Auto-generate the server SIPS-0003 passphrase immediately on entering Step 1
  // so the user/admin sees the phrase, download .txt button, and checklist right away.
  useEffect(() => {
    if (step === 1 && !passphrase) {
      void handleGeneratePhrase(wordlist);
    }
  }, [step]);

  const handleDownloadPhrase = () => {
    downloadTextFile(
      'sphinx-recovery-phrase.txt',
      `Sphinx Protocol Recovery Phrase\nAccount: ${user.email}\nFingerprint: ${fingerprint}\n\n${passphrase}\n\nKeep this file offline and never share it.`
    );
    setPhraseDownloaded(true);
  };

  const handleProceedToTotp = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await hardenedAuthService.initTotpRegistration(
        user,
        challengeId,
        phraseReentry.trim()
      );
      setChallengeId(res.challengeId);
      setQrDataUrl(res.qrDataUrl);
      setOtpauthUrl(res.otpauthUrl);
      setTotpSecret(res.secret);
      setSecretCopied(false);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to initialize authenticator.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyTotp = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await hardenedAuthService.completeRegistration(
        user,
        challengeId,
        totpCode.trim()
      );
      setRecoveryCodes(res.recoveryCodes);
      setPendingSessionToken(res.sessionToken);
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid authenticator code.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadCodes = () => {
    downloadTextFile(
      'sphinx-recovery-codes.txt',
      `Sphinx Protocol Recovery Codes (Single Use)\nAccount: ${user.email}\n\n${recoveryCodes.join('\n')}\n\nKeep this file offline and never share these codes.\n`
    );
    setCodesDownloaded(true);
  };

  const handleFinish = async () => {
    setBusy(true);
    try {
      await onComplete(pendingSessionToken);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="min-h-[calc(100vh-4rem)] flex items-center justify-center py-12 px-4 sm:px-6 bg-protocol-grid">
      <div className="w-full max-w-2xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl p-6 sm:p-10 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
              {isOwner ? `${ui.ownerSetupBadge} · ` : ''}
              {t.auth.stepOf.replace('{step}', String(step))}
            </p>
            <h1 className="text-2xl font-bold text-[var(--text-primary)] mt-1">
              {step === 1
                ? t.auth.step1Title
                : step === 2
                  ? t.auth.step2Title
                  : t.auth.step3Title}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] underline cursor-pointer"
          >
            {t.auth.signOut}
          </button>
        </div>

        {/* Simple step progress indicator */}
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-colors ${
                step >= idx ? 'bg-[var(--accent-cyan)]' : 'bg-[var(--bg-elevated)]'
              }`}
            />
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-5">
            <div
              role="note"
              className="flex items-start gap-3 rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 leading-relaxed"
            >
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{t.auth.passphraseWarning}</span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-[var(--text-muted)]">{t.auth.wordlistLabel}</span>
                {(['english', 'bahasa'] as const).map((wl) => (
                  <button
                    key={wl}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setWordlist(wl);
                      void handleGeneratePhrase(wl);
                    }}
                    className={`px-3 py-1.5 rounded-md border capitalize cursor-pointer disabled:opacity-60 ${
                      wordlist === wl
                        ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan)] text-slate-950 font-semibold'
                        : 'border-[var(--border-strong)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {wl}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGeneratePhrase(wordlist)}
                className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                <span>{t.auth.regeneratePhrase}</span>
              </button>
            </div>

            {!passphrase ? (
              <div className="p-8 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-center text-xs text-[var(--text-muted)]">
                {ui.generatingPhrase}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
                  {passphrase.split(' ').map((word, idx) => (
                    <div
                      key={`${word}-${idx}`}
                      className="flex items-center gap-2 px-2.5 py-2 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-mono"
                    >
                      <span className="text-[var(--text-muted)]">{idx + 1}.</span>
                      <span className="text-[var(--text-primary)]">{word}</span>
                    </div>
                  ))}
                </div>
                <p className="font-mono text-xs text-[var(--text-muted)]">
                  {ui.fingerprintLabel} <span className="text-[var(--accent-cyan)]">{fingerprint}</span>
                </p>

                <button
                  type="button"
                  onClick={handleDownloadPhrase}
                  className={`w-full h-11 inline-flex items-center justify-center gap-2 rounded-md border text-sm font-semibold transition-colors cursor-pointer ${
                    phraseDownloaded
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-[var(--accent-cyan)] bg-[var(--bg-elevated)] text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/10'
                  }`}
                >
                  {phraseDownloaded ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>
                    {phraseDownloaded
                      ? t.auth.downloadPassphraseDone
                      : t.auth.downloadPassphraseBtn}
                  </span>
                </button>

                <label
                  className={`flex items-start gap-3 p-3.5 rounded-lg border text-xs leading-relaxed transition-colors cursor-pointer ${
                    phraseConfirmed
                      ? 'border-emerald-500/50 bg-emerald-500/10 text-[var(--text-primary)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    required
                    checked={phraseConfirmed}
                    onChange={(e) => setPhraseConfirmed(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[var(--accent-cyan)] shrink-0 cursor-pointer"
                  />
                  <span>{t.auth.passphraseChecklist}</span>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Re-enter your 12-word passphrase to verify backup
                  </span>
                  <textarea
                    rows={2}
                    required
                    spellCheck={false}
                    autoComplete="off"
                    value={phraseReentry}
                    onChange={(e) => setPhraseReentry(e.target.value)}
                    placeholder="Type or paste the 12 words shown above in exact order"
                    className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-cyan)]"
                  />
                </label>

                <button
                  type="button"
                  disabled={
                    !phraseDownloaded ||
                    !phraseConfirmed ||
                    phraseReentry.trim().split(/\s+/).filter(Boolean).length !== 12 ||
                    busy
                  }
                  onClick={() => void handleProceedToTotp()}
                  className="w-full h-11 rounded-md bg-[var(--accent-cyan)] text-slate-950 text-sm font-semibold hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  {busy ? ui.preparingTotp : t.auth.continueToTotp}
                </button>
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <form onSubmit={handleVerifyTotp} className="space-y-5">
            <p className="text-sm text-[var(--text-secondary)]">{ui.totpScanDesc}</p>
            <div className="flex flex-col sm:flex-row items-center gap-6 p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt="TOTP setup QR code"
                  className="w-44 h-44 rounded-lg bg-white p-2 shrink-0"
                />
              )}
              <div className="space-y-3 min-w-0 flex-1 w-full">
                {otpauthUrl.startsWith('otpauth://totp/') && (
                  <a
                    href={otpauthUrl}
                    className="w-full h-10 px-4 inline-flex items-center justify-center gap-2 rounded-md border border-[var(--accent-cyan)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/10 transition-colors whitespace-nowrap"
                  >
                    <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{ui.openAuthenticatorLinkBtn}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </a>
                )}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-[var(--text-muted)]">{ui.manualSetupKey}</p>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(totpSecret);
                        setSecretCopied(true);
                        window.setTimeout(() => setSecretCopied(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 text-xs text-[var(--accent-cyan)] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {secretCopied ? (
                        <Check className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3 h-3" aria-hidden="true" />
                      )}
                      <span>{secretCopied ? ui.copiedSetupKeyBtn : ui.copySetupKeyBtn}</span>
                    </button>
                  </div>
                  <code className="block break-all rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--accent-cyan)]">
                    {totpSecret}
                  </code>
                </div>
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {ui.sixDigitCode}
              </span>
              <input
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="one-time-code"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full h-12 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 font-mono text-lg tracking-[0.35em] text-center text-[var(--text-primary)]"
              />
            </label>

            <button
              type="submit"
              disabled={busy || totpCode.length !== 6}
              className="w-full h-11 rounded-md bg-[var(--accent-cyan)] text-slate-950 text-sm font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {busy ? ui.verifying : t.auth.verifyAndGenCodes}
            </button>
          </form>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div
              role="note"
              className="flex items-start gap-3 rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 leading-relaxed"
            >
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{t.auth.codesWarning}</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 p-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono text-xs sm:text-sm text-[var(--accent-cyan)]">
              {recoveryCodes.map((code) => (
                <div
                  key={code}
                  className="px-3 py-2 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center"
                >
                  {code}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleDownloadCodes}
              className={`w-full h-11 inline-flex items-center justify-center gap-2 rounded-md border text-sm font-semibold transition-colors cursor-pointer ${
                codesDownloaded
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-[var(--accent-cyan)] bg-[var(--bg-elevated)] text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/10'
              }`}
            >
              {codesDownloaded ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>
                {codesDownloaded ? t.auth.downloadCodesDone : t.auth.downloadCodesBtn}
              </span>
            </button>

            <label
              className={`flex items-start gap-3 p-3.5 rounded-lg border text-xs leading-relaxed transition-colors cursor-pointer ${
                codesConfirmed
                  ? 'border-emerald-500/50 bg-emerald-500/10 text-[var(--text-primary)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
              }`}
            >
              <input
                type="checkbox"
                required
                checked={codesConfirmed}
                onChange={(e) => setCodesConfirmed(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[var(--accent-cyan)] shrink-0 cursor-pointer"
              />
              <span>{t.auth.codesChecklist}</span>
            </label>

            <button
              type="button"
              disabled={!codesDownloaded || !codesConfirmed || busy}
              onClick={() => void handleFinish()}
              className="w-full h-11 rounded-md bg-[var(--accent-cyan)] text-slate-950 text-sm font-semibold hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              {t.auth.enterPortal}
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-400"
          >
            {error}
          </div>
        )}
      </div>
    </section>
  );
}

interface GateProps {
  user: User;
  status: HardenedAuthStatus;
  onUnlocked: (sessionToken: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function HardenedLoginGate({ user, status, onUnlocked, onSignOut }: GateProps) {
  const { language, t } = useLanguage();
  const ui = AUTH_UI_I18N[language];
  const [tab, setTab] = useState<'totp' | 'recovery' | 'lost'>('totp');
  const [passphrase, setPassphrase] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');

  const [recoveryWordlist, setRecoveryWordlist] = useState<'english' | 'bahasa'>(status.wordlist || 'english');
  const [newPhrase, setNewPhrase] = useState('');
  const [newPhraseFingerprint, setNewPhraseFingerprint] = useState('');
  const [recoveryChallengeId, setRecoveryChallengeId] = useState('');
  const [downloadedNewPhrase, setDownloadedNewPhrase] = useState(false);
  const [confirmedNewPhrase, setConfirmedNewPhrase] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const canUsePasskey = status.passkeysCount > 0 && hardenedAuthService.supportsPasskeys();

  const handlePasskeyUnlock = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await hardenedAuthService.authenticateWithPasskey(user);
      await onUnlocked(res.sessionToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Passkey verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleTotpLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await hardenedAuthService.loginVerify(user, passphrase, totpCode.trim());
      setPassphrase('');
      setTotpCode('');
      await onUnlocked(res.sessionToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecoveryLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await hardenedAuthService.loginRecovery(user, passphrase, recoveryCode.trim());
      setPassphrase('');
      setRecoveryCode('');
      await onUnlocked(res.sessionToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Recovery code verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleLostPhraseStart = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await hardenedAuthService.startPassphraseRecovery(
        user,
        totpCode.trim(),
        recoveryCode.trim(),
        recoveryWordlist
      );
      setRecoveryChallengeId(res.challengeId);
      setNewPhrase(res.passphrase);
      setNewPhraseFingerprint(res.passphraseFingerprint);
      setDownloadedNewPhrase(false);
      setConfirmedNewPhrase(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify recovery credentials.');
    } finally {
      setBusy(false);
    }
  };

  const handleLostPhraseConfirm = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await hardenedAuthService.confirmPassphraseRecovery(user, recoveryChallengeId);
      await onUnlocked(res.sessionToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete recovery.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="min-h-[calc(100vh-4rem)] flex items-center justify-center py-12 px-4 sm:px-6 bg-protocol-grid">
      <div className="w-full max-w-xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl p-6 sm:p-10 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
              <Lock className="w-3.5 h-3.5" />
              <span>{status.isOwner ? ui.ownerSessionLock : ui.sessionLock}</span>
            </div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">{ui.unlockTitle}</h1>
            <p className="text-xs text-[var(--text-muted)]">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] underline cursor-pointer"
          >
            {t.auth.signOut}
          </button>
        </div>

        {canUsePasskey && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handlePasskeyUnlock()}
            className="w-full h-12 inline-flex items-center justify-center gap-2 rounded-md bg-[var(--accent-cyan)] text-slate-950 text-sm font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            <Fingerprint className="w-5 h-5" />
            <span>{ui.unlockPasskeyBtn}</span>
          </button>
        )}

        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs">
          {[
            { id: 'totp' as const, label: ui.tabTotp, icon: Smartphone },
            { id: 'recovery' as const, label: ui.tabRecovery, icon: KeyRound },
            { id: 'lost' as const, label: ui.tabLost, icon: LifeBuoy },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setTotpCode('');
                  setRecoveryCode('');
                  setError('');
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-md font-medium transition-colors cursor-pointer ${
                  tab === item.id
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </div>

        {tab === 'totp' && (
          <form onSubmit={handleTotpLogin} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {ui.recoveryPhraseLabel}
              </span>
              <textarea
                required
                rows={2}
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="word1 word2 word3 ... word12"
                className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent-cyan)] focus:outline-none"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {ui.totpCodeLabel}
              </span>
              <input
                required
                inputMode="numeric"
                maxLength={6}
                autoComplete="one-time-code"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full h-11 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-base tracking-[0.3em] text-center text-[var(--text-primary)]"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-md bg-[var(--accent-cyan)] text-slate-950 text-sm font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {busy ? ui.verifying : ui.unlockSessionBtn}
            </button>
          </form>
        )}

        {tab === 'recovery' && (
          <form onSubmit={handleRecoveryLogin} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {ui.recoveryPhraseLabel}
              </span>
              <textarea
                required
                rows={2}
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="word1 word2 word3 ... word12"
                className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {ui.singleUseCodeLabel}
              </span>
              <input
                required
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                placeholder="XXXX-XXXX-XXXX"
                className="w-full h-11 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-sm tracking-wider text-center text-[var(--text-primary)]"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-md bg-[var(--accent-cyan)] text-slate-950 text-sm font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {busy ? ui.verifying : ui.unlockRecoveryBtn}
            </button>
          </form>
        )}

        {tab === 'lost' &&
          (!newPhrase ? (
            <form onSubmit={handleLostPhraseStart} className="space-y-4">
              <p className="text-xs text-[var(--text-secondary)]">{ui.lostPhraseDesc}</p>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[var(--text-muted)]">{t.auth.wordlistLabel}</span>
                {(['english', 'bahasa'] as const).map((wl) => (
                  <button
                    key={wl}
                    type="button"
                    onClick={() => setRecoveryWordlist(wl)}
                    className={`px-3 py-1.5 rounded-md border capitalize cursor-pointer ${
                      recoveryWordlist === wl
                        ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan)] text-slate-950 font-semibold'
                        : 'border-[var(--border-strong)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {wl}
                  </button>
                ))}
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  {ui.totpCodeLabel}
                </span>
                <input
                  required
                  inputMode="numeric"
                  maxLength={6}
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full h-11 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-base tracking-[0.3em] text-center text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  {ui.unusedCodeLabel}
                </span>
                <input
                  required
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                  placeholder="XXXX-XXXX-XXXX"
                  className="w-full h-11 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-sm tracking-wider text-center text-[var(--text-primary)]"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-md bg-[var(--accent-cyan)] text-slate-950 text-sm font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {busy ? ui.verifying : ui.genReplacementBtn}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
                {newPhrase.split(' ').map((word, idx) => (
                  <div
                    key={`${word}-${idx}`}
                    className="flex items-center gap-2 px-2.5 py-2 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-mono"
                  >
                    <span className="text-[var(--text-muted)]">{idx + 1}.</span>
                    <span className="text-[var(--accent-cyan)]">{word}</span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  downloadTextFile(
                    'sphinx-recovery-phrase-new.txt',
                    `Sphinx Protocol Recovery Phrase (Replacement)\nAccount: ${user.email}\nFingerprint: ${newPhraseFingerprint}\n\n${newPhrase}\n\nKeep this file offline and never share it.\n`
                  );
                  setDownloadedNewPhrase(true);
                }}
                className={`w-full h-10 inline-flex items-center justify-center gap-2 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                  downloadedNewPhrase
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                    : 'border-[var(--accent-cyan)] bg-[var(--bg-elevated)] text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/10'
                }`}
              >
                {downloadedNewPhrase ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>
                  {downloadedNewPhrase ? ui.downloadedNewPhrase : ui.downloadNewPhraseBtn}
                </span>
              </button>
              <label className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmedNewPhrase}
                  onChange={(e) => setConfirmedNewPhrase(e.target.checked)}
                  className="mt-0.5 accent-[var(--accent-cyan)]"
                />
                <span>{ui.confirmNewPhraseChecklist}</span>
              </label>
              <button
                type="button"
                disabled={!downloadedNewPhrase || !confirmedNewPhrase || busy}
                onClick={() => void handleLostPhraseConfirm()}
                className="w-full h-11 rounded-md bg-[var(--accent-cyan)] text-slate-950 text-sm font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {ui.confirmAndUnlockBtn}
              </button>
            </div>
          ))}

        {error && (
          <div
            role="alert"
            className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-400"
          >
            {error}
          </div>
        )}

        <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-cyan)]" />
            {ui.protectedFooter}
          </span>
          <span>TTL: {status.sessionTtlMinutes / 60}h</span>
        </div>
      </div>
    </section>
  );
}
