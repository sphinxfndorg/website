import { ArrowRight, ArrowUpRight, User, UserRoundPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { InvestorAuthWizard } from '../../components/auth/InvestorAuthWizard';
import { TurnstileWidget } from '../../components/auth/TurnstileWidget';
import type { PortalUser } from '../../services/auth';
import {
  beginGoogleSignIn,
  firebaseIdToken,
  refreshVerified,
  resolveGoogleRedirect,
  sendVerificationEmail,
} from '../../services/firebase';
import { useSpxStore } from '../../store/useSpxStore';
import { PortalApiError } from '../../services/portalApi';
import { portalAuth } from '../../services/auth';

export function AccountLinkPage() {
  const navigate = useNavigate();
  const authenticateUser = useSpxStore((state) => state.authenticateUser);
  const refreshPortal = useSpxStore((state) => state.refreshPortal);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleIdentity, setGoogleIdentity] = useState<{ idToken: string; email: string } | null>(null);
  const [wizardMode, setWizardMode] = useState<'register' | 'login'>('register');

  const acceptGoogleUser = async (user: import('firebase/auth').User) => {
    if (!(await refreshVerified(user))) {
      await sendVerificationEmail(user);
      setNotice('Please verify your Google account email, then continue again.');
      return;
    }
    const idToken = await firebaseIdToken(user);
    try {
      const established = await portalAuth.establish(idToken);
      if (established.passphraseRequired && established.user?.role === 'investor') {
        setWizardMode('login');
        setGoogleIdentity({ idToken, email: established.user.email || user.email || '' });
        return;
      }
      throw new Error('This Google account is not registered as an investor.');
    } catch (cause) {
      if (!(cause instanceof PortalApiError) || cause.code !== 'INVESTOR_ENROLLMENT_REQUIRED') {
        throw cause;
      }
    }
    setWizardMode('register');
    setGoogleIdentity({ idToken, email: user.email || '' });
  };

  useEffect(() => {
    let alive = true;
    resolveGoogleRedirect()
      .then(async (result) => {
        if (!alive || !result?.user) return;
        await acceptGoogleUser(result.user);
      })
      .catch((cause) => {
        if (alive) setError(cause instanceof Error ? cause.message : 'Unable to verify Google sign-in.');
      });
    return () => {
      alive = false;
    };
  }, []);

  const handleGoogleRegister = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const result = await beginGoogleSignIn();
      await acceptGoogleUser(result.user);
    } catch (cause) {
      if (cause instanceof PortalApiError) {
        setError(cause.code ? `${cause.message} (${cause.code})` : cause.message);
      } else {
        setError(cause instanceof Error ? cause.message : 'Unable to start Google sign-in.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleComplete = async (user: PortalUser) => {
    setGoogleIdentity(null);
    authenticateUser(user);
    await refreshPortal();
    navigate('/', { replace: true });
  };

  return (
    <main className="relative isolate min-h-[calc(100vh-64px)] flex items-center justify-center bg-[#07080d] px-4 py-10 text-slate-100 sm:px-6 lg:px-8">
      <div aria-hidden="true" className="bg-protocol-grid pointer-events-none absolute inset-0 opacity-60" />

      <div className="relative w-full max-w-[1280px] grid grid-cols-1 lg:grid-cols-12 rounded-[28px] border border-slate-800/90 bg-[#0d1018] shadow-2xl overflow-hidden">
        <section className="lg:col-span-5 min-h-[540px] bg-[#151a27] p-8 sm:p-10 lg:p-12 flex flex-col justify-between gap-10">
          <div className="space-y-10">
            <div className="space-y-3">
              <p className="text-sm tracking-wide text-cyan-300">Account Access</p>
              <h1 className="font-display text-4xl font-semibold leading-tight text-white">Create Your Account</h1>
            </div>
            <ol className="divide-y divide-slate-700/70 border-y border-slate-700/70">
              {['Verify your identity using your Google account.', 'Save your server-generated 12-word SIPS-0003 passphrase.', 'Connect Google Authenticator and save 10 single-use recovery codes.'].map((step, index) => <li key={step} className="flex gap-5 py-5 text-sm leading-6 text-slate-300 sm:text-base"><span className="font-mono text-cyan-300">0{index + 1}</span><span>{step}</span></li>)}
            </ol>
          </div>
          <a href="https://github.com/sphinx-core/sips/tree/main/.github/workflows/sips0003" target="_blank" rel="noreferrer" className="text-sm text-slate-400 underline decoration-slate-600 underline-offset-4">SIPS-0003 Specification <ArrowRight className="ml-1 inline h-4 w-4" /></a>
        </section>

        <section className="lg:col-span-7 min-h-[540px] p-8 sm:p-10 lg:p-12 flex flex-col justify-center">
          <div className="mb-8 grid grid-cols-2 gap-1 rounded-2xl border border-slate-800 bg-[#151a27] p-1.5">
            <Link to="/login" className="inline-flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-medium text-slate-400 hover:text-white"><User className="h-4 w-4" />User Access</Link>
            <Link to="/register" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0d1018] py-3 text-sm font-medium text-white"><UserRoundPlus className="h-4 w-4" />Register</Link>
          </div>

          <div className="mb-4">
            <TurnstileWidget />
          </div>

          {googleIdentity ? (
            <InvestorAuthWizard mode={wizardMode} idToken={googleIdentity.idToken} userEmail={googleIdentity.email} onComplete={handleComplete} onCancel={() => { setGoogleIdentity(null); setError(''); }} />
          ) : (
          <div className="space-y-6">
            <div className="space-y-2">
              <h2 className="font-display text-3xl font-semibold text-white">Register with Google</h2>
              <p className="text-sm text-slate-400 leading-relaxed">Password registration is disabled. Verify your invited identity with Google Sign-In, then save your SIPS-0003 passphrase, connect Google Authenticator, and download 10 single-use recovery codes.</p>
            </div>

            {notice && (
              <div role="status" className="rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-3.5 py-2.5 text-xs text-cyan-200">
                {notice}
              </div>
            )}

            {error && (
              <div role="alert" className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGoogleRegister()}
              className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 text-base font-semibold text-slate-950 hover:bg-cyan-300 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <span>{busy ? 'Opening Google Sign-In…' : 'Continue with Google'}</span>
              {!busy && <ArrowUpRight className="w-4 h-4" />}
            </button>

          </div>
        )}
        </section>
      </div>
    </main>
  );
}
