import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Smartphone,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState, type FormEvent } from 'react';
import { portalAuth, type PortalUser } from '../../services/auth';
import { PortalApiError } from '../../services/portalApi';

export type AdminSetupMode = 'bootstrap' | 'enroll';

interface AdminMfaSetupCardProps {
  mode: AdminSetupMode;
  onModeChange: (mode: AdminSetupMode) => void;
  idToken: string;
  userEmail: string;
  onSignInAgain: () => void;
  onComplete: (user: PortalUser) => Promise<void>;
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

export function AdminMfaSetupCard({
  mode,
  onModeChange,
  idToken,
  userEmail,
  onSignInAgain,
  onComplete,
  onCancel,
}: AdminMfaSetupCardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [setupToken, setSetupToken] = useState('');
  const [showToken, setShowToken] = useState(false);

  const [totpSecret, setTotpSecret] = useState('');
  const [otpauthUrl, setOtpauthUrl] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [secretCopied, setSecretCopied] = useState(false);
  const [totpCode, setTotpCode] = useState('');

  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [codesDownloaded, setCodesDownloaded] = useState(false);
  const [codesCopied, setCodesCopied] = useState(false);
  const [codesConfirmed, setCodesConfirmed] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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

  const handleStartEnrollment = async (event: FormEvent) => {
    event.preventDefault();
    const cleanedToken = setupToken.trim();
    if (cleanedToken.length < 32 || cleanedToken.length > 128) {
      setError('Enter the valid one-time setup token generated from the CLI script (32–128 characters).');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const response =
        mode === 'bootstrap'
          ? await portalAuth.bootstrapAdmin(idToken, cleanedToken)
          : await portalAuth.startAdminEnrollment(idToken, cleanedToken);

      if (!isSafeOtpAuthUrl(response.otpauthUrl)) {
        throw new Error('Server returned an invalid authenticator setup link.');
      }

      setSetupToken('');
      setTotpSecret(response.secret);
      setOtpauthUrl(response.otpauthUrl);
      setTotpCode('');
      setStep(2);
    } catch (cause) {
      if (cause instanceof PortalApiError && cause.status === 409 && mode === 'bootstrap') {
        onModeChange('enroll');
        setError('An administrator account is already provisioned. Switch to "Enroll existing admin" and submit your setup token.');
      } else {
        setError(cause instanceof Error ? cause.message : 'Could not start authenticator enrollment.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleActivateTotp = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await portalAuth.activateAdminEnrollment(totpCode.trim());
      setTotpSecret('');
      setOtpauthUrl('');
      setQrDataUrl('');
      setTotpCode('');
      setRecoveryCodes(result.recoveryCodes);
      setCodesDownloaded(false);
      setCodesCopied(false);
      setCodesConfirmed(false);
      setStep(3);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Invalid authenticator code.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadCodes = () => {
    downloadTextFile(
      'sphinx-adm-recovery-codes.txt',
      `Sphinx ICO Admin Portal Recovery Codes (Single Use)\nAccount: ${userEmail}\nHost: ${window.location.hostname}\n\n${recoveryCodes.join('\n')}\n\nStore offline and never share these codes.\n`
    );
    setCodesDownloaded(true);
  };

  const handleCopyCodes = async () => {
    try {
      await navigator.clipboard.writeText(recoveryCodes.join('\n'));
      setCodesCopied(true);
      window.setTimeout(() => setCodesCopied(false), 2000);
    } catch {
      setError('Could not copy automatically. Use Download .txt to save your recovery codes.');
    }
  };

  const handleFinish = async () => {
    setError('');
    setBusy(true);
    try {
      const { user } = await portalAuth.current();
      if (!user || user.role !== 'admin') {
        throw new Error('Could not confirm active administrator session. Please sign in again.');
      }
      setRecoveryCodes([]);
      await onComplete(user);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to enter admin dashboard.');
    } finally {
      setBusy(false);
    }
  };

  const safeLink = isSafeOtpAuthUrl(otpauthUrl) ? otpauthUrl : '';

  return (
    <div className="space-y-5">
      {/* Progress */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-cyan-300">
          <span>Admin Setup · Step {step} of 3</span>
          <span className="text-slate-400 normal-case font-sans">{userEmail}</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-colors ${
                step >= idx ? 'bg-cyan-300' : 'bg-slate-800'
              }`}
            />
          ))}
        </div>
      </div>

      {step === 1 && (
        <form onSubmit={handleStartEnrollment} className="space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg border border-slate-800 bg-[#070a10]">
            <button
              type="button"
              onClick={() => {
                onModeChange('bootstrap');
                setError('');
              }}
              className={`py-2 px-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'bootstrap'
                  ? 'bg-slate-800 text-cyan-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              First-time setup
            </button>
            <button
              type="button"
              onClick={() => {
                onModeChange('enroll');
                setError('');
              }}
              className={`py-2 px-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'enroll'
                  ? 'bg-slate-800 text-cyan-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Enroll existing admin
            </button>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#080b12] px-4 py-3 text-xs text-slate-400 leading-relaxed space-y-1.5">
            <p className="text-slate-300 font-medium flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span>One-time setup token required</span>
            </p>
            <p>
              Generate a single-use token locally with{' '}
              <code className="text-cyan-300 break-all">
                node scripts/create-admin-mfa-setup-token.mjs ico {mode === 'bootstrap' ? 'foundersphinx@gmail.com' : '<D1_USER_UUID>'} production
              </code>{' '}
              and run the printed D1 command, then paste the token below.
            </p>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">One-time setup token</span>
            <div className="relative">
              <input
                required
                type={showToken ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                value={setupToken}
                onChange={(e) => setSetupToken(e.target.value)}
                placeholder="Paste ONE_TIME_SETUP_TOKEN"
                className="h-11 w-full rounded-lg border border-slate-700 bg-[#080b12] pl-3.5 pr-10 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-300 focus:outline-none"
              />
              <button
                type="button"
                aria-label={showToken ? 'Hide setup token' : 'Show setup token'}
                onClick={() => setShowToken((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Need to configure your 12-word SIPS-0003 passphrase or passkey? Complete that in the main
            portal owner console (<code className="text-slate-400">sphinxfnd.org/admin</code>).
          </p>

          {error && (
            <div role="alert" className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !setupToken.trim()}
            className="h-11 w-full rounded-lg bg-cyan-300 text-sm font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-60 cursor-pointer"
          >
            {busy ? 'Preparing Google Authenticator…' : 'Generate Authenticator QR'}
          </button>

          <div className="flex items-center justify-between pt-2 text-xs text-slate-400">
            <button
              type="button"
              onClick={onSignInAgain}
              className="hover:text-white underline cursor-pointer"
            >
              Switch Google account
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="hover:text-white underline cursor-pointer"
            >
              Back to sign in
            </button>
          </div>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={handleActivateTotp} className="space-y-4">
          <p className="text-xs text-slate-300 leading-relaxed">
            Scan the QR code below with Google Authenticator (generated locally on this device), or
            tap the app link to add your account directly.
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
            {busy ? 'Activating…' : 'Verify & Generate Recovery Codes'}
          </button>
        </form>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div
            role="note"
            className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-3 text-xs text-amber-200 leading-relaxed"
          >
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              Save these 10 single-use 80-bit recovery codes right now. They will not be shown again
              and let you sign in if you lose access to Google Authenticator.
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
              onClick={() => void handleCopyCodes()}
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
            onClick={() => void handleFinish()}
            className="h-11 w-full rounded-lg bg-cyan-300 text-sm font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            {busy ? 'Opening Dashboard…' : 'Enter Admin Dashboard'}
          </button>
        </div>
      )}
    </div>
  );
}
