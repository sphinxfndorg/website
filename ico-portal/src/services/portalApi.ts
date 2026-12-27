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
  if (!response.ok) {
    throw new PortalApiError(
      value.error || 'The portal request failed.',
      response.status,
      typeof value.code === 'string' ? value.code : undefined
    );
  }
  return value as T;
}
