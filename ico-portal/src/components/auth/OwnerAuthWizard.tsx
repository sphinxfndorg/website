import { Download, KeyRound, Smartphone } from 'lucide-react';
import QRCode from 'qrcode';
import { startRegistration } from '@simplewebauthn/browser';
import { useEffect, useState, type FormEvent } from 'react';
import { portalAuth } from '../../services/auth';
import { PortalApiError } from '../../services/portalApi';

interface OwnerAuthWizardProps {
  idToken: string;
  email: string;
  onRegistered: () => Promise<void>;
  onCancel: () => void;
  onReauth?: () => void;
}

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function OwnerAuthWizard({ idToken, email, onRegistered, onCancel, onReauth }: OwnerAuthWizardProps) {
  const [step, setStep] = useState<'passphrase' | 'totp' | 'codes' | 'passkeys'>('passphrase');
  const [needsReauth, setNeedsReauth] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [passphraseInput, setPassphraseInput] = useState('');
  const [passphraseDownloaded, setPassphraseDownloaded] = useState(false);
  const [passphraseConfirmed, setPassphraseConfirmed] = useState(false);
  const [secret, setSecret] = useState('');
  const [otpauthUrl, setOtpauthUrl] = useState('');
  const [qr, setQr] = useState('');
  const [existingAuthenticator, setExistingAuthenticator] = useState(false);
  const [code, setCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [codesDownloaded, setCodesDownloaded] = useState(false);
  const [codesConfirmed, setCodesConfirmed] = useState(false);
  const [passkeyCount, setPasskeyCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setBusy(true);
    portalAuth.ownerRegisterStart(idToken).then((result) => {
      if (!active) return;
      if (result.flowStep === 'passphrase_issued' && result.passphrase) {
        setPassphrase(result.passphrase);
        return;
      }
      if (result.flowStep === 'totp_pending') {
        setStep('totp');
        setSecret(result.secret || '');
        setOtpauthUrl(result.otpauthUrl || '');
        setExistingAuthenticator(Boolean(result.existingAuthenticator));
        return;
      }
      if (result.flowStep === 'codes_pending' && result.recoveryCodes?.length) {
        setStep('codes');
        setRecoveryCodes(result.recoveryCodes);
        return;
      }
      if (result.flowStep === 'passkeys_pending') {
        setStep('passkeys');
        setPasskeyCount(result.enrolledPasskeys || 0);
      }
    }).catch((cause) => {
      if (!active) return;
      if (cause instanceof PortalApiError && cause.code === 'reauth_required') {
        setNeedsReauth(true);
        setError('Your Google sign-in session is older than 10 minutes. Sign in with Google again to generate your passphrase.');
        return;
      }
      if (cause instanceof PortalApiError && cause.status === 401) {
        setNeedsReauth(true);
        setError(cause.code ? `${cause.message} (${cause.code})` : cause.message);
        return;
      }
      setError(cause instanceof Error ? cause.message : 'Could not start Owner registration.');
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [idToken]);

  useEffect(() => {
    if (!otpauthUrl.startsWith('otpauth://totp/')) { setQr(''); return; }
    let active = true;
    QRCode.toDataURL(otpauthUrl, { width: 220, margin: 2 }).then((value) => { if (active) setQr(value); }).catch(() => { if (active) setQr(''); });
    return () => { active = false; };
  }, [otpauthUrl]);

  const verifyPassphrase = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const result = await portalAuth.ownerRegisterVerifyPassphrase(passphraseInput, passphraseDownloaded && passphraseConfirmed);
      setPassphrase(''); setPassphraseInput('');
      if (result.registered) { await onRegistered(); return; }
      setStep('totp'); setSecret(result.secret || ''); setOtpauthUrl(result.otpauthUrl || '');
      setExistingAuthenticator(Boolean(result.existingAuthenticator));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Passphrase verification failed.'); }
    finally { setBusy(false); }
  };

  const verifyTotp = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const result = await portalAuth.ownerRegisterVerifyTotp(code.trim());
      setCode(''); setRecoveryCodes(result.recoveryCodes); setStep('codes');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Authenticator verification failed.'); }
    finally { setBusy(false); }
  };

  const finish = async () => {
    setBusy(true); setError('');
    try {
      const result = await portalAuth.ownerRegisterComplete(codesDownloaded, codesConfirmed);
      if (result.registered) { setRecoveryCodes([]); await onRegistered(); return; }
      setPasskeyCount(result.enrolledPasskeys || 0);
      setStep('passkeys');
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not complete Owner registration.'); }
    finally { setBusy(false); }
  };

  const enrollPasskey = async () => {
    setBusy(true); setError('');
    try {
      const options = await portalAuth.ownerRegisterPasskeyOptions();
      const credential = await startRegistration({ optionsJSON: options.options });
      const verified = await portalAuth.ownerRegisterPasskeyVerify(options.challengeId, credential, `Owner passkey ${Math.min(passkeyCount + 1, 2)}`);
      setPasskeyCount(verified.enrolledPasskeys);
      if (verified.enrolledPasskeys >= 2) {
        const completed = await portalAuth.ownerRegisterComplete(true, true);
        if (completed.registered) { setRecoveryCodes([]); await onRegistered(); }
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Passkey enrollment failed.'); }
    finally { setBusy(false); }
  };

  const stepIndex = ['passphrase', 'totp', 'codes', 'passkeys'].indexOf(step);

  return <div className="space-y-5">
    <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-cyan-300"><span>Owner security setup · {stepIndex + 1} of 4</span><span className="normal-case font-sans text-slate-400">{email}</span></div>
    <div className="grid grid-cols-4 gap-2">{['passphrase', 'totp', 'codes', 'passkeys'].map((item, index) => <div key={item} className={`h-1.5 rounded-full ${index <= stepIndex ? 'bg-cyan-300' : 'bg-slate-800'}`} />)}</div>

    {step === 'passphrase' && (needsReauth ? (
      <div className="space-y-4">
        <p className="text-sm leading-6 text-slate-300">Owner security setup could not verify your Google sign-in token. Review the error below and sign in with Google again.</p>
        {onReauth && <button type="button" disabled={busy} onClick={onReauth} className="h-11 w-full rounded-lg bg-cyan-300 text-sm font-bold text-slate-950 disabled:opacity-50">Sign in with Google again</button>}
      </div>
    ) : <form onSubmit={(event) => void verifyPassphrase(event)} className="space-y-4">
      <p className="text-sm leading-6 text-slate-300">Save the generated 12-word passphrase. It is shown once for this setup flow.</p>
      {passphrase ? <><pre className="whitespace-pre-wrap break-words rounded-lg border border-slate-700 bg-[#080b12] p-4 font-mono text-sm text-white">{passphrase}</pre><button type="button" onClick={() => { downloadText('sphinx-owner-passphrase.txt', `Sphinx Treasury Owner passphrase\nAccount: ${email}\n\n${passphrase}\n`); setPassphraseDownloaded(true); }} className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-700 px-4 text-sm text-white"><Download className="h-4 w-4" />{passphraseDownloaded ? 'Downloaded .txt' : 'Download .txt'}</button></> : <p role="status" className="text-sm text-slate-400">{busy ? 'Preparing passphrase…' : 'Resume this step by continuing with Google again.'}</p>}
      <label className="flex gap-2 text-xs text-slate-300"><input type="checkbox" disabled={!passphraseDownloaded} checked={passphraseConfirmed} onChange={(event) => setPassphraseConfirmed(event.target.checked)} />I saved the passphrase file somewhere safe.</label>
      <label className="block space-y-1.5"><span className="text-xs text-slate-300">Confirm the saved passphrase</span><textarea required rows={2} value={passphraseInput} onChange={(event) => setPassphraseInput(event.target.value)} className="w-full rounded-lg border border-slate-700 bg-[#080b12] p-3 text-sm text-white" /></label>
      <button disabled={busy || !passphraseDownloaded || !passphraseConfirmed} className="h-11 w-full rounded-lg bg-cyan-300 text-sm font-bold text-slate-950 disabled:opacity-50">{busy ? 'Verifying…' : 'Continue to authenticator'}</button>
    </form>)}

    {step === 'totp' && <form onSubmit={(event) => void verifyTotp(event)} className="space-y-4">
      {existingAuthenticator ? <div className="rounded-lg border border-slate-700 bg-[#080b12] p-4 text-sm text-slate-300"><Smartphone className="mb-2 h-5 w-5 text-cyan-300" />Use the Google Authenticator entry already enrolled for this Owner account. Its secret will be preserved.</div> : <div className="space-y-3"><p className="text-sm text-slate-300">Scan this QR code in Google Authenticator, or enter the manual key.</p>{qr && <img src={qr} alt="Google Authenticator enrollment QR code" className="mx-auto rounded bg-white p-2" />}{secret && <code className="block break-all rounded-lg border border-slate-700 bg-[#080b12] p-3 text-center text-sm text-cyan-200">{secret}</code>}</div>}
      <label className="block space-y-1.5"><span className="text-xs text-slate-300">6-digit Google Authenticator code</span><span className="relative block"><KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" /><input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value)} className="h-12 w-full rounded-lg border border-slate-700 bg-[#080b12] pl-10 pr-4 text-center font-mono tracking-[0.2em] text-white" /></span></label>
      <button disabled={busy} className="h-11 w-full rounded-lg bg-cyan-300 text-sm font-bold text-slate-950 disabled:opacity-50">{busy ? 'Verifying…' : 'Verify authenticator'}</button>
    </form>}

    {step === 'codes' && <div className="space-y-4"><div className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-100">These 10 single-use recovery codes are shown for this setup. Save the download before finishing.</div><pre className="max-h-52 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-700 bg-[#080b12] p-4 font-mono text-sm text-white">{recoveryCodes.join('\n')}</pre><button type="button" onClick={() => { downloadText('sphinx-owner-recovery-codes.txt', `Sphinx Treasury Owner recovery codes\nAccount: ${email}\n\n${recoveryCodes.join('\n')}\n`); setCodesDownloaded(true); }} className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-700 px-4 text-sm text-white"><Download className="h-4 w-4" />{codesDownloaded ? 'Downloaded .txt' : 'Download .txt'}</button><label className="flex gap-2 text-xs text-slate-300"><input type="checkbox" disabled={!codesDownloaded} checked={codesConfirmed} onChange={(event) => setCodesConfirmed(event.target.checked)} />I saved the recovery-code file.</label><button type="button" disabled={busy || !codesDownloaded || !codesConfirmed} onClick={() => void finish()} className="h-11 w-full rounded-lg bg-cyan-300 text-sm font-bold text-slate-950 disabled:opacity-50">{busy ? 'Finishing…' : 'Finish setup and sign in'}</button></div>}
    {step === 'passkeys' && <div className="space-y-4"><div className="rounded-lg border border-slate-700 bg-[#080b12] p-4 text-sm text-slate-300">Register two distinct passkeys. The server will not complete Owner registration until both passkeys are verified.</div><p className="text-xs text-slate-400">Passkeys enrolled: {passkeyCount} of 2</p><button type="button" disabled={busy || passkeyCount >= 2} onClick={() => void enrollPasskey()} className="h-11 w-full rounded-lg bg-cyan-300 text-sm font-bold text-slate-950 disabled:opacity-50">{busy ? 'Waiting for passkey…' : `Enroll passkey ${Math.min(passkeyCount + 1, 2)} of 2`}</button></div>}
    {error && <div role="alert" className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">{error}</div>}
    <button type="button" onClick={onCancel} className="text-xs text-slate-400 hover:text-white">Cancel setup</button>
  </div>;
}
