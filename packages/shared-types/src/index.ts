export type Role = 'CASHIER' | 'MANAGER' | 'OWNER';
export interface Money { usdCents: number; khr: number; }
export interface SaleTotals {
  subtotalUsdCents: number;
  discountUsdCents: number;
  taxableUsdCents: number;
  taxUsdCents: number;
  totalUsdCents: number;
  totalKhr: number;
}
