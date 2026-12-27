import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Fingerprint,
  KeyRound,
  LogOut,
  RefreshCw,
  Shield,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  downloadTextFile,
  hardenedAuthService,
  type HardenedAuthStatus,
  type PasskeyItem,
} from '../../services/hardenedAuthService';
import { setHardenedSessionToken } from '../../lib/hardenedAuthSession';
import { useLanguage } from '../../context/LanguageContext';
import { AUTH_UI_I18N } from '../../data/i18nContent';

interface SecuritySettingsPanelProps {
  user: User;
  status: HardenedAuthStatus;
  onRefresh: () => Promise<void>;
  onSignOutAll: () => Promise<void>;
}

export function SecuritySettingsPanel({
  user,
  status,
  onRefresh,
  onSignOutAll,
}: SecuritySettingsPanelProps) {
  const { language } = useLanguage();
  const ui = AUTH_UI_I18N[language];
  const [passkeys, setPasskeys] = useState<PasskeyItem[]>([]);
  const [passkeyLabel, setPasskeyLabel] = useState('Laptop Passkey');
  const [totpCode, setTotpCode] = useState('');
  const [rotateTotpCode, setRotateTotpCode] = useState('');
  const [rotateDownloaded, setRotateDownloaded] = useState(false);
  const [rotateConfirmed, setRotateConfirmed] = useState(false);
  const [newCodes, setNewCodes] = useState<string[]>([]);
  const [newCodesDownloaded, setNewCodesDownloaded] = useState(false);
  const [rotatedPhrase, setRotatedPhrase] = useState<{
    challengeId: string;
    passphrase: string;
    fingerprint: string;
  } | null>(null);
  const [totpCurrentPhrase, setTotpCurrentPhrase] = useState('');
  const [totpCurrentCode, setTotpCurrentCode] = useState('');
  const [rotatedTotp, setRotatedTotp] = useState<{
    challengeId: string;
    secret: string;
    otpauthUrl: string;
    qrDataUrl: string;
  } | null>(null);
  const [rotatedTotpVerifyCode, setRotatedTotpVerifyCode] = useState('');
  const [totpSecretCopied, setTotpSecretCopied] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadPasskeys = async () => {
    try {
      const res = await hardenedAuthService.listPasskeys(user);
      setPasskeys(res.credentials);
    } catch {
      // Non-fatal
    }
  };

  useEffect(() => {
    void loadPasskeys();
  }, [user]);

  const handleAddPasskey = async () => {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      await hardenedAuthService.registerPasskey(user, passkeyLabel.trim() || 'Passkey');
      setMessage(ui.msgPasskeyAdded);
      await loadPasskeys();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register passkey.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemovePasskey = async (id: string) => {
    setError('');
    setMessage('');
    try {
      await hardenedAuthService.deletePasskey(user, id);
      setMessage(ui.msgPasskeyRemoved);
      await loadPasskeys();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove passkey.');
    }
  };

  const handleRegenCodes = async () => {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const res = await hardenedAuthService.regenerateRecoveryCodes(user, totpCode.trim());
      setNewCodes(res.recoveryCodes);
      setNewCodesDownloaded(false);
      setTotpCode('');
      setMessage(ui.msgCodesRegen);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not regenerate recovery codes.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartPhraseRotation = async () => {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const res = await hardenedAuthService.startPassphraseRotation(user, rotateTotpCode.trim());
      setRotateTotpCode('');
      setRotateDownloaded(false);
      setRotateConfirmed(false);
      setRotatedPhrase({
        challengeId: res.challengeId,
        passphrase: res.passphrase,
        fingerprint: res.passphraseFingerprint,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start phrase rotation.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPhraseRotation = async () => {
    if (!rotatedPhrase || !rotateDownloaded || !rotateConfirmed) return;
    setError('');
    setBusy(true);
    try {
      const res = await hardenedAuthService.confirmPassphraseRotation(user, rotatedPhrase.challengeId);
      setHardenedSessionToken(res.sessionToken);
      setRotatedPhrase(null);
      setRotateDownloaded(false);
      setRotateConfirmed(false);
      setMessage(ui.msgPhraseRotated);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rotate phrase.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartTotpRotation = async () => {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const res = await hardenedAuthService.startTotpRotation(
        user,
        totpCurrentPhrase,
        totpCurrentCode.trim()
      );
      setTotpCurrentPhrase('');
      setTotpCurrentCode('');
      setRotatedTotpVerifyCode('');
      setTotpSecretCopied(false);
      setRotatedTotp(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start authenticator rotation.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmTotpRotation = async () => {
    if (!rotatedTotp) return;
    setError('');
    setBusy(true);
    try {
      const res = await hardenedAuthService.confirmTotpRotation(
        user,
        rotatedTotp.challengeId,
        rotatedTotpVerifyCode.trim()
      );
      setHardenedSessionToken(res.sessionToken);
      setRotatedTotp(null);
      setRotatedTotpVerifyCode('');
      setMessage(ui.msgTotpRotated);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid 6-digit code for new authenticator.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {message && (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-400">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-400">
          {error}
        </div>
      )}

      {/* Passkeys */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Fingerprint className="w-5 h-5 text-[var(--accent-cyan)]" />
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              {ui.passkeysHeading} ({passkeys.length}/10)
            </h3>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={passkeyLabel}
            onChange={(e) => setPasskeyLabel(e.target.value)}
            placeholder={ui.deviceLabelPlaceholder}
            className="flex-1 h-10 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
          />
          <button
            type="button"
            disabled={busy || !hardenedAuthService.supportsPasskeys()}
            onClick={() => void handleAddPasskey()}
            className="h-10 px-4 rounded-md bg-[var(--accent-cyan)] text-slate-950 text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {ui.registerPasskeyBtn}
          </button>
        </div>

        {passkeys.length > 0 && (
          <ul className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
            {passkeys.map((pk) => (
              <li
                key={pk.credentialId}
                className="py-3 flex items-center justify-between gap-4 text-xs"
              >
                <div>
                  <p className="font-medium text-[var(--text-primary)]">{pk.label}</p>
                  <p className="text-[var(--text-muted)]">
                    {ui.addedPrefix} {new Date(pk.createdAt).toLocaleDateString()} · {pk.deviceType}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRemovePasskey(pk.credentialId)}
                  className="p-2 rounded-md text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                  aria-label={`${ui.removeLabel} ${pk.label}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Recovery Phrase Rotation & Recovery Codes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-[var(--accent-cyan)]" />
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              {ui.rotatePhraseTitle}
            </h3>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {ui.currentFingerprint}{' '}
            <code className="text-[var(--accent-cyan)]">{status.passphraseFingerprint}</code>
          </p>
          {!rotatedPhrase ? (
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={rotateTotpCode}
                onChange={(e) => setRotateTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder={ui.totpPlaceholder}
                className="flex-1 h-10 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)]"
              />
              <button
                type="button"
                disabled={busy || rotateTotpCode.length !== 6}
                onClick={() => void handleStartPhraseRotation()}
                className="h-10 px-4 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:border-[var(--accent-cyan)] text-xs font-medium text-[var(--text-primary)] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {ui.genNewPhraseBtn}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono text-xs text-[var(--accent-cyan)]">
                {rotatedPhrase.passphrase}
              </div>
              <label className="flex items-start gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={rotateConfirmed}
                  onChange={(e) => setRotateConfirmed(e.target.checked)}
                  className="mt-0.5 accent-[var(--accent-cyan)]"
                />
                <span>{ui.confirmNewPhraseChecklist}</span>
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    downloadTextFile(
                      'sphinx-recovery-phrase-rotated.txt',
                      `Sphinx Protocol Recovery Phrase (Rotated)\nAccount: ${user.email}\nFingerprint: ${rotatedPhrase.fingerprint}\n\n${rotatedPhrase.passphrase}\n\nKeep this file offline and never share it.\n`
                    );
                    setRotateDownloaded(true);
                  }}
                  className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                    rotateDownloaded
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-[var(--accent-cyan)] bg-[var(--bg-elevated)] text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/10'
                  }`}
                >
                  {rotateDownloaded ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}{' '}
                  {ui.saveTxtBtn}
                </button>
                <button
                  type="button"
                  disabled={busy || !rotateDownloaded || !rotateConfirmed}
                  onClick={() => void handleConfirmPhraseRotation()}
                  className="h-9 px-4 rounded-md bg-[var(--accent-cyan)] text-slate-950 text-xs font-semibold disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  {ui.confirmRotationBtn}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[var(--accent-cyan)]" />
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              {ui.recoveryCodesTitle} ({status.remainingRecoveryCodes}/10)
            </h3>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder={ui.totpPlaceholder}
              className="flex-1 h-10 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)]"
            />
            <button
              type="button"
              disabled={busy || totpCode.length !== 6}
              onClick={() => void handleRegenCodes()}
              className="h-10 px-3 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:border-[var(--accent-cyan)] text-xs font-medium text-[var(--text-primary)] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {ui.regenerateBtn}
            </button>
          </div>
          {newCodes.length > 0 && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px] text-[var(--accent-cyan)]">
                {newCodes.map((c) => (
                  <span key={c} className="px-2 py-1 rounded bg-[var(--bg-canvas)] text-center">
                    {c}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  downloadTextFile(
                    'sphinx-recovery-codes.txt',
                    `Sphinx Protocol Recovery Codes (Single Use)\nAccount: ${user.email}\n\n${newCodes.join('\n')}\n\nKeep this file offline and never share these codes.\n`
                  );
                  setNewCodesDownloaded(true);
                }}
                className={`w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                  newCodesDownloaded
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                    : 'border-[var(--accent-cyan)] bg-[var(--bg-elevated)] text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/10'
                }`}
              >
                {newCodesDownloaded ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}{' '}
                <span>{ui.downloadTxtBtn}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Google Authenticator (TOTP) Link & Rotation */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-[var(--accent-cyan)]" aria-hidden="true" />
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            {ui.rotateTotpTitle}
          </h3>
        </div>
        <p className="text-xs text-[var(--text-muted)]">{ui.rotateTotpDesc}</p>

        {!rotatedTotp ? (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={totpCurrentPhrase}
              onChange={(e) => setTotpCurrentPhrase(e.target.value)}
              placeholder={ui.currentPhrasePlaceholder}
              className="sm:col-span-6 h-10 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)]"
            />
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={totpCurrentCode}
              onChange={(e) => setTotpCurrentCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder={ui.totpPlaceholder}
              className="sm:col-span-3 h-10 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)]"
            />
            <button
              type="button"
              disabled={busy || !totpCurrentPhrase.trim() || totpCurrentCode.length !== 6}
              onClick={() => void handleStartTotpRotation()}
              className="sm:col-span-3 h-10 px-4 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:border-[var(--accent-cyan)] text-xs font-medium text-[var(--text-primary)] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {ui.startRotateTotpBtn}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]">
              <img
                src={rotatedTotp.qrDataUrl}
                alt="Updated Google Authenticator QR code"
                className="w-36 h-36 rounded-md bg-white p-1.5 shrink-0"
              />
              <div className="space-y-3 min-w-0 flex-1 w-full">
                {rotatedTotp.otpauthUrl.startsWith('otpauth://totp/') && (
                  <a
                    href={rotatedTotp.otpauthUrl}
                    className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-md border border-[var(--accent-cyan)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/10 transition-colors whitespace-nowrap"
                  >
                    <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{ui.openAuthenticatorLinkBtn}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </a>
                )}
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[var(--text-muted)]">{ui.manualSetupKey}</span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(rotatedTotp.secret);
                        setTotpSecretCopied(true);
                        window.setTimeout(() => setTotpSecretCopied(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 text-xs text-[var(--accent-cyan)] hover:underline cursor-pointer"
                    >
                      {totpSecretCopied ? (
                        <Check className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3 h-3" aria-hidden="true" />
                      )}
                      <span>{totpSecretCopied ? ui.copiedSetupKeyBtn : ui.copySetupKeyBtn}</span>
                    </button>
                  </div>
                  <code className="block break-all rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--accent-cyan)]">
                    {rotatedTotp.secret}
                  </code>
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={rotatedTotpVerifyCode}
                onChange={(e) => setRotatedTotpVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder={ui.newTotpPlaceholder}
                className="flex-1 h-10 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono text-xs text-[var(--text-primary)]"
              />
              <button
                type="button"
                disabled={busy || rotatedTotpVerifyCode.length !== 6}
                onClick={() => void handleConfirmTotpRotation()}
                className="h-10 px-4 rounded-md bg-[var(--accent-cyan)] text-slate-950 text-xs font-semibold disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {ui.confirmRotateTotpBtn}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Session Revocation */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Shield className="w-5 h-5 text-[var(--accent-cyan)] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">{ui.activeSessionTitle}</p>
            <p className="text-xs text-[var(--text-muted)]">{ui.activeSessionDesc}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void onSignOutAll()}
          className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-md border border-rose-500/40 text-xs font-semibold text-rose-400 hover:bg-rose-500/10 cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-4 h-4" />
          <span>{ui.signOutAllBtn}</span>
        </button>
      </div>
    </div>
  );
}
