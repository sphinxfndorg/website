import { useEffect, useRef, useState } from 'react';
import { setPortalTurnstileToken } from '../../services/portalApi';

type TurnstileOptions = {
  sitekey: string;
  action: string;
  theme: 'dark';
  callback: (token: string) => void;
  'expired-callback': () => void;
  'error-callback': () => void;
};

declare global {
  interface Window {
    turnstile?: {
      render: (target: HTMLElement, options: TurnstileOptions) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

function loadTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  return new Promise((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>('script[data-portal-turnstile]');
    if (!script) {
      script = document.createElement('script');
      script.src = SCRIPT_URL;
      script.async = true;
      script.defer = true;
      script.dataset.portalTurnstile = 'true';
      document.head.append(script);
    }
    const loaded = () => resolve();
    const failed = () => reject(new Error('Turnstile could not load.'));
    script.addEventListener('load', loaded, { once: true });
    script.addEventListener('error', failed, { once: true });
    if (window.turnstile) resolve();
  });
}

export function TurnstileWidget() {
  const root = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const [siteKey, setSiteKey] = useState('');
  const stagingHost = window.location.hostname.toLowerCase().includes('staging');

  useEffect(() => {
    if (!stagingHost) {
      setSiteKey(import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || '');
      return;
    }
    let active = true;
    void fetch('/api/firebase-config', { headers: { 'X-Portal-Request': '1' } })
      .then((response) => response.ok ? response.json() : null)
      .then((config: { turnstileSiteKey?: unknown } | null) => {
        if (active) setSiteKey(typeof config?.turnstileSiteKey === 'string' ? config.turnstileSiteKey.trim() : '');
      })
      .catch(() => { if (active) setSiteKey(''); });
    return () => { active = false; };
  }, [stagingHost]);

  useEffect(() => {
    setPortalTurnstileToken('');
    if (!siteKey || !root.current) return;
    let disposed = false;
    const reset = () => {
      setPortalTurnstileToken('');
      if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current);
    };
    window.addEventListener('portal-turnstile-reset', reset);
    void loadTurnstile().then(() => {
      if (disposed || !root.current || !window.turnstile) return;
      widgetId.current = window.turnstile.render(root.current, {
        sitekey: siteKey,
        action: 'portal_auth',
        theme: 'dark',
        callback: setPortalTurnstileToken,
        'expired-callback': () => setPortalTurnstileToken(''),
        'error-callback': () => setPortalTurnstileToken(''),
      });
    }).catch(() => setPortalTurnstileToken(''));
    return () => {
      disposed = true;
      window.removeEventListener('portal-turnstile-reset', reset);
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
      setPortalTurnstileToken('');
    };
  }, [siteKey]);

  if (!siteKey) {
    return <p role="alert" className="text-xs text-rose-300">Turnstile is not configured for this build.</p>;
  }
  return <div aria-label="Security check" className="flex min-h-[66px] justify-center">
    <div ref={root} />
  </div>;
}
