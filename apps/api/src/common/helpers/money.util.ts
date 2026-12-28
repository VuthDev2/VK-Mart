// Integer money helpers. USD is stored/computed in cents, KHR as whole integers.

export function roundHalfUp(n: number): number {
  return n >= 0 ? Math.floor(n + 0.5) : Math.ceil(n - 0.5);
}

export function usdCentsToKhr(usdCents: number, rateKhrPerUsd: number): number {
  // totalKhr = roundToNearest(totalUsdCents * exchangeRateKhrPerUsd / 100, 100)
  const raw = (usdCents * rateKhrPerUsd) / 100;
  return Math.round(raw / 100) * 100;
}

export function computeSaleTotals(params: {
  subtotalUsdCents: number;
  discountUsdCents: number;
  vatRateBps: number;
  exchangeRateKhrPerUsd: number;
}) {
  const { subtotalUsdCents, discountUsdCents, vatRateBps, exchangeRateKhrPerUsd } = params;
  if (discountUsdCents > subtotalUsdCents) throw new Error('Discount exceeds subtotal');
  const taxableUsdCents = subtotalUsdCents - discountUsdCents;
  const taxUsdCents = roundHalfUp((taxableUsdCents * vatRateBps) / 10000);
  const totalUsdCents = taxableUsdCents + taxUsdCents;
  const totalKhr = usdCentsToKhr(totalUsdCents, exchangeRateKhrPerUsd);
  return { subtotalUsdCents, discountUsdCents, taxableUsdCents, taxUsdCents, totalUsdCents, totalKhr };
}
