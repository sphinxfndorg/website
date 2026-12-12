import Decimal from 'decimal.js';

export function formatUsdt(value: string | number, decimals = 2): string {
  try {
    const dec = new Decimal(value || 0);
    const fixed = dec.toFixed(decimals);
    const [intPart, fracPart] = fixed.split('.');
    const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return fracPart !== undefined ? `$${formattedInt}.${fracPart}` : `$${formattedInt}`;
  } catch {
    return '$0.00';
  }
}

export function formatUsdtPlain(value: string | number, decimals = 2): string {
  try {
    const dec = new Decimal(value || 0);
    const fixed = dec.toFixed(decimals);
    const [intPart, fracPart] = fixed.split('.');
    const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const trimmed = fracPart ? `${formattedInt}.${fracPart}`.replace(/\.00$/, '') : formattedInt;
    return `${trimmed} USDT`;
  } catch {
    return '0 USDT';
  }
}

export function formatSpx(value: string | number, maxDecimals = 4): string {
  try {
    const dec = new Decimal(value || 0);
    if (dec.eq(0)) return '0 SPX';
    const fixed = dec.toDecimalPlaces(maxDecimals).toString();
    const [intPart, fracPart] = fixed.split('.');
    const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return fracPart ? `${formattedInt}.${fracPart} SPX` : `${formattedInt} SPX`;
  } catch {
    return '0 SPX';
  }
}

export function formatTokenPrice(price: string | number): string {
  try {
    const dec = new Decimal(price || 0);
    return `$${dec.toString()}`;
  } catch {
    return '$0.00';
  }
}

export function truncateAddress(addr: string, start = 6, end = 4): string {
  if (!addr) return '';
  if (addr.length <= start + end + 3) return addr;
  return `${addr.slice(0, start)}...${addr.slice(-end)}`;
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatDateShort(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(date);
}
