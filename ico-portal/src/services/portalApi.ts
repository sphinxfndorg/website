export async function portalRequest<T = { ok: true }>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers: {
      'content-type': 'application/json',
      'X-Portal-Request': '1',
      ...init.headers,
    },
  });
  const value = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(value.error || 'The portal request failed.');
  return value as T;
}
