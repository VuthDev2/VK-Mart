import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { HeldSalesService } from './held-sales.service';

describe('HeldSalesService', () => {
  const makeSvc = (heldOverrides: Record<string, any> = {}, prodRows: any[] = []) => {
    const heldRepo = {
      create: vi.fn((d) => ({ id: 1, ...d })),
      save: vi.fn(async (d) => d),
      findOne: vi.fn(),
      delete: vi.fn().mockResolvedValue({ affected: 1 }),
      ...heldOverrides,
    } as any;
    const prodRepo = {
      findBy: vi.fn().mockResolvedValue(prodRows),
    } as any;
    return new HeldSalesService(heldRepo, prodRepo);
  };

  it('rejects empty cart and cashier-applied discounts', async () => {
    const svc = makeSvc({}, [{ id: 1, name: 'Water', price: 100, active: true }]);
    await expect(svc.create({ items: [] } as any, { id: 1, role: 'CASHIER' })).rejects.toThrow(BadRequestException);
    await expect(
      svc.create({ items: [{ productId: 1, qty: 2 }], discount: 50 } as any, { id: 1, role: 'CASHIER' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('merges duplicate product lines and snapshots catalog price', async () => {
    const svc = makeSvc({}, [{ id: 1, name: 'Water', price: 150, active: true }]);
    const saved = await svc.create(
      { items: [{ productId: 1, qty: 2 }, { productId: 1, qty: 3 }], label: 'Table 2' } as any,
      { id: 4, role: 'MANAGER' },
    );
    expect(saved.items).toEqual([{ productId: 1, name: 'Water', price: 150, qty: 5 }]);
    expect(saved.label).toBe('Table 2');
  });

  it('prevents cashier from opening another cashier held sale', async () => {
    const svc = makeSvc({ findOne: vi.fn().mockResolvedValue({ id: 9, cashierId: 2 }) });
    await expect(svc.findOne(9, { id: 1, role: 'CASHIER' })).rejects.toThrow(ForbiddenException);
    await expect(svc.findOne(9, { id: 1, role: 'MANAGER' })).resolves.toEqual({ id: 9, cashierId: 2 });
  });

  it('throws NotFoundException when held sale does not exist', async () => {
    const svc = makeSvc({ findOne: vi.fn().mockResolvedValue(null) });
    await expect(svc.findOne(99, { id: 1, role: 'OWNER' })).rejects.toThrow(NotFoundException);
  });
});
