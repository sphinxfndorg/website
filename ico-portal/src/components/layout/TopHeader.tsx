import {
  Bell,
  CheckCheck,
  ChevronDown,
  Menu,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSpxStore } from '../../store/useSpxStore';
import { formatDateTime, formatUsdt, truncateAddress } from '../../utils/formatters';
import { CopyButton } from '../common/CopyButton';

interface TopHeaderProps {
  onOpenMobileMenu: () => void;
}

const ROUTE_META: Record<string, { title: string; breadcrumb: string[] }> = {
  '/': { title: 'Investor Dashboard', breadcrumb: ['Investor Portal', 'Dashboard'] },
  '/buy-spx': { title: 'Buy SPX Coins', breadcrumb: ['Investor Portal', 'Buy SPX'] },
  '/investments': { title: 'My Investments', breadcrumb: ['Investor Portal', 'My Investments'] },
  '/transactions': { title: 'Transactions', breadcrumb: ['Investor Portal', 'Transactions'] },
  '/allocation': { title: 'Coin Allocation', breadcrumb: ['Investor Portal', 'Coin Allocation'] },
  '/claim': { title: 'Coin Claim', breadcrumb: ['Investor Portal', 'Coin Claim'] },
  '/settings': { title: 'Account Settings', breadcrumb: ['Investor Portal', 'Account Settings'] },
  '/support': { title: 'Investor Support', breadcrumb: ['Investor Portal', 'Support'] },
  '/admin': { title: 'Admin Overview', breadcrumb: ['Admin Console', 'Overview'] },
  '/admin/investors': { title: 'Investor Management', breadcrumb: ['Admin Console', 'Investors'] },
  '/admin/stages': { title: 'Sale Stage Management', breadcrumb: ['Admin Console', 'Sale Stages'] },
  '/admin/verification': { title: 'Payment Verification', breadcrumb: ['Admin Console', 'Payment Verification'] },
  '/admin/investments': { title: 'All Investments', breadcrumb: ['Admin Console', 'Investments'] },
  '/admin/allocations': { title: 'Coin Allocation Ledger', breadcrumb: ['Admin Console', 'Coin Allocation'] },
  '/admin/mainnet': { title: 'Mainnet Distribution', breadcrumb: ['Admin Console', 'Mainnet Distribution'] },
  '/admin/treasury': { title: 'Treasury Management', breadcrumb: ['Admin Console', 'Treasury'] },
  '/admin/reports': { title: 'Financial Reports', breadcrumb: ['Admin Console', 'Reports'] },
  '/admin/settings': { title: 'System Settings', breadcrumb: ['Admin Console', 'System Settings'] },
  '/admin/audit-logs': { title: 'Audit Logs', breadcrumb: ['Admin Console', 'Audit Logs'] },
};

