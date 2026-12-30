import { Ban, CheckCircle2, Copy, Download, Edit3, Eye, Link2, Search, UserPlus } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { StatusBadge } from '../../components/badges/StatusBadge';
import { CopyButton } from '../../components/common/CopyButton';
import { ModalShell } from '../../components/modals/ModalShell';
import { addDecimals } from '../../services/calculation/tokenMath';
import { useSpxStore } from '../../store/useSpxStore';
import { Investor, InvestorAccountStatus, SaleStageId } from '../../types/spx';
import { exportToCsv } from '../../utils/csvExport';
import { createSaleStageUrl } from '../../utils/portalLinks';
import {
  formatDateShort,
  formatSpx,
  formatUsdt,
  truncateAddress,
} from '../../utils/formatters';

export function AdminInvestorsPage() {
  const investors = useSpxStore((s) => s.investors);
  const stages = useSpxStore((s) => s.stages);
  const investments = useSpxStore((s) => s.investments);
  const adminUpdateInvestor = useSpxStore((s) => s.adminUpdateInvestor);
  const toggleSuspendInvestor = useSpxStore((s) => s.toggleSuspendInvestor);
  const createInvestorInvite = useSpxStore((s) => s.createInvestorInvite);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewInvestor, setViewInvestor] = useState<Investor | null>(null);
  const [editInvestor, setEditInvestor] = useState<Investor | null>(null);

  const [editName, setEditName] = useState('');
  const [editWallet, setEditWallet] = useState('');
  const [editStatus, setEditStatus] = useState<InvestorAccountStatus>('Verified');
  const [editAllowedStage, setEditAllowedStage] = useState<SaleStageId>('public');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteType, setInviteType] = useState<Investor['investorType']>('Individual');
  const [inviteAllowedStage, setInviteAllowedStage] = useState<SaleStageId>('public');
  const [oneTimeLink, setOneTimeLink] = useState('');
  const [linkInvestor, setLinkInvestor] = useState<Investor | null>(null);
  const [linkStageId, setLinkStageId] = useState<SaleStageId>('angel');
  const [formError, setFormError] = useState('');

  const investorMetrics = useMemo(() => {
    const map = new Map<string, { usdt: string; spx: string; count: number }>();
    investors.forEach((inv) => {
      const verified = investments.filter(
        (r) => r.investorId === inv.id && r.paymentStatus === 'Verified'
      );
      map.set(inv.id, {
        usdt: addDecimals(verified.map((r) => r.usdtAmount)),
        spx: addDecimals(verified.map((r) => r.spxAllocation)),
        count: verified.length,
      });
    });
    return map;
  }, [investors, investments]);

  const filteredInvestors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return investors.filter((inv) => {
      if (statusFilter !== 'all' && inv.accountStatus !== statusFilter) return false;
      if (
        q &&
        !inv.id.toLowerCase().includes(q) &&
        !inv.name.toLowerCase().includes(q) &&
        !inv.email.toLowerCase().includes(q) &&
        !inv.walletAddress.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [investors, search, statusFilter]);

  const openEditModal = (inv: Investor) => {
    setEditInvestor(inv);
    setEditName(inv.name);
    setEditWallet(inv.walletAddress);
    setEditStatus(inv.accountStatus);
    setEditAllowedStage(inv.allowedStageId ?? 'public');
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editInvestor) return;
    const result = await adminUpdateInvestor(editInvestor.id, {
      name: editName.trim(),
      walletAddress: editWallet.trim(),
      accountStatus: editStatus,
      allowedStageId: editAllowedStage,
    });
    if (!result.ok) setFormError(result.error || 'Unable to update investor.'); else { setEditInvestor(null); setFormError(''); }
  };

  const handleCreateInvite = async (event: FormEvent) => {
    event.preventDefault(); setFormError('');
    const result = await createInvestorInvite({
      name: inviteName.trim(),
      email: inviteEmail.trim(),
      investorType: inviteType,
      allowedStageId: inviteAllowedStage,
    });
    if (!result.ok || !result.inviteUrl) { setFormError(result.error || 'Unable to create invite.'); return; }
    setOneTimeLink(result.inviteUrl); setInviteOpen(false); setInviteName(''); setInviteEmail(''); setInviteAllowedStage('public');
  };


  const personalizedSaleLink = linkInvestor
    ? createSaleStageUrl(linkStageId, linkInvestor.id)
    : '';

  const handleExport = () => {
    exportToCsv(
      'spx-investors-roster.csv',
      [
        'Investor ID',
        'Name',
        'Email',
        'Wallet Address',
        'Registration Date',
        'Verified USDT Investment',
        'Verified SPX Allocation',
        'Eligible Stage',
        'Account Status',
      ],
      filteredInvestors.map((inv) => {
        const m = investorMetrics.get(inv.id) ?? { usdt: '0', spx: '0', count: 0 };
        return [
          inv.id,
          inv.name,
          inv.email,
          inv.walletAddress,
          inv.registrationDate,
          m.usdt,
          m.spx,
          inv.allowedStageId ?? 'public',
          inv.accountStatus,
        ];
      })
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Investor Management</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            View, edit, suspend, and export registered ICO investor records.
          </p>
        </div>
        <button
          type="button"
          onClick={() => { setInviteOpen(true); setOneTimeLink(''); setFormError(''); }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-medium text-white self-start"
        ><UserPlus className="w-3.5 h-3.5" />Invite Investor</button>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 self-start"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Data</span>
        </button>
      </div>

      {formError && <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">{formError}</div>}

      <section className="rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, name, email, or wallet..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-white"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
          >
            <option value="all">All Account Statuses</option>
            <option value="Verified">Verified</option>
            <option value="Pending KYC">Pending KYC</option>
            <option value="Suspended">Suspended</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-medium text-slate-400 bg-slate-900/40">
                <th className="py-3 px-4">Investor ID</th>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Wallet Address</th>
                <th className="py-3 px-4">Registered</th>
                <th className="py-3 px-4 text-right">Total Investment</th>
                <th className="py-3 px-4 text-right">SPX Allocation</th>
                <th className="py-3 px-4">Eligible Stage</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {filteredInvestors.map((inv) => {
                const metrics = investorMetrics.get(inv.id) ?? { usdt: '0', spx: '0', count: 0 };
                return (
                  <tr key={inv.id} className="hover:bg-slate-800/35">
                    <td className="py-3 px-4 font-mono font-medium text-white whitespace-nowrap">
                      {inv.id}
                    </td>
                    <td className="py-3 px-4 text-slate-200 whitespace-nowrap">{inv.name}</td>
                    <td className="py-3 px-4 text-slate-400 whitespace-nowrap">{inv.email}</td>
                    <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                      {truncateAddress(inv.walletAddress, 6, 4)}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400 whitespace-nowrap">
                      {formatDateShort(inv.registrationDate)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-white whitespace-nowrap">
                      {formatUsdt(metrics.usdt)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-400 whitespace-nowrap">
                      {formatSpx(metrics.spx, 0)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap capitalize text-cyan-200">
                      {inv.allowedStageId ?? 'public'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusBadge status={inv.accountStatus} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => { setLinkInvestor(inv); setLinkStageId(stages[0]?.id ?? 'angel'); }}
                          title="Generate a phase link for this investor"
                          className="p-1.5 rounded-md border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20"
                        ><Link2 className="w-3.5 h-3.5" /></button>
                        <button
                          type="button"
                          onClick={() => setViewInvestor(inv)}
                          title="View Investor"
                          className="p-1.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(inv)}
                          title="Edit Investor"
                          className="p-1.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSuspendInvestor(inv.id)}
                          title={inv.accountStatus === 'Suspended' ? 'Reinstate Account' : 'Suspend Account'}
                          className={`p-1.5 rounded-md border ${
                            inv.accountStatus === 'Suspended'
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                              : 'border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20'
                          }`}
                        >
                          {inv.accountStatus === 'Suspended' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Ban className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* View Investor Modal */}
      <ModalShell
        open={Boolean(viewInvestor)}
        onClose={() => setViewInvestor(null)}
        title={viewInvestor ? `Investor Profile · ${viewInvestor.id}` : ''}
        subtitle={viewInvestor?.email}
      >
        {viewInvestor && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4 pb-4 border-b border-slate-800">
              <div>
                <div className="text-slate-400">Name</div>
                <div className="mt-1 font-medium text-white">{viewInvestor.name}</div>
              </div>
              <div>
                <div className="text-slate-400">Account Status</div>
                <div className="mt-1">
                  <StatusBadge status={viewInvestor.accountStatus} />
                </div>
              </div>
              <div>
                <div className="text-slate-400">Country · Type</div>
                <div className="mt-1 text-slate-200">
                  {viewInvestor.country} · {viewInvestor.investorType}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Preferred Network</div>
                <div className="mt-1 text-slate-200">{viewInvestor.preferredNetwork}</div>
              </div>
              <div className="col-span-2">
                <div className="text-slate-400">Wallet Address</div>
                <code className="mt-1 block font-mono text-blue-300 break-all">
                  {viewInvestor.walletAddress}
                </code>
              </div>
            </div>

            <div>
              <div className="font-semibold text-white mb-2">Investment Records</div>
              <div className="space-y-2">
                {investments
                  .filter((i) => i.investorId === viewInvestor.id)
                  .map((inv) => (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950 border border-slate-800"
                    >
                      <div>
                        <div className="font-mono text-white">{inv.id}</div>
                        <div className="text-slate-400">{inv.saleStageName}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-white">{formatUsdt(inv.usdtAmount)}</div>
                        <div className="font-mono text-blue-400">{formatSpx(inv.spxAllocation)}</div>
                      </div>
                      <StatusBadge status={inv.paymentStatus} />
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </ModalShell>

      <ModalShell open={inviteOpen} onClose={() => { setInviteOpen(false); setFormError(''); }} title="Invite Investor" subtitle="The invited email is allowlisted in D1. The investor registers with Firebase and verifies that exact address.">
        <form onSubmit={handleCreateInvite} className="space-y-4 text-xs">
          <label className="block space-y-1.5"><span className="text-slate-300">Full name</span><input required maxLength={120} value={inviteName} onChange={(event) => setInviteName(event.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white" /></label>
          <label className="block space-y-1.5"><span className="text-slate-300">Email</span><input required type="email" maxLength={254} value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white" /></label>
          <label className="block space-y-1.5"><span className="text-slate-300">Investor type</span><select value={inviteType} onChange={(event) => setInviteType(event.target.value as Investor['investorType'])} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"><option>Individual</option><option>Institutional</option><option>Syndicate</option></select></label>
          <label className="block space-y-1.5"><span className="text-slate-300">Eligible sale stage</span><select value={inviteAllowedStage} onChange={(event) => setInviteAllowedStage(event.target.value as SaleStageId)} className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"><option value="public">Public</option><option value="private">Private</option><option value="angel">Angel</option></select></label>
          {formError && <p role="alert" className="text-rose-300">{formError}</p>}
          <div className="flex justify-end"><button className="px-4 py-2 rounded-lg bg-violet-600 text-white font-medium">Create invite link</button></div>
        </form>
      </ModalShell>

      <ModalShell open={Boolean(oneTimeLink)} onClose={() => setOneTimeLink('')} title="Investor registration link" subtitle="This link contains no credential. Portal access still requires the verified invited email to match the D1 allowlist.">
        <div className="space-y-3"><code className="block max-h-24 overflow-auto break-all rounded-lg bg-slate-950 border border-slate-800 p-3 text-[11px] text-blue-200">{oneTimeLink}</code><button type="button" onClick={() => void navigator.clipboard.writeText(oneTimeLink)} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs text-white"><Copy className="w-3.5 h-3.5" />Copy link</button></div>
      </ModalShell>

      <ModalShell open={Boolean(linkInvestor)} onClose={() => setLinkInvestor(null)} title={linkInvestor ? `Phase link · ${linkInvestor.name}` : 'Phase link'} subtitle="This link selects a sale phase for this investor. It does not grant access; the investor must sign in to their own account.">
        {linkInvestor && <div className="space-y-4 text-xs">
          <label className="block space-y-1.5"><span className="text-slate-300">Sale phase</span><select value={linkStageId} onChange={(event) => setLinkStageId(event.target.value as SaleStageId)} className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-white">{stages.map((stage) => <option key={stage.id} value={stage.id}>{stage.name} · {stage.status}{stage.enabled ? '' : ' · Disabled'}</option>)}</select></label>
          <code className="block break-all rounded-lg border border-slate-800 bg-slate-950 p-3 text-[11px] text-cyan-200">{personalizedSaleLink}</code>
          <CopyButton value={personalizedSaleLink} label="Copy investor phase link" />
          <p className="text-[11px] leading-5 text-slate-500">The link contains the investor ID only to personalize the page. The Worker still identifies the signed-in investor from the session and processes payments only for that account. The link cannot make an inactive phase purchasable.</p>
        </div>}
      </ModalShell>

      {/* Edit Investor Modal */}
      <ModalShell
        open={Boolean(editInvestor)}
        onClose={() => setEditInvestor(null)}
        title={editInvestor ? `Edit Investor · ${editInvestor.id}` : ''}
      >
        <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <label className="block text-slate-300 font-medium">Name</label>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-slate-300 font-medium">Wallet Address</label>
            <input
              type="text"
              required
              value={editWallet}
              onChange={(e) => setEditWallet(e.target.value)}
              className="w-full px-3 py-2 font-mono rounded-lg bg-slate-950 border border-slate-800 text-white"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-slate-300 font-medium">Account Status</label>
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as InvestorAccountStatus)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
            >
              <option value="Verified">Verified</option>
              <option value="Pending KYC">Pending KYC</option>
              <option value="Suspended">Suspended</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-slate-300 font-medium">Eligible Sale Stage</label>
            <select
              value={editAllowedStage}
              onChange={(e) => setEditAllowedStage(e.target.value as SaleStageId)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
            >
              <option value="public">Public</option>
              <option value="private">Private</option>
              <option value="angel">Angel</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditInvestor(null)}
              className="px-4 py-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-medium"
            >
              Save Changes
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
