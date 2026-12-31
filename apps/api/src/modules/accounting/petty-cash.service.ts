import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PettyCashExpense } from './entities/petty-cash-expense.entity';
import { SettingsService } from '../settings/settings.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class PettyCashService {
  constructor(
    @InjectRepository(PettyCashExpense) private repo: Repository<PettyCashExpense>,
    private settings: SettingsService,
    private audit: AuditService,
  ) {}

  findAll(filters?: { shiftId?: number; from?: string; to?: string }) {
    const qb = this.repo.createQueryBuilder('e')
      .leftJoinAndSelect('e.user', 'u')
      .orderBy('e.createdAt', 'DESC');
    if (filters?.shiftId) qb.andWhere('e.shiftId = :sh', { sh: Number(filters.shiftId) });
    if (filters?.from) qb.andWhere('e.createdAt >= :f', { f: new Date(`${filters.from}T00:00:00`) });
    if (filters?.to) qb.andWhere('e.createdAt <= :t', { t: new Date(`${filters.to}T23:59:59.999`) });
    return qb.getMany().then((rows) => {
      for (const r of rows) {
        if (r.user) { delete (r.user as any).passwordHash; delete (r.user as any).pin; }
      }
      return rows;
    });
  }

  async create(dto: any, user: { id: number; role: string }) {
    const category = String(dto.category ?? '').trim();
    const description = String(dto.description ?? '').trim();
    const currency = String(dto.currency ?? 'USD').toUpperCase() === 'KHR' ? 'KHR' : 'USD';
    const amount = Math.round(Number(dto.amount ?? 0));
    if (!category) throw new BadRequestException('Category is required');
    if (!description) throw new BadRequestException('Description is required');
    if (!Number.isFinite(amount) || amount <= 0) throw new BadRequestException('Amount must be greater than zero');

    const setting = await this.settings.get();
    const rate = parseFloat(setting.exchangeRate as any) || 4100;
    const amountUsdCents = currency === 'USD' ? amount : Math.round((amount / rate) * 100);

    const row = await this.repo.save(this.repo.create({
      shiftId: dto.shiftId ? Number(dto.shiftId) : null,
      userId: user.id,
      category: category.slice(0, 60),
      description: description.slice(0, 300),
      currency,
      amount,
      amountUsdCents,
    }));

    await this.audit.log(user.id, 'PETTY_CASH_CREATED', `petty-cash:${row.id}`, null, {
      category, currency, amount, shiftId: row.shiftId,
    });
    return row;
  }

  async remove(id: number, user: { id: number; role: string }) {
    const row = await this.repo.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Expense not found');
    if (!['MANAGER', 'OWNER'].includes(user.role) && row.userId !== user.id) {
      throw new ForbiddenException('You cannot delete another user expense');
    }
    await this.repo.delete(id);
    await this.audit.log(user.id, 'PETTY_CASH_DELETED', `petty-cash:${id}`, { amount: row.amount, currency: row.currency }, null);
    return { ok: true };
  }
}
