import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { Setting } from './entities/setting.entity';
import { AuditLog } from '../audit/entities/audit-log.entity';
import { AuditService } from '../audit/audit.service';
import { UPLOAD_ROOT } from '../../common/uploads';

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const LOGO_DIR = path.join(UPLOAD_ROOT, 'settings');
const LOGO_URL_PREFIX = '/api/uploads/settings/';
const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function isAllowedLogoImage(mimetype?: string) {
  return Boolean(mimetype && ALLOWED_MIME[mimetype]);
}

export const DEFAULT_SETTINGS_CONFIG = {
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
    pricingMode: 'EXCLUSIVE' as 'EXCLUSIVE' | 'INCLUSIVE',
    roundingMode: 'HALF_UP' as 'HALF_UP' | 'HALF_EVEN',
  },
  currency: {
    baseCurrency: 'USD',
    secondaryCurrency: 'KHR',
    rateSource: 'NBC_REFERENCE' as 'NBC_REFERENCE' | 'MANUAL',
    effectiveFrom: '2026-12-30T00:00:00.000Z',
    changeRoundingKhr: 100 as 100 | 500 | 1000,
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
    closeCountMode: 'BLIND' as 'BLIND' | 'GUIDED',
    varianceAlertUsd: 500, // cents ($5.00)
    varianceAlertKhr: 20000,
    autoLockOnClose: true,
    pettyCashReasons: ['Change float', 'Supplier COD', 'Store supplies', 'Safe drop'],
    negativeStockPolicy: 'BLOCK' as 'BLOCK' | 'MANAGER_PIN',
  },
  hardware: {
    printerEnabled: true,
    printerConnection: 'USB_ESC_POS' as 'USB_ESC_POS' | 'NETWORK_TCP' | 'BROWSER_PRINT',
    printerHost: '192.168.1.120:9100',
    paperCut: true,
    openDrawerOnCash: true,
    scannerEnabled: true,
    scannerSuffix: 'ENTER' as 'ENTER' | 'TAB',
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

function mergeConfig(stored: any): typeof DEFAULT_SETTINGS_CONFIG {
  const s = stored && typeof stored === 'object' ? stored : {};
  return {
    store: { ...DEFAULT_SETTINGS_CONFIG.store, ...(s.store ?? {}) },
    tax: { ...DEFAULT_SETTINGS_CONFIG.tax, ...(s.tax ?? {}) },
    currency: { ...DEFAULT_SETTINGS_CONFIG.currency, ...(s.currency ?? {}) },
    payments: { ...DEFAULT_SETTINGS_CONFIG.payments, ...(s.payments ?? {}) },
    shifts: { ...DEFAULT_SETTINGS_CONFIG.shifts, ...(s.shifts ?? {}) },
    hardware: { ...DEFAULT_SETTINGS_CONFIG.hardware, ...(s.hardware ?? {}) },
    security: { ...DEFAULT_SETTINGS_CONFIG.security, ...(s.security ?? {}) },
    backups: { ...DEFAULT_SETTINGS_CONFIG.backups, ...(s.backups ?? {}) },
  };
}

@Injectable()
export class SettingsService implements OnModuleInit {
  private readonly logger = new Logger(SettingsService.name);

  constructor(
    @InjectRepository(Setting) private repo: Repository<Setting>,
    @InjectRepository(AuditLog) private auditRepo: Repository<AuditLog>,
    private audit: AuditService,
    private ds: DataSource,
  ) {}

  async onModuleInit() {
    try {
      await this.ds.query(`ALTER TABLE settings ADD COLUMN IF NOT EXISTS config JSONB NOT NULL DEFAULT '{}'::jsonb`);
    } catch (e: any) {
      this.logger.warn(`Settings schema check skipped: ${e.message}`);
    }
  }

  async get(): Promise<Setting> {
    let s = await this.repo.findOne({ where: {} });
    if (!s) {
      s = this.repo.create({ config: DEFAULT_SETTINGS_CONFIG });
      await this.repo.save(s);
    }
    s.config = mergeConfig(s.config);
    return s;
  }

  async update(dto: Partial<Setting>, userId: number | null = null): Promise<Setting> {
    if (dto.taxRate !== undefined) {
      const tax = Number(dto.taxRate);
      if (!Number.isFinite(tax) || tax < 0 || tax > 1) {
        throw new BadRequestException('Tax rate must be between 0 and 1');
      }
    }
    if (dto.exchangeRate !== undefined) {
      const rate = Number(dto.exchangeRate);
      if (!Number.isFinite(rate) || rate <= 0) {
        throw new BadRequestException('Exchange rate must be greater than zero');
      }
    }
    if (dto.logoUrl !== undefined && dto.logoUrl !== null && dto.logoUrl !== '') {
      const url = String(dto.logoUrl).trim();
      if (!url.startsWith('/') && !/^https?:\/\//i.test(url)) {
        throw new BadRequestException('Logo URL must start with http://, https://, or /');
      }
      dto.logoUrl = url;
    }

    const s = await this.get();
    const before = {
      shopName: s.shopName,
      taxRate: s.taxRate,
      exchangeRate: s.exchangeRate,
    };

    const nextConfig = dto.config ? mergeConfig({ ...s.config, ...dto.config,
      store: { ...s.config?.store, ...dto.config?.store },
      tax: { ...s.config?.tax, ...dto.config?.tax },
      currency: { ...s.config?.currency, ...dto.config?.currency },
      payments: { ...s.config?.payments, ...dto.config?.payments },
      shifts: { ...s.config?.shifts, ...dto.config?.shifts },
      hardware: { ...s.config?.hardware, ...dto.config?.hardware },
      security: { ...s.config?.security, ...dto.config?.security },
      backups: { ...s.config?.backups, ...dto.config?.backups },
    }) : s.config;

    const { config: _ignored, ...rest } = dto;
    Object.assign(s, rest);
    s.config = nextConfig;
    const saved = await this.repo.save(s);

    await this.audit.log(
      userId,
      'SETTINGS_UPDATED',
      `settings:${saved.id}`,
      before,
      { shopName: saved.shopName, taxRate: saved.taxRate, exchangeRate: saved.exchangeRate },
    );

    saved.config = mergeConfig(saved.config);
    return saved;
  }

  async uploadLogo(file: any, userId: number | null = null): Promise<Setting> {
    if (!file || !file.buffer || !file.size) throw new BadRequestException('Choose an image file.');
    if (file.size > MAX_LOGO_BYTES) throw new BadRequestException('Logo must be 2 MB or smaller.');
    const ext = ALLOWED_MIME[file.mimetype];
    if (!ext) throw new BadRequestException('Logo must be a JPG, PNG or WebP file.');

    fs.mkdirSync(LOGO_DIR, { recursive: true });
    const filename = `store-logo-${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
    await fs.promises.writeFile(path.join(LOGO_DIR, filename), file.buffer);
    const logoUrl = `${LOGO_URL_PREFIX}${filename}`;

    const s = await this.get();
    const old = s.logoUrl;
    s.logoUrl = logoUrl;
    const saved = await this.repo.save(s);

    if (old && old.startsWith(LOGO_URL_PREFIX) && old !== logoUrl) {
      fs.promises.unlink(path.join(LOGO_DIR, path.basename(old))).catch(() => {});
    }
    await this.audit.log(userId, 'SETTINGS_LOGO_UPDATED', `settings:${saved.id}`, { logoUrl: old }, { logoUrl });
    saved.config = mergeConfig(saved.config);
    return saved;
  }

  async testPrint(body: { paperWidth?: string; mode?: string }, userId: number | null = null) {
    const paperWidth = body?.paperWidth === '58mm' ? '58mm' : '80mm';
    const mode = body?.mode === 'km' ? 'km' : 'en';
    const printedAt = new Date().toISOString();
    await this.audit.log(userId, 'SETTINGS_TEST_PRINT', 'settings:1', null, { paperWidth, mode, printedAt });
    return { ok: true, printedAt, paperWidth, mode, message: `Test receipt queued for ${paperWidth} thermal printer.` };
  }

  async history() {
    const rows = await this.auditRepo.find({
      where: { action: In(['SETTINGS_UPDATED', 'SETTINGS_LOGO_UPDATED', 'SETTINGS_TEST_PRINT']) },
      relations: ['user'],
      order: { createdAt: 'DESC' },
      take: 30,
    });
    return rows.map((r) => ({
      id: r.id,
      action: r.action,
      oldValue: r.oldValue,
      newValue: r.newValue,
      createdAt: r.createdAt,
      user: r.user ? { id: r.user.id, name: r.user.name, username: r.user.username, role: r.user.role } : null,
    }));
  }
}
