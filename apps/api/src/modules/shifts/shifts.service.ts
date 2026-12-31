import { BadRequestException, ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Shift, ShiftStatus } from './entities/shift.entity';
import { Sale, Payment, PaymentMethod, Currency } from '../sales/entities/sale.entity';
import { Refund } from '../refunds/entities/refund.entity';
import { PettyCashExpense } from '../accounting/entities/petty-cash-expense.entity';

@Injectable()
export class ShiftsService {
  constructor(
    @InjectRepository(Shift) private repo: Repository<Shift>,
    @InjectRepository(Sale) private sales: Repository<Sale>,
    @InjectRepository(Refund) private refunds: Repository<Refund>,
    @Optional() @InjectRepository(PettyCashExpense) private pettyCash?: Repository<PettyCashExpense>,
  ) {}

  findOpen(userId: number) { return this.repo.findOne({ where: { userId, status: ShiftStatus.OPEN } }); }
  findAll(user: any) {
    if (this.canSeeAll(user)) return this.repo.find({ order: { openedAt: 'DESC' }, relations: ['user'] });
    return this.repo.find({ where: { userId: user.id }, order: { openedAt: 'DESC' }, relations: ['user'] });
  }
  findOne(id: number, user?: any) {
    const where: any = user ? { id } : { id };
    return this.repo.findOne({ where, relations: ['user'] }).then((s) => {
      if (s && user) this.assertAccess(s, user);
      return s;
    });
  }

  private canSeeAll(user: any) { return user?.role === 'MANAGER' || user?.role === 'OWNER'; }
  private assertAccess(shift: Shift, user: any) {
    if (!this.canSeeAll(user) && shift.userId !== user?.id) throw new ForbiddenException('You can only access your own shift');
  }

  async open(userId: number, dto: any) {
    return this.repo.manager.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock($1)', [100000 + userId]);
      const existing = await manager.findOne(Shift, { where: { userId, status: ShiftStatus.OPEN } });
      if (existing) return existing;
      const s = manager.create(Shift, {
        userId,
        openingCashUsd: dto.openingCashUsd ?? 0,
        openingCashKhr: dto.openingCashKhr ?? 0,
        status: ShiftStatus.OPEN,
      });
      return manager.save(Shift, s);
    });
  }

  /** Expected cash in the drawer: opening cash + cash sale portions - refunds. */
  private async expectedCash(s: Shift) {
    const sales = await this.sales.find({ where: { shiftId: s.id }, relations: ['payments'] });
    const refunds = await this.refunds.find({ where: { sale: { shiftId: s.id } as any }, relations: ['sale'] });

    let expectedUsd = s.openingCashUsd;
    let expectedKhr = s.openingCashKhr;

    for (const sale of sales) {
      if (sale.status === 'VOIDED') continue;
      const rate = parseFloat(sale.exchangeRate as any) || 4100;
      const payments = sale.payments;
      const totalPaidUsd = payments.reduce((acc, p) => acc + this.toUsdCents(p.amount, p.currency, rate), 0);
      if (totalPaidUsd <= 0) continue;
      for (const p of payments) {
        if (p.method !== PaymentMethod.CASH) continue;
        const paidUsd = this.toUsdCents(p.amount, p.currency, rate);
        const portionUsd = Math.round(sale.total * (paidUsd / totalPaidUsd));
        if (p.currency === Currency.USD) {
          expectedUsd += portionUsd; // cents
        } else {
          // convert portion USD cents -> KHR whole
          expectedKhr += Math.round((portionUsd / 100) * rate);
        }
      }
    }

    // Refunds paid in cash take money out of the drawer, in the currency paid.
    for (const r of refunds) {
      if (r.method !== PaymentMethod.CASH) continue;
      if (r.currency === Currency.KHR) {
        const rate = parseFloat(r.sale?.exchangeRate as any) || 4100;
        expectedKhr -= Math.round((r.amount / 100) * rate);
      } else {
        expectedUsd -= r.amount;
      }
    }

    // Petty cash expenses paid out of this shift drawer
    if (this.pettyCash) {
      const expenses = await this.pettyCash.find({ where: { shiftId: s.id } });
      for (const e of expenses) {
        if (e.currency === 'KHR') expectedKhr -= e.amount;
        else expectedUsd -= e.amount;
      }
    }
    return { expectedUsd, expectedKhr };
  }

  async close(id: number, dto: any, user: any) {
    const s = await this.repo.findOne({ where: { id } });
    if (!s) throw new NotFoundException('Shift not found');
    this.assertAccess(s, user);
    if (s.status === ShiftStatus.CLOSED) throw new BadRequestException('Shift is already closed');
    const { expectedUsd, expectedKhr } = await this.expectedCash(s);

    s.closedAt = new Date();
    s.countedCashUsd = dto.countedCashUsd ?? 0;
    s.countedCashKhr = dto.countedCashKhr ?? 0;
    s.expectedCashUsd = expectedUsd;
    s.expectedCashKhr = expectedKhr;
    s.varianceUsd = (s.countedCashUsd ?? 0) - expectedUsd;
    s.varianceKhr = (s.countedCashKhr ?? 0) - expectedKhr;
    s.status = ShiftStatus.CLOSED;
    return this.repo.save(s);
  }

  private toUsdCents(amount: number, currency: Currency, rate: number): number {
    if (currency === Currency.USD) return amount; // cents
    // KHR whole -> USD cents
    return Math.round((amount / rate) * 100);
  }

  async xReport(id: number, user: any) {
    const s = await this.findOne(id, user);
    const sales = await this.sales.find({ where: { shiftId: id }, relations: ['payments', 'items'] });
    const totalsByMethod: any = { CASH: { USD: 0, KHR: 0 }, KHQR: 0, CARD: 0 };
    let totalSales = 0, count = 0;
    for (const sale of sales) {
      if (sale.status === 'VOIDED') continue;
      totalSales += sale.total;
      count++;
      for (const p of sale.payments) {
        if (p.method === PaymentMethod.CASH) {
          if (p.currency === Currency.USD) totalsByMethod.CASH.USD += p.amount;
          else totalsByMethod.CASH.KHR += p.amount;
        } else if (p.method === PaymentMethod.KHQR) {
          const rate = parseFloat(sale.exchangeRate as any) || 4100;
          totalsByMethod.KHQR += p.currency === Currency.USD ? p.amount : this.toUsdCents(p.amount, p.currency, rate);
        } else if (p.method === PaymentMethod.CARD) {
          const rate = parseFloat(sale.exchangeRate as any) || 4100;
          totalsByMethod.CARD += p.currency === Currency.USD ? p.amount : this.toUsdCents(p.amount, p.currency, rate);
        }
      }
    }
    const report: any = { shift: s, salesCount: count, totalSales, totalsByMethod };
    if (s) {
      const { expectedUsd, expectedKhr } = await this.expectedCash(s);
      report.expectedCashUsd = expectedUsd;
      report.expectedCashKhr = expectedKhr;
    }
    return report;
  }
}
