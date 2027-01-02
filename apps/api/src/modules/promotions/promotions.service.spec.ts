import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PromotionsService } from './promotions.service';

function makeRepo(overrides: Record<string, any> = {}) {
  return {
    find: vi.fn().mockResolvedValue([]),
    findOne: vi.fn(),
    create: vi.fn((d) => ({ id: 1, ...d })),
    save: vi.fn(async (d) => d),
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
    ...overrides,
  } as any;
}

describe('PromotionsService', () => {
  it('validates name and promotion type on create', async () => {
    const svc = new PromotionsService(makeRepo());
    await expect(svc.create({ name: '', type: 'PERCENT_OFF' })).rejects.toThrow(BadRequestException);
    await expect(svc.create({ name: 'Promo', type: 'INVALID' })).rejects.toThrow(BadRequestException);
  });

  it('filters active promotions by start and end window', async () => {
    const now = new Date('2027-01-01T12:00:00Z');
    const repo = makeRepo({
      find: vi.fn().mockResolvedValue([
        { id: 1, name: 'Active', active: true, startsAt: null, endsAt: null },
        { id: 2, name: 'Future', active: true, startsAt: '2027-01-02T00:00:00Z', endsAt: null },
        { id: 3, name: 'Expired', active: true, startsAt: null, endsAt: '2026-12-31T23:59:59Z' },
      ]),
    });
    const svc = new PromotionsService(repo);
    const active = await svc.findActive(now);
    expect(active.map((p) => p.name)).toEqual(['Active']);
  });

  it('throws NotFoundException when updating missing promotion', async () => {
    const svc = new PromotionsService(makeRepo({ findOne: vi.fn().mockResolvedValue(null) }));
    await expect(svc.update(99, { active: false })).rejects.toThrow(NotFoundException);
  });

  it('computes BUY_X_GET_Y, PERCENT_OFF, and BUNDLE_PRICE discounts and picks best per line', () => {
    const svc = new PromotionsService(makeRepo());
    const promos: any[] = [
      { id: 1, name: 'Buy 2 Get 1', type: 'BUY_X_GET_Y', productId: 10, buyQty: 2, getQty: 1, discountPct: 0, bundlePrice: 0 },
      { id: 2, name: '10% Off Drinks', type: 'PERCENT_OFF', categoryId: 5, buyQty: 1, getQty: 0, discountPct: 10, bundlePrice: 0 },
      { id: 3, name: '3 for $2.50', type: 'BUNDLE_PRICE', productId: 20, buyQty: 3, getQty: 0, discountPct: 0, bundlePrice: 250 },
    ];

    const res = svc.computeCartDiscount(
      [
        { productId: 10, categoryId: 5, qty: 3, unitPrice: 100 }, // Buy 2 Get 1 => 100 cents > 10% (30 cents)
        { productId: 20, categoryId: null, qty: 4, unitPrice: 100 }, // 1 bundle of 3 ($3.00 -> $2.50) => 50 cents
      ],
      promos,
    );

    expect(res.totalDiscount).toBe(150);
    expect(res.applied).toEqual([
      { name: 'Buy 2 Get 1', discount: 100 },
      { name: '3 for $2.50', discount: 50 },
    ]);
  });
});
