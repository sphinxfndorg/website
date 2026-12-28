import { startAuthentication } from '@simplewebauthn/browser';

export class PortalApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'PortalApiError';
    this.status = status;
    this.code = code;
  }
}

let turnstileToken = '';
const turnstileWaiters = new Set<(token: string) => void>();

export function setPortalTurnstileToken(token: string) {
  turnstileToken = typeof token === 'string' ? token : '';
  if (!turnstileToken) return;
  for (const resolve of turnstileWaiters) resolve(turnstileToken);
  turnstileWaiters.clear();
}

function needsTurnstile(path: string, method: string) {
  if (method.toUpperCase() !== 'POST') return false;
  const pathname = path.split('?')[0];
  return pathname === '/api/auth/session'
    || pathname === '/api/auth/owner/register/start'
    || pathname === '/api/auth/investor/register/start'
    || pathname === '/api/auth/investor/login/start';
}

async function takeTurnstileToken(): Promise<string> {
  if (turnstileToken) {
    const token = turnstileToken;
    turnstileToken = '';
    return token;
  }
  if (typeof window === 'undefined') throw new PortalApiError('Complete the Turnstile security check.', 400, 'TURNSTILE_REQUIRED');
  return new Promise((resolve, reject) => {
    let done: (token: string) => void = () => undefined;
    const timer = window.setTimeout(() => {
      turnstileWaiters.delete(done);
      reject(new PortalApiError('Complete the Turnstile security check, then try again.', 400, 'TURNSTILE_REQUIRED'));
    }, 120_000);
    done = (token: string) => {
      window.clearTimeout(timer);
      turnstileWaiters.delete(done);
      turnstileToken = '';
      resolve(token);
    };
    turnstileWaiters.add(done);
  });
}

export async function portalRequest<T = { ok: true }>(path: string, init: RequestInit = {}): Promise<T> {
  const csrfToken = typeof document === 'undefined' ? '' : document.cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith('admin_mfa_csrf='))?.slice('admin_mfa_csrf='.length) || '';
  const method = init.method || 'GET';
  const token = needsTurnstile(path, method) ? await takeTurnstileToken() : '';
  const requestHeaders = {
    'content-type': 'application/json',
    'X-Portal-Request': '1',
    ...(csrfToken ? { 'X-CSRF-Token': decodeURIComponent(csrfToken) } : {}),
    ...(token ? { 'X-Turnstile-Token': token } : {}),
    ...init.headers,
  };
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      credentials: 'same-origin',
      headers: requestHeaders,
    });
  } finally {
    if (token && typeof window !== 'undefined') window.dispatchEvent(new Event('portal-turnstile-reset'));
  }
  let value = await response.clone().json().catch(() => ({}));
  const methodUpper = method.toUpperCase();
  if (response.status === 403 && value?.code === 'PASSKEY_STEPUP_REQUIRED' && path.startsWith('/api/admin/') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(methodUpper)) {
    if (typeof init.body !== 'string') throw new PortalApiError('Cannot bind passkey approval to this action body.', 400, 'INVALID_ACTION_BINDING');
    const bytes = new TextEncoder().encode(init.body);
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    let binary = '';
    for (const byte of digest) binary += String.fromCharCode(byte);
    const bodyHash = btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
    const stepHeaders = {
      'content-type': 'application/json',
      'X-Portal-Request': '1',
      ...(csrfToken ? { 'X-CSRF-Token': decodeURIComponent(csrfToken) } : {}),
    };
    const optionsResponse = await fetch('/api/auth/passkey/stepup/options', {
      method: 'POST', credentials: 'same-origin', headers: stepHeaders,
      body: JSON.stringify({ method: methodUpper, path: new URL(path, window.location.origin).pathname, bodyHash }),
    });
    const optionsValue = await optionsResponse.json().catch(() => ({}));
    if (!optionsResponse.ok) throw new PortalApiError(typeof optionsValue.error === 'string' ? optionsValue.error : 'Could not start Owner passkey verification.', optionsResponse.status, optionsValue.code);
    let assertion;
    try { assertion = await startAuthentication({ optionsJSON: optionsValue.options }); }
    catch { throw new PortalApiError('Owner passkey verification was cancelled or failed.', 401, 'PASSKEY_ASSERTION_FAILED'); }
    const verifyResponse = await fetch('/api/auth/passkey/stepup/verify', {
      method: 'POST', credentials: 'same-origin', headers: stepHeaders,
      body: JSON.stringify({ challengeId: optionsValue.challengeId, credential: assertion }),
    });
    const verifyValue = await verifyResponse.json().catch(() => ({}));
    if (!verifyResponse.ok || typeof verifyValue.grant !== 'string') throw new PortalApiError(typeof verifyValue.error === 'string' ? verifyValue.error : 'Owner passkey verification failed.', verifyResponse.status, verifyValue.code);
    response = await fetch(path, {
      ...init,
      credentials: 'same-origin',
      headers: { ...requestHeaders, 'X-Owner-Action-Grant': verifyValue.grant },
    });
    value = await response.json().catch(() => ({}));
  }
  if (!response.ok) {
    const missing = Array.isArray(value.missing)
      ? value.missing.filter((item: unknown): item is string => typeof item === 'string')
      : [];
    const message = typeof value.error === 'string' ? value.error : 'The portal request failed.';
    throw new PortalApiError(
      missing.length && value.code === 'CONFIG_MISSING'
        ? `${message} Missing: ${missing.join(', ')}.`
        : message,
      response.status,
      typeof value.code === 'string' ? value.code : undefined
    );
  }
  return value as T;
}
