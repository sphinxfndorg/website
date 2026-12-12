import { CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { StatusBadge } from '../../components/badges/StatusBadge';
import { CopyButton } from '../../components/common/CopyButton';
import { useSpxStore } from '../../store/useSpxStore';
import { BlockchainNetwork } from '../../types/spx';

const NETWORKS: BlockchainNetwork[] = [
  'Ethereum (ERC-20)',
  'Arbitrum One',
  'BNB Smart Chain (BEP-20)',
  'Polygon (POS)',
  'TRON (TRC-20)',
];

export function AccountSettingsPage() {
  const session = useSpxStore((s) => s.session);
  const investors = useSpxStore((s) => s.investors);
  const updateInvestorProfile = useSpxStore((s) => s.updateInvestorProfile);
  const issueSpifChallenge = useSpxStore((s) => s.issueSpifChallenge);
  const verifySpifAddress = useSpxStore((s) => s.verifySpifAddress);

  const investor = investors.find((i) => i.id === session.activeInvestorId) ?? investors[0];

  const [name, setName] = useState(investor.name);
  const [email, setEmail] = useState(investor.email);
  const [country, setCountry] = useState(investor.country);
  const [walletAddress, setWalletAddress] = useState(investor.walletAddress);
  const [spifAddress, setSpifAddress] = useState(investor.spifAddress);
  const [spifChallenge, setSpifChallenge] = useState<{ id: string; text: string; available: boolean } | null>(null);
  const [spifProofJson, setSpifProofJson] = useState('');
  const [spifMessage, setSpifMessage] = useState('');
  const [spifBusy, setSpifBusy] = useState(false);
  const [preferredNetwork, setPreferredNetwork] = useState<BlockchainNetwork>(
    investor.preferredNetwork
  );
  const [twoFactorEnabled] = useState(false);
  const [notifications, setNotifications] = useState(investor.notifications);
  const changePassword = useSpxStore((s) => s.changePassword);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [profileSaved, setProfileSaved] = useState('');
  const [securityMessage, setSecurityMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    setName(investor.name);
    setEmail(investor.email);
    setCountry(investor.country);
    setWalletAddress(investor.walletAddress);
    setSpifAddress(investor.spifAddress);
    setPreferredNetwork(investor.preferredNetwork);
    setNotifications(investor.notifications);
  }, [investor]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !walletAddress.trim()) return;
    const result = await updateInvestorProfile(investor.id, {
      name: name.trim(),
      country: country.trim(),
      walletAddress: walletAddress.trim(),
      preferredNetwork,
      notifications,
    });
    if (!result.ok) { setProfileSaved(result.error || 'Unable to save profile.'); return; }
    setProfileSaved('Profile and wallet preferences saved.');
    window.setTimeout(() => setProfileSaved(''), 3000);
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setSecurityMessage(null);
    if (!currentPassword || newPassword.length < 15) {
      setSecurityMessage({
        type: 'err',
        text: 'Enter your current password and a new password of at least 15 characters.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setSecurityMessage({ type: 'err', text: 'New password confirmation does not match.' });
      return;
    }
    const result = await changePassword(currentPassword, newPassword);
    if (!result.ok) { setSecurityMessage({ type: 'err', text: result.error || 'Unable to change password.' }); return; }
    setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
    setSecurityMessage({ type: 'ok', text: 'Password updated. All active sessions were revoked; sign in again.' });
  };

  const handleIssueSpifChallenge = async () => {
    setSpifBusy(true); setSpifMessage('');
    const result = await issueSpifChallenge(spifAddress);
    setSpifBusy(false);
    if (!result.ok || !result.challenge || !result.challengeId) {
      setSpifMessage(result.error || 'Unable to issue SPIF challenge.');
      return;
    }
    setSpifChallenge({ id: result.challengeId, text: result.challenge, available: Boolean(result.proofVerificationAvailable) });
    setSpifProofJson('');
    setSpifAddress(result.address || spifAddress);
    setSpifMessage(result.proofVerificationAvailable
      ? 'Challenge issued. Sign the exact text in USI, then submit its signature and public key.'
      : 'Challenge issued, but verification is not configured yet. The address remains unverified and claims stay blocked.');
  };

  const handleVerifySpif = async (event: FormEvent) => {
    event.preventDefault();
    if (!spifChallenge) return;
    setSpifBusy(true); setSpifMessage('');
    let proof: { purpose?: string; challengeId?: string; signature?: string; publicKey?: string };
    try { proof = JSON.parse(spifProofJson); } catch {
      setSpifBusy(false); setSpifMessage('Paste the proof JSON copied from USI.'); return;
    }
    if (proof.purpose !== 'SPHINX:SPIF-OWNERSHIP:V1' || proof.challengeId !== spifChallenge.id || !proof.signature || !proof.publicKey) {
      setSpifBusy(false); setSpifMessage('This USI proof does not match the current ownership challenge.'); return;
    }
    const result = await verifySpifAddress({ challengeId: spifChallenge.id, signature: proof.signature, publicKey: proof.publicKey });
    setSpifBusy(false);
    setSpifMessage(result.ok ? 'SPIF ownership verified.' : (result.error || 'SPIF ownership verification failed.'));
    if (result.ok) setSpifChallenge(null);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold text-white">Account Settings</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Manage your investor identity, receiving wallet address, and security preferences. Private keys and seed phrases are never stored.
          </p>
        </div>
        <StatusBadge status={investor.accountStatus} />
      </div>

      {/* Personal Information & Wallet */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 sm:p-6 space-y-5"
      >
        <div className="pb-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Personal Information & Wallet</h3>
            <p className="text-xs text-slate-400">Investor ID: {investor.id}</p>
          </div>
          <span className="text-xs text-slate-400">{investor.investorType} Account</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="acc-name" className="block text-xs font-medium text-slate-300">
              Full Name
            </label>
            <input
              id="acc-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acc-email" className="block text-xs font-medium text-slate-300">
              Email Address
            </label>
            <input
              id="acc-email"
              type="email"
              required
              readOnly
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acc-id" className="block text-xs font-medium text-slate-300">
              Investor ID
            </label>
            <input
              id="acc-id"
              type="text"
              readOnly
              value={investor.id}
              className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-slate-900/70 border border-slate-800 text-slate-400"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acc-country" className="block text-xs font-medium text-slate-300">
              Jurisdiction / Country
            </label>
            <input
              id="acc-country"
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="acc-wallet" className="block text-xs font-medium text-slate-300">
              Public Investor Wallet Address (For SPX Distribution)
            </label>
            <input
              id="acc-wallet"
              type="text"
              required
              value={walletAddress}
              onChange={(e) => setWalletAddress(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="acc-network" className="block text-xs font-medium text-slate-300">
              Preferred Blockchain Network
            </label>
            <select
              id="acc-network"
              value={preferredNetwork}
              onChange={(e) => setPreferredNetwork(e.target.value as BlockchainNetwork)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-blue-500"
            >
              {NETWORKS.map((net) => (
                <option key={net} value={net}>
                  {net}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Notification Preferences */}
        <div className="pt-4 border-t border-slate-800 space-y-3">
          <h4 className="text-xs font-semibold text-white">Notification Preferences</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {(
              [
                ['paymentUpdates', 'Payment verification updates'],
                ['stageAlerts', 'Sale stage status & price alerts'],
                ['mainnetLaunch', 'Mainnet launch & claim notifications'],
                ['securityAlerts', 'Account security notices'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800 cursor-pointer"
              >
                <span className="text-slate-300">{label}</span>
                <input
                  type="checkbox"
                  checked={notifications[key]}
                  onChange={(e) =>
                    setNotifications((prev) => ({ ...prev, [key]: e.target.checked }))
                  }
                  className="accent-blue-500 w-4 h-4"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2">
          <span className="text-xs text-emerald-400">
            {profileSaved && (
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {profileSaved}
              </span>
            )}
          </span>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors"
          >
            Save Profile Changes
          </button>
        </div>
      </form>

      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">SPIF identity for future claims</h3>
            <p className="mt-1 text-xs leading-5 text-slate-400">Paste the public SPIF address shown by USI. Ownership requires a one-time challenge signed in USI. Never paste or upload a private key or seed phrase.</p>
          </div>
          <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${investor.spifStatus === 'verified' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-amber-500/30 bg-amber-500/10 text-amber-200'}`}>
            {investor.spifStatus === 'verified' ? 'Verified' : 'Unverified'}
          </span>
        </div>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-300">SPIF address</span>
          <input value={spifAddress} onChange={(event) => setSpifAddress(event.target.value)} placeholder="SPIF XXXX XXXX …" readOnly={investor.spifStatus === 'verified'} className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-600 read-only:text-slate-400" />
        </label>
        {investor.spifStatus !== 'verified' && <button type="button" disabled={spifBusy || !spifAddress.trim()} onClick={() => void handleIssueSpifChallenge()} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50">{spifBusy ? 'Working…' : 'Issue ownership challenge'}</button>}
        {spifChallenge && <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-950/70 p-3">
          <p className="text-xs leading-5 text-slate-400">This challenge expires in 15 minutes and can be used once. Copy the exact text into USI’s ownership-signing action.</p>
          <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-cyan-200">{spifChallenge.text}</pre>
          <CopyButton value={spifChallenge.text} label="Copy challenge" />
          {spifChallenge.available ? <form onSubmit={(event) => void handleVerifySpif(event)} className="space-y-3">
            <label className="block space-y-1"><span className="text-xs text-slate-300">Paste the proof JSON copied from USI</span><textarea required value={spifProofJson} onChange={(event) => setSpifProofJson(event.target.value)} className="min-h-32 w-full rounded-lg border border-slate-800 bg-slate-950 p-2 font-mono text-[11px] text-white" /></label>
            <button type="submit" disabled={spifBusy} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white disabled:opacity-50">Verify SPIF ownership</button>
          </form> : <p className="text-xs text-amber-200">The protocol verifier is not connected. Proof submission is disabled; no address can be marked verified yet.</p>}
        </div>}
        {spifMessage && <p role="status" className="text-xs leading-5 text-slate-300">{spifMessage}</p>}
        <p className="text-[11px] leading-5 text-slate-500">SPIF ownership remains unverified until a configured protocol verifier validates the USI SPHINCS+ signature and public-key-derived address. Claims stay blocked until a claim system is separately implemented and enabled.</p>
      </section>

      {/* Account Security & 2FA */}
      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 sm:p-6 space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            <div>
              <h3 className="text-sm font-semibold text-white">Account Security</h3>
              <p className="text-xs text-slate-400">
                Password changes are verified by the server and revoke all active sessions.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handlePasswordChange} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="pw-curr" className="block text-xs font-medium text-slate-300">
                Current Password
              </label>
              <input
                id="pw-curr"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="pw-new" className="block text-xs font-medium text-slate-300">
                New Password
              </label>
              <input
                id="pw-new"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="pw-conf" className="block text-xs font-medium text-slate-300">
                Confirm New Password
              </label>
              <input
                id="pw-conf"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>
          </div>

          {securityMessage && (
            <div
              className={`text-xs px-3 py-2 rounded-lg border ${
                securityMessage.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/25 text-rose-300'
              }`}
            >
              {securityMessage.text}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-white transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Update Password</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
