import type { SaleStageId } from '../types/spx';

export function getPortalOrigin(): string {
  if (window.location.hostname === 'sphinxfnd.org') return 'https://investor.sphinxfnd.org';
  return window.location.origin;
}

export function createSaleStageUrl(stageId: SaleStageId, investorId?: string): string {
  const url = new URL('/buy-spx', getPortalOrigin());
  url.searchParams.set('stage', stageId);
  if (investorId) url.searchParams.set('investorId', investorId);
  return url.toString();
}

export function getSafeReturnPath(value: string | null): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return null;
  if (/^\/(login|register|reset-password)(?:\/|\?|$)/.test(value)) return null;
  return value;
}
