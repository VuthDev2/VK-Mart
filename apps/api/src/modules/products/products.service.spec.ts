import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ProductsService } from './products.service';

describe('ProductsService', () => {
  const makeSvc = (overrides: { repo?: any; unitRepo?: any } = {}) => {
    const repo = {
      findOne: vi.fn(),
      findBy: vi.fn(),
      update: vi.fn().mockResolvedValue({ affected: 1 }),
      ...overrides.repo,
    } as any;
    const categoryRepo = {} as any;
    const unitRepo = {
      findOne: vi.fn(),
      ...overrides.unitRepo,
    } as any;
    const audit = { log: vi.fn().mockResolvedValue(undefined) } as any;
    return { svc: new ProductsService(repo, categoryRepo, unitRepo, audit), repo, unitRepo, audit };
  };

  it('finds product by unit barcode when product barcode does not match', async () => {
    const unit = { id: 5, productId: 10, unitName: 'Case 24', barcode: 'CASE-24', qtyPerUnit: 24, price: 1200, active: true };
    const prod = { id: 10, name: 'Angkor Water', active: true, units: [unit] };
    const { svc } = makeSvc({
      repo: {
        findOne: vi.fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(prod),
      },
      unitRepo: {
        findOne: vi.fn().mockResolvedValueOnce(unit),
      },
    });

    const found: any = await svc.findByBarcode('CASE-24');
    expect(found?.id).toBe(10);
    expect(found?.matchedUnit?.unitName).toBe('Case 24');
  });

  it('rejects empty selection or out-of-range percentage in bulkAction', async () => {
    const { svc } = makeSvc();
    await expect(svc.bulkAction({ ids: [], action: 'ACTIVATE' })).rejects.toThrow(BadRequestException);
  });

  it('adjusts prices by percentage and logs audit entry in bulkAction', async () => {
    const { svc, repo, audit } = makeSvc({
      repo: {
        findBy: vi.fn().mockResolvedValue([
          { id: 1, price: 100 },
          { id: 2, price: 250 },
        ]),
        update: vi.fn().mockResolvedValue({ affected: 1 }),
      },
    });

    const res = await svc.bulkAction({ ids: [1, 2], action: 'ADJUST_PRICE_PCT', percent: 10 }, 7);
    expect(res).toEqual({ ok: true, updated: 2 });
    expect(repo.update).toHaveBeenCalledWith(1, { price: 110 });
    expect(repo.update).toHaveBeenCalledWith(2, { price: 275 });
    expect(audit.log).toHaveBeenCalledWith(7, 'PRODUCTS_BULK_UPDATED', 'products:2', null, expect.objectContaining({ action: 'ADJUST_PRICE_PCT', count: 2 }));
  });
});
