const CSRF_COOKIE_NAME = 'sphinx_auth_csrf';
let csrfTokenMemory = '';

type SessionLostListener = () => void;
const sessionLostListeners = new Set<SessionLostListener>();

export function subscribeHardenedSessionLost(listener: SessionLostListener): () => void {
  sessionLostListeners.add(listener);
  return () => {
    sessionLostListeners.delete(listener);
  };
}

function notifyHardenedSessionLost(): void {
  for (const listener of sessionLostListeners) {
    listener();
  }
}

function readCookie(name: string): string {
  if (typeof document === 'undefined') return '';
  const match = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  if (!match) return '';
  try {
    return decodeURIComponent(match.slice(name.length + 1));
  } catch {
    return match.slice(name.length + 1);
  }
}

export function getHardenedSessionToken(): string {
  // Session authentication is carried by HttpOnly cookie (not readable in JS).
  return '';
}

export function setHardenedSessionToken(_token: string, csrfToken?: string): void {
  if (typeof csrfToken === 'string' && csrfToken) {
    csrfTokenMemory = csrfToken;
  }
}

export function clearHardenedSessionToken(): void {
  csrfTokenMemory = '';
}

export async function hardenedFetch(
  path: string,
  firebaseIdToken: string,
  init: RequestInit = {}
): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  if (firebaseIdToken) {
    headers.set('Authorization', `Bearer ${firebaseIdToken}`);
  }
  if (method !== 'GET' && method !== 'HEAD') {
    const csrf = readCookie(CSRF_COOKIE_NAME) || csrfTokenMemory;
    if (csrf) {
      headers.set('X-CSRF-Token', csrf);
    }
  }
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...init,
    method,
    headers,
    credentials: 'include',
  });

  if (response.status === 401) {
    const cloned = response.clone();
    const payload = (await cloned.json().catch(() => ({}))) as { code?: string };
    if (
      payload.code === 'HARDENED_SESSION_REQUIRED' ||
      payload.code === 'HARDENED_SESSION_EXPIRED'
    ) {
      clearHardenedSessionToken();
      notifyHardenedSessionLost();
    }
  }

  return response;
}

export function clearAllClientAuthData(): void {
  clearHardenedSessionToken();
  try {
    window.localStorage.removeItem('sphinx_auth_session');
    window.sessionStorage.removeItem('sphinx_auth_session');
  } catch {
    // Ignore storage access errors in private browsing contexts
  }
}
