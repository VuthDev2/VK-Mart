export type SettingsTabId =
  | 'store-tax'
  | 'currency-payments'
  | 'shifts-drawer'
  | 'hardware'
  | 'security-audit'
  | 'backups';

export type SettingsFormState = {
  // Core columns
  shopName: string;
  address: string;
  phone: string;
  taxPct: string;
  exchangeRate: string;
  receiptFooter: string;
  logoUrl: string;
  // Extended config
  store: {
    legalName: string;
    tin: string;
    email: string;
    branchCode: string;
    timezone: string;
    receiptHeader: string;
    receiptFooterKm: string;
    receiptPrefix: string;
    sequenceResetGuard: boolean;
    reprintWatermark: boolean;
  };
  tax: {
    pricingMode: 'EXCLUSIVE' | 'INCLUSIVE';
    roundingMode: 'HALF_UP' | 'HALF_EVEN';
  };
  currency: {
    baseCurrency: string;
    secondaryCurrency: string;
    rateSource: 'NBC_REFERENCE' | 'MANUAL';
    effectiveFrom: string;
    changeRoundingKhr: 100 | 500 | 1000;
    allowDualCurrencyTender: boolean;
  };
  payments: {
    cashEnabled: boolean;
    khqrEnabled: boolean;
    khqrLabel: string;
    khqrRequireRef: boolean;
    cardEnabled: boolean;
    cardNote: string;
    allowSplitPayment: boolean;
    displayOrder: string[];
    maxCashierDiscountPct: number;
  };
  shifts: {
    requireOpeningCount: boolean;
    closeCountMode: 'BLIND' | 'GUIDED';
    varianceAlertUsd: number;
    varianceAlertKhr: number;
    autoLockOnClose: boolean;
    pettyCashReasons: string[];
    negativeStockPolicy: 'BLOCK' | 'MANAGER_PIN';
  };
  hardware: {
    printerEnabled: boolean;
    printerConnection: 'USB_ESC_POS' | 'NETWORK_TCP' | 'BROWSER_PRINT';
    printerHost: string;
    paperCut: boolean;
    openDrawerOnCash: boolean;
    scannerEnabled: boolean;
    scannerSuffix: 'ENTER' | 'TAB';
    customerDisplayEnabled: boolean;
    printRetryAttempts: number;
    offlineCartRetentionHours: number;
  };
  security: {
    minPinLength: number;
    minPasswordLength: number;
    maxFailedLogins: number;
    lockoutMinutes: number;
    idleLockMinutes: number;
    requireManagerPinForRefund: boolean;
    requireManagerPinForVoid: boolean;
    requireManagerPinForPriceOverride: boolean;
  };
  backups: {
    autoDailyEnabled: boolean;
    autoDailyTime: string;
    lastBackupAt: string;
    lastVerifiedRestoreAt: string;
  };
};

export type SettingsHistoryItem = {
  id: number;
  action: string;
  oldValue: string | null;
  newValue: string | null;
  createdAt: string;
  user: { id: number; name: string; username: string; role: string } | null;
};

