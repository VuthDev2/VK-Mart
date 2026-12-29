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

    // Sales chart for the last 7 days (bucketed in server local time to match start/end bounds).
    const from = new Date(start); from.setDate(from.getDate() - 6);
    const chartRows = await own(this.sales.createQueryBuilder('s')
      .select(['s.createdAt', 's.total'])
      .where('s.createdAt >= :from', { from })
      .andWhere('s.status != :voided', { voided: SaleStatus.VOIDED }))
      .getMany();
    const chartMap = new Map<string, { revenue: number; orders: number }>();
    for (const s of chartRows) {
      const key = dateKey(s.createdAt);
      const cur = chartMap.get(key) ?? { revenue: 0, orders: 0 };
      cur.revenue += s.total;
      cur.orders += 1;
      chartMap.set(key, cur);
    }
    const salesChart = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(from); d.setDate(from.getDate() + i);
      const key = dateKey(d);
      const row = chartMap.get(key);
      salesChart.push({ date: key, label: d.toLocaleDateString('en-US', { weekday: 'short' }), revenue: row?.revenue ?? 0, orders: row?.orders ?? 0 });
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
      .addSelect(`SUM(CASE WHEN p.currency = 'USD' THEN p.amount ELSE ROUND((p.amount::numeric / NULLIF("s"."exchange_rate"::numeric, 0)) * 100) END)`, 'amount')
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
