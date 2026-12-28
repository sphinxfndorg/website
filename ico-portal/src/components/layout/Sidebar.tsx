import {
  ArrowLeftRight,
  BarChart3,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Coins,
  FileSpreadsheet,
  HelpCircle,
  Inbox,
  Layers,
  LayoutDashboard,
  Landmark,
  LogOut,
  PieChart,
  ScrollText,
  Settings,
  Shield,
  Sliders,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useSpxStore } from '../../store/useSpxStore';
import { SpxLogo } from '../common/SpxLogo';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const INVESTOR_NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/buy-spx', label: 'Buy SPX', icon: Coins },
  { to: '/investments', label: 'My Investments', icon: Wallet },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/allocation', label: 'Coin Allocation', icon: PieChart },
  { to: '/settings', label: 'Account Settings', icon: Settings },
  { to: '/support', label: 'Support', icon: HelpCircle },
];

const ADMIN_NAV = [
  { to: '/admin', label: 'Admin Overview', icon: BarChart3, end: true },
  { to: '/admin/investors', label: 'Investors', icon: Users },
  { to: '/admin/stages', label: 'Sale Stages', icon: Layers },
  { to: '/admin/verification', label: 'Payment Verification', icon: CheckSquare },
  { to: '/admin/support', label: 'Support Inbox', icon: Inbox },
  { to: '/admin/investments', label: 'Investments', icon: Wallet },
  { to: '/admin/allocations', label: 'Coin Allocation', icon: PieChart },
  { to: '/admin/treasury', label: 'Treasury', icon: Landmark },
  { to: '/admin/reports', label: 'Reports', icon: FileSpreadsheet },
  { to: '/admin/settings', label: 'System Settings', icon: Sliders },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const session = useSpxStore((s) => s.session);
  const investors = useSpxStore((s) => s.investors);
  const mainnetConfig = useSpxStore((s) => s.mainnetConfig);
  const investments = useSpxStore((s) => s.investments);
  const logout = useSpxStore((s) => s.logout);

  const isAdmin = session.role === 'admin';
  const activeInvestor = investors.find((i) => i.id === session.activeInvestorId) ?? investors[0];
  const navItems = isAdmin ? ADMIN_NAV : INVESTOR_NAV;

  const pendingVerificationCount = investments.filter(
    (i) => i.paymentStatus === 'Pending' || i.paymentStatus === 'Submitted' || i.paymentStatus === 'Confirming'
  ).length;

  const sidebarContent = (
    <div
      className={`flex flex-col h-full border-r ${
        isAdmin
          ? 'bg-[#090D1A] border-violet-950/60'
          : 'bg-[#0A0F1C] border-slate-800/80'
      }`}
    >
      {/* Top Brand Header */}
      <div className="flex items-center justify-between gap-2 px-4 h-16 border-b border-slate-800/80 shrink-0">
        <SpxLogo collapsed={collapsed} isAdmin={isAdmin} />
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Role Context Switch Banner inside Sidebar */}
      {!collapsed && (
        <div className="px-3 pt-3 pb-1">
          <div
            className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs ${
              isAdmin
                ? 'bg-violet-500/10 border-violet-500/25 text-violet-200'
                : 'bg-slate-900/80 border-slate-800 text-slate-300'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Shield className={`w-3.5 h-3.5 shrink-0 ${isAdmin ? 'text-violet-400' : 'text-blue-400'}`} />
              <span className="font-medium truncate">
                {isAdmin ? 'Admin Console' : 'Investor Portal'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Primary Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1" aria-label="Primary navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const showPendingBadge = isAdmin && item.to === '/admin/verification' && pendingVerificationCount > 0;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onCloseMobile}
              title={collapsed ? item.label : undefined}
              className={({ isActive }) =>
                `flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 ${
                  isActive
                    ? isAdmin
                      ? 'bg-violet-500/15 text-white border border-violet-500/30'
                      : 'bg-blue-500/15 text-white border border-blue-500/30'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                }`
              }
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
              </div>
              {!collapsed && showPendingBadge && (
                <span className="text-xs font-mono tabular-nums text-amber-400">
                  {pendingVerificationCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom Status & User Profile */}
      <div className="px-3 py-3 border-t border-slate-800/80 space-y-2.5 shrink-0">
        {!collapsed && (
          <div className="px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-800/80 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Network</span>
              <span className="text-slate-200 font-medium truncate">
                {isAdmin ? 'Multi-Chain Treasury' : (activeInvestor?.preferredNetwork?.split(' ')[0] ?? '—')}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Mainnet</span>
              <span
                className={`font-medium ${
                  mainnetConfig.mainnetStatus === 'Live' ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {mainnetConfig.mainnetStatus}
              </span>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 px-2 py-1.5">
          {!collapsed ? (
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {isAdmin ? session.adminName : (activeInvestor?.name ?? session.adminEmail)}
              </div>
              <div className="text-[11px] font-mono text-slate-400 truncate">
                {isAdmin ? 'Administrator' : (activeInvestor?.id ?? '')}
              </div>
            </div>
          ) : (
            <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-xs font-semibold text-slate-200 mx-auto">
              {isAdmin ? 'AD' : (activeInvestor?.name ?? session.adminEmail ?? 'IN').slice(0, 2).toUpperCase()}
            </div>
          )}

          {!collapsed && (
            <button
              type="button"
              onClick={logout}
              title="Log out"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[76px]' : 'w-[264px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
