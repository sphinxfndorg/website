import React, { createContext, useContext, useEffect, useState } from 'react';

export interface CookiePreferences {
  essential: true;
  analytics: boolean;
  functional: boolean;
  marketing: boolean;
  updatedAt: string;
}

interface CookieConsentContextValue {
  preferences: CookiePreferences | null;
  bannerVisible: boolean;
  settingsOpen: boolean;
  acceptAll: () => void;
  rejectOptional: () => void;
  savePreferences: (prefs: Omit<CookiePreferences, 'essential' | 'updatedAt'>) => void;
  openSettings: () => void;
  closeSettings: () => void;
}

const CookieConsentContext = createContext<CookieConsentContextValue | undefined>(undefined);

const CONSENT_STORAGE_KEY = 'sphinx_cookie_consent_v1';
const GA_ID = (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim() || 'G-T85055GSF0';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function loadAnalyticsScript(measurementId: string) {
  if (!measurementId || document.getElementById('sphinx-ga-script')) return;
  const script = document.createElement('script');
  script.id = 'sphinx-ga-script';
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.appendChild(script);

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', measurementId, { anonymize_ip: true });
}

export function CookieConsentProvider({ children }: { children: React.ReactNode }) {
  const [preferences, setPreferences] = useState<CookiePreferences | null>(() => {
    try {
      const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<CookiePreferences>;
      if (typeof parsed.analytics === 'boolean') {
        return {
          essential: true,
          analytics: parsed.analytics,
          functional: Boolean(parsed.functional),
          marketing: Boolean(parsed.marketing),
          updatedAt: parsed.updatedAt || new Date().toISOString(),
        };
      }
    } catch {
      // Ignore parse/storage errors
    }
    return null;
  });

  const [settingsOpen, setSettingsOpen] = useState(false);

  // Load optional analytics strictly after explicit user consent
  useEffect(() => {
    if (GA_ID) {
      (window as unknown as Record<string, unknown>)[`ga-disable-${GA_ID}`] = !preferences?.analytics;
    }
    if (preferences?.analytics && GA_ID) {
      loadAnalyticsScript(GA_ID);
    }
  }, [preferences]);

  const persist = (next: CookiePreferences) => {
    setPreferences(next);
    setSettingsOpen(false);
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage write errors
    }
  };

  const acceptAll = () => {
    persist({
      essential: true,
      analytics: true,
      functional: true,
      marketing: true,
      updatedAt: new Date().toISOString(),
    });
  };

  const rejectOptional = () => {
    persist({
      essential: true,
      analytics: false,
      functional: false,
      marketing: false,
      updatedAt: new Date().toISOString(),
    });
  };

  const savePreferences = (prefs: Omit<CookiePreferences, 'essential' | 'updatedAt'>) => {
    persist({
      essential: true,
      analytics: prefs.analytics,
      functional: prefs.functional,
      marketing: prefs.marketing,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <CookieConsentContext.Provider
      value={{
        preferences,
        bannerVisible: preferences === null,
        settingsOpen,
        acceptAll,
        rejectOptional,
        savePreferences,
        openSettings: () => setSettingsOpen(true),
        closeSettings: () => setSettingsOpen(false),
      }}
    >
      {children}
    </CookieConsentContext.Provider>
  );
}

export function useCookieConsent() {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) throw new Error('useCookieConsent must be used inside CookieConsentProvider');
  return ctx;
}
