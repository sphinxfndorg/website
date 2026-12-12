import { Lock, ShieldCheck } from 'lucide-react';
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

  return (
    <div className="min-h-screen bg-[#070B14] flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center"><SpxLogo /></div>
        <section className="rounded-xl bg-[#0F172A] border border-slate-800 p-6 sm:p-8 space-y-5">
          <div>
            <h1 className="text-xl font-semibold text-white">{done ? 'Password saved' : registrationEntry ? 'Register with an invitation' : isInvite ? 'Finish investor setup' : 'Reset your password'}</h1>
            <p className="text-xs text-slate-400 mt-1">{done ? 'Your one-time link has been used.' : registrationEntry ? 'Investor accounts are invite-only. Paste the 24-hour invitation link from your administrator, then choose a password.' : 'Choose a unique password with at least 15 characters.'}</p>
          </div>
          {done ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-300">{isInvite ? 'Your account is ready. Sign in to continue.' : 'All existing sessions have been revoked. Sign in with your new password.'}</p>
              <button onClick={() => navigate('/login', { replace: true })} className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium">Go to sign in</button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              {registrationEntry && <label className="block space-y-1.5"><span className="text-xs text-slate-300">Invitation link or token</span><input required value={inviteValue} onChange={(event) => setInviteValue(event.target.value)} autoComplete="off" className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-800 text-white" /></label>}
              <label className="block space-y-1.5"><span className="text-xs text-slate-300">New password</span><span className="relative block"><Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500"/><input required minLength={15} maxLength={256} autoComplete="new-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-800 text-white" /></span></label>
              <label className="block space-y-1.5"><span className="text-xs text-slate-300">Confirm password</span><span className="relative block"><ShieldCheck className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500"/><input required minLength={15} maxLength={256} autoComplete="new-password" type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-800 text-white" /></span></label>
              {error && <p role="alert" className="text-xs text-rose-400">{error}</p>}
              <button disabled={busy} className="w-full py-2.5 rounded-lg bg-blue-600 disabled:opacity-60 text-white text-sm font-medium">{busy ? 'Saving…' : 'Set password'}</button>
              <p className="text-[11px] text-slate-500">Links expire after 24 hours and can only be used once. <Link className="text-blue-400" to="/login">Return to sign in</Link></p>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
