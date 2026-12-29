import { describe, expect, it } from 'vitest';
import { computeSaleTotals, roundHalfUp, usdCentsToKhr } from './money.util';

describe('money helpers', () => {
  it('rounds half up for positive and negative numbers', () => {
    expect(roundHalfUp(0.5)).toBe(1);
    expect(roundHalfUp(1.49)).toBe(1);
    expect(roundHalfUp(-0.5)).toBe(-1);
    expect(roundHalfUp(-1.49)).toBe(-1);
  });

  it('converts USD cents to KHR rounded to the nearest 100', () => {
    expect(usdCentsToKhr(100, 4100)).toBe(4100);
    expect(usdCentsToKhr(50, 4100)).toBe(2100); // 2050 KHR rounds to 2100
    expect(usdCentsToKhr(990, 4100)).toBe(40600);
  });

  it('computes subtotal, VAT and total in USD cents and KHR', () => {
    const totals = computeSaleTotals({
      subtotalUsdCents: 1000,
      discountUsdCents: 100,
      vatRateBps: 1000,
      exchangeRateKhrPerUsd: 4100,
    });
    expect(totals).toEqual({
      subtotalUsdCents: 1000,
      discountUsdCents: 100,
      taxableUsdCents: 900,
      taxUsdCents: 90,
      totalUsdCents: 990,
      totalKhr: 40600,
    });
  });

  it('rejects a discount larger than the subtotal', () => {
    expect(() => computeSaleTotals({
      subtotalUsdCents: 500,
      discountUsdCents: 501,
      vatRateBps: 1000,
      exchangeRateKhrPerUsd: 4100,
    })).toThrow('Discount exceeds subtotal');
  });
});
