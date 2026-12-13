import { ArrowUpRight, Mail, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { SpxLogo } from '../../components/common/SpxLogo';
import { portalAuth, type PortalUser } from '../../services/auth';
import { firebaseAuth, beginGoogleSignIn, firebaseIdToken, refreshVerified, sendFirebasePasswordReset, sendVerificationEmail, signInEmail, resolveGoogleRedirect } from '../../services/firebase';
import { useSpxStore } from '../../store/useSpxStore';
import { getSafeReturnPath } from '../../utils/portalLinks';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const adminLogin = ['adm.sphinxfnd.org', 'adm-staging.sphinxfnd.org'].includes(window.location.hostname.toLowerCase());
  const authenticateUser = useSpxStore((state) => state.authenticateUser);
  const refreshPortal = useSpxStore((state) => state.refreshPortal);
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [setupSecret, setSetupSecret] = useState('');
  const [setupUrl, setSetupUrl] = useState('');
  const [enrollCode, setEnrollCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [pendingAdmin, setPendingAdmin] = useState<PortalUser | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetMode, setResetMode] = useState(false);

  const finishLogin = async (idToken: string) => {
    const result = await portalAuth.establish(idToken);
    const user = result.user;
    if (result.mfaRequired) { setPendingAdmin(user); setPassword(''); return; }
    authenticateUser(user);
    await refreshPortal();
    const returnPath = getSafeReturnPath(searchParams.get('redirect'));
    navigate(returnPath ?? (user.role === 'admin' ? '/admin' : '/'), { replace: true });
  };

  const acceptFirebaseUser = async (user: import('firebase/auth').User) => {
    if (!await refreshVerified(user)) {
      await sendVerificationEmail(user);
      setNotice('Verify your email using the message Firebase sent, then return and sign in again. Portal access is granted only after verification.');
      return;
    }
    await finishLogin(await firebaseIdToken(user));
  };

  useEffect(() => {
    let alive = true;
    resolveGoogleRedirect().then(async (result) => {
      if (alive && result?.user) await acceptFirebaseUser(result.user);
    }).catch((cause) => {
      if (alive) setError(cause instanceof Error ? cause.message : 'Google sign-in failed.');
    });
    return () => { alive = false; };
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setNotice(''); setBusy(true);
    try {
      if (resetMode) {
        await sendFirebasePasswordReset(email);
        setNotice('If a Firebase account exists for this email, Firebase sent a password reset message.');
      } else {
        const credential = await signInEmail(email, password);
        await acceptFirebaseUser(credential.user);
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to continue.'); }
    finally { setBusy(false); }
  };

  const handleMfaSubmit = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      await portalAuth.completeAdminMfa(mfaCode.trim());
      if (!pendingAdmin) throw new Error('Administrator sign-in expired. Sign in again.');
      authenticateUser(pendingAdmin); await refreshPortal(); navigate('/admin', { replace: true });
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Authenticator verification failed.'); }
    finally { setBusy(false); }
  };

  const handleEnrollment = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const user = firebaseAuth.currentUser;
      if (!user || !await refreshVerified(user)) throw new Error('Sign in with a verified Firebase administrator account first.');
      const result = searchParams.get('bootstrap') === '1'
        ? await portalAuth.bootstrapAdmin(await firebaseIdToken(user), setupToken.trim())
        : await portalAuth.startAdminEnrollment(await firebaseIdToken(user), setupToken.trim());
      setSetupSecret(result.secret); setSetupUrl(result.otpauthUrl); setNotice('Authenticator setup started. Enter the key in Google Authenticator, then confirm its current code.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to start administrator enrollment.'); }
    finally { setBusy(false); }
  };

  const activateEnrollment = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const result = await portalAuth.activateAdminEnrollment(enrollCode.trim());
      setRecoveryCodes(result.recoveryCodes); setSetupSecret(''); setSetupUrl('');
      setNotice('Save these recovery codes somewhere private. Each code works once.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Authenticator activation failed.'); }
    finally { setBusy(false); }
  };

  const completeRecovery = async () => {
    setRecoveryCodes([]);
    const user = firebaseAuth.currentUser;
    if (!user) return;
    try { await finishLogin(await firebaseIdToken(user)); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign in again to continue.'); }
  };

  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-[#07080d] px-5 py-8 text-slate-100 sm:px-8 sm:py-12">
      <div aria-hidden="true" className="bg-protocol-grid pointer-events-none absolute inset-0 opacity-70" />
      <div className="relative mx-auto grid min-h-[calc(100vh-4rem)] w-full max-w-6xl items-center gap-12 lg:grid-cols-[1fr_0.86fr] lg:gap-20">
        <section className="hidden max-w-xl lg:block"><SpxLogo /><div className="mt-20"><p className="mb-5 flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-cyan-300"><span className="h-px w-8 bg-cyan-300/70" /> {adminLogin ? 'Administrator access' : 'Investor access'}</p><h1 className="font-display text-5xl font-semibold leading-[1.08] tracking-[-0.04em] text-white xl:text-6xl">{adminLogin ? <>Manage the<br />SPX portal.</> : <>Your SPX account,<br />securely in reach.</>}</h1><p className="mt-6 max-w-lg text-lg leading-8 text-slate-400">{adminLogin ? 'Sign in with an authorized administrator account, then confirm your authenticator code.' : 'Verified Firebase sign-in, invitation-only portal access, and Worker-issued sessions.'}</p></div></section>
        <section className="mx-auto w-full max-w-[31rem]"><div className="mb-8 lg:hidden"><SpxLogo /></div><div className="rounded-2xl border border-slate-800/90 bg-[#0d1018]/95 p-6 shadow-xl sm:p-10">
          <div className="mb-8"><div className="mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/[0.07] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-cyan-200"><ShieldCheck className="h-4 w-4" /> {adminLogin ? 'Administrator sign-in' : 'Firebase secure sign-in'}</div><h2 className="font-display text-3xl font-semibold text-white sm:text-4xl">{pendingAdmin ? 'Administrator verification' : setupSecret ? 'Set up authenticator' : recoveryCodes.length ? 'Save recovery codes' : resetMode ? 'Reset password' : adminLogin ? 'Administrator login' : 'Welcome back'}</h2><p className="mt-3 text-base leading-7 text-slate-400">{adminLogin ? 'Use your authorized administrator Firebase account. Investor accounts cannot sign in on this address. TOTP verification remains required.' : 'Investor access requires a verified email already invited by an administrator.'}</p></div>
          {pendingAdmin ? <form onSubmit={handleMfaSubmit} className="space-y-5"><label className="block space-y-2"><span className="text-sm font-semibold">Google Authenticator code or recovery code</span><input required autoComplete="one-time-code" value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} className="h-14 w-full rounded-xl border border-slate-700 bg-[#080b12] px-4 tracking-[0.3em] text-white" /></label><button disabled={busy} className="h-14 w-full rounded-xl bg-cyan-300 font-bold text-slate-950">{busy ? 'Verifying…' : 'Verify and continue'}</button></form>
          : recoveryCodes.length ? <div className="space-y-5"><p className="text-sm text-slate-300">These are shown once. Store them offline.</p><pre className="grid grid-cols-2 gap-2 rounded-xl bg-slate-950 p-4 text-sm text-cyan-200">{recoveryCodes.join('\n')}</pre><button onClick={() => void completeRecovery()} className="h-14 w-full rounded-xl bg-cyan-300 font-bold text-slate-950">I saved the codes</button></div>
          : setupSecret ? <form onSubmit={activateEnrollment} className="space-y-5"><p className="text-sm text-slate-300">Scan the authenticator URI with Google Authenticator, or enter this setup key manually:</p><code className="block break-all rounded-lg bg-slate-950 p-3 text-sm text-cyan-200">{setupSecret}</code><details><summary className="cursor-pointer text-xs text-slate-400">Show authenticator URI</summary><code className="mt-2 block break-all text-[11px] text-slate-500">{setupUrl}</code></details><label className="block space-y-2"><span className="text-sm">First six-digit code</span><input required inputMode="numeric" pattern="[0-9]{6}" value={enrollCode} onChange={(e) => setEnrollCode(e.target.value)} className="h-14 w-full rounded-xl border border-slate-700 bg-[#080b12] px-4 tracking-[0.3em] text-white" /></label><button disabled={busy} className="h-14 w-full rounded-xl bg-cyan-300 font-bold text-slate-950">Activate authenticator</button></form>
          : <>
            <form onSubmit={handleSubmit} className="space-y-5">
              <label className="block space-y-2"><span className="text-sm font-semibold">Email address</span><span className="relative block"><Mail className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" /><input required autoComplete="username" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-14 w-full rounded-xl border border-slate-700 bg-[#080b12] pl-12 pr-4 text-white" /></span></label>
              {!resetMode && <label className="block space-y-2"><span className="text-sm font-semibold">Password</span><input required autoComplete="current-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-14 w-full rounded-xl border border-slate-700 bg-[#080b12] px-4 text-white" /></label>}
              {error && <div role="alert" className="rounded-xl border border-rose-500/25 bg-rose-500/[0.08] px-4 py-3 text-sm text-rose-300">{error}</div>}{notice && <div role="status" className="rounded-xl border border-cyan-500/25 bg-cyan-500/[0.08] px-4 py-3 text-sm text-cyan-200">{notice}</div>}
              <button disabled={busy} className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 font-bold text-slate-950 disabled:opacity-60">{busy ? 'Please wait…' : resetMode ? 'Send reset email' : 'Sign in with email'} {!busy && <ArrowUpRight className="h-5 w-5" />}</button>
              {!resetMode && <button type="button" onClick={() => void beginGoogleSignIn().catch((e) => setError(e.message))} className="h-14 w-full rounded-xl border border-slate-700 text-white">Continue with Google</button>}
              <button type="button" onClick={() => { setResetMode(!resetMode); setError(''); setNotice(''); }} className="w-full text-sm text-slate-400 underline">{resetMode ? 'Back to sign in' : 'Forgot password?'}</button>
            </form>
            {error && <details className="mt-5 rounded-xl border border-slate-800 p-4"><summary className="cursor-pointer text-sm font-semibold text-slate-300">Administrator first-time setup or authenticator recovery</summary><form onSubmit={handleEnrollment} className="mt-4 space-y-3"><p className="text-xs leading-5 text-slate-400">Sign in with the verified administrator Firebase account first. Then paste the short-lived D1 setup token supplied by the operator.</p><input required value={setupToken} onChange={(e) => setSetupToken(e.target.value)} placeholder="One-time setup token" className="h-12 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-white" /><button disabled={busy || !firebaseAuth.currentUser} className="h-12 w-full rounded-lg bg-slate-700 text-sm font-semibold text-white">Start setup</button></form></details>}
            {!adminLogin && <><div className="my-7 h-px bg-slate-800" /><p className="text-sm leading-6 text-slate-400">Need an account? <Link className="font-semibold text-cyan-300 underline" to={`/register${email ? `?email=${encodeURIComponent(email)}` : ''}`}>Register with an invitation</Link><span className="mt-2 block text-[13px] text-slate-500">Firebase accounts without a matching D1 invitation cannot access portal data.</span></p></>}
          </>}
        </div><p className="mt-6 text-center text-xs text-slate-600">Sphinx Foundation · {adminLogin ? 'SPX Administration Portal' : 'SPX Investor Portal'}</p></section>
      </div>
    </main>
  );
}
