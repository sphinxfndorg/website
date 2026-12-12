import { ArrowUpRight, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { SpxLogo } from '../../components/common/SpxLogo';
import { portalAuth } from '../../services/auth';
import { useSpxStore } from '../../store/useSpxStore';
import { getSafeReturnPath } from '../../utils/portalLinks';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const authenticateUser = useSpxStore((state) => state.authenticateUser);
  const refreshPortal = useSpxStore((state) => state.refreshPortal);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { user } = await portalAuth.login(email, password);
      authenticateUser(user);
      await refreshPortal();
      const returnPath = getSafeReturnPath(searchParams.get('redirect'));
      navigate(returnPath ?? (user.role === 'admin' ? '/admin' : '/'), { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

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
              <span className="h-px w-8 bg-cyan-300/70" /> Investor access
            </p>
            <h1 className="font-display text-5xl font-semibold leading-[1.08] tracking-[-0.04em] text-white xl:text-6xl">
              Your SPX account,<br />securely in reach.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-8 text-slate-400">
              Sign in to review your investor dashboard, account activity, and token allocation.
            </p>
          </div>
          <div className="mt-16 inline-flex items-center gap-3 rounded-full border border-slate-800 bg-slate-950/50 px-4 py-3 text-sm text-slate-400">
            <ShieldCheck className="h-5 w-5 text-cyan-300" aria-hidden="true" />
            <span>Private portal · invitation-only accounts</span>
          </div>
        </section>

        <section className="mx-auto w-full max-w-[31rem]">
          <div className="mb-8 lg:hidden"><SpxLogo /></div>
          <div className="rounded-2xl border border-slate-800/90 bg-[#0d1018]/95 p-6 shadow-[0_32px_100px_-40px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-10">
            <div className="mb-8">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/[0.07] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-cyan-200">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Secure sign in
              </div>
              <h2 className="font-display text-3xl font-semibold tracking-[-0.035em] text-white sm:text-4xl">Welcome back</h2>
              <p className="mt-3 text-base leading-7 text-slate-400">Sign in with your SPX portal account.</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-200">Email address</span>
                <span className="relative block">
                  <Mail className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" aria-hidden="true" />
                  <input required autoComplete="username" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" className="h-14 w-full rounded-xl border border-slate-700/90 bg-[#080b12] pl-12 pr-4 text-base text-white outline-none transition placeholder:text-slate-600 hover:border-slate-600 focus:border-cyan-400/80 focus:ring-4 focus:ring-cyan-400/10" />
                </span>
              </label>
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-200">Password</span>
                <span className="relative block">
                  <Lock className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" aria-hidden="true" />
                  <input required autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" className="h-14 w-full rounded-xl border border-slate-700/90 bg-[#080b12] pl-12 pr-4 text-base text-white outline-none transition placeholder:text-slate-600 hover:border-slate-600 focus:border-cyan-400/80 focus:ring-4 focus:ring-cyan-400/10" />
                </span>
              </label>
              {error && <div role="alert" aria-live="polite" className="rounded-xl border border-rose-500/25 bg-rose-500/[0.08] px-4 py-3 text-sm leading-6 text-rose-300">{error}</div>}
              <button disabled={busy} type="submit" className="group flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 text-base font-bold text-slate-950 shadow-[0_8px_30px_-12px_rgba(34,211,238,0.55)] transition hover:bg-cyan-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200 disabled:cursor-not-allowed disabled:opacity-60">
                {busy ? 'Signing in…' : 'Sign in'}
                {!busy && <ArrowUpRight className="h-5 w-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />}
              </button>
            </form>

            <div className="my-7 h-px bg-slate-800" />
            <p className="text-sm leading-6 text-slate-400">
              Need an account?{' '}
              <Link className="font-semibold text-cyan-300 underline decoration-cyan-300/30 underline-offset-4 transition hover:text-cyan-200 hover:decoration-cyan-200" to="/register">Register with an invitation</Link>
              <span className="mt-2 block text-[13px] leading-5 text-slate-500">Access is invitation-only. Contact the portal administrator if you need an invite.</span>
            </p>
          </div>
          <p className="mt-6 text-center text-xs text-slate-600">Sphinx Foundation · SPX Investor Portal</p>
        </section>
      </div>
    </main>
  );
}
