import { describe, expect, it, vi } from 'vitest';
import { StockService } from './stock.service';

function makeService(stock: number) {
  const product = { id: 1, name: 'Water', stock };
  const prodRepo = {
    findOne: vi.fn(async () => ({ ...product })),
    save: vi.fn(async (p: any) => p),
  };
  const smRepo = {
    create: vi.fn((data: any) => ({ ...data })),
    save: vi.fn(async (data: any) => ({ ...data, id: 10 })),
  };
  const audit = { log: vi.fn(async () => undefined) };
  const svc = new StockService(smRepo as any, prodRepo as any, audit as any);
  return { svc, prodRepo, smRepo, audit };
}

describe('StockService', () => {
  it('adjusts stock and records a movement', async () => {
    const { svc, prodRepo, smRepo, audit } = makeService(10);
    const movement = await svc.adjust({ productId: 1, qtyChange: 5, reason: 'Delivery' }, 3);

    expect(prodRepo.save).toHaveBeenCalledWith(expect.objectContaining({ stock: 15 }));
    expect(movement).toMatchObject({ productId: 1, qtyChange: 5, reason: 'Delivery', userId: 3 });
    expect(smRepo.save).toHaveBeenCalledTimes(1);
    expect(audit.log).toHaveBeenCalledWith(3, 'STOCK_ADJUSTED', 'product:1', { stock: 10 }, { stock: 15, reason: 'Delivery' });
  });

  it('rejects an adjustment that would make stock negative', async () => {
    const { svc, prodRepo } = makeService(3);
    await expect(svc.adjust({ productId: 1, qtyChange: -4, reason: 'Damage' }, 3))
      .rejects.toThrow('Stock cannot go below zero');
    expect(prodRepo.save).not.toHaveBeenCalled();
  });

  it('rejects a zero quantity change', async () => {
    const { svc } = makeService(3);
    await expect(svc.adjust({ productId: 1, qtyChange: 0, reason: 'Check' }, 3))
      .rejects.toThrow(/non-zero whole number/);
  });

  it('rejects an adjustment without a reason', async () => {
    const { svc } = makeService(3);
    await expect(svc.adjust({ productId: 1, qtyChange: 1, reason: '  ' }, 3))
      .rejects.toThrow(/reason is required/);
  });

  it('applies a stock count and records the difference', async () => {
    const { svc, prodRepo, smRepo } = makeService(10);
    const results = await svc.countApply([{ productId: 1, actual: 7 }], 3);

    expect(prodRepo.save).toHaveBeenCalledWith(expect.objectContaining({ stock: 7 }));
    expect(smRepo.save).toHaveBeenCalledWith(expect.objectContaining({ qtyChange: -3, reason: 'Stock count' }));
    expect(results[0]).toMatchObject({ productId: 1, diff: -3 });
  });
});
