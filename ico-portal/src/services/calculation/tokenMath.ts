import Decimal from 'decimal.js';

Decimal.set({
  precision: 28,
  rounding: Decimal.ROUND_HALF_UP,
});

/**
 * Calculates SPX token allocation from a USDT investment amount and token price
 * using arbitrary-precision decimal arithmetic (never IEEE-754 floating point).
 */
export function calculateSpxAllocation(usdtAmount: string | number, tokenPrice: string | number): string {
  try {
    const amount = new Decimal(usdtAmount || 0);
    const price = new Decimal(tokenPrice || 0);

    if (!amount.isFinite() || !price.isFinite() || amount.lte(0) || price.lte(0)) {
      return '0';
    }

    const result = amount.div(price);
    return result.toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toFixed();
  } catch {
    return '0';
  }
}

export function addDecimals(values: Array<string | number>): string {
  return values
    .reduce((acc, val) => {
      try {
        const dec = new Decimal(val || 0);
        return dec.isFinite() ? acc.plus(dec) : acc;
      } catch {
        return acc;
      }
    }, new Decimal(0))
    .toFixed();
}

export function subtractDecimals(a: string | number, b: string | number): string {
  try {
    const res = new Decimal(a || 0).minus(new Decimal(b || 0));
    return res.lt(0) ? '0' : res.toFixed();
  } catch {
    return '0';
  }
}

export function compareDecimals(a: string | number, b: string | number): number {
  try {
    return new Decimal(a || 0).comparedTo(new Decimal(b || 0));
  } catch {
    return 0;
  }
}

export function percentageOf(part: string | number, total: string | number): number {
  try {
    const p = new Decimal(part || 0);
    const t = new Decimal(total || 0);
    if (t.lte(0) || p.lte(0)) return 0;
    return Number(p.div(t).times(100).toDecimalPlaces(2).toString());
  } catch {
    return 0;
  }
}

export function toNumberSafe(value: string | number): number {
  try {
    const dec = new Decimal(value || 0);
    return dec.isFinite() ? dec.toNumber() : 0;
  } catch {
    return 0;
  }
}

export function isPositiveValidAmount(value: string): boolean {
  if (!value || !/^\d+(\.\d{1,6})?$/.test(value.trim())) {
    return false;
  }
  try {
    const dec = new Decimal(value.trim());
    return dec.isFinite() && dec.gt(0);
  } catch {
    return false;
  }
}
