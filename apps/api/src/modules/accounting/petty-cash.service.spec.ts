import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PettyCashService } from './petty-cash.service';

describe('PettyCashService', () => {
  const makeSvc = (repoOverrides: Record<string, any> = {}) => {
    const repo = {
      create: vi.fn((d) => ({ id: 1, ...d })),
      save: vi.fn(async (d) => d),
      findOne: vi.fn(),
      delete: vi.fn().mockResolvedValue({ affected: 1 }),
      ...repoOverrides,
    } as any;
    const settings = { get: vi.fn().mockResolvedValue({ exchangeRate: '4100' }) } as any;
    const audit = { log: vi.fn().mockResolvedValue(undefined) } as any;
    return { svc: new PettyCashService(repo, settings, audit), repo, audit };
  };

  it('validates category, description, and positive amount', async () => {
    const { svc } = makeSvc();
    await expect(svc.create({ category: '', description: 'Ice', amount: 100 }, { id: 1, role: 'CASHIER' })).rejects.toThrow(BadRequestException);
    await expect(svc.create({ category: 'Supplies', description: '', amount: 100 }, { id: 1, role: 'CASHIER' })).rejects.toThrow(BadRequestException);
    await expect(svc.create({ category: 'Supplies', description: 'Ice', amount: 0 }, { id: 1, role: 'CASHIER' })).rejects.toThrow(BadRequestException);
  });

  it('converts KHR expense to USD cents using settings exchange rate', async () => {
    const { svc, audit } = makeSvc();
    const row = await svc.create(
      { category: 'Store supplies', description: 'Ice', currency: 'KHR', amount: 8200, shiftId: 5 },
      { id: 2, role: 'CASHIER' },
    );
    expect(row.amountUsdCents).toBe(200);
    expect(row.shiftId).toBe(5);
    expect(audit.log).toHaveBeenCalledWith(2, 'PETTY_CASH_CREATED', 'petty-cash:1', null, expect.objectContaining({ currency: 'KHR', amount: 8200 }));
  });

  it('prevents cashiers from deleting another user expense', async () => {
    const { svc } = makeSvc({ findOne: vi.fn().mockResolvedValue({ id: 7, userId: 99, amount: 100, currency: 'USD' }) });
    await expect(svc.remove(7, { id: 2, role: 'CASHIER' })).rejects.toThrow(ForbiddenException);
  });

  it('throws NotFoundException when deleting missing expense', async () => {
    const { svc } = makeSvc({ findOne: vi.fn().mockResolvedValue(null) });
    await expect(svc.remove(7, { id: 1, role: 'OWNER' })).rejects.toThrow(NotFoundException);
  });
});
