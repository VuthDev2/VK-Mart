import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Sale, SaleStatus } from '../sales/entities/sale.entity';
import { Product } from '../products/entities/product.entity';
import { Shift, ShiftStatus } from '../shifts/entities/shift.entity';

function dateKey(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Sale) private sales: Repository<Sale>,
    @InjectRepository(Product) private products: Repository<Product>,
    @InjectRepository(Shift) private shifts: Repository<Shift>,
  ) {}

  async summary(user: { id: number; role: string }) {
    const userId = user.id;
    const isCashier = user.role === 'CASHIER';
    const own = <T,>(qb: T): T => (isCashier ? (qb as any).andWhere('s.cashierId = :ownId', { ownId: userId }) : qb);
    const now = new Date();
    const start = new Date(now); start.setHours(0, 0, 0, 0);
    const end = new Date(now); end.setHours(23, 59, 59, 999);

    const todaySales = await own(this.sales.createQueryBuilder('s')
      .leftJoinAndSelect('s.items', 'i')
      .where('s.createdAt BETWEEN :start AND :end', { start, end })
      .andWhere('s.status != :voided', { voided: SaleStatus.VOIDED }))
      .getMany();

    const revenue = todaySales.reduce((sum, s) => sum + s.total, 0);
    const orders = todaySales.length;
    const avgOrder = orders ? Math.round(revenue / orders) : 0;
    const productsSold = todaySales.reduce((sum, s) => sum + (s.items ?? []).reduce((a, i) => a + i.qty, 0), 0);

    // Sales chart for the last 7 days.
    const from = new Date(start); from.setDate(from.getDate() - 6);
    const chartRaw = await own(this.sales.createQueryBuilder('s')
      .select(`to_char(s.createdAt, 'YYYY-MM-DD')`, 'date')
      .addSelect('COALESCE(SUM(s.total), 0)', 'revenue')
      .addSelect('COUNT(*)', 'orders')
      .where('s.createdAt >= :from', { from })
      .andWhere('s.status != :voided', { voided: SaleStatus.VOIDED })
      .groupBy(`to_char(s.createdAt, 'YYYY-MM-DD')`))
      .getRawMany();
    const chartMap = new Map(chartRaw.map((r) => [r.date, r]));
    const salesChart = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(from); d.setDate(from.getDate() + i);
      const key = dateKey(d);
      const row: any = chartMap.get(key);
      salesChart.push({ date: key, label: d.toLocaleDateString('en-US', { weekday: 'short' }), revenue: Number(row?.revenue ?? 0), orders: Number(row?.orders ?? 0) });
    }

    const recent = await this.sales.find({
      where: isCashier ? { cashierId: userId } : {},
      relations: ['cashier'], order: { createdAt: 'DESC' }, take: 6,
    });
    for (const r of recent) if (r.cashier) { delete (r.cashier as any).passwordHash; delete (r.cashier as any).pin; }

    const topRaw = await own(this.sales.createQueryBuilder('s')
      .innerJoin('s.items', 'i')
      .select('i.name', 'name')
      .addSelect('SUM(i.qty)', 'qty')
      .addSelect('SUM(i.qty * i.price)', 'revenue')
      .where('s.createdAt >= :from', { from })
      .andWhere('s.status != :voided', { voided: SaleStatus.VOIDED })
      .groupBy('i.name')
      .orderBy('SUM(i.qty)', 'DESC')
      .limit(5))
      .getRawMany();
    const topProducts = topRaw.map((r) => ({ name: r.name, qty: Number(r.qty), revenue: Number(r.revenue) }));

    const lowStock = isCashier ? [] : await this.products.createQueryBuilder('p')
      .where('p.active = true AND p.stock <= p.minStock')
      .orderBy('p.stock', 'ASC')
      .limit(6)
      .getMany();

    const shift = await this.shifts.findOne({ where: { userId, status: ShiftStatus.OPEN } });

    const mixRaw = await own(this.sales.createQueryBuilder('s')
      .innerJoin('s.payments', 'p')
      .select('p.method', 'method')
      .addSelect('SUM(p.amount)', 'amount')
      .where('s.createdAt >= :from', { from: start })
      .andWhere('s.createdAt <= :end', { end })
      .andWhere('s.status != :voided', { voided: SaleStatus.VOIDED })
      .groupBy('p.method'))
      .getRawMany();

    return {
      today: { revenue, orders, avgOrder, productsSold },
      salesChart,
      recent,
      topProducts,
      lowStock,
      shift,
      paymentMix: mixRaw.map((r) => ({ method: r.method, amount: Number(r.amount) })),
      lowStockCount: isCashier ? 0 : await this.products.createQueryBuilder('p').where('p.active = true AND p.stock <= p.minStock').getCount(),
    };
  }
}
