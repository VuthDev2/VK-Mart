import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { SalesService } from './sales.service';
import { PricingService } from './pricing.service';
import { Shift } from '../shifts/entities/shift.entity';

function makeService(overrides: { existingSale?: any; shift?: any } = {}) {
  const product = { id: 1, name: 'Water', price: 50, stock: 10, active: true };
  const shift = overrides.shift ?? { id: 1, userId: 7, status: 'OPEN' };

  const saleRepo = {
    findOne: vi.fn(async (opts?: any) => {
      if (opts?.where?.idempotencyKey) return overrides.existingSale ?? null;
      if (opts?.where?.id) return { id: opts.where.id, receiptNo: 'RP-20260101-0001', items: [], payments: [], cashier: null };
      return null;
    }),
    createQueryBuilder: vi.fn(() => ({
      where: vi.fn().mockReturnThis(),
      getCount: vi.fn(async () => 0),
    })),
  };
  const prodRepo = { findBy: vi.fn(async () => [product]) };
  const settings = { get: vi.fn(async () => ({ exchangeRate: '4100', taxRate: '0.1' })) };
  const audit = { log: vi.fn(async () => undefined) };
  const manager = {
    create: vi.fn((_entity: any, data: any) => ({ ...data })),
    save: vi.fn(async (data: any) => ({ ...data, id: data.id ?? 1 })),
    findOne: vi.fn(async (entity: any) => {
      if (entity === Shift) return shift;
      return { ...product };
    }),
  };
  const ds = { transaction: vi.fn(async (cb: any) => cb(manager)) };

  const svc = new SalesService(
    saleRepo as any,
    {} as any,
    {} as any,
    prodRepo as any,
    {} as any,
    settings as any,
    new PricingService(),
    audit as any,
    { findUsable: async () => null, computeDiscount: () => 0 } as any,
    ds as any,
  );
  return { svc, saleRepo, prodRepo, manager, ds, audit };
}

const cashier = { id: 7, role: 'CASHIER' };

describe('SalesService.create', () => {
  it('blocks a cashier from applying a discount', async () => {
    const { svc } = makeService();
    await expect(svc.create({
      shiftId: 1,
      discount: 10,
      items: [{ productId: 1, name: 'Water', qty: 2 }],
      payments: [{ method: 'CASH', currency: 'USD', amount: 500 }],
    }, cashier)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects payment that is less than the total', async () => {
    const { svc, ds } = makeService();
    // 2 x 50 cents = 100 subtotal, + 10 VAT = 110 total; paying 50 is too little.
    await expect(svc.create({
      shiftId: 1,
      items: [{ productId: 1, name: 'Water', qty: 2 }],
      payments: [{ method: 'CASH', currency: 'USD', amount: 50 }],
    }, cashier)).rejects.toThrow('Payment is less than the total');
    expect(ds.transaction).not.toHaveBeenCalled();
  });

  it('rejects unknown payment methods', async () => {
    const { svc } = makeService();
    await expect(svc.create({
      shiftId: 1,
      items: [{ productId: 1, name: 'Water', qty: 1 }],
      payments: [{ method: 'CRYPTO', currency: 'USD', amount: 500 }],
    }, cashier)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects quantities over available stock', async () => {
    const { svc } = makeService();
    await expect(svc.create({
      shiftId: 1,
      items: [{ productId: 1, name: 'Water', qty: 11 }],
      payments: [{ method: 'CASH', currency: 'USD', amount: 10000 }],
    }, cashier)).rejects.toThrow(/Not enough stock/);
  });

  it('returns the original sale for a repeated idempotency key', async () => {
    const existingSale = {
      id: 42,
      receiptNo: 'RP-20260101-0001',
      total: 110,
      cashier: { id: 7, passwordHash: 'secret', pin: '1234' },
    };
    const { svc, ds, saleRepo } = makeService({ existingSale });
    const result = await svc.create({
      idempotencyKey: 'same-key',
      shiftId: 1,
      items: [{ productId: 1, qty: 1 }],
      payments: [{ method: 'CASH', currency: 'USD', amount: 500 }],
    }, cashier);
    expect(result).toBe(existingSale);
    expect(result.cashier.passwordHash).toBeUndefined();
    expect(result.cashier.pin).toBeUndefined();
    expect(ds.transaction).not.toHaveBeenCalled();
    expect(saleRepo.findOne).toHaveBeenCalledWith(expect.objectContaining({
      where: { idempotencyKey: 'same-key' },
    }));
  });

  it('records a paid sale, decreases stock and saves the payment', async () => {
    const { svc, manager, audit } = makeService();
    // 1 x 50 cents, VAT 5 cents, total 55; pay 100 cents cash, change 45 cents.
    const result = await svc.create({
      shiftId: 1,
      items: [{ productId: 1, name: 'Water', qty: 1 }],
      payments: [{ method: 'CASH', currency: 'USD', amount: 100 }],
    }, cashier);

    expect(result).toBeTruthy();
    const saleSave = manager.save.mock.calls.find(([data]: any) => data.receiptNo);
    expect(saleSave[0]).toMatchObject({ subtotal: 50, tax: 5, total: 55, changeUsd: 45, status: 'PAID' });
    const stockSave = manager.save.mock.calls.find(([data]: any) => data.stock !== undefined);
    expect(stockSave[0].stock).toBe(9);
    const movementSave = manager.save.mock.calls.find(([data]: any) => data.qtyChange !== undefined);
    expect(movementSave[0]).toMatchObject({ productId: 1, qtyChange: -1 });
    expect(audit.log).toHaveBeenCalledWith(7, 'SALE_CREATED', expect.any(String), null, expect.objectContaining({ total: 55 }));
  });

  it('merges duplicate productId lines instead of overwriting quantity', async () => {
    const { svc, manager } = makeService();
    await svc.create({
      shiftId: 1,
      items: [
        { productId: 1, name: 'Water', qty: 1 },
        { productId: 1, name: 'Water', qty: 2 },
      ],
      payments: [{ method: 'CASH', currency: 'USD', amount: 500 }],
    }, cashier);

    const saleSave = manager.save.mock.calls.find(([data]: any) => data.receiptNo);
    expect(saleSave[0]).toMatchObject({ subtotal: 150, tax: 15, total: 165 });
  });

  it('blocks using another cashier idempotency key', async () => {
    const existingSale = { id: 42, cashierId: 99, receiptNo: 'RP-20260101-0001' };
    const { svc } = makeService({ existingSale });
    await expect(svc.create({
      idempotencyKey: 'other-key',
      shiftId: 1,
      items: [{ productId: 1, qty: 1 }],
      payments: [{ method: 'CASH', currency: 'USD', amount: 500 }],
    }, cashier)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects sales on a closed shift', async () => {
    const { svc } = makeService({ shift: { id: 1, userId: 7, status: 'CLOSED' } });
    await expect(svc.create({
      shiftId: 1,
      items: [{ productId: 1, qty: 1 }],
      payments: [{ method: 'CASH', currency: 'USD', amount: 500 }],
    }, cashier)).rejects.toThrow('Shift is not open');
  });

  it('does not compute cash change for non-cash payments', async () => {
    const { svc, manager } = makeService();
    await svc.create({
      shiftId: 1,
      items: [{ productId: 1, qty: 1 }],
      payments: [{ method: 'CARD', currency: 'USD', amount: 100 }],
    }, cashier);

    const saleSave = manager.save.mock.calls.find(([data]: any) => data.receiptNo);
    expect(saleSave[0]).toMatchObject({ changeUsd: 0, changeKhr: 0 });
  });
});
