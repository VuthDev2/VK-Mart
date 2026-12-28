import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Sale, SaleItem, Payment, SaleStatus } from './entities/sale.entity';
import { Product } from '../products/entities/product.entity';
import { StockMovement } from '../stock/entities/stock-movement.entity';
import { SettingsService } from '../settings/settings.service';
import { PricingService } from './pricing.service';
import { AuditService } from '../audit/audit.service';

const PAYMENT_METHODS = ['CASH', 'KHQR', 'CARD'];
const CURRENCIES = ['USD', 'KHR'];

@Injectable()
export class SalesService {
  constructor(
    @InjectRepository(Sale) private saleRepo: Repository<Sale>,
    @InjectRepository(SaleItem) private itemRepo: Repository<SaleItem>,
    @InjectRepository(Payment) private payRepo: Repository<Payment>,
    @InjectRepository(Product) private prodRepo: Repository<Product>,
    @InjectRepository(StockMovement) private smRepo: Repository<StockMovement>,
    private settings: SettingsService,
    private pricing: PricingService,
    private audit: AuditService,
    private ds: DataSource,
  ) {}

  async findAll(filters: any, user?: { id: number; role: string }) {
    if (user?.role === 'CASHIER') filters = { ...filters, cashierId: user.id };
    const qb = this.saleRepo.createQueryBuilder('s')
      .leftJoinAndSelect('s.items', 'i')
      .leftJoinAndSelect('s.payments', 'p')
      .leftJoinAndSelect('s.cashier', 'c')
      .orderBy('s.createdAt', 'DESC');
    if (filters?.shiftId) qb.andWhere('s.shiftId = :sh', { sh: filters.shiftId });
    if (filters?.from) qb.andWhere('s.createdAt >= :f', { f: new Date(filters.from) });
    if (filters?.to) {
      const to = new Date(filters.to);
      if (filters.to.length <= 10) to.setHours(23, 59, 59, 999);
      qb.andWhere('s.createdAt <= :t', { t: to });
    }
    if (filters?.cashierId) qb.andWhere('s.cashierId = :c', { c: filters.cashierId });
    const receipt = filters?.receipt ?? filters?.receiptNo;
    if (receipt) qb.andWhere('s.receiptNo ILIKE :r', { r: `%${receipt}%` });
    const rows = await qb.getMany();
    for (const r of rows) this.stripUser(r);
    return rows;
  }

  async findOne(id: number, user?: { id: number; role: string }) {
    const s = await this.saleRepo.findOne({ where: { id }, relations: ['items', 'payments', 'cashier'] });
    if (s && user?.role === 'CASHIER' && s.cashierId !== user.id) throw new ForbiddenException('You can only view your own sales');
    if (s) this.stripUser(s);
    return s;
  }

  async findByReceipt(receiptNo: string) {
    const s = await this.saleRepo.findOne({ where: { receiptNo }, relations: ['items', 'payments', 'cashier'] });
    if (s) this.stripUser(s);
    return s;
  }

