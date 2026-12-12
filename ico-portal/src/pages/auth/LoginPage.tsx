import { Lock, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SpxLogo } from '../../components/common/SpxLogo';
import { portalAuth } from '../../services/auth';
import { useSpxStore } from '../../store/useSpxStore';

export function LoginPage() {
  const navigate = useNavigate();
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
      navigate(user.role === 'admin' ? '/admin' : '/', { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B14] flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center"><SpxLogo /></div>
        <div className="rounded-xl bg-[#0F172A] border border-slate-800 p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold text-white">Sign in to SPX Portal</h1>
            <p className="text-xs text-slate-400">Use your portal account credentials.</p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Email address</span>
              <span className="relative block">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input required autoComplete="username" type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-blue-500" />
              </span>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Password</span>
              <span className="relative block">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input required autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-blue-500" />
              </span>
            </label>
            {error && <div role="alert" className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">{error}</div>}
            <button disabled={busy} type="submit" className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-medium transition-colors">
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          <p className="text-[11px] leading-relaxed text-slate-500">Need an account? <Link className="text-blue-400 hover:text-blue-300" to="/register">Register with an invitation</Link>. Public registration is closed; contact the portal administrator for an invite.</p>
        </div>
      </div>
    </div>
  );
}
