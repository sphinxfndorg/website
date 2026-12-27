import { ArrowUpRight, ExternalLink, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { InvestorAuthWizard } from '../../components/auth/InvestorAuthWizard';
import { SpxLogo } from '../../components/common/SpxLogo';
import type { PortalUser } from '../../services/auth';
import {
  beginGoogleSignIn,
  firebaseIdToken,
  refreshVerified,
  resolveGoogleRedirect,
  sendVerificationEmail,
} from '../../services/firebase';
import { useSpxStore } from '../../store/useSpxStore';

const SIPS0003_URL = 'https://github.com/sphinx-core/sips/tree/main/.github/workflows/sips0003';

export function AccountLinkPage() {
  const navigate = useNavigate();
  const authenticateUser = useSpxStore((state) => state.authenticateUser);
  const refreshPortal = useSpxStore((state) => state.refreshPortal);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleIdentity, setGoogleIdentity] = useState<{ idToken: string; email: string } | null>(null);

  useEffect(() => {
    let alive = true;
    resolveGoogleRedirect()
      .then(async (result) => {
        if (!alive || !result?.user) return;
        if (!(await refreshVerified(result.user))) {
          await sendVerificationEmail(result.user);
          if (alive) setNotice('Please verify your Google account email, then continue again.');
          return;
        }
        const idToken = await firebaseIdToken(result.user);
        if (alive) setGoogleIdentity({ idToken, email: result.user.email || '' });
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
    setBusy(true);
    try {
      await beginGoogleSignIn();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to start Google sign-in.');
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
    <main className="relative isolate min-h-screen flex items-center justify-center bg-[#07080d] px-4 py-10 text-slate-100">
      <div aria-hidden="true" className="bg-protocol-grid pointer-events-none absolute inset-0 opacity-60" />

      <div className={`relative w-full ${googleIdentity ? 'max-w-xl' : 'max-w-lg'} rounded-2xl border border-slate-800/90 bg-[#0d1018] p-8 sm:p-10 shadow-2xl space-y-6`}>
        <div className="flex items-center justify-between">
          <SpxLogo />
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-widest text-cyan-300">
            <ShieldCheck className="w-3.5 h-3.5" /> Register
          </span>
        </div>

        {googleIdentity ? (
          <InvestorAuthWizard
            mode="register"
            idToken={googleIdentity.idToken}
            userEmail={googleIdentity.email}
            onComplete={handleComplete}
            onCancel={() => {
              setGoogleIdentity(null);
              setError('');
            }}
          />
        ) : (
          <>
            <div className="space-y-2">
              <h1 className="font-display text-2xl font-semibold text-white">
                Register with Google account
              </h1>
              <p className="text-xs text-slate-400 leading-relaxed">
                Password registration is disabled. Verify your invited identity with Google Sign-In,
                then save your server-generated{' '}
                <a
                  href={SIPS0003_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-cyan-300 underline inline-flex items-center gap-0.5"
                >
                  SIPS-0003
                  <ExternalLink className="w-3 h-3" />
                </a>{' '}
                128-bit 12-word passphrase, connect Google Authenticator, and download 10 single-use
                80-bit recovery codes.
              </p>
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
              className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-cyan-300 text-sm font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <span>{busy ? 'Opening Google Sign-In…' : 'Continue with Google'}</span>
              {!busy && <ArrowUpRight className="w-4 h-4" />}
            </button>

            <p className="text-center text-xs text-slate-400 pt-2 border-t border-slate-800">
              Already registered?{' '}
              <Link to="/login" className="text-cyan-300 font-medium hover:underline">
                Sign in
              </Link>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
