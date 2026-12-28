import { ArrowRight, ArrowUpRight, Lock, User, UserRoundPlus } from 'lucide-react';
import { startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { OwnerAuthWizard } from '../../components/auth/OwnerAuthWizard';
import { TurnstileWidget } from '../../components/auth/TurnstileWidget';
import {
  InvestorAuthWizard,
  type InvestorWizardMode,
} from '../../components/auth/InvestorAuthWizard';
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

  const [mfaCode, setMfaCode] = useState('');
  const [adminPassphrase, setAdminPassphrase] = useState('');
  const [adminPassphraseVerified, setAdminPassphraseVerified] = useState(false);
  const [pendingAdmin, setPendingAdmin] = useState<PortalUser | null>(null);
  const [ownerPasskeyEnrollment, setOwnerPasskeyEnrollment] = useState<{ challengeId: string; options: import('@simplewebauthn/browser').PublicKeyCredentialCreationOptionsJSON; enrolledPasskeys: number } | null>(null);
  const [ownerRecovery, setOwnerRecovery] = useState<{ id: string; unlockAfter: string } | null>(null);
  const [setupRequested, setSetupRequested] = useState(isBootstrapParam || isEnrollParam);
  const [setupAuth, setSetupAuth] = useState<{ idToken: string; email: string } | null>(null);

  const [investorWizard, setInvestorWizard] = useState<{
    mode: InvestorWizardMode;
    idToken: string;
    email: string;
  } | null>(null);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const finishInvestorLogin = async (user: PortalUser) => {
    setInvestorWizard(null);
    authenticateUser(user);
    await refreshPortal();
    const returnPath = getSafeReturnPath(searchParams.get('redirect'));
    navigate(returnPath ?? '/', { replace: true });
  };

  const finishLogin = async (idToken: string, userEmail: string, skipSetup = false, forceSetup = false) => {
    if ((setupRequested || forceSetup) && !skipSetup) {
      setSetupRequested(true);
      setSetupAuth({ idToken, email: userEmail });
      setError('');
      setNotice('');
      return;
    }
    try {
      const result = await portalAuth.establish(idToken);
      if (result.passphraseRequired && result.user?.role === 'investor') {
        setInvestorWizard({ mode: 'login', idToken, email: result.user?.email || userEmail });
        setError('');
        setNotice('');
        return;
      }
      if (result.mfaRequired && result.user) {
        setPendingAdmin(result.user);
        setAdminPassphraseVerified(false);
        setAdminPassphrase('');
        setMfaCode('');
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
        setSetupRequested(true);
        setSetupAuth({ idToken, email: userEmail });
        setError('');
        setNotice('Complete Owner security registration before signing in.');
        return;
      }
      if (cause instanceof PortalApiError && cause.code === 'owner_registration_required') {
        setSetupRequested(true);
        setSetupAuth({ idToken, email: userEmail });
        setError('');
        setNotice('Complete first-time Google Authenticator setup to activate administrator access.');
        return;
      }
      if (cause instanceof PortalApiError && cause.code === 'INVESTOR_ENROLLMENT_REQUIRED') {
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

  const handleGoogleSignIn = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const result = await beginGoogleSignIn();
      await acceptFirebaseUser(result.user);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Google sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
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
      if (!adminPassphraseVerified) {
        await portalAuth.verifyOwnerPassphrase(adminPassphrase.trim());
        setAdminPassphrase('');
        setAdminPassphraseVerified(true);
        setNotice('Passphrase verified. Enter your current Google Authenticator code.');
        return;
      }
      const result = await portalAuth.completeAdminMfa(mfaCode.trim());
      if (!result.passkeyRequired) throw new Error('Owner passkey verification is required before a session can be created.');
      setMfaCode('');
      setNotice('Verify a passkey to finish Owner sign-in.');
      await beginOwnerPasskeyLogin();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Authenticator verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const beginOwnerPasskeyLogin = async () => {
    const options = await portalAuth.ownerLoginPasskeyOptions();
    if (options.passkeyEnrollmentRequired) {
      setOwnerPasskeyEnrollment({
        challengeId: options.challengeId,
        options: options.options as import('@simplewebauthn/browser').PublicKeyCredentialCreationOptionsJSON,
        enrolledPasskeys: options.enrolledPasskeys,
      });
      setNotice('Register two distinct Owner passkeys. Login will remain blocked until both are enrolled.');
      return;
    }
    try {
      const assertion = await startAuthentication({ optionsJSON: options.options as import('@simplewebauthn/browser').PublicKeyCredentialRequestOptionsJSON });
      const result = await portalAuth.ownerLoginPasskeyVerify(options.challengeId, assertion);
      if (!result.user) throw new Error('Owner passkey login did not return a session.');
      setOwnerPasskeyEnrollment(null);
      authenticateUser(result.user);
      await refreshPortal();
      navigate('/admin', { replace: true });
    } catch (cause) {
      if (cause instanceof PortalApiError && cause.code === 'PASSKEYS_ENROLLED') {
        await beginOwnerPasskeyLogin();
        return;
      }
      throw cause;
    }
  };

  const enrollOwnerLoginPasskey = async () => {
    if (!ownerPasskeyEnrollment) return;
    setBusy(true); setError('');
    try {
      const credential = await startRegistration({ optionsJSON: ownerPasskeyEnrollment.options });
      const result = await portalAuth.ownerLoginPasskeyVerify(ownerPasskeyEnrollment.challengeId, credential, `Owner passkey ${ownerPasskeyEnrollment.enrolledPasskeys + 1}`);
      if (result.enrolledPasskeys !== undefined && result.enrolledPasskeys < 2) {
        setOwnerPasskeyEnrollment(null);
        await beginOwnerPasskeyLogin();
        return;
      }
      setOwnerPasskeyEnrollment(null);
      await beginOwnerPasskeyLogin();
    } catch (cause) {
      if (cause instanceof PortalApiError && cause.code === 'PASSKEYS_ENROLLED') {
        setOwnerPasskeyEnrollment(null);
        await beginOwnerPasskeyLogin();
        return;
      }
      setError(cause instanceof Error ? cause.message : 'Owner passkey enrollment failed.');
    } finally { setBusy(false); }
  };

  const requestOwnerRecovery = async () => {
    const current = firebaseAuth.currentUser;
    if (!current) { setError('Sign in with the authorized Google account first.'); return; }
    setBusy(true); setError('');
    try {
      const result = await portalAuth.ownerRecoveryRequest(await firebaseIdToken(current));
      setOwnerRecovery({ id: result.id, unlockAfter: result.unlockAfter });
      setNotice(`Owner factor reset is blocked until ${new Date(result.unlockAfter).toLocaleString()}. Existing sessions were revoked.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not start Owner factor recovery.'); }
    finally { setBusy(false); }
  };

  const completeOwnerRecovery = async () => {
    const current = firebaseAuth.currentUser;
    if (!current || !ownerRecovery) return;
    setBusy(true); setError('');
    try {
      await portalAuth.ownerRecoveryComplete(await firebaseIdToken(current), ownerRecovery.id);
      const idToken = await firebaseIdToken(current);
      setOwnerRecovery(null);
      setSetupRequested(true);
      setSetupAuth({ idToken, email: current.email || '' });
      setNotice('The hold expired. Complete new Owner passphrase, Authenticator, recovery-code, and two-passkey setup.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Owner factor recovery could not complete.'); }
    finally { setBusy(false); }
  };

  const activeAdmin = isAdminHost;
  const showSetupWizard = activeAdmin && setupRequested && Boolean(setupAuth);

  const startAdminSetup = async () => {
    setError('');
    setNotice('');
    setSetupRequested(true);
    setBusy(true);
    try {
      // Always perform a fresh Google sign-in so Firebase auth_time is within the 10-minute Worker limit.
      const result = await beginGoogleSignIn();
      if (!(await refreshVerified(result.user))) {
        await sendVerificationEmail(result.user);
        setNotice('Please verify your Google account email, then try again.');
        return;
      }
      const idToken = await firebaseIdToken(result.user);
      await finishLogin(idToken, result.user.email || '', false, true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Please sign in with Google again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="relative isolate min-h-[calc(100vh-64px)] flex items-center justify-center bg-[#07080d] px-4 py-10 text-slate-100 sm:px-6 lg:px-8">
      <div aria-hidden="true" className="bg-protocol-grid pointer-events-none absolute inset-0 opacity-60" />

      <div className="relative w-full max-w-[1280px] grid grid-cols-1 lg:grid-cols-12 rounded-[28px] border border-slate-800/90 bg-[#0d1018] shadow-2xl overflow-hidden">
        <section className="lg:col-span-5 min-h-[540px] bg-[#151a27] p-8 sm:p-10 lg:p-12 flex flex-col justify-between gap-10">
          <div className="space-y-10">
            <div className="space-y-3">
              <p className="text-sm tracking-wide text-cyan-300">{activeAdmin ? 'Treasury Access' : 'Account Access'}</p>
              <h1 className="font-display text-4xl font-semibold leading-tight text-white">{activeAdmin ? 'Sign In to Treasury' : 'Sign In to Your Account'}</h1>
            </div>
            <ol className="divide-y divide-slate-700/70 border-y border-slate-700/70">
              {(activeAdmin
                ? ['Verify your identity using the allowlisted Google account.', 'Use the saved passphrase, then Google Authenticator.', 'Owner sessions expire automatically after 30 minutes.']
                : ['Verify your identity using your Google account.', 'Unlock with your SIPS-0003 phrase + authenticator or a single-use recovery code.', 'Investor sessions expire automatically after 30 minutes.']
              ).map((step, index) => <li key={step} className="flex gap-5 py-5 text-sm leading-6 text-slate-300 sm:text-base"><span className="font-mono text-cyan-300">0{index + 1}</span><span>{step}</span></li>)}
            </ol>
          </div>
          {!activeAdmin && <a href="https://github.com/sphinx-core/sips/tree/main/.github/workflows/sips0003" target="_blank" rel="noreferrer" className="text-sm text-slate-400 underline decoration-slate-600 underline-offset-4">SIPS-0003 Specification <ArrowRight className="ml-1 inline h-4 w-4" /></a>}
          {activeAdmin && <p className="text-sm text-slate-400">Treasury access is restricted to authorized administrators.</p>}
        </section>

        {/* Right Clean Form */}
        <section className="lg:col-span-7 min-h-[540px] p-8 sm:p-10 lg:p-12 space-y-6 flex flex-col justify-center">
          {!isAdminHost && !pendingAdmin && !showSetupWizard && !investorWizard && (
            <div className="grid grid-cols-2 gap-1 rounded-2xl border border-slate-800 bg-[#151a27] p-1.5">
              <Link to="/login" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0d1018] py-3 text-sm font-medium text-white"><User className="h-4 w-4" />User Access</Link>
              <Link to="/register" className="inline-flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-medium text-slate-400 hover:text-white"><UserRoundPlus className="h-4 w-4" />Register</Link>
            </div>
          )}

          <div>
            <h2 className="font-display text-2xl font-semibold text-white">
              {investorWizard
                ? investorWizard.mode === 'register'
                  ? 'Complete investor setup'
                  : 'Verify your factors'
                : showSetupWizard
                  ? 'Set up Owner security'
                  : pendingAdmin
                    ? 'Authenticator verification'
                    : activeAdmin && setupRequested
                      ? 'Verify Google for admin setup'
                      : activeAdmin
                        ? 'Administrator sign in'
                        : 'Welcome back'}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {investorWizard
                ? investorWizard.mode === 'register'
                  ? 'Save your server-generated 12-word passphrase, connect Google Authenticator, and save 10 single-use recovery codes.'
                  : 'Enter your 12-word passphrase, then your authenticator or single-use recovery code.'
                : showSetupWizard
                  ? 'Activate TOTP MFA and save your 10 single-use 80-bit recovery codes.'
                  : pendingAdmin
                    ? adminPassphraseVerified ? 'Enter a fresh 6-digit code from Google Authenticator.' : 'Enter the saved 12-word Owner passphrase first.'
                    : activeAdmin && setupRequested
                      ? 'Sign in with the allowlisted Google account to begin Owner security setup.'
                      : activeAdmin
                        ? 'Sign in with Google, enter your passphrase, then confirm with Google Authenticator.'
                        : 'Password sign-in is disabled. Only Google Sign-In is accepted.'}
            </p>
          </div>

          {notice && !investorWizard && !showSetupWizard && (
            <div role="status" className="rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-3.5 py-2.5 text-xs text-cyan-200">
              {notice}
            </div>
          )}

          {!pendingAdmin && <TurnstileWidget />}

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
            <OwnerAuthWizard
              idToken={setupAuth.idToken}
              email={setupAuth.email}
              onReauth={() => {
                setSetupAuth(null);
                setError('');
                setNotice('');
                void startAdminSetup();
              }}
              onRegistered={async () => {
                const identity = setupAuth;
                setSetupAuth(null);
                setSetupRequested(false);
                if (identity) await finishLogin(identity.idToken, identity.email, true);
              }}
              onCancel={() => {
                setSetupAuth(null);
                setSetupRequested(false);
                setError('');
                setNotice('');
              }}
            />
          ) : pendingAdmin ? (
            ownerPasskeyEnrollment ? <div className="space-y-4"><p className="text-sm text-slate-300">This Owner account needs two distinct passkeys before it can create a session. Currently enrolled: {ownerPasskeyEnrollment.enrolledPasskeys} of 2.</p><button type="button" disabled={busy} onClick={() => void enrollOwnerLoginPasskey()} className="h-11 w-full rounded-lg bg-cyan-300 text-sm font-bold text-slate-950 disabled:opacity-60">{busy ? 'Waiting for passkey…' : `Enroll passkey ${ownerPasskeyEnrollment.enrolledPasskeys + 1} of 2`}</button>{error && <div role="alert" className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">{error}</div>}</div> :
            <form onSubmit={handleMfaSubmit} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">{adminPassphraseVerified ? 'Google Authenticator code' : '12-word passphrase'}</span>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    required
                    autoComplete={adminPassphraseVerified ? 'one-time-code' : 'off'}
                    value={adminPassphraseVerified ? mfaCode : adminPassphrase}
                    onChange={(e) => adminPassphraseVerified ? setMfaCode(e.target.value) : setAdminPassphrase(e.target.value)}
                    placeholder={adminPassphraseVerified ? '000000' : '12 words, in order'}
                    className={`h-12 w-full rounded-lg border border-slate-700 bg-[#080b12] pl-10 pr-4 text-white ${adminPassphraseVerified ? 'text-center font-mono tracking-[0.2em]' : 'font-sans'}`}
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
                {busy ? 'Verifying…' : adminPassphraseVerified ? 'Verify & Continue' : 'Verify passphrase'}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGoogleSignIn()}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-cyan-300 px-5 text-sm font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <span>{busy ? 'Waiting for Google…' : 'Continue with Google'}</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>

              <div className="rounded-lg border border-slate-800 bg-[#080b12] px-4 py-3 text-xs text-slate-400 leading-relaxed">
                Password sign-in is disabled. {activeAdmin
                  ? 'Treasury access requires the allowlisted Google account, your saved passphrase, and Google Authenticator.'
                  : <>Investor access requires Google identity verification, your server-generated <span className="text-cyan-300">SIPS-0003</span> 12-word passphrase, and Google Authenticator. One of your 10 single-use recovery codes can replace the authenticator step.</>}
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
                <div className="flex flex-wrap items-center justify-end gap-4">
                  <button type="button" onClick={() => void startAdminSetup()} className="text-cyan-300 font-medium hover:underline cursor-pointer">{setupRequested ? 'Continue Owner setup' : 'First-time Owner setup'}</button>
                  {firebaseAuth.currentUser && <button type="button" disabled={busy} onClick={() => ownerRecovery && Date.now() >= Date.parse(ownerRecovery.unlockAfter) ? void completeOwnerRecovery() : void requestOwnerRecovery()} className="text-slate-400 hover:text-white disabled:opacity-50">{ownerRecovery ? Date.now() >= Date.parse(ownerRecovery.unlockAfter) ? 'Complete 24-hour factor reset' : `Factor reset unlocks ${new Date(ownerRecovery.unlockAfter).toLocaleString()}` : 'Lost Owner factors? Start 24-hour reset'}</button>}
                </div>
              ) : (
                <Link
                  to="/register"
                  className="text-cyan-300 font-medium hover:underline"
                >
                  New here? Register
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
