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

export type PromotionType = 'BUY_X_GET_Y' | 'PERCENT_OFF' | 'BUNDLE_PRICE';

export interface ProductUnitDto {
  id: number;
  productId: number;
  unitName: string;
  barcode: string | null;
  qtyPerUnit: number;
  price: number;
  active: boolean;
}
