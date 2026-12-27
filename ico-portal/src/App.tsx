/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { AdminAllocationsPage } from './pages/admin/AdminAllocationsPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';
import { AdminInvestmentsPage } from './pages/admin/AdminInvestmentsPage';
import { AdminInvestorsPage } from './pages/admin/AdminInvestorsPage';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminSaleStagesPage } from './pages/admin/AdminSaleStagesPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminSupportPage } from './pages/admin/AdminSupportPage';
import { AdminTreasuryPage } from './pages/admin/AdminTreasuryPage';
import { AdminVerificationPage } from './pages/admin/AdminVerificationPage';
import { TokenAllocationPage } from './pages/allocation/TokenAllocationPage';
import { LoginPage } from './pages/auth/LoginPage';
import { BuySpxPage } from './pages/buy-spx/BuySpxPage';
import { InvestorDashboardPage } from './pages/dashboard/InvestorDashboardPage';
import { MyInvestmentsPage } from './pages/investments/MyInvestmentsPage';
import { AccountSettingsPage } from './pages/settings/AccountSettingsPage';
import { SupportPage } from './pages/support/SupportPage';
import { TransactionsPage } from './pages/transactions/TransactionsPage';
import { useSpxStore } from './store/useSpxStore';
import { portalAuth } from './services/auth';
import { portalRequest } from './services/portalApi';
import { AccountLinkPage } from './pages/auth/AccountLinkPage';
import { getSafeReturnPath } from './utils/portalLinks';
import { PortalNavbar } from './components/layout/PortalNavbar';

const ADMIN_HOSTS = new Set(['treasury.sphinxfnd.org', 'treasury-staging.sphinxfnd.org']);

