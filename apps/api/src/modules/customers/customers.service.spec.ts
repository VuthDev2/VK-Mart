import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { CustomersService } from './customers.service';

describe('CustomersService', () => {
  it('settles customer credit balance without going below zero', async () => {
    const repo = {
      findOne: vi.fn().mockResolvedValue({ id: 1, name: 'Sokha', creditBalance: 500 }),
      save: vi.fn(async (c) => c),
    } as any;
    const svc = new CustomersService(repo, {} as any);

    const updated = await svc.settleCredit(1, 300);
    expect(updated.creditBalance).toBe(200);

    const cleared = await svc.settleCredit(1, 999);
    expect(cleared.creditBalance).toBe(0);
  });

  it('throws NotFoundException when settling credit for unknown customer', async () => {
    const repo = { findOne: vi.fn().mockResolvedValue(null) } as any;
    const svc = new CustomersService(repo, {} as any);
    await expect(svc.settleCredit(99, 100)).rejects.toThrow(NotFoundException);
  });
});
