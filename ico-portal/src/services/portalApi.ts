export async function portalRequest<T = { ok: true }>(path: string, init: RequestInit = {}): Promise<T> {
  const csrfToken = typeof document === 'undefined' ? '' : document.cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith('admin_mfa_csrf='))?.slice('admin_mfa_csrf='.length) || '';
  const response = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers: {
      'content-type': 'application/json',
      'X-Portal-Request': '1',
      ...(csrfToken ? { 'X-CSRF-Token': decodeURIComponent(csrfToken) } : {}),
      ...init.headers,
    },
  });
  const value = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(value.error || 'The portal request failed.');
  return value as T;
}
