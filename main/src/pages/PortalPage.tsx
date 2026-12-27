import { useEffect, useState } from 'react';
import { Lock, LogOut, MailCheck, ShieldCheck, UserCheck } from 'lucide-react';
import { useFirebaseAuth } from '../context/FirebaseAuthContext';
import { AuthScreen } from '../components/auth/AuthScreen';
import {
  HardenedLoginGate,
  HardenedRegistrationWizard,
} from '../components/auth/HardenedAuthFlow';
import { SecuritySettingsPanel } from '../components/auth/SecuritySettingsPanel';
import { InvestorIcoDashboard } from '../components/ico/InvestorIcoDashboard';
import { OwnerIcoDashboard, type OwnerIcoTab } from '../components/ico/OwnerIcoDashboard';
import { hardenedAuthService } from '../services/hardenedAuthService';
import { PageMeta } from '../components/PageMeta';
import { useLanguage } from '../context/LanguageContext';
import { AUTH_UI_I18N } from '../data/i18nContent';
import { PAGE_META_I18N, PORTAL_TABS_I18N } from '../data/extraPageI18n';

interface PortalPageProps {
  audience?: 'user' | 'admin';
  mode?: 'login' | 'register';
}

export function PortalPage({ audience = 'user', mode = 'login' }: PortalPageProps) {
  const { language } = useLanguage();
  const ui = AUTH_UI_I18N[language];
  const meta = PAGE_META_I18N[language];
  const tabLabels = PORTAL_TABS_I18N[language];
  const {
    authReady,
    user,
    hardenedReady,
    hardenedStatus,
    isOwner,
    refreshHardenedStatus,
    setSessionUnlocked,
    resendVerification,
    refreshVerification,
    lockSession,
    signOutUser,
  } = useFirebaseAuth();

  const [verifyNotice, setVerifyNotice] = useState('');
  const [ownerTab, setOwnerTab] = useState<OwnerIcoTab | 'security'>('batches');
  const [investorTab, setInvestorTab] = useState<'buy' | 'key' | 'orders' | 'security'>('buy');
  const [ownerMeta, setOwnerMeta] = useState<{
    authMethod: string;
    phishingResistant: boolean;
    sessionExpiresAt: string;
    storageMode: string;
  } | null>(null);

  useEffect(() => {
    if (!user || !hardenedStatus?.sessionValid || !isOwner) {
      setOwnerMeta(null);
      return;
    }
    let active = true;
    hardenedAuthService
      .getOwnerOverview(user)
      .then((res) => {
        if (active) setOwnerMeta(res);
      })
      .catch(() => {
        // Ignore if session just locked
      });
    return () => {
      active = false;
    };
  }, [user, hardenedStatus?.sessionValid, isOwner]);

  if (!authReady) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-sm text-[var(--text-muted)]">
        {ui.loadingAuth}
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <PageMeta
          title={
            mode === 'register'
              ? `${ui.tabRegister} | Sphinx Protocol`
              : `${ui.tabUserAccess} | Sphinx Protocol`
          }
          description={meta.portalAuthDescription}
        />
        <AuthScreen initialAudience={audience} initialMode={mode} />
      </>
    );
  }

  if (!user.emailVerified) {
    return (
      <section className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-protocol-grid">
        <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center space-y-5 shadow-2xl">
          <MailCheck className="w-10 h-10 text-[var(--accent-cyan)] mx-auto" />
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">{ui.verifyEmailTitle}</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {ui.verifyEmailDescPrefix} <strong>{user.email}</strong>. {ui.verifyEmailDescSuffix}
          </p>
          {verifyNotice && (
            <p className="text-xs text-[var(--accent-cyan)]">{verifyNotice}</p>
          )}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={async () => {
                const ok = await refreshVerification();
                if (!ok) setVerifyNotice(ui.notVerifiedYet);
              }}
              className="h-11 rounded-md bg-[var(--accent-cyan)] text-slate-950 text-sm font-semibold cursor-pointer"
            >
              {ui.iveVerifiedBtn}
            </button>
            <button
              type="button"
              onClick={async () => {
                await resendVerification();
                setVerifyNotice(ui.verificationResent);
              }}
              className="h-10 rounded-md border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              {ui.resendVerificationBtn}
            </button>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="text-xs text-[var(--text-muted)] underline cursor-pointer pt-1"
            >
              {ui.signOutBtn}
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!hardenedReady) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-sm text-[var(--text-muted)]">
        {ui.checkingSecurity}
      </div>
    );
  }

  if (!hardenedStatus) {
    return (
      <section className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="max-w-md text-center space-y-4">
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">
            {ui.serviceUnreachable}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">{ui.serviceUnreachableDesc}</p>
          <button
            type="button"
            onClick={() => void refreshHardenedStatus()}
            className="px-4 py-2 rounded-md bg-[var(--accent-cyan)] text-slate-950 text-sm font-semibold cursor-pointer"
          >
            {ui.retry}
          </button>
        </div>
      </section>
    );
  }

  if (!hardenedStatus.enrolled) {
    return (
      <HardenedRegistrationWizard
        user={user}
        isOwner={Boolean(hardenedStatus.isOwner)}
        onComplete={setSessionUnlocked}
        onSignOut={signOutUser}
      />
    );
  }

  if (!hardenedStatus.sessionValid) {
    return (
      <HardenedLoginGate
        user={user}
        status={hardenedStatus}
        onUnlocked={setSessionUnlocked}
        onSignOut={signOutUser}
      />
    );
  }

  const handleSignOutAll = async () => {
    try {
      await hardenedAuthService.logoutAll(user);
    } finally {
      await signOutUser();
    }
  };

  return (
    <>
      <PageMeta
        title={isOwner ? meta.portalOwnerTitle : meta.portalInvestorTitle}
        description={meta.portalDashboardDescription}
      />
      <section className="py-10 lg:py-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
                {isOwner ? (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>{ui.ownerDashboard}</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="w-4 h-4" />
                    <span>{ui.userAccount}</span>
                  </>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">{user.email}</h1>
              <p className="text-xs text-[var(--text-muted)]">
                {ui.sessionTimeout} {hardenedStatus.sessionTtlMinutes / 60} {ui.hoursUnit} ·{' '}
                {ui.methodLabel} {hardenedStatus.authMethod || ui.verifiedFallback}
                {hardenedStatus.sessionExpiresAt
                  ? ` · ${ui.expiresLabel} ${new Date(hardenedStatus.sessionExpiresAt).toLocaleTimeString()}`
                  : ''}
                {isOwner && ownerMeta ? ` · ${ui.phishingResistant} ${ownerMeta.phishingResistant ? ui.yesPasskey : ui.noTotp}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => void lockSession()}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:border-[var(--accent-cyan)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{ui.lockBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-md border border-[var(--border-subtle)] hover:border-rose-500/50 text-xs font-medium text-[var(--text-secondary)] hover:text-rose-400 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{ui.signOutBtn}</span>
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          {isOwner ? (
            <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] w-fit">
              {(
                [
                  ['batches', tabLabels.owner.batches],
                  ['orders', tabLabels.owner.orders],
                  ['ledger', tabLabels.owner.ledger],
                  ['treasury', tabLabels.owner.treasury],
                  ['audit', tabLabels.owner.audit],
                  ['security', ui.securitySettingsTitle],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setOwnerTab(id)}
                  className={`h-9 px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    ownerTab === id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] w-fit">
              {(
                [
                  ['buy', tabLabels.investor.buy],
                  ['key', tabLabels.investor.key],
                  ['orders', tabLabels.investor.orders],
                  ['security', ui.securitySettingsTitle],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setInvestorTab(id)}
                  className={`h-9 px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    investorTab === id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* Active Workspace View */}
          {isOwner ? (
            ownerTab === 'security' ? (
              <SecuritySettingsPanel
                user={user}
                status={hardenedStatus}
                onRefresh={() => refreshHardenedStatus(user)}
                onSignOutAll={handleSignOutAll}
              />
            ) : (
              <OwnerIcoDashboard user={user} activeTab={ownerTab} />
            )
          ) : investorTab === 'security' ? (
            <SecuritySettingsPanel
              user={user}
              status={hardenedStatus}
              onRefresh={() => refreshHardenedStatus(user)}
              onSignOutAll={handleSignOutAll}
            />
          ) : (
            <InvestorIcoDashboard
              user={user}
              activeTab={investorTab}
              onTabChange={setInvestorTab}
            />
          )}
        </div>
      </section>
    </>
  );
}
