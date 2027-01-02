import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { CouponsService } from './coupons.service';
import { CouponType } from './entities/coupon.entity';

function makeRepo(overrides: Record<string, any> = {}) {
  return {
    find: vi.fn().mockResolvedValue([]),
    findOne: vi.fn(),
    create: vi.fn((d) => ({ id: 1, usedCount: 0, ...d })),
    save: vi.fn(async (d) => d),
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
    ...overrides,
  } as any;
}

describe('CouponsService', () => {
  it('rejects duplicate coupon codes and invalid percent values', async () => {
    const svc = new CouponsService(makeRepo({ findOne: vi.fn().mockResolvedValue({ id: 1, code: 'SAVE10' }) }));
    await expect(svc.create({ code: 'SAVE10', type: CouponType.PERCENT, value: 10 })).rejects.toThrow(BadRequestException);
    await expect(svc.create({ code: 'BAD', type: CouponType.PERCENT, value: 150 })).rejects.toThrow(BadRequestException);
  });

  it('throws NotFoundException for unknown coupon id', async () => {
    const svc = new CouponsService(makeRepo({ findOne: vi.fn().mockResolvedValue(null) }));
    await expect(svc.findOne(42)).rejects.toThrow(NotFoundException);
  });

  it('rejects inactive, expired, or usage-exhausted coupons', async () => {
    const svc = new CouponsService(makeRepo({
      findOne: vi.fn().mockResolvedValueOnce({ code: 'OFF', active: false })
        .mockResolvedValueOnce({ code: 'EXP', active: true, expiresAt: '2020-01-01T00:00:00Z' })
        .mockResolvedValueOnce({ code: 'MAX', active: true, usageLimit: 2, usedCount: 2 }),
    }));

    await expect(svc.findUsable('OFF')).rejects.toThrow('Coupon is not active');
    await expect(svc.findUsable('EXP')).rejects.toThrow('Coupon has expired');
    await expect(svc.findUsable('MAX')).rejects.toThrow('Coupon has reached its usage limit');
  });

  it('computes percent discount capped by maxDiscount and subtotal', () => {
    const svc = new CouponsService(makeRepo());
    const coupon: any = {
      code: 'VIP20',
      type: CouponType.PERCENT,
      value: 20,
      minSubtotal: 500,
      maxDiscount: 300,
    };

    expect(() => svc.computeDiscount(coupon, 400)).toThrow(BadRequestException);
    expect(svc.computeDiscount(coupon, 1000)).toBe(200);
    expect(svc.computeDiscount(coupon, 5000)).toBe(300);
  });
});
