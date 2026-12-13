import { ArrowUpRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { SpxLogo } from '../../components/common/SpxLogo';
import { registerEmail } from '../../services/firebase';

export function AccountLinkPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [email, setEmail] = useState(params.get('email') || '');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('');
    if (password !== confirmation) { setError('Passwords do not match.'); return; }
    setBusy(true);
    try { await registerEmail(email, password); setSent(true); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to create Firebase account.'); }
    finally { setBusy(false); }
  };
  return <main className="min-h-screen bg-[#07080d] px-5 py-10 text-slate-100"><div className="mx-auto max-w-xl"><SpxLogo /><section className="mt-16 rounded-2xl border border-slate-800 bg-[#0d1018] p-8"><div className="mb-5 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-cyan-200"><ShieldCheck className="h-4 w-4" /> Invite-only registration</div><h1 className="text-3xl font-semibold text-white">{sent ? 'Verify your email' : 'Create your Firebase account'}</h1><p className="mt-3 text-sm leading-6 text-slate-400">{sent ? 'Firebase sent a verification email. Verify it, then sign in. The Worker grants portal access only if that verified email has an active D1 invitation.' : 'Use the exact email address your administrator invited. Creating a Firebase account does not itself grant portal access.'}</p>{sent ? <div className="mt-6"><CheckCircle2 className="mb-4 h-8 w-8 text-emerald-300" /><button onClick={() => navigate('/login', { replace: true })} className="h-12 w-full rounded-lg bg-cyan-300 font-bold text-slate-950">Continue to sign in</button></div> : <form onSubmit={submit} className="mt-6 space-y-4"><label className="block space-y-2 text-sm"><span>Email address</span><input required type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-white" /></label><label className="block space-y-2 text-sm"><span>Password</span><input required minLength={8} maxLength={256} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-white" /></label><label className="block space-y-2 text-sm"><span>Confirm password</span><input required minLength={8} maxLength={256} type="password" autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} className="h-12 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-white" /></label>{error && <p role="alert" className="text-sm text-rose-300">{error}</p>}<button disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-cyan-300 font-bold text-slate-950">{busy ? 'Creating account…' : 'Create account and send verification'} {!busy && <ArrowUpRight className="h-4 w-4" />}</button></form>}<p className="mt-6 text-sm text-slate-400">Already registered? <Link className="text-cyan-300 underline" to="/login">Sign in</Link></p></section></div></main>;
}
