import { ArrowUpRight, ExternalLink, Lock, ShieldCheck, User } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AdminMfaSetupCard,
  type AdminSetupMode,
} from '../../components/auth/AdminMfaSetupCard';
import {
  InvestorAuthWizard,
  type InvestorWizardMode,
} from '../../components/auth/InvestorAuthWizard';
import { SpxLogo } from '../../components/common/SpxLogo';
import { portalAuth, type PortalUser } from '../../services/auth';
import {
  beginGoogleSignIn,
  firebaseAuth,
  firebaseIdToken,
  refreshVerified,
  resolveGoogleRedirect,
  sendVerificationEmail,
} from '../../services/firebase';
import { PortalApiError } from '../../services/portalApi';
import { useSpxStore } from '../../store/useSpxStore';
import { getSafeReturnPath } from '../../utils/portalLinks';

const SIPS0003_URL = 'https://github.com/sphinx-core/sips/tree/main/.github/workflows/sips0003';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isAdminHost = ['treasury.sphinxfnd.org', 'treasury-staging.sphinxfnd.org'].includes(
    window.location.hostname.toLowerCase()
  );
  const authenticateUser = useSpxStore((state) => state.authenticateUser);
  const refreshPortal = useSpxStore((state) => state.refreshPortal);

  const isBootstrapParam = searchParams.get('bootstrap') === '1';
  const isEnrollParam = searchParams.get('enroll') === '1';

  const [audience, setAudience] = useState<'investor' | 'admin'>(
    isAdminHost || searchParams.get('admin') === '1' || isBootstrapParam || isEnrollParam
      ? 'admin'
      : 'investor'
  );
  const [mfaCode, setMfaCode] = useState('');
  const [pendingAdmin, setPendingAdmin] = useState<PortalUser | null>(null);
  const [setupRequested, setSetupRequested] = useState(isBootstrapParam || isEnrollParam);
  const [setupMode, setSetupMode] = useState<AdminSetupMode>(
    isEnrollParam ? 'enroll' : 'bootstrap'
  );
  const [setupAuth, setSetupAuth] = useState<{ idToken: string; email: string } | null>(null);

  const [investorWizard, setInvestorWizard] = useState<{
    mode: InvestorWizardMode;
    idToken: string;
    email: string;
  } | null>(null);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const finishSetupLogin = async (user: PortalUser) => {
    setSetupAuth(null);
    setSetupRequested(false);
    authenticateUser(user);
    await refreshPortal();
    navigate('/admin', { replace: true });
  };

  const finishInvestorLogin = async (user: PortalUser) => {
    setInvestorWizard(null);
    authenticateUser(user);
    await refreshPortal();
    const returnPath = getSafeReturnPath(searchParams.get('redirect'));
    navigate(returnPath ?? '/', { replace: true });
  };

  const finishLogin = async (idToken: string, userEmail: string) => {
    if (setupRequested) {
      setSetupAuth({ idToken, email: userEmail });
      setError('');
      setNotice('');
      return;
    }
    try {
      const result = await portalAuth.establish(idToken);
      if (result.passphraseRequired) {
        setInvestorWizard({ mode: 'login', idToken, email: result.user?.email || userEmail });
        setError('');
        setNotice('');
        return;
      }
      if (result.mfaRequired && result.user) {
        setPendingAdmin(result.user);
        setError('');
        setNotice('');
        return;
      }
      if (result.user) {
        authenticateUser(result.user);
        await refreshPortal();
        const returnPath = getSafeReturnPath(searchParams.get('redirect'));
        navigate(returnPath ?? (result.user.role === 'admin' ? '/admin' : '/'), { replace: true });
      }
    } catch (cause) {
      if (cause instanceof PortalApiError && cause.code === 'mfa_enrollment_required') {
        setAudience('admin');
        setSetupMode('enroll');
        setSetupRequested(true);
        setSetupAuth({ idToken, email: userEmail });
        setError('');
        setNotice('Complete first-time Google Authenticator setup to activate administrator access.');
        return;
      }
      if (cause instanceof PortalApiError && cause.code === 'INVESTOR_ENROLLMENT_REQUIRED') {
        setAudience('investor');
        setInvestorWizard({ mode: 'register', idToken, email: userEmail });
        setError('');
        setNotice('Complete your one-time 128-bit passphrase, Google Authenticator, and recovery code setup.');
        return;
      }
      throw cause;
    }
  };

  const acceptFirebaseUser = async (user: import('firebase/auth').User) => {
    if (!(await refreshVerified(user))) {
      await sendVerificationEmail(user);
      setNotice('Please verify your Google account email, then sign in again.');
      return;
    }
    const idToken = await firebaseIdToken(user);
    await finishLogin(idToken, user.email || '');
  };

  useEffect(() => {
    let alive = true;
    resolveGoogleRedirect()
      .then(async (result) => {
        if (!alive) return;
        if (result?.user) {
          await acceptFirebaseUser(result.user);
          return;
        }
        if ((isBootstrapParam || isEnrollParam) && firebaseAuth.currentUser) {
          const current = firebaseAuth.currentUser;
          if (await refreshVerified(current)) {
            const idToken = await firebaseIdToken(current);
            if (alive) {
              setSetupAuth({ idToken, email: current.email || '' });
            }
          }
        }
      })
      .catch((cause) => {
        if (alive) setError(cause instanceof Error ? cause.message : 'Google sign-in failed.');
      });
    return () => {
      alive = false;
    };
  }, []);

  const handleMfaSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await portalAuth.completeAdminMfa(mfaCode.trim());
      if (!pendingAdmin) throw new Error('Administrator sign-in expired. Please sign in again.');
      authenticateUser(pendingAdmin);
      await refreshPortal();
      navigate('/admin', { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Authenticator verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const activeAdmin = isAdminHost || audience === 'admin';
  const showSetupWizard = activeAdmin && setupRequested && Boolean(setupAuth);

  const startAdminSetup = async () => {
    setError('');
    setNotice('');
    setAudience('admin');
    setSetupRequested(true);
    if (firebaseAuth.currentUser) {
      setBusy(true);
      try {
        if (await refreshVerified(firebaseAuth.currentUser)) {
          const idToken = await firebaseIdToken(firebaseAuth.currentUser);
          setSetupAuth({ idToken, email: firebaseAuth.currentUser.email || '' });
        }
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Please sign in with Google again.');
      } finally {
        setBusy(false);
      }
    }
  };

  return (
    <main className="relative isolate min-h-screen flex items-center justify-center bg-[#07080d] px-4 py-10 text-slate-100">
      <div aria-hidden="true" className="bg-protocol-grid pointer-events-none absolute inset-0 opacity-60" />

      <div className="relative w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl border border-slate-800/90 bg-[#0d1018] shadow-2xl overflow-hidden">
        {/* Left Calm Summary */}
        <section className="lg:col-span-5 p-8 sm:p-10 bg-[#0a0d14] border-b lg:border-b-0 lg:border-r border-slate-800/80 flex flex-col justify-between gap-8">
          <div className="space-y-8">
            <SpxLogo />
            <div className="space-y-3">
              <p className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-cyan-300">
                <ShieldCheck className="w-4 h-4" />
                <span>{activeAdmin ? 'Administrator Portal' : 'Investor Portal'}</span>
              </p>
              <h1 className="font-display text-3xl font-semibold leading-tight text-white">
                {activeAdmin ? 'Manage the SPX Portal.' : 'Google + Passphrase + MFA.'}
              </h1>
              <p className="text-sm leading-relaxed text-slate-400">
                {activeAdmin
                  ? 'Authorized administrator accounts verify identity via Google Sign-In followed by Google Authenticator or an 80-bit recovery code.'
                  : 'Investor access requires Google Sign-In, a server-generated 128-bit 12-word passphrase, and Google Authenticator. Password tokens are rejected.'}
              </p>
            </div>
          </div>

          <a
            href={SIPS0003_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-cyan-300 hover:underline"
          >
            <span>Sphinx SIPS-0003 Passphrase Standard</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </section>

        {/* Right Clean Form */}
        <section className="lg:col-span-7 p-8 sm:p-10 space-y-6 flex flex-col justify-center">
          {!isAdminHost && !pendingAdmin && !showSetupWizard && !investorWizard && (
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg border border-slate-800 bg-[#070a10]">
              <button
                type="button"
                onClick={() => {
                  setAudience('investor');
                  setError('');
                  setNotice('');
                }}
                className={`inline-flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  audience === 'investor'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Investor</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAudience('admin');
                  setError('');
                  setNotice('');
                }}
                className={`inline-flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  audience === 'admin'
                    ? 'bg-slate-800 text-cyan-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Admin</span>
              </button>
            </div>
          )}

          <div>
            <h2 className="font-display text-2xl font-semibold text-white">
              {investorWizard
                ? investorWizard.mode === 'register'
                  ? 'Complete investor setup'
                  : 'Verify your factors'
                : showSetupWizard
                  ? 'Set up Google Authenticator'
                  : pendingAdmin
                    ? 'Authenticator verification'
                    : activeAdmin && setupRequested
                      ? 'Verify Google for admin setup'
                      : activeAdmin
                        ? 'Administrator sign in'
                        : 'Sign in with Google'}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {investorWizard
                ? investorWizard.mode === 'register'
                  ? 'Download your passphrase, connect Google Authenticator, and save 10 recovery codes.'
                  : 'Enter your 12-word passphrase, then your authenticator or single-use recovery code.'
                : showSetupWizard
                  ? 'Activate TOTP MFA and save your 10 single-use 80-bit recovery codes.'
                  : pendingAdmin
                    ? 'Enter the 6-digit code from your authenticator app or an 80-bit recovery code.'
                    : activeAdmin && setupRequested
                      ? 'Sign in with your authorized Google account (foundersphinx@gmail.com) to begin MFA setup.'
                      : activeAdmin
                        ? 'Use your authorized Google account.'
                        : 'Password sign-in is disabled. Only Google Sign-In is accepted.'}
            </p>
          </div>

          {notice && !investorWizard && !showSetupWizard && (
            <div role="status" className="rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-3.5 py-2.5 text-xs text-cyan-200">
              {notice}
            </div>
          )}

          {investorWizard ? (
            <InvestorAuthWizard
              mode={investorWizard.mode}
              idToken={investorWizard.idToken}
              userEmail={investorWizard.email}
              onComplete={finishInvestorLogin}
              onSwitchToRegister={() =>
                setInvestorWizard((prev) => (prev ? { ...prev, mode: 'register' } : prev))
              }
              onCancel={() => {
                setInvestorWizard(null);
                setError('');
                setNotice('');
              }}
            />
          ) : showSetupWizard && setupAuth ? (
            <AdminMfaSetupCard
              mode={setupMode}
              onModeChange={setSetupMode}
              idToken={setupAuth.idToken}
              userEmail={setupAuth.email}
              onSignInAgain={() => {
                setSetupAuth(null);
                void beginGoogleSignIn(activeAdmin ? 'foundersphinx@gmail.com' : undefined).catch((e) =>
                  setError(e.message)
                );
              }}
              onComplete={finishSetupLogin}
              onCancel={() => {
                setSetupAuth(null);
                setSetupRequested(false);
                setError('');
                setNotice('');
              }}
            />
          ) : pendingAdmin ? (
            <form onSubmit={handleMfaSubmit} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Authenticator or recovery code</span>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    required
                    autoComplete="one-time-code"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder="000000"
                    className="h-12 w-full rounded-lg border border-slate-700 bg-[#080b12] pl-10 pr-4 text-center font-mono tracking-[0.2em] text-white"
                  />
                </div>
              </label>
              {error && (
                <div role="alert" className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                  {error}
                </div>
              )}
              <button
                disabled={busy}
                className="h-11 w-full rounded-lg bg-cyan-300 text-sm font-bold text-slate-950 disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'Verifying…' : 'Verify & Continue'}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void beginGoogleSignIn(activeAdmin ? 'foundersphinx@gmail.com' : undefined).catch((e) =>
                    setError(e.message)
                  )
                }
                className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-cyan-300 px-5 text-sm font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <span>Continue with Google</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>

              <div className="rounded-lg border border-slate-800 bg-[#080b12] px-4 py-3 text-xs text-slate-400 leading-relaxed">
                Password sign-in is disabled. Access requires Google identity verification, your
                server-generated <span className="text-cyan-300">SIPS-0003</span> 12-word
                passphrase, and Google Authenticator (a recovery code replaces the authenticator
                step only).
              </div>

              {error && (
                <div role="alert" className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                  {error}
                </div>
              )}
            </div>
          )}

          {!pendingAdmin && !showSetupWizard && !investorWizard && (
            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-800 text-xs text-slate-400">
              {activeAdmin ? (
                <button
                  type="button"
                  onClick={() => void startAdminSetup()}
                  className="text-cyan-300 font-medium hover:underline cursor-pointer"
                >
                  {setupRequested ? 'Continue MFA setup' : 'First-time authenticator setup'}
                </button>
              ) : (
                <Link
                  to="/register"
                  className="text-cyan-300 font-medium hover:underline"
                >
                  New investor setup
                </Link>
              )}
            </div>
          )}
          {firebaseAuth.currentUser && activeAdmin && !showSetupWizard && (
            <p className="text-[11px] text-slate-500">
              Signed in as {firebaseAuth.currentUser.email}. Complete authenticator verification to proceed.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
