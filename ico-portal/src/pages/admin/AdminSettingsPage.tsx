import { AlertTriangle, CheckCircle2, Power, Save } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useSpxStore } from '../../store/useSpxStore';

export function AdminSettingsPage() {
  const config = useSpxStore((state) => state.treasuryConfig);
  const enabled = useSpxStore((state) => state.realPaymentsEnabled);
  const saveConfig = useSpxStore((state) => state.updateTreasuryConfig);
  const setPaymentsEnabled = useSpxStore((state) => state.updateRealPaymentsEnabled);
  const [platformName, setPlatformName] = useState(config.platformName);
  const [supportEmail, setSupportEmail] = useState(config.supportEmail);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setPlatformName(config.platformName);
    setSupportEmail(config.supportEmail);
  }, [config.platformName, config.supportEmail]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setNotice(''); setError('');
    const result = await saveConfig({ platformName: platformName.trim(), supportEmail: supportEmail.trim() });
    if (result.ok) setNotice('Settings saved to the portal database.'); else setError(result.error || 'Unable to save settings.');
    setBusy(false);
  };

  const togglePayments = async () => {
    const next = !enabled;
    if (next && !window.confirm('Enable real payment submissions? Investors will be instructed to send real USDT to the configured treasury address.')) return;
    setBusy(true); setNotice(''); setError('');
    const result = await setPaymentsEnabled(next);
    if (result.ok) setNotice(next ? 'Real payment submissions are enabled.' : 'Real payment submissions are disabled.');
    else setError(result.error || 'Unable to change the payment control.');
    setBusy(false);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-semibold text-white">System Settings</h2>
        <p className="text-xs text-slate-400 mt-1">Configuration is saved on the server. Real payment collection remains off until explicitly enabled.</p>
      </div>
      {notice && <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300"><CheckCircle2 className="inline w-4 h-4 mr-2" />{notice}</div>}
      {error && <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</div>}

      <form onSubmit={save} className="rounded-xl bg-[#0F172A] border border-slate-800 p-5 space-y-4 text-xs">
        <label className="block space-y-1.5"><span className="text-slate-300">Platform name</span><input required maxLength={120} value={platformName} onChange={(event) => setPlatformName(event.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white" /></label>
        <label className="block space-y-1.5"><span className="text-slate-300">Support email</span><input type="email" maxLength={254} value={supportEmail} onChange={(event) => setSupportEmail(event.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white" /></label>
        <div className="flex justify-end"><button disabled={busy} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 disabled:opacity-50 text-white"><Save className="w-3.5 h-3.5" />Save settings</button></div>
      </form>

      <section className={`rounded-xl border p-5 space-y-4 ${enabled ? 'border-rose-500/40 bg-rose-500/5' : 'border-emerald-500/30 bg-emerald-500/5'}`}>
        <div className="flex items-start gap-3">
          {enabled ? <AlertTriangle className="w-5 h-5 text-rose-300" /> : <Power className="w-5 h-5 text-emerald-300" />}
          <div><h3 className="text-sm font-semibold text-white">Real payment submissions: {enabled ? 'Enabled' : 'Disabled'}</h3><p className="text-xs text-slate-400 mt-1">When enabled, investors can submit real transfers to configured receiving addresses. Admin approval records an allocation only; the portal never moves funds or distributes tokens.</p></div>
        </div>
        <button disabled={busy} onClick={togglePayments} type="button" className={`px-4 py-2 rounded-lg text-xs font-medium disabled:opacity-50 ${enabled ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'}`}>{enabled ? 'Disable payments' : 'Enable payments'}</button>
        <p className="text-[11px] text-slate-500">Keep disabled until production testing and legal review are complete. Enabling also requires an active stage and at least one valid treasury wallet and USDT contract.</p>
      </section>
    </div>
  );
}
