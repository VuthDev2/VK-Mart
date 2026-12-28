import { Injectable } from '@nestjs/common';
import { computeSaleTotals, roundHalfUp, usdCentsToKhr } from '../../common/helpers/money.util';

@Injectable()
export class PricingService {
  roundHalfUp(n: number): number {
    return roundHalfUp(n);
  }

  computeTotals(params: {
    subtotalUsdCents: number;
    discountUsdCents: number;
    vatRateBps: number;
    exchangeRateKhrPerUsd: number;
  }) {
    return computeSaleTotals(params);
  }

  /** Convert a payment amount (USD cents or KHR whole) to USD cents. */
  toUsdCents(amount: number, currency: string, exchangeRateKhrPerUsd: number): number {
    if (currency === 'USD') return Math.round(amount);
    return roundHalfUp((amount * 100) / exchangeRateKhrPerUsd);
  }

  /** Change in KHR, rounded to the nearest 100 KHR. */
  changeKhr(changeUsdCents: number, exchangeRateKhrPerUsd: number): number {
    return usdCentsToKhr(changeUsdCents, exchangeRateKhrPerUsd);
  }
}
