import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Sale, PaymentMethod, Currency } from '../sales/entities/sale.entity';
import { Shift } from '../shifts/entities/shift.entity';
import { User } from '../users/entities/user.entity';
import { PettyCashExpense } from '../accounting/entities/petty-cash-expense.entity';
import { PurchaseOrder } from '../purchase-orders/entities/purchase-order.entity';
import { Customer } from '../customers/entities/customer.entity';

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Sale) private sales: Repository<Sale>,
    @InjectRepository(Shift) private shifts: Repository<Shift>,
    @InjectRepository(User) private users: Repository<User>,
    @Optional() @InjectRepository(PettyCashExpense) private pettyCash?: Repository<PettyCashExpense>,
    @Optional() @InjectRepository(PurchaseOrder) private pos?: Repository<PurchaseOrder>,
    @Optional() @InjectRepository(Customer) private customers?: Repository<Customer>,
  ) {}

  private summarize(rows: Sale[]) {
    const totalsByMethod: any = { CASH: { USD: 0, KHR: 0 }, KHQR: 0, CARD: 0, CREDIT: 0 };
    let revenue = 0, tax = 0, discount = 0, itemsSold = 0, count = 0, cogs = 0;
    for (const sale of rows) {
      if (sale.status === 'VOIDED') continue;
      revenue += sale.total; tax += sale.tax; discount += sale.discount; count++;
      for (const i of sale.items ?? []) {
        itemsSold += i.qty;
        cogs += (i.costPrice ?? 0) * i.qty;
      }
      for (const p of sale.payments ?? []) {
        const rate = parseFloat(sale.exchangeRate as any) || 4100;
        if (p.method === PaymentMethod.CASH) {
          if (p.currency === Currency.USD) totalsByMethod.CASH.USD += p.amount;
          else totalsByMethod.CASH.KHR += p.amount;
        } else if (p.method === PaymentMethod.KHQR) {
          totalsByMethod.KHQR += p.currency === Currency.USD ? p.amount : Math.round((p.amount / rate) * 100);
        } else if (p.method === PaymentMethod.CARD) {
          totalsByMethod.CARD += p.currency === Currency.USD ? p.amount : Math.round((p.amount / rate) * 100);
        } else if (p.method === PaymentMethod.CREDIT) {
          totalsByMethod.CREDIT += p.currency === Currency.USD ? p.amount : Math.round((p.amount / rate) * 100);
        }
      }
    }
    const grossProfit = revenue - tax - cogs;
    const marginPct = revenue - tax > 0 ? Math.round((grossProfit / (revenue - tax)) * 1000) / 10 : 0;
    return { salesCount: count, revenue, totalSales: revenue, tax, discount, itemsSold, cogs, grossProfit, marginPct, totalsByMethod };
  }

  async x(shiftId: number) {
    const shift = await this.shifts.findOne({ where: { id: shiftId }, relations: ['user'] });
    if (shift?.user) { delete (shift.user as any).passwordHash; delete (shift.user as any).pin; }
    const rows = await this.sales.find({ where: { shiftId }, relations: ['payments', 'items'] });
    return { shift, ...this.summarize(rows), xReport: true };
  }

  private parseDateRange(from?: string, to?: string): { f: Date; t: Date } {
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const fStr = from && from.trim() ? from.trim() : todayStr;
    const tStr = to && to.trim() ? to.trim() : fStr;
    const f = new Date(`${fStr}T00:00:00`);
    const t = new Date(`${tStr}T23:59:59.999`);
    if (Number.isNaN(f.getTime()) || Number.isNaN(t.getTime())) {
      throw new BadRequestException('Invalid date format. Expected YYYY-MM-DD');
    }
    return { f, t };
  }

  async z(date?: string) {
    const { f: start, t: end } = this.parseDateRange(date, date);
    const rows = await this.sales.createQueryBuilder('s')
      .leftJoinAndSelect('s.payments', 'p')
      .leftJoinAndSelect('s.items', 'i')
      .where('s.createdAt BETWEEN :s AND :e', { s: start, e: end })
      .getMany();
    const closedShifts = await this.shifts.createQueryBuilder('sh')
      .where('sh.closedAt BETWEEN :s AND :e', { s: start, e: end })
      .getMany();
    return {
      date: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`,
      ...this.summarize(rows), closedShifts: closedShifts.length, zReport: true,
    };
  }

  async salesByDate(from?: string, to?: string) {
    const { f, t } = this.parseDateRange(from, to);
    return this.sales.createQueryBuilder('s')
      .leftJoinAndSelect('s.payments', 'p').leftJoinAndSelect('s.items', 'i')
      .where('s.createdAt BETWEEN :f AND :t', { f, t })
      .orderBy('s.createdAt', 'DESC')
      .getMany();
  }

  async salesByProduct(from?: string, to?: string) {
    const { f, t } = this.parseDateRange(from, to);
    const rows = await this.sales.createQueryBuilder('s')
      .leftJoin('s.items', 'i')
      .select('i.name', 'name')
      .addSelect('i.productId', 'productId')
      .addSelect('SUM(i.qty)', 'qty')
      .addSelect('SUM(i.price * i.qty)', 'revenue')
      .addSelect('SUM(i.costPrice * i.qty)', 'cogs')
      .where('s.createdAt BETWEEN :f AND :t', { f, t })
      .andWhere('s.status != :v', { v: 'VOIDED' })
      .groupBy('i.name, i.productId')
      .orderBy('SUM(i.qty)', 'DESC')
      .getRawMany();
    return rows.map((r) => {
      const revenue = Number(r.revenue);
      const cogs = Number(r.cogs ?? 0);
      const grossProfit = revenue - cogs;
      return { name: r.name, productId: Number(r.productId), qty: Number(r.qty), revenue, cogs, grossProfit };
    });
  }

  async profitAndLoss(from?: string, to?: string) {
    const { f, t } = this.parseDateRange(from, to);
    const rows = await this.sales.createQueryBuilder('s')
      .leftJoinAndSelect('s.payments', 'p')
      .leftJoinAndSelect('s.items', 'i')
      .where('s.createdAt BETWEEN :f AND :t', { f, t })
      .getMany();
    const summary = this.summarize(rows);

    let expensesUsdCents = 0;
    const expensesByCategory: Record<string, number> = {};
    if (this.pettyCash) {
      const expRows = await this.pettyCash.createQueryBuilder('e')
        .where('e.createdAt BETWEEN :f AND :t', { f, t })
        .getMany();
      for (const e of expRows) {
        expensesUsdCents += e.amountUsdCents;
        expensesByCategory[e.category] = (expensesByCategory[e.category] ?? 0) + e.amountUsdCents;
      }
    }

    let apOutstandingCents = 0;
    if (this.pos) {
      const openPos = await this.pos.find({ relations: ['items'] });
      for (const po of openPos) {
        if (po.status === 'CANCELLED') continue;
        const total = (po.items ?? []).reduce((s, i) => s + i.qtyOrdered * i.cost, 0);
        apOutstandingCents += Math.max(0, total - (po.paidAmount ?? 0));
      }
    }

    let arOutstandingCents = 0;
    if (this.customers) {
      const custs = await this.customers.find();
      arOutstandingCents = custs.reduce((s, c) => s + (c.creditBalance ?? 0), 0);
    }

    const netProfit = summary.grossProfit - expensesUsdCents;
    return {
      ...summary,
      expensesUsdCents,
      expensesByCategory,
      netProfit,
      apOutstandingCents,
      arOutstandingCents,
    };
  }

  async salesByCashier(from?: string, to?: string) {
    const { f, t } = this.parseDateRange(from, to);
    const rows = await this.sales.createQueryBuilder('s')
      .select('s.cashierId', 'cashierId')
      .addSelect('COUNT(s.id)', 'count')
      .addSelect('SUM(s.total)', 'revenue')
      .where('s.createdAt BETWEEN :f AND :t', { f, t })
      .andWhere('s.status != :v', { v: 'VOIDED' })
      .groupBy('s.cashierId')
      .getRawMany();
    const users = await this.users.find();
    const userMap = new Map(users.map((u) => [u.id, u.name]));
    return rows.map((r) => ({ cashierId: Number(r.cashierId), name: userMap.get(Number(r.cashierId)) ?? `User #${r.cashierId}`, count: Number(r.count), revenue: Number(r.revenue) }));
  }

  async dailySeries(from?: string, to?: string) {
    const { f, t } = this.parseDateRange(from, to);
    const rows = await this.sales.createQueryBuilder('s')
      .select(['s.createdAt', 's.total'])
      .where('s.createdAt BETWEEN :f AND :t', { f, t })
      .andWhere('s.status != :v', { v: 'VOIDED' })
      .orderBy('s.createdAt', 'ASC')
      .getMany();
    const map = new Map<string, { revenue: number; orders: number }>();
    for (const s of rows) {
      const d = s.createdAt;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const cur = map.get(key) ?? { revenue: 0, orders: 0 };
      cur.revenue += s.total;
      cur.orders += 1;
      map.set(key, cur);
    }
    return [...map.entries()].map(([date, v]) => ({ date, revenue: v.revenue, orders: v.orders }));
  }
}