  async create(dto: any, user: { id: number; role: string }) {
    // Idempotency: a retried request returns the original sale.
    if (dto.idempotencyKey) {
      const existing = await this.saleRepo.findOne({ where: { idempotencyKey: dto.idempotencyKey }, relations: ['items', 'payments', 'cashier'] });
      if (existing) { this.stripUser(existing); return existing; }
    }

    if (!Array.isArray(dto.items) || dto.items.length === 0) throw new BadRequestException('Cart is empty');
    if (!dto.shiftId) throw new BadRequestException('An open shift is required');

    const setting = await this.settings.get();
    const exchangeRate = parseFloat(setting.exchangeRate as any);
    const vatRateBps = Math.round(parseFloat(setting.taxRate as any) * 10000);

    // Prices come from the database, never from the client.
    const productIds = dto.items.filter((i: any) => i.productId).map((i: any) => Number(i.productId));
    const products = productIds.length ? await this.prodRepo.findBy(productIds.map((id: number) => ({ id }))) : [];
    const productMap = new Map(products.map((p) => [p.id, p]));
    const merged = new Map<number, { product: Product; qty: number }>();
    for (const it of dto.items) {
      const qty = Number(it.qty);
      if (!Number.isInteger(qty) || qty <= 0) throw new BadRequestException(`Invalid quantity for ${it.name ?? 'item'}`);
      const prod = it.productId ? productMap.get(Number(it.productId)) : null;
      if (!prod || !prod.active) throw new BadRequestException(`Product is not available: ${it.name ?? it.productId}`);
      merged.set(prod.id, { product: prod, qty: Math.min(9999, qty) });
    }
    if (merged.size === 0) throw new BadRequestException('Cart is empty');

    for (const { product, qty } of merged.values()) {
      if (product.stock < qty) throw new BadRequestException(`Not enough stock for ${product.name} (${product.stock} left)`);
    }

    const lineItems = [...merged.values()].map(({ product, qty }) => ({ product, qty, price: product.price }));
    const subtotal = lineItems.reduce((sum, l) => sum + l.price * l.qty, 0);

    const requestedDiscount = Math.max(0, Math.round(Number(dto.discount ?? 0)));
    if (requestedDiscount > 0 && !['MANAGER', 'OWNER'].includes(user.role)) {
      throw new ForbiddenException('Only a manager or owner can apply a discount');
    }
    if (requestedDiscount > subtotal) throw new BadRequestException('Discount cannot exceed the subtotal');

    const totals = this.pricing.computeTotals({
      subtotalUsdCents: subtotal,
      discountUsdCents: requestedDiscount,
      vatRateBps,
      exchangeRateKhrPerUsd: exchangeRate,
    });

    // Payments: validate that the tender covers the total.
    if (!Array.isArray(dto.payments) || dto.payments.length === 0) throw new BadRequestException('A payment is required');
    let paidUsdCents = 0;
    const payments: { method: string; currency: string; amount: number }[] = [];
    for (const p of dto.payments) {
      const method = String(p.method ?? '').toUpperCase();
      const currency = String(p.currency ?? 'USD').toUpperCase();
      const amount = Math.round(Number(p.amount ?? 0));
      if (!PAYMENT_METHODS.includes(method)) throw new BadRequestException('Unknown payment method');
      if (!CURRENCIES.includes(currency)) throw new BadRequestException('Unknown currency');
      if (!Number.isFinite(amount) || amount <= 0) continue;
      payments.push({ method, currency, amount });
      paidUsdCents += this.pricing.toUsdCents(amount, currency, exchangeRate);
    }
    if (payments.length === 0) throw new BadRequestException('Payment amount is required');
    if (paidUsdCents < totals.totalUsdCents) throw new BadRequestException('Payment is less than the total');

    const changeUsd = paidUsdCents - totals.totalUsdCents;
    const changeKhr = this.pricing.changeKhr(changeUsd, exchangeRate);
    const receiptNo = await this.genReceiptNo();

    const savedSale = await this.ds.transaction(async (manager) => {
      const sale = manager.create(Sale, {
        receiptNo,
        shiftId: dto.shiftId,
        customerId: dto.customerId ?? null,
        cashierId: user.id,
        subtotal: totals.subtotalUsdCents,
        discount: totals.discountUsdCents,
        tax: totals.taxUsdCents,
        total: totals.totalUsdCents,
        totalKhr: totals.totalKhr,
        vatRateBps,
        changeUsd,
        changeKhr,
        exchangeRate: exchangeRate.toString(),
        status: SaleStatus.PAID,
        idempotencyKey: dto.idempotencyKey ?? null,
      });
      const s = await manager.save(sale);

      for (const l of lineItems) {
        await manager.save(manager.create(SaleItem, {
          saleId: s.id, productId: l.product.id, name: l.product.name, price: l.price, qty: l.qty,
        }));
        const prod = await manager.findOne(Product, { where: { id: l.product.id }, lock: { mode: 'pessimistic_write' } });
        if (!prod || prod.stock < l.qty) throw new BadRequestException(`Not enough stock for ${l.product.name}`);
        prod.stock -= l.qty;
        await manager.save(prod);
        await manager.save(manager.create(StockMovement, {
          productId: l.product.id, qtyChange: -l.qty, reason: `Sale ${receiptNo}`, userId: user.id,
        }));
      }

      for (const p of payments) {
        await manager.save(manager.create(Payment, {
          saleId: s.id, method: p.method as any, currency: p.currency as any, amount: p.amount,
        }));
      }
      return s;
    });

    await this.audit.log(user.id, 'SALE_CREATED', `sale:${savedSale.id}`, null, { receiptNo, total: totals.totalUsdCents });

    const full = await this.findOne(savedSale.id);
    return full;
  }

  async voidSale(id: number, user: { id: number; role: string }, reason: string) {
    const sale = await this.findOne(id);
    if (!sale) throw new BadRequestException('Sale not found');
    if (sale.status === SaleStatus.VOIDED) throw new BadRequestException('Sale is already voided');
    if (!reason) throw new BadRequestException('A void reason is required');
    return this.ds.transaction(async (manager) => {
      const oldStatus = sale.status;
      sale.status = SaleStatus.VOIDED;
      await manager.save(sale);
      for (const it of sale.items) {
        if (it.productId) {
          const prod = await manager.findOne(Product, { where: { id: it.productId } });
          if (prod) {
            const restore = it.qty - it.refundedQty;
            if (restore > 0) {
              prod.stock += restore;
              await manager.save(prod);
              await manager.save(manager.create(StockMovement, {
                productId: it.productId, qtyChange: restore, reason: `Void ${sale.receiptNo}`, userId: user.id,
              }));
            }
          }
        }
      }
      await this.audit.log(user.id, 'SALE_VOIDED', `sale:${sale.id}`, { status: oldStatus }, { status: SaleStatus.VOIDED, reason });
      return this.findOne(id);
    });
  }

  private stripUser(s: Sale) {
    if (s.cashier) { delete (s.cashier as any).passwordHash; delete (s.cashier as any).pin; }
  }

  private async genReceiptNo(): Promise<string> {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    const prefix = `RP-${y}${m}${d}-`;
    const count = await this.saleRepo.createQueryBuilder('s').where('s.receiptNo LIKE :p', { p: `${prefix}%` }).getCount();
    return `${prefix}${String(count + 1).padStart(4, '0')}`;
  }
}
