import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  Lock,
  ShieldAlert,
  Smartphone,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState, type FormEvent } from 'react';
import { portalAuth, type PortalUser } from '../../services/auth';
import { PortalApiError } from '../../services/portalApi';

export type InvestorWizardMode = 'register' | 'login';

interface InvestorAuthWizardProps {
  mode: InvestorWizardMode;
  idToken: string;
  userEmail: string;
  initialRegisterData?: {
    passphrase: string;
    passphraseFingerprint: string;
  };
  onComplete: (user: PortalUser) => Promise<void>;
  onSwitchToRegister?: () => void;
  onCancel: () => void;
}

function isSafeOtpAuthUrl(value: string): boolean {
  return value.startsWith('otpauth://totp/');
}

function downloadTextFile(filename: string, contents: string): void {
  const blob = new Blob([contents], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function InvestorAuthWizard({
  mode,
  idToken,
  userEmail,
  initialRegisterData,
  onComplete,
  onSwitchToRegister,
  onCancel,
}: InvestorAuthWizardProps) {
  // Register steps: 'passphrase' -> 'totp' -> 'codes' (Google step already completed)
  // Login steps: 'passphrase' -> 'mfa' (Google step already completed)
  const [step, setStep] = useState<'passphrase' | 'totp' | 'codes' | 'mfa'>(
    mode === 'register' ? 'passphrase' : 'passphrase'
  );

  // Registration state
  const [issuedPassphrase, setIssuedPassphrase] = useState(initialRegisterData?.passphrase || '');
  const [fingerprint, setFingerprint] = useState(initialRegisterData?.passphraseFingerprint || '');
  const [passphraseDownloaded, setPassphraseDownloaded] = useState(false);
  const [passphraseCopied, setPassphraseCopied] = useState(false);
  const [passphraseInput, setPassphraseInput] = useState('');

  const [totpSecret, setTotpSecret] = useState('');
  const [otpauthUrl, setOtpauthUrl] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [secretCopied, setSecretCopied] = useState(false);
  const [totpCode, setTotpCode] = useState('');

  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [codesDownloaded, setCodesDownloaded] = useState(false);
  const [codesCopied, setCodesCopied] = useState(false);
  const [codesConfirmed, setCodesConfirmed] = useState(false);

  // Login MFA state
  const [mfaTab, setMfaTab] = useState<'totp' | 'recovery'>('totp');
  const [mfaInput, setMfaInput] = useState('');
  const [showHoldForm, setShowHoldForm] = useState(false);
  const [holdReason, setHoldReason] = useState('');
  const [holdResult, setHoldResult] = useState<{ id: string; unlockAfter: string } | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (mode === 'register' && !issuedPassphrase) {
      let alive = true;
      setBusy(true);
      setError('');
      portalAuth
        .investorRegisterStart(idToken)
        .then((res) => {
          if (!alive) return;
          setIssuedPassphrase(res.passphrase);
          setFingerprint(res.passphraseFingerprint);
        })
        .catch((cause) => {
          if (!alive) return;
          setError(cause instanceof Error ? cause.message : 'Unable to start investor registration.');
        })
        .finally(() => {
          if (alive) setBusy(false);
        });
      return () => {
        alive = false;
      };
    }
    return undefined;
  }, [mode, idToken, issuedPassphrase]);

  useEffect(() => {
    let active = true;
    if (!otpauthUrl || !isSafeOtpAuthUrl(otpauthUrl)) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(otpauthUrl, { width: 220, margin: 2 })
      .then((dataUrl) => {
        if (active) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [otpauthUrl]);

  const handleDownloadPassphrase = () => {
    downloadTextFile(
      'sphinx-spx-passphrase.txt',
      `Sphinx SPX Investor Portal — 128-bit Recovery Passphrase\nAccount: ${userEmail}\nHost: ${window.location.hostname}\nFingerprint: ${fingerprint}\n\n${issuedPassphrase}\n\nKeep this file offline and never share it with anyone. It will not be shown again.\n`
    );
    setPassphraseDownloaded(true);
  };

  const handleRegisterVerifyPassphrase = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!passphraseDownloaded) {
      setError('Download your passphrase .txt backup file before continuing.');
      return;
    }
    setBusy(true);
    try {
      const res = await portalAuth.investorRegisterVerifyPassphrase(passphraseInput, true);
      if (!isSafeOtpAuthUrl(res.otpauthUrl)) {
        throw new Error('Server returned an invalid authenticator setup link.');
      }
      setIssuedPassphrase('');
      setPassphraseInput('');
      setTotpSecret(res.secret);
      setOtpauthUrl(res.otpauthUrl);
      setTotpCode('');
      setStep('totp');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Passphrase verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterVerifyTotp = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await portalAuth.investorRegisterVerifyTotp(totpCode.trim());
      setTotpSecret('');
      setOtpauthUrl('');
      setQrDataUrl('');
      setTotpCode('');
      setRecoveryCodes(res.recoveryCodes);
      setCodesDownloaded(false);
      setCodesConfirmed(false);
      setStep('codes');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Invalid 6-digit authenticator code.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadCodes = () => {
    downloadTextFile(
      'sphinx-spx-recovery-codes.txt',
      `Sphinx SPX Investor Portal — 10 Single-Use Recovery Codes (80-bit)\nAccount: ${userEmail}\nHost: ${window.location.hostname}\n\n${recoveryCodes.join('\n')}\n\nEach code can be used once to replace Google Authenticator only.\nYou will always still need Google Sign-In and your 128-bit passphrase.\nStore offline and never share these codes.\n`
    );
    setCodesDownloaded(true);
  };

  const handleRegisterComplete = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await portalAuth.investorRegisterComplete(codesDownloaded, codesConfirmed);
      setRecoveryCodes([]);
      await onComplete(res.user);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to finalize registration.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoginPassphrase = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await portalAuth.investorLoginPassphrase(passphraseInput);
      setPassphraseInput('');
      setMfaInput('');
      setStep('mfa');
    } catch (cause) {
      if (cause instanceof PortalApiError && cause.code === 'INVESTOR_ENROLLMENT_REQUIRED' && onSwitchToRegister) {
        onSwitchToRegister();
        return;
      }
      setError(cause instanceof Error ? cause.message : 'Passphrase verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoginMfa = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await portalAuth.investorLoginMfa(mfaInput.trim(), mfaTab);
      setMfaInput('');
      await onComplete(res.user);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestHold = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await portalAuth.investorRequestRecoveryHold(idToken, holdReason.trim());
      setHoldResult({ id: res.id, unlockAfter: res.unlockAfter });
      setHoldReason('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to submit recovery hold request.');
    } finally {
      setBusy(false);
    }
  };

  const stepNumber =
    mode === 'register'
      ? step === 'passphrase' ? 2 : step === 'totp' ? 3 : 4
      : step === 'passphrase' ? 2 : 3;
  const totalSteps = mode === 'register' ? 4 : 3;
  const safeLink = isSafeOtpAuthUrl(otpauthUrl) ? otpauthUrl : '';

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-cyan-300">
          <span>
            {mode === 'register' ? 'Investor Setup' : 'Investor Sign-In'} · Step {stepNumber} of {totalSteps}
          </span>
          <span className="text-slate-400 normal-case font-sans truncate max-w-[180px]">{userEmail}</span>
        </div>
        <div className={`grid gap-2 ${totalSteps === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
          {Array.from({ length: totalSteps }, (_, idx) => idx + 1).map((idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-colors ${
                stepNumber >= idx ? 'bg-cyan-300' : 'bg-slate-800'
              }`}
            />
          ))}
        </div>
      </div>

      {/* ── REGISTRATION STEP 2: Show 128-bit passphrase ONCE + .txt download + re-entry ── */}
      {mode === 'register' && step === 'passphrase' && (
        <form onSubmit={handleRegisterVerifyPassphrase} className="space-y-4">
          <div
            role="note"
            className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-3 text-xs text-amber-200 leading-relaxed"
          >
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              Your 128-bit 12-word passphrase is shown <strong>once</strong>. Download the .txt file
              and re-enter all 12 words in exact order to continue.
            </span>
          </div>

          {issuedPassphrase ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3.5 rounded-xl border border-slate-800 bg-[#080b12] font-mono text-xs text-cyan-200">
                {issuedPassphrase.split(/\s+/).map((word, index) => (
                  <div
                    key={`${index}-${word}`}
                    className="flex items-center gap-2 px-2.5 py-2 rounded-md border border-slate-800/90 bg-[#0d1018]"
                  >
                    <span className="text-[10px] text-slate-500 w-4 text-right">{index + 1}.</span>
                    <span className="text-white">{word}</span>
                  </div>
                ))}
              </div>
              {fingerprint && (
                <p className="text-[11px] text-slate-500 font-mono">
                  Passphrase fingerprint: {fingerprint}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadPassphrase}
                  className={`h-10 inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    passphraseDownloaded
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-cyan-300/60 bg-cyan-300/10 text-cyan-200 hover:bg-cyan-300/20'
                  }`}
                >
                  {passphraseDownloaded ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
                  <span>{passphraseDownloaded ? 'Downloaded .txt' : 'Download .txt'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(issuedPassphrase);
                    setPassphraseCopied(true);
                    window.setTimeout(() => setPassphraseCopied(false), 2000);
                  }}
                  className="h-10 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#080b12] text-xs font-semibold text-slate-200 hover:border-slate-500 cursor-pointer"
                >
                  {passphraseCopied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{passphraseCopied ? 'Copied' : 'Copy words'}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-slate-800 bg-[#080b12] p-4 text-xs text-slate-400">
              {busy ? 'Generating your 128-bit passphrase…' : 'Could not load passphrase. Go back and retry.'}
            </div>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">
              Re-enter all 12 words in exact order
            </span>
            <textarea
              required
              rows={3}
              autoComplete="off"
              spellCheck={false}
              value={passphraseInput}
              onChange={(e) => setPassphraseInput(e.target.value)}
              placeholder="word1 word2 word3 ... word12"
              className="w-full rounded-lg border border-slate-700 bg-[#080b12] px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-300 focus:outline-none"
            />
          </label>

          {error && (
            <div role="alert" className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !passphraseDownloaded || !passphraseInput.trim()}
            className="h-11 w-full rounded-lg bg-cyan-300 text-sm font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            {busy ? 'Verifying…' : 'Verify Passphrase & Continue'}
          </button>

          <button
            type="button"
            onClick={onCancel}
            className="w-full text-center text-xs text-slate-400 hover:text-white underline cursor-pointer"
          >
            Cancel and start over
          </button>
        </form>
      )}

      {/* ── REGISTRATION STEP 3: Google Authenticator TOTP Setup ── */}
      {mode === 'register' && step === 'totp' && (
        <form onSubmit={handleRegisterVerifyTotp} className="space-y-4">
          <p className="text-xs text-slate-300 leading-relaxed">
            Scan the QR code below with Google Authenticator or add the setup key manually, then
            enter the 6-digit code to generate your 10 single-use recovery codes.
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-xl border border-slate-800 bg-[#080b12]">
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt="Google Authenticator setup QR code"
                className="w-40 h-40 rounded-lg bg-white p-2 shrink-0"
              />
            )}
            <div className="space-y-3 min-w-0 flex-1 w-full">
              {safeLink && (
                <a
                  href={safeLink}
                  className="w-full h-10 px-3.5 inline-flex items-center justify-center gap-2 rounded-lg border border-cyan-300/60 bg-cyan-300/10 text-xs font-semibold text-cyan-200 hover:bg-cyan-300/20 transition-colors"
                >
                  <Smartphone className="w-3.5 h-3.5 shrink-0" />
                  <span>Open in Google Authenticator</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              )}
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">Manual setup key</span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(totpSecret);
                      setSecretCopied(true);
                      window.setTimeout(() => setSecretCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:underline cursor-pointer"
                  >
                    {secretCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{secretCopied ? 'Copied' : 'Copy key'}</span>
                  </button>
                </div>
                <code className="block break-all rounded-md border border-slate-700 bg-[#0d1018] px-2.5 py-2 text-xs text-cyan-300">
                  {totpSecret}
                </code>
              </div>
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">
              6-digit code from Google Authenticator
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
              className="h-12 w-full rounded-lg border border-slate-700 bg-[#080b12] px-4 text-center font-mono text-lg tracking-[0.35em] text-white focus:border-cyan-300 focus:outline-none"
            />
          </label>

          {error && (
            <div role="alert" className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || totpCode.length !== 6}
            className="h-11 w-full rounded-lg bg-cyan-300 text-sm font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-50 cursor-pointer"
          >
            {busy ? 'Verifying…' : 'Verify & Generate Recovery Codes'}
          </button>
        </form>
      )}

      {/* ── REGISTRATION STEP 4: 10 × 80-bit Recovery Codes + .txt download ── */}
      {mode === 'register' && step === 'codes' && (
        <div className="space-y-4">
          <div
            role="note"
            className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-3 text-xs text-amber-200 leading-relaxed"
          >
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              Save these 10 single-use 80-bit recovery codes now. Each code replaces Google
              Authenticator only (you still need Google Sign-In and your passphrase). They will not
              be shown again.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 p-3.5 rounded-xl border border-slate-800 bg-[#080b12] font-mono text-xs text-cyan-300">
            {recoveryCodes.map((code) => (
              <div
                key={code}
                className="px-2.5 py-2 rounded-md border border-slate-800/90 bg-[#0d1018] text-center"
              >
                {code}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleDownloadCodes}
              className={`h-10 inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                codesDownloaded
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-cyan-300/60 bg-cyan-300/10 text-cyan-200 hover:bg-cyan-300/20'
              }`}
            >
              {codesDownloaded ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
              <span>{codesDownloaded ? 'Downloaded .txt' : 'Download .txt'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(recoveryCodes.join('\n'));
                setCodesCopied(true);
                window.setTimeout(() => setCodesCopied(false), 2000);
              }}
              className="h-10 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#080b12] text-xs font-semibold text-slate-200 hover:border-slate-500 cursor-pointer"
            >
              {codesCopied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{codesCopied ? 'Copied all' : 'Copy all'}</span>
            </button>
          </div>

          <label className="flex items-start gap-2.5 rounded-lg border border-slate-800 bg-[#080b12] p-3 text-xs text-slate-300 leading-relaxed cursor-pointer">
            <input
              type="checkbox"
              checked={codesConfirmed}
              onChange={(e) => setCodesConfirmed(e.target.checked)}
              className="mt-0.5 accent-cyan-300 cursor-pointer"
            />
            <span>I have downloaded and stored these 10 single-use recovery codes securely offline.</span>
          </label>

          {error && (
            <div role="alert" className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={!codesDownloaded || !codesConfirmed || busy}
            onClick={() => void handleRegisterComplete()}
            className="h-11 w-full rounded-lg bg-cyan-300 text-sm font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            {busy ? 'Completing setup…' : 'Enter Investor Portal'}
          </button>
        </div>
      )}

      {/* ── LOGIN STEP 2: 128-bit passphrase ── */}
      {mode === 'login' && step === 'passphrase' && (
        <form onSubmit={handleLoginPassphrase} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-cyan-300" />
              <span>12-word recovery passphrase</span>
            </span>
            <textarea
              required
              rows={3}
              autoComplete="off"
              spellCheck={false}
              value={passphraseInput}
              onChange={(e) => setPassphraseInput(e.target.value)}
              placeholder="Enter all 12 words in exact order"
              className="w-full rounded-lg border border-slate-700 bg-[#080b12] px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-300 focus:outline-none"
            />
          </label>

          {error && (
            <div role="alert" className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !passphraseInput.trim()}
            className="h-11 w-full rounded-lg bg-cyan-300 text-sm font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-50 cursor-pointer"
          >
            {busy ? 'Verifying…' : 'Verify Passphrase'}
          </button>

          <div className="flex items-center justify-between pt-2 text-xs text-slate-400">
            <button
              type="button"
              onClick={() => {
                setShowHoldForm((prev) => !prev);
                setError('');
              }}
              className="hover:text-amber-300 underline cursor-pointer"
            >
              Lost a factor?
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="hover:text-white underline cursor-pointer"
            >
              Switch Google account
            </button>
          </div>
        </form>
      )}

      {/* ── LOGIN STEP 3: TOTP or single-use recovery code (replaces TOTP ONLY) ── */}
      {mode === 'login' && step === 'mfa' && (
        <form onSubmit={handleLoginMfa} className="space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg border border-slate-800 bg-[#070a10]">
            <button
              type="button"
              onClick={() => {
                setMfaTab('totp');
                setMfaInput('');
                setError('');
              }}
              className={`py-2 px-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mfaTab === 'totp' ? 'bg-slate-800 text-cyan-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              Authenticator code
            </button>
            <button
              type="button"
              onClick={() => {
                setMfaTab('recovery');
                setMfaInput('');
                setError('');
              }}
              className={`py-2 px-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mfaTab === 'recovery' ? 'bg-slate-800 text-cyan-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              Recovery code
            </button>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            {mfaTab === 'totp'
              ? 'Enter the fresh 6-digit code from Google Authenticator.'
              : 'A single-use 16-character recovery code replaces Google Authenticator only. Google Sign-In and your passphrase were already verified.'}
          </p>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">
              {mfaTab === 'totp' ? '6-digit authenticator code' : '16-character recovery code'}
            </span>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                required
                autoComplete="one-time-code"
                spellCheck={false}
                value={mfaInput}
                onChange={(e) =>
                  setMfaInput(
                    mfaTab === 'totp'
                      ? e.target.value.replace(/\D/g, '').slice(0, 6)
                      : e.target.value.toUpperCase()
                  )
                }
                placeholder={mfaTab === 'totp' ? '000000' : 'XXXX-XXXX-XXXX-XXXX'}
                className="h-12 w-full rounded-lg border border-slate-700 bg-[#080b12] pl-10 pr-4 text-center font-mono tracking-[0.2em] text-white focus:border-cyan-300 focus:outline-none"
              />
            </div>
          </label>

          {error && (
            <div role="alert" className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || (mfaTab === 'totp' ? mfaInput.length !== 6 : mfaInput.trim().length < 16)}
            className="h-11 w-full rounded-lg bg-cyan-300 text-sm font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-50 cursor-pointer"
          >
            {busy ? 'Verifying…' : 'Verify & Sign In'}
          </button>

          <div className="flex items-center justify-between pt-2 text-xs text-slate-400">
            <button
              type="button"
              onClick={() => {
                setShowHoldForm((prev) => !prev);
                setError('');
              }}
              className="hover:text-amber-300 underline cursor-pointer"
            >
              Lost a factor?
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="hover:text-white underline cursor-pointer"
            >
              Cancel sign-in
            </button>
          </div>
        </form>
      )}

      {/* ── Optional 48-hour lost-factor recovery hold request ── */}
      {mode === 'login' && showHoldForm && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/5 p-4 space-y-3">
          <p className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Request 48-hour lost-factor recovery hold</span>
          </p>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Starts a mandatory 48-hour security hold requiring owner approval before resetting your
            factors. No factor is reset immediately and no session is issued.
          </p>
          {holdResult ? (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              Hold <span className="font-mono">{holdResult.id}</span> created. Earliest completion
              after owner approval: {new Date(holdResult.unlockAfter).toLocaleString()}.
            </div>
          ) : (
            <form onSubmit={handleRequestHold} className="space-y-2.5">
              <textarea
                required
                minLength={5}
                maxLength={400}
                rows={2}
                value={holdReason}
                onChange={(e) => setHoldReason(e.target.value)}
                placeholder="Briefly describe which factor was lost (e.g., lost phone and recovery codes)."
                className="w-full rounded-lg border border-slate-700 bg-[#080b12] px-3 py-2 text-xs text-white placeholder:text-slate-500"
              />
              <button
                type="submit"
                disabled={busy || holdReason.trim().length < 5}
                className="h-9 px-4 rounded-lg border border-amber-400/60 bg-amber-500/15 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-50 cursor-pointer"
              >
                Start 48-hour hold
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
