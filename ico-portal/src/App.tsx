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
import { Navbar } from '../../main/src/components/Navbar';
import { ThemeProvider } from '../../main/src/context/ThemeContext';
import { LanguageProvider } from '../../main/src/context/LanguageContext';
import { beginGoogleSignIn, firebaseSignOut } from './services/firebase';

const ADMIN_HOSTS = new Set(['treasury.sphinxfnd.org', 'treasury-staging.sphinxfnd.org']);

function StagingIdentityBootstrap() {
  const [uid, setUid] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const signIn = async () => {
    setBusy(true); setError('');
    try {
      const result = await beginGoogleSignIn();
      setUid(result.user.uid);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Staging Google sign-in failed.');
    } finally { setBusy(false); }
  };
  const signOut = async () => { await firebaseSignOut(); setUid(''); };
  return <main className="min-h-screen bg-[#070B14] px-6 py-24 text-slate-100"><section className="mx-auto max-w-xl rounded-2xl border border-slate-800 bg-[#0d111b] p-8">
    <h1 className="text-2xl font-semibold">Staging Owner identity check</h1>
    <p className="mt-3 text-sm leading-6 text-slate-400">This signs in only to the staging Firebase project and displays its UID. It does not call portal auth or create a portal session. An empty Owner allowlist grants no Owner access.</p>
    {uid ? <><label className="mt-6 block text-xs text-slate-400">Staging Firebase UID</label><code className="mt-2 block break-all rounded border border-slate-700 bg-black/30 p-3 text-sm">{uid}</code><button onClick={() => void signOut()} className="mt-4 text-sm text-cyan-300 underline">Sign out of staging Firebase</button></> : <button disabled={busy} onClick={() => void signIn()} className="mt-6 rounded-lg bg-cyan-300 px-5 py-3 font-semibold text-slate-950 disabled:opacity-60">{busy ? 'Waiting for Google…' : 'Sign in with Google to view staging UID'}</button>}
    {error && <p role="alert" className="mt-4 text-sm text-rose-300">{error}</p>}
  </section></main>;
}

function PortalRouter() {
  const session = useSpxStore((s) => s.session);
  const authenticateUser = useSpxStore((s) => s.authenticateUser);
  const location = useLocation();
  const adminHost = ADMIN_HOSTS.has(window.location.hostname.toLowerCase());
  const portalHostname = window.location.hostname.toLowerCase();
  const stagingPortalHost = (
    ['investor-staging.sphinxfnd.org', 'treasury-staging.sphinxfnd.org'].includes(portalHostname) ||
    (portalHostname.includes('staging') && portalHostname.endsWith('.workers.dev'))
  );
  const [authChecked, setAuthChecked] = useState(false);
  const [stagingAuthEnabled, setStagingAuthEnabled] = useState(!stagingPortalHost);
  const returnPathWithoutAdminQuery = (() => {
    const params = new URLSearchParams(location.search);
    params.delete('admin');
    const query = params.toString();
    return `${location.pathname}${query ? `?${query}` : ''}`;
  })();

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
    const loadSession = async () => {
      try {
        if (stagingPortalHost) {
          const response = await fetch('/api/firebase-config', { headers: { 'X-Portal-Request': '1' } });
          const config = response.ok ? await response.json() as { portalAuthEnabled?: unknown } : null;
          const enabled = config?.portalAuthEnabled === true;
          if (!active) return;
          setStagingAuthEnabled(enabled);
          if (!enabled) return;
        }
        const { user } = await portalAuth.current();
        if (!active) return;
        authenticateUser(user);
        const snapshot = await portalRequest<import('./store/useSpxStore').PortalSnapshot>('/api/portal');
        if (active) useSpxStore.getState().setPortalSnapshot(snapshot);
      } catch {
        if (active) useSpxStore.getState().clearLocalSession();
      } finally {
        if (active) setAuthChecked(true);
      }
    };
    void loadSession();
    return () => { active = false; };
  }, [authenticateUser, stagingPortalHost]);

  if (new URLSearchParams(location.search).has('admin')) {
    return <Navigate to={returnPathWithoutAdminQuery} replace />;
  }

  if (!authChecked) {
    return (
      <>
        <Navbar absoluteSiteOrigin="https://sphinxfnd.org" />
        <div className="min-h-screen bg-[#070B14] flex items-center justify-center text-sm text-slate-400">Checking your session…</div>
      </>
    );
  }

  if (stagingPortalHost && !stagingAuthEnabled) {
    if (location.pathname === '/identity-bootstrap') {
      return (
        <>
          <Navbar absoluteSiteOrigin="https://sphinxfnd.org" />
          <StagingIdentityBootstrap />
        </>
      );
    }
    return (
      <>
        <Navbar absoluteSiteOrigin="https://sphinxfnd.org" />
        <main className="min-h-[calc(100vh-5rem)] bg-[#070B14] px-6 py-24 text-slate-100">
          <section className="mx-auto max-w-2xl rounded-2xl border border-slate-800 bg-[#0d111b] p-8 text-center">
            <h1 className="text-2xl font-semibold">Staging sign-in is paused</h1>
            <p className="mt-4 text-sm leading-6 text-slate-400">
              Investor and Treasury sign-in remain disabled until the staging Owner UID allowlist is configured and staging authentication is enabled.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-sm">
              <a className="text-cyan-300 underline" href="/identity-bootstrap">Staging UID identity check</a>
              <a className="text-slate-300 underline" href="https://sphinxfnd.org/">Return to sphinxfnd.org</a>
            </div>
          </section>
        </main>
      </>
    );
  }

  if (!session.isAuthenticated) {
    return (
      <>
        <Navbar absoluteSiteOrigin="https://sphinxfnd.org" />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={adminHost ? <Navigate to="/login" replace /> : <AccountLinkPage />} />
          <Route path="/invite/:token" element={<Navigate to="/register" replace />} />
          <Route path="/reset-password/:token" element={<Navigate to="/login?reset=1" replace />} />
          <Route
            path="*"
            element={<Navigate to={adminHost
              ? `/login?redirect=${encodeURIComponent(returnPathWithoutAdminQuery)}`
              : `/login?redirect=${encodeURIComponent(returnPathWithoutAdminQuery)}`} replace />}
          />
        </Routes>
      </>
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
    <ThemeProvider>
      <LanguageProvider>
        <BrowserRouter basename={basename}>
          <PortalRouter />
        </BrowserRouter>
      </LanguageProvider>
    </ThemeProvider>
  );
}
