import { describe, expect, it } from 'vitest';
import { PricingService } from './pricing.service';

describe('PricingService', () => {
  const pricing = new PricingService();

  it('keeps USD amounts as cents', () => {
    expect(pricing.toUsdCents(1250, 'USD', 4100)).toBe(1250);
  });

  it('converts KHR payments to USD cents using the sale exchange rate', () => {
    expect(pricing.toUsdCents(4100, 'KHR', 4100)).toBe(100);
    expect(pricing.toUsdCents(41000, 'KHR', 4100)).toBe(1000);
    // 2050 KHR at 4100 = 0.50 USD = 50 cents
    expect(pricing.toUsdCents(2050, 'KHR', 4100)).toBe(50);
  });

  it('rounds KHR change to the nearest 100', () => {
    expect(pricing.changeKhr(50, 4100)).toBe(2100);
    expect(pricing.changeKhr(0, 4100)).toBe(0);
  });
});