export const DEFAULT_SETTINGS_FORM: SettingsFormState = {
  shopName: 'VK Mart',
  address: 'St. 271, Phnom Penh, Cambodia',
  phone: '+855 12 345 678',
  taxPct: '10',
  exchangeRate: '4060',
  receiptFooter: 'Thank you for shopping at VK Mart!',
  logoUrl: '',
  store: {
    legalName: 'VK Mart Co., Ltd.',
    tin: 'K008-902104512',
    email: 'ops@vkmart.com.kh',
    branchCode: 'PP-271-01',
    timezone: 'Asia/Phnom_Penh',
    receiptHeader: 'Tax Invoice / Retail Receipt',
    receiptFooterKm: 'សូមអរគុណសម្រាប់ការទិញទំនិញនៅ VK Mart!',
    receiptPrefix: 'RP-YYYYMMDD-0001',
    sequenceResetGuard: true,
    reprintWatermark: true,
  },
  tax: {
    pricingMode: 'EXCLUSIVE',
    roundingMode: 'HALF_UP',
  },
  currency: {
    baseCurrency: 'USD',
    secondaryCurrency: 'KHR',
    rateSource: 'NBC_REFERENCE',
    effectiveFrom: '2026-12-30T00:00:00.000Z',
    changeRoundingKhr: 100,
    allowDualCurrencyTender: true,
  },
  payments: {
    cashEnabled: true,
    khqrEnabled: true,
    khqrLabel: 'VK Mart · ABA / Bakong KHQR',
    khqrRequireRef: true,
    cardEnabled: true,
    cardNote: 'Verify POS terminal approval code before confirming.',
    allowSplitPayment: true,
    displayOrder: ['CASH', 'KHQR', 'CARD'],
    maxCashierDiscountPct: 10,
  },
  shifts: {
    requireOpeningCount: true,
    closeCountMode: 'BLIND',
    varianceAlertUsd: 500,
    varianceAlertKhr: 20000,
    autoLockOnClose: true,
    pettyCashReasons: ['Change float', 'Supplier COD', 'Store supplies', 'Safe drop'],
    negativeStockPolicy: 'BLOCK',
  },
  hardware: {
    printerEnabled: true,
    printerConnection: 'USB_ESC_POS',
    printerHost: '192.168.1.120:9100',
    paperCut: true,
    openDrawerOnCash: true,
    scannerEnabled: true,
    scannerSuffix: 'ENTER',
    customerDisplayEnabled: false,
    printRetryAttempts: 3,
    offlineCartRetentionHours: 24,
  },
  security: {
    minPinLength: 4,
    minPasswordLength: 8,
    maxFailedLogins: 8,
    lockoutMinutes: 15,
    idleLockMinutes: 10,
    requireManagerPinForRefund: true,
    requireManagerPinForVoid: true,
    requireManagerPinForPriceOverride: true,
  },
  backups: {
    autoDailyEnabled: true,
    autoDailyTime: '23:30',
    lastBackupAt: '2026-12-29T23:30:00.000Z',
    lastVerifiedRestoreAt: '2026-12-28T10:15:00.000Z',
  },
};

export function mapApiToForm(s: any): SettingsFormState {
  const cfg = s?.config ?? {};
  return {
    shopName: s?.shopName ?? DEFAULT_SETTINGS_FORM.shopName,
    address: s?.address ?? DEFAULT_SETTINGS_FORM.address,
    phone: s?.phone ?? DEFAULT_SETTINGS_FORM.phone,
    taxPct: String(+(parseFloat(s?.taxRate ?? '0.1') * 100).toFixed(2)),
    exchangeRate: String(parseFloat(s?.exchangeRate ?? '4060')),
    receiptFooter: s?.receiptFooter ?? DEFAULT_SETTINGS_FORM.receiptFooter,
    logoUrl: s?.logoUrl ?? '',
    store: { ...DEFAULT_SETTINGS_FORM.store, ...(cfg.store ?? {}) },
    tax: { ...DEFAULT_SETTINGS_FORM.tax, ...(cfg.tax ?? {}) },
    currency: { ...DEFAULT_SETTINGS_FORM.currency, ...(cfg.currency ?? {}) },
    payments: { ...DEFAULT_SETTINGS_FORM.payments, ...(cfg.payments ?? {}) },
    shifts: { ...DEFAULT_SETTINGS_FORM.shifts, ...(cfg.shifts ?? {}) },
    hardware: { ...DEFAULT_SETTINGS_FORM.hardware, ...(cfg.hardware ?? {}) },
    security: { ...DEFAULT_SETTINGS_FORM.security, ...(cfg.security ?? {}) },
    backups: { ...DEFAULT_SETTINGS_FORM.backups, ...(cfg.backups ?? {}) },
  };
}

export function mapFormToPayload(form: SettingsFormState) {
  const taxPct = Number(form.taxPct);
  const rate = Number(form.exchangeRate);
  return {
    shopName: form.shopName.trim(),
    address: form.address.trim() || null,
    phone: form.phone.trim() || null,
    taxRate: (taxPct / 100).toFixed(4),
    exchangeRate: rate.toFixed(4),
    receiptFooter: form.receiptFooter.trim() || null,
    logoUrl: form.logoUrl.trim() || null,
    config: {
      store: form.store,
      tax: form.tax,
      currency: form.currency,
      payments: form.payments,
      shifts: form.shifts,
      hardware: form.hardware,
      security: form.security,
      backups: form.backups,
    },
  };
}