function PortalRouter() {
  const session = useSpxStore((s) => s.session);
  const authenticateUser = useSpxStore((s) => s.authenticateUser);
  const location = useLocation();
  const adminHost = ADMIN_HOSTS.has(window.location.hostname.toLowerCase());
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    if (!adminHost) return;
    document.title = 'Treasury Access | Sphinx Protocol';
    const description = document.querySelector('meta[name="description"]');
    description?.setAttribute('content', 'Secure administrator sign-in for the Sphinx Foundation SPX portal. Authorized administrators must complete authenticator verification.');
    const ogTitle = document.querySelector('meta[property="og:title"]');
    ogTitle?.setAttribute('content', 'Treasury Access | Sphinx Protocol');
    const ogDescription = document.querySelector('meta[property="og:description"]');
    ogDescription?.setAttribute('content', 'Secure treasury administrator sign-in for Sphinx Protocol.');
  }, [adminHost]);

  useEffect(() => {
    let active = true;
    portalAuth.current().then(async ({ user }) => {
      if (!active) return;
      authenticateUser(user);
      const snapshot = await portalRequest<import('./store/useSpxStore').PortalSnapshot>('/api/portal');
      if (active) useSpxStore.getState().setPortalSnapshot(snapshot);
    }).catch(() => {
      if (active) useSpxStore.getState().clearLocalSession();
    }).finally(() => {
      if (active) setAuthChecked(true);
    });
    return () => { active = false; };
  }, [authenticateUser]);

  if (!authChecked) {
    return <div className="min-h-screen bg-[#070B14] flex items-center justify-center text-sm text-slate-400">Checking your session…</div>;
  }

  if (!session.isAuthenticated) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={adminHost ? <Navigate to="/login?admin=1" replace /> : <AccountLinkPage />} />
        <Route path="/invite/:token" element={<Navigate to="/register" replace />} />
        <Route path="/reset-password/:token" element={<Navigate to="/login?reset=1" replace />} />
        <Route
          path="*"
          element={<Navigate to={adminHost
            ? `/login?admin=1&redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`
            : `/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`} replace />}
        />
      </Routes>
    );
  }

  if (session.role === 'investor' && !session.activeInvestorId) {
    return (
      <div className="min-h-screen bg-[#070B14] flex items-center justify-center p-6 text-center">
        <div className="max-w-md space-y-3">
          <h1 className="text-lg font-semibold text-white">Investor account setup required</h1>
          <p className="text-sm text-slate-400">This login is not linked to an investor record yet. Contact the portal administrator to finish account setup.</p>
        </div>
      </div>
    );
  }

  if (session.role === 'investor' && !useSpxStore.getState().investors.some((investor) => investor.id === session.activeInvestorId)) {
    return (
      <div className="min-h-screen bg-[#070B14] flex items-center justify-center p-6 text-center">
        <div className="max-w-md space-y-3">
          <h1 className="text-lg font-semibold text-white">Investor account setup required</h1>
          <p className="text-sm text-slate-400">The server session is not linked to an investor record. Contact the portal administrator to resolve the account setup.</p>
        </div>
      </div>
    );
  }

  return (
    <AppShell>
      <Routes>
        <Route
          path="/login"
          element={<Navigate to={getSafeReturnPath(new URLSearchParams(location.search).get('redirect')) ?? (session.role === 'admin' ? '/admin' : '/')} replace />}
        />
        {/* Investor Portal Routes */}
        <Route
          path="/"
          element={
            session.role === 'admin' ? (
              <Navigate to="/admin" replace />
            ) : (
              <InvestorDashboardPage />
            )
          }
        />
        <Route path="/buy-spx" element={<BuySpxPage />} />
        <Route path="/investments" element={<MyInvestmentsPage />} />
        <Route path="/transactions" element={<TransactionsPage />} />
        <Route path="/allocation" element={<TokenAllocationPage />} />
        <Route path="/settings" element={<AccountSettingsPage />} />
        <Route path="/support" element={<SupportPage />} />

        {/* Admin Console Routes (Protected by role state) */}
        <Route
          path="/admin"
          element={
            session.role === 'admin' ? <AdminOverviewPage /> : <Navigate to="/" replace />
          }
        />
        <Route
          path="/admin/investors"
          element={
            session.role === 'admin' ? <AdminInvestorsPage /> : <Navigate to="/" replace />
          }
        />
        <Route
          path="/admin/stages"
          element={
            session.role === 'admin' ? <AdminSaleStagesPage /> : <Navigate to="/" replace />
          }
        />
        <Route
          path="/admin/verification"
          element={
            session.role === 'admin' ? <AdminVerificationPage /> : <Navigate to="/" replace />
          }
        />
        <Route path="/admin/support" element={session.role === 'admin' ? <AdminSupportPage /> : <Navigate to="/" replace />} />
        <Route
          path="/admin/investments"
          element={
            session.role === 'admin' ? <AdminInvestmentsPage /> : <Navigate to="/" replace />
          }
        />
        <Route
          path="/admin/allocations"
          element={
            session.role === 'admin' ? <AdminAllocationsPage /> : <Navigate to="/" replace />
          }
        />
        <Route
          path="/admin/treasury"
          element={
            session.role === 'admin' ? <AdminTreasuryPage /> : <Navigate to="/" replace />
          }
        />
        <Route
          path="/admin/reports"
          element={
            session.role === 'admin' ? <AdminReportsPage /> : <Navigate to="/" replace />
          }
        />
        <Route
          path="/admin/settings"
          element={
            session.role === 'admin' ? <AdminSettingsPage /> : <Navigate to="/" replace />
          }
        />
        <Route
          path="/admin/audit-logs"
          element={
            session.role === 'admin' ? <AdminAuditLogsPage /> : <Navigate to="/" replace />
          }
        />

        <Route
          path="*"
          element={<Navigate to={session.role === 'admin' ? '/admin' : '/'} replace />}
        />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  const pathname = window.location.pathname;
  const portalPrefix = '/ico-portal';
  const isPortalPath = pathname === portalPrefix || pathname.startsWith(`${portalPrefix}/`);
  const basename = isPortalPath ? portalPrefix : '/';
  return (
    <BrowserRouter basename={basename}>
      <PortalNavbar />
      <PortalRouter />
    </BrowserRouter>
  );
}