export function TopHeader({ onOpenMobileMenu }: TopHeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const session = useSpxStore((s) => s.session);
  const investors = useSpxStore((s) => s.investors);
  const investments = useSpxStore((s) => s.investments);
  const notifications = useSpxStore((s) => s.notifications);
  const markNotificationRead = useSpxStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useSpxStore((s) => s.markAllNotificationsRead);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const isAdmin = session.role === 'admin';
  const activeInvestor = investors.find((i) => i.id === session.activeInvestorId) ?? investors[0];
  const meta = ROUTE_META[location.pathname] ?? {
    title: isAdmin ? 'Admin Console' : 'Investor Portal',
    breadcrumb: [isAdmin ? 'Admin Console' : 'Investor Portal'],
  };

  const activeInvestorId = activeInvestor?.id ?? '';

  const scopedNotifications = useMemo(() => {
    return notifications.filter((n) =>
      isAdmin
        ? n.recipientRole === 'admin'
        : Boolean(activeInvestorId) && n.recipientRole === 'investor' && n.investorId === activeInvestorId
    );
  }, [notifications, isAdmin, activeInvestorId]);

  const unreadCount = scopedNotifications.filter((n) => !n.read).length;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const scopedInvestments = isAdmin
      ? investments
      : investments.filter((i) => i.investorId === activeInvestorId);

    const matchedInvestments = scopedInvestments
      .filter(
        (i) =>
          i.id.toLowerCase().includes(q) ||
          i.txHash.toLowerCase().includes(q) ||
          i.saleStageName.toLowerCase().includes(q) ||
          (isAdmin && (i.investorName.toLowerCase().includes(q) || i.investorId.toLowerCase().includes(q)))
      )
      .slice(0, 5);

    return matchedInvestments;
  }, [searchQuery, isAdmin, investments, activeInvestorId]);

  const initials = isAdmin
    ? 'MS'
    : (activeInvestor?.name || session.adminEmail || 'IN')
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-30 h-16 bg-[#070B14]/95 backdrop-blur-md border-b border-slate-800/80 px-4 lg:px-6 flex items-center justify-between gap-4"
    >
      {/* Left: Mobile Drawer Trigger + Title & Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 whitespace-nowrap">
            {meta.breadcrumb.map((part, idx) => (
              <span key={part} className="inline-flex items-center gap-1.5">
                {idx > 0 && <span aria-hidden="true">/</span>}
                <span className={idx === meta.breadcrumb.length - 1 ? 'text-slate-300' : ''}>{part}</span>
              </span>
            ))}
          </div>
          <h1 className="text-base sm:text-lg font-semibold text-white truncate">{meta.title}</h1>
        </div>
      </div>

      {/* Right: Global Search + Notification Bell + Connected Wallet + Profile / Demo Switcher */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Global Search */}
        <div className="relative hidden md:block w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            placeholder={isAdmin ? 'Search investor, ID, or hash...' : 'Search ID or tx hash...'}
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg bg-slate-900 border border-slate-800 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
          {searchOpen && searchQuery.trim() && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl bg-[#0F172A] border border-slate-800 shadow-2xl p-2 z-50">
              <div className="px-2 py-1 text-[11px] font-medium text-slate-400">
                Matching Records ({searchResults.length})
              </div>
              {searchResults.length === 0 ? (
                <div className="px-3 py-4 text-xs text-slate-400 text-center">
                  No matching records found.
                </div>
              ) : (
                <div className="space-y-1 mt-1">
                  {searchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery('');
                        navigate(isAdmin ? '/admin/investments' : '/investments');
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-800/80 transition-colors flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-mono font-medium text-white truncate">
                          {item.id}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {item.saleStageName} · {truncateAddress(item.txHash, 8, 6)}
                        </div>
                      </div>
                      <div className="text-xs font-mono tabular-nums text-blue-400 shrink-0">
                        {formatUsdt(item.usdtAmount)}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Connected Investor Wallet */}
        {!isAdmin && activeInvestor?.walletAddress && (
          <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs">
            <Wallet className="w-3.5 h-3.5 text-blue-400 shrink-0" />
            <code className="font-mono text-slate-200">{truncateAddress(activeInvestor.walletAddress, 6, 4)}</code>
            <CopyButton value={activeInvestor.walletAddress} compact />
          </div>
        )}

        {/* Notification Bell */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
            aria-label="Notifications"
            className="relative p-2 rounded-lg border border-slate-800 bg-slate-900/90 text-slate-300 hover:text-white hover:border-slate-700 transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-md bg-blue-600 text-[10px] font-mono font-semibold text-white flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-[#0F172A] border border-slate-800 shadow-2xl z-50 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
                <span className="text-xs font-semibold text-white">
                  Notifications ({unreadCount} unread)
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Mark all read</span>
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/70">
                {scopedNotifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No notifications yet.
                  </div>
                ) : (
                  scopedNotifications.slice(0, 8).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className={`w-full text-left px-4 py-3 hover:bg-slate-800/50 transition-colors ${
                        n.read ? 'opacity-70' : 'bg-blue-500/5'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-100">{n.title}</span>
                        {!n.read && <span className="text-[11px] font-medium text-blue-400">New</span>}
                      </div>
                      <p className="mt-1 text-xs text-slate-400 leading-relaxed">{n.message}</p>
                      <div className="mt-1.5 text-[11px] font-mono text-slate-500">
                        {formatDateTime(n.timestamp)}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg border border-slate-800 bg-slate-900/90"><div className={`w-7 h-7 rounded-md flex items-center justify-center text-xs font-semibold ${isAdmin ? "bg-violet-500/20 text-violet-300" : "bg-blue-500/20 text-blue-300"}`}>{initials}</div><div className="hidden sm:block text-left"><div className="text-xs font-medium text-white leading-tight whitespace-nowrap">{isAdmin ? session.adminName : (activeInvestor?.name ?? session.adminEmail)}</div><div className="text-[11px] text-slate-400 leading-tight whitespace-nowrap">{isAdmin ? "Admin Account" : (activeInvestor?.id ?? session.adminEmail)}</div></div></div>
      </div>
    </header>
  );
}
