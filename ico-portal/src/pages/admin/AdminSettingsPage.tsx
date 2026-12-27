import { AlertTriangle, CheckCircle2, Download, KeyRound, Save } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { portalAuth } from '../../services/auth';
import { useSpxStore } from '../../store/useSpxStore';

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

export function AdminSettingsPage() {
  const config = useSpxStore((state) => state.treasuryConfig);
  const enabled = useSpxStore((state) => state.realPaymentsEnabled);
  const saveConfig = useSpxStore((state) => state.updateTreasuryConfig);
  const authUser = useSpxStore((state) => state.user);

  const [platformName, setPlatformName] = useState(config.platformName);
  const [supportEmail, setSupportEmail] = useState(config.supportEmail);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [codesRemaining, setCodesRemaining] = useState<number | null>(null);
  const [rotationRequired, setRotationRequired] = useState<boolean>(false);
  const [totpCode, setTotpCode] = useState('');
  const [freshCodes, setFreshCodes] = useState<string[]>([]);
  const [codesDownloaded, setCodesDownloaded] = useState(false);
  const [codesConfirmed, setCodesConfirmed] = useState(false);
  const [regenBusy, setRegenBusy] = useState(false);
  const [regenError, setRegenError] = useState('');
  const [regenNotice, setRegenNotice] = useState('');

  useEffect(() => {
    setPlatformName(config.platformName);
    setSupportEmail(config.supportEmail);
  }, [config.platformName, config.supportEmail]);

  useEffect(() => {
    let alive = true;
    portalAuth.current()
      .then(({ user }) => {
        if (!alive || user.role !== 'admin') return;
        setCodesRemaining(typeof user.recoveryCodesRemaining === 'number' ? user.recoveryCodesRemaining : null);
        setRotationRequired(Boolean(user.recoveryCodesRotationRequired));
      })
      .catch(() => {
        // Ignore if session refresh is pending
      });
    return () => { alive = false; };
  }, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setNotice(''); setError('');
    const result = await saveConfig({ platformName: platformName.trim(), supportEmail: supportEmail.trim() });
    if (result.ok) setNotice('Settings saved to the portal database.'); else setError(result.error || 'Unable to save settings.');
    setBusy(false);
  };

  const handleRegenerateCodes = async (event: FormEvent) => {
    event.preventDefault();
    setRegenBusy(true); setRegenError(''); setRegenNotice('');
    try {
      const result = await portalAuth.regenerateAdminRecoveryCodes(totpCode.trim());
      setTotpCode('');
      setFreshCodes(result.recoveryCodes);
      setCodesDownloaded(false);
      setCodesConfirmed(false);
      setCodesRemaining(result.recoveryCodes.length);
      setRotationRequired(false);
      setRegenNotice('Generated 10 fresh 80-bit recovery codes and revoked all previous codes.');
    } catch (cause) {
      setRegenError(cause instanceof Error ? cause.message : 'Unable to regenerate recovery codes.');
    } finally {
      setRegenBusy(false);
    }
  };

  const handleDownloadCodes = () => {
    downloadTextFile(
      'sphinx-adm-recovery-codes.txt',
      `Sphinx ICO Admin Portal — 10 Single-Use Recovery Codes (80-bit)\nAccount: ${authUser?.email || 'admin'}\nHost: ${window.location.hostname}\n\n${freshCodes.join('\n')}\n\nStore offline and never share these codes.\n`
    );
    setCodesDownloaded(true);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-semibold text-white">System Settings</h2>
        <p className="text-xs text-slate-400 mt-1">Treasury details are saved on the server. Payment availability is controlled by the Worker PAYMENTS_ENABLED environment variable.</p>
      </div>
      {notice && <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300"><CheckCircle2 className="inline w-4 h-4 mr-2" />{notice}</div>}
      {error && <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</div>}

      <form onSubmit={save} className="rounded-xl bg-[#0F172A] border border-slate-800 p-5 space-y-4 text-xs">
        <label className="block space-y-1.5"><span className="text-slate-300">Platform name</span><input required maxLength={120} value={platformName} onChange={(event) => setPlatformName(event.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white" /></label>
        <label className="block space-y-1.5"><span className="text-slate-300">Support email</span><input type="email" maxLength={254} value={supportEmail} onChange={(event) => setSupportEmail(event.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white" /></label>
        <div className="flex justify-end"><button disabled={busy} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 disabled:opacity-50 text-white"><Save className="w-3.5 h-3.5" />Save settings</button></div>
      </form>

      <section className="rounded-xl bg-[#0F172A] border border-slate-800 p-5 space-y-4 text-xs">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-cyan-300" />
              <span>80-bit Recovery Codes</span>
            </h3>
            <p className="text-slate-400 mt-1">
              Legacy unpeppered recovery codes have been revoked. Your Google Authenticator sign-in remains active.
              {codesRemaining !== null && <> Active peppered codes remaining: <strong className="text-white">{codesRemaining}</strong>.</>}
            </p>
          </div>
        </div>

        {rotationRequired && freshCodes.length === 0 && (
          <div role="note" className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>You currently have 0 active 80-bit recovery codes. Enter a fresh Google Authenticator code below to generate 10 new single-use codes.</span>
          </div>
        )}

        {regenNotice && <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-300">{regenNotice}</div>}
        {regenError && <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-rose-300">{regenError}</div>}

        {freshCodes.length > 0 ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 p-3 rounded-lg border border-slate-800 bg-slate-950 font-mono text-cyan-300">
              {freshCodes.map((code) => (
                <div key={code} className="px-2 py-1.5 rounded border border-slate-800 bg-[#0F172A] text-center">{code}</div>
              ))}
            </div>
            <button
              type="button"
              onClick={handleDownloadCodes}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-cyan-300/60 bg-cyan-300/10 text-cyan-200 font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{codesDownloaded ? 'Downloaded .txt' : 'Download .txt'}</span>
            </button>
            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input type="checkbox" checked={codesConfirmed} onChange={(e) => setCodesConfirmed(e.target.checked)} className="accent-cyan-300" />
              <span>I have downloaded and stored these 10 codes securely offline.</span>
            </label>
            <button
              type="button"
              disabled={!codesDownloaded || !codesConfirmed}
              onClick={() => { setFreshCodes([]); setRegenNotice(''); }}
              className="px-4 py-2 rounded-lg bg-cyan-300 text-slate-950 font-bold disabled:opacity-45 cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleRegenerateCodes} className="flex flex-wrap items-end gap-3">
            <label className="space-y-1.5">
              <span className="text-slate-300">Fresh 6-digit authenticator code</span>
              <input
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="one-time-code"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="block w-44 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono tracking-[0.2em] text-center"
              />
            </label>
            <button
              type="submit"
              disabled={regenBusy || totpCode.length !== 6}
              className="px-4 py-2 rounded-lg bg-cyan-300 text-slate-950 font-bold disabled:opacity-45 cursor-pointer"
            >
              {regenBusy ? 'Generating…' : 'Generate 10 new codes'}
            </button>
          </form>
        )}
      </section>

      <section className={`rounded-xl border p-5 ${enabled ? 'border-rose-500/40 bg-rose-500/5' : 'border-emerald-500/30 bg-emerald-500/5'}`}>
        <h3 className="text-sm font-semibold text-white">Payments are {enabled ? 'open' : 'closed'}</h3>
        <p className="text-xs text-slate-400 mt-2">This read-only status comes from the Worker environment. Payments open only when `PAYMENTS_ENABLED` is set exactly to `true`; changing it requires a reviewed Worker configuration release. Admin approval records an allocation only; the portal never moves funds or distributes tokens.</p>
      </section>
    </div>
  );
}
