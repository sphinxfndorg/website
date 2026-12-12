import { ArrowUpRight, CheckCircle2, KeyRound, Link2, Lock, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { SpxLogo } from '../../components/common/SpxLogo';
import { portalAuth } from '../../services/auth';

export function AccountLinkPage({ purpose }: { purpose: 'invite' | 'password_reset' }) {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const isInvite = purpose === 'invite';
  const [inviteValue, setInviteValue] = useState('');
  const tokenFromPath = token;
  const registrationEntry = isInvite && !tokenFromPath;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (password !== confirmation) return setError('The passwords do not match.');
    const inviteTokenMatch = inviteValue.trim().match(/\/invite\/([A-Za-z0-9_-]{40,64})(?:[/?#]|$)/);
    const submittedToken = tokenFromPath || inviteTokenMatch?.[1] || inviteValue.trim();
    if (registrationEntry && !/^[A-Za-z0-9_-]{40,64}$/.test(submittedToken)) return setError('Paste a valid administrator-issued invite link or token.');
    setBusy(true);
    try {
      await portalAuth.acceptLink(isInvite ? '/api/auth/invites/accept' : '/api/auth/password-reset/accept', submittedToken, password);
      setDone(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'This account link is invalid or expired.');
    } finally {
      setBusy(false);
    }
  };

  const heading = done
    ? 'You’re all set'
    : registrationEntry
      ? 'Register with an invitation'
      : isInvite
        ? 'Finish investor setup'
        : 'Reset your password';
  const intro = done
    ? 'Your secure account update is complete.'
    : registrationEntry
      ? 'Investor accounts are invitation-only. Enter your administrator-issued link, then create a password.'
      : isInvite
        ? 'Create a password to activate your investor account.'
        : 'Choose a new password to secure your account.';

  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-[#07080d] px-5 py-8 text-slate-100 sm:px-8 sm:py-12">
      <div aria-hidden="true" className="bg-protocol-grid pointer-events-none absolute inset-0 opacity-70" />
      <div aria-hidden="true" className="pointer-events-none absolute -left-40 top-[-12rem] h-[34rem] w-[34rem] rounded-full bg-cyan-500/[0.08] blur-[110px]" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-48 bottom-[-16rem] h-[38rem] w-[38rem] rounded-full bg-blue-600/[0.10] blur-[120px]" />

      <div className="relative mx-auto grid min-h-[calc(100vh-4rem)] w-full max-w-6xl items-center gap-12 lg:grid-cols-[1fr_0.86fr] lg:gap-20">
        <section className="hidden max-w-xl lg:block">
          <SpxLogo />
          <div className="mt-20">
            <p className="mb-5 flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-cyan-300">
              <span className="h-px w-8 bg-cyan-300/70" /> {isInvite ? 'Private investor access' : 'Account security'}
            </p>
            <h1 className="font-display text-5xl font-semibold leading-[1.08] tracking-[-0.04em] text-white xl:text-6xl">
              {isInvite ? <>A secure start<br />to your SPX account.</> : <>Keep your account<br />safe and in reach.</>}
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-8 text-slate-400">
              {isInvite
                ? 'Complete your invitation to access your investor dashboard and account information.'
                : 'Use a strong, unique password to protect your SPX portal account.'}
            </p>
          </div>
          <div className="mt-16 inline-flex items-center gap-3 rounded-full border border-slate-800 bg-slate-950/50 px-4 py-3 text-sm text-slate-400">
            <ShieldCheck className="h-5 w-5 text-cyan-300" aria-hidden="true" />
            <span>Links expire after 24 hours and work once</span>
          </div>
        </section>

        <section className="mx-auto w-full max-w-[31rem]">
          <div className="mb-8 lg:hidden"><SpxLogo /></div>
          <div className="rounded-2xl border border-slate-800/90 bg-[#0d1018]/95 p-6 shadow-[0_32px_100px_-40px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-10">
            <div className="mb-8">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/[0.07] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-cyan-200">
                {done ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <KeyRound className="h-4 w-4" aria-hidden="true" />}
                {done ? 'Account secured' : isInvite ? 'Invitation setup' : 'Password reset'}
              </div>
              <h2 className="font-display text-3xl font-semibold tracking-[-0.035em] text-white sm:text-4xl">{heading}</h2>
              <p className="mt-3 text-base leading-7 text-slate-400">{intro}</p>
            </div>

            {done ? (
              <div className="space-y-6">
                <div className="flex gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-4 text-sm leading-6 text-emerald-100">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" aria-hidden="true" />
                  <p>{isInvite ? 'Your account is ready. Sign in to continue.' : 'All existing sessions have been revoked. Sign in with your new password.'}</p>
                </div>
                <button onClick={() => navigate('/login', { replace: true })} className="group flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 text-base font-bold text-slate-950 transition hover:bg-cyan-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200">
                  Go to sign in <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-5">
                {registrationEntry && (
                  <label className="block space-y-2">
                    <span className="text-sm font-semibold text-slate-200">Invitation link or token</span>
                    <span className="relative block">
                      <Link2 className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" aria-hidden="true" />
                      <input required value={inviteValue} onChange={(event) => setInviteValue(event.target.value)} autoComplete="off" placeholder="Paste your invitation link or token" className="h-14 w-full rounded-xl border border-slate-700/90 bg-[#080b12] pl-12 pr-4 text-base text-white outline-none transition placeholder:text-sm placeholder:text-slate-600 hover:border-slate-600 focus:border-cyan-400/80 focus:ring-4 focus:ring-cyan-400/10" />
                    </span>
                  </label>
                )}
                <label className="block space-y-2">
                  <span className="text-sm font-semibold text-slate-200">New password</span>
                  <span className="relative block">
                    <Lock className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" aria-hidden="true" />
                    <input required minLength={15} maxLength={256} autoComplete="new-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Create a strong password" className="h-14 w-full rounded-xl border border-slate-700/90 bg-[#080b12] pl-12 pr-4 text-base text-white outline-none transition placeholder:text-slate-600 hover:border-slate-600 focus:border-cyan-400/80 focus:ring-4 focus:ring-cyan-400/10" />
                  </span>
                  <span className="block text-[13px] leading-5 text-slate-500">Use at least 15 characters.</span>
                </label>
                <label className="block space-y-2">
                  <span className="text-sm font-semibold text-slate-200">Confirm password</span>
                  <span className="relative block">
                    <ShieldCheck className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" aria-hidden="true" />
                    <input required minLength={15} maxLength={256} autoComplete="new-password" type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="Enter your password again" className="h-14 w-full rounded-xl border border-slate-700/90 bg-[#080b12] pl-12 pr-4 text-base text-white outline-none transition placeholder:text-slate-600 hover:border-slate-600 focus:border-cyan-400/80 focus:ring-4 focus:ring-cyan-400/10" />
                  </span>
                </label>
                {error && <div role="alert" aria-live="polite" className="rounded-xl border border-rose-500/25 bg-rose-500/[0.08] px-4 py-3 text-sm leading-6 text-rose-300">{error}</div>}
                <button disabled={busy} type="submit" className="group flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 text-base font-bold text-slate-950 transition hover:bg-cyan-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200 disabled:cursor-not-allowed disabled:opacity-60">
                  {busy ? 'Saving…' : 'Set password'}
                  {!busy && <ArrowUpRight className="h-5 w-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />}
                </button>
              </form>
            )}

            <div className="my-7 h-px bg-slate-800" />
            <p className="text-sm leading-6 text-slate-400">
              {done ? 'Already have your credentials?' : 'Link expired or have an account?'}{' '}
              <Link className="font-semibold text-cyan-300 underline decoration-cyan-300/30 underline-offset-4 transition hover:text-cyan-200 hover:decoration-cyan-200" to="/login">Return to sign in</Link>
              {!done && <span className="mt-2 block text-[13px] leading-5 text-slate-500">Links expire after 24 hours and can only be used once.</span>}
            </p>
          </div>
          <p className="mt-6 text-center text-xs text-slate-600">Sphinx Foundation · SPX Investor Portal</p>
        </section>
      </div>
    </main>
  );
}
