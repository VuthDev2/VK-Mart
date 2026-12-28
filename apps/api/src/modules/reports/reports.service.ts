import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Sale, PaymentMethod, Currency } from '../sales/entities/sale.entity';
import { Shift } from '../shifts/entities/shift.entity';
import { User } from '../users/entities/user.entity';

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Sale) private sales: Repository<Sale>,
    @InjectRepository(Shift) private shifts: Repository<Shift>,
    @InjectRepository(User) private users: Repository<User>,
  ) {}

  private summarize(rows: Sale[]) {
    const totalsByMethod: any = { CASH: { USD: 0, KHR: 0 }, KHQR: 0, CARD: 0 };
    let revenue = 0, tax = 0, discount = 0, itemsSold = 0, count = 0;
    for (const sale of rows) {
      if (sale.status === 'VOIDED') continue;
      revenue += sale.total; tax += sale.tax; discount += sale.discount; count++;
      itemsSold += (sale.items ?? []).reduce((a, i) => a + i.qty, 0);
      for (const p of sale.payments ?? []) {
        if (p.method === PaymentMethod.CASH) {
          if (p.currency === Currency.USD) totalsByMethod.CASH.USD += p.amount;
          else totalsByMethod.CASH.KHR += p.amount;
        } else if (p.method === PaymentMethod.KHQR) totalsByMethod.KHQR += sale.total;
        else if (p.method === PaymentMethod.CARD) totalsByMethod.CARD += sale.total;
      }
    }
    return { salesCount: count, revenue, totalSales: revenue, tax, discount, itemsSold, totalsByMethod };
  }

  async x(shiftId: number) {
    const shift = await this.shifts.findOne({ where: { id: shiftId }, relations: ['user'] });
    if (shift?.user) { delete (shift.user as any).passwordHash; delete (shift.user as any).pin; }
    const rows = await this.sales.find({ where: { shiftId }, relations: ['payments', 'items'] });
    return { shift, ...this.summarize(rows), xReport: true };
  }

  async z(date?: string) {
    const day = date ? new Date(`${date}T00:00:00`) : new Date();
    const start = new Date(day); start.setHours(0, 0, 0, 0);
    const end = new Date(day); end.setHours(23, 59, 59, 999);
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

  async salesByDate(from: string, to: string) {
    const f = new Date(`${from}T00:00:00`);
    const t = new Date(`${to}T23:59:59.999`);
    return this.sales.createQueryBuilder('s')
      .leftJoinAndSelect('s.payments', 'p').leftJoinAndSelect('s.items', 'i')
      .where('s.createdAt BETWEEN :f AND :t', { f, t })
      .orderBy('s.createdAt', 'DESC')
      .getMany();
  }

  async salesByProduct(from: string, to: string) {
    const f = new Date(`${from}T00:00:00`);
    const t = new Date(`${to}T23:59:59.999`);
    const rows = await this.sales.createQueryBuilder('s')
      .leftJoin('s.items', 'i')
      .select('i.name', 'name')
      .addSelect('i.productId', 'productId')
      .addSelect('SUM(i.qty)', 'qty')
      .addSelect('SUM(i.price * i.qty)', 'revenue')
      .where('s.createdAt BETWEEN :f AND :t', { f, t })
      .andWhere('s.status != :v', { v: 'VOIDED' })
      .groupBy('i.name, i.productId')
      .orderBy('SUM(i.qty)', 'DESC')
      .getRawMany();
    return rows.map((r) => ({ name: r.name, productId: Number(r.productId), qty: Number(r.qty), revenue: Number(r.revenue) }));
  }

  async salesByCashier(from: string, to: string) {
    const f = new Date(`${from}T00:00:00`);
    const t = new Date(`${to}T23:59:59.999`);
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

  async dailySeries(from: string, to: string) {
    const f = new Date(`${from}T00:00:00`);
    const t = new Date(`${to}T23:59:59.999`);
    const rows = await this.sales.createQueryBuilder('s')
      .select(`to_char(s.createdAt, 'YYYY-MM-DD')`, 'date')
      .addSelect('SUM(s.total)', 'revenue')
      .addSelect('COUNT(*)', 'orders')
      .where('s.createdAt BETWEEN :f AND :t', { f, t })
      .andWhere('s.status != :v', { v: 'VOIDED' })
      .groupBy(`to_char(s.createdAt, 'YYYY-MM-DD')`)
      .orderBy('date', 'ASC')
      .getRawMany();
    return rows.map((r) => ({ date: r.date, revenue: Number(r.revenue), orders: Number(r.orders) }));
  }
}
