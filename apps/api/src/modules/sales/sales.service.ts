import { BadRequestException, ForbiddenException, Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository, DataSource } from 'typeorm';
import { Sale, SaleItem, Payment, SaleStatus } from './entities/sale.entity';
import { Product } from '../products/entities/product.entity';
import { ProductUnit } from '../products/entities/product-unit.entity';
import { Customer } from '../customers/entities/customer.entity';
import { User, Role } from '../users/entities/user.entity';
import { StockMovement } from '../stock/entities/stock-movement.entity';
import { Shift, ShiftStatus } from '../shifts/entities/shift.entity';
import { SettingsService } from '../settings/settings.service';
import { PricingService } from './pricing.service';
import { AuditService } from '../audit/audit.service';
import { CouponsService } from '../coupons/coupons.service';
import { Coupon } from '../coupons/entities/coupon.entity';
import { PromotionsService } from '../promotions/promotions.service';

const PAYMENT_METHODS = ['CASH', 'KHQR', 'CARD', 'CREDIT'];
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
    private coupons: CouponsService,
    private ds: DataSource,
    @Optional() @InjectRepository(ProductUnit) private unitRepo?: Repository<ProductUnit>,
    @Optional() @InjectRepository(Customer) private customerRepo?: Repository<Customer>,
    @Optional() @InjectRepository(User) private userRepo?: Repository<User>,
    @Optional() private promotions?: PromotionsService,
  ) {}

  private filterQuery(filters: any, user?: { id: number; role: string }) {
    if (user?.role === 'CASHIER') filters = { ...filters, cashierId: user.id };
    const qb = this.saleRepo.createQueryBuilder('s')
      .leftJoinAndSelect('s.items', 'i')
      .leftJoinAndSelect('s.payments', 'p')
      .leftJoinAndSelect('s.cashier', 'c')
      .orderBy('s.createdAt', 'DESC');
    if (filters?.shiftId) qb.andWhere('s.shiftId = :sh', { sh: filters.shiftId });
    if (filters?.from) {
      const f = new Date(filters.from);
      if (Number.isNaN(f.getTime())) throw new BadRequestException('Invalid "from" date');
      qb.andWhere('s.createdAt >= :f', { f });
    }
    if (filters?.to) {
      const to = new Date(filters.to);
      if (Number.isNaN(to.getTime())) throw new BadRequestException('Invalid "to" date');
      if (String(filters.to).length <= 10) to.setHours(23, 59, 59, 999);
      qb.andWhere('s.createdAt <= :t', { t: to });
    }
    if (filters?.cashierId) qb.andWhere('s.cashierId = :c', { c: filters.cashierId });
    const receipt = filters?.receipt ?? filters?.receiptNo;
    if (receipt) qb.andWhere('s.receiptNo ILIKE :r', { r: `%${receipt}%` });
    return qb;
  }

  async findAll(filters: any, user?: { id: number; role: string }) {
    const rows = await this.filterQuery(filters, user).getMany();
    for (const r of rows) this.stripUser(r);
    return rows;
  }

  /** One page of sales plus the total count for pagination controls. */
  async findPage(filters: any, user?: { id: number; role: string }) {
    const page = Math.max(1, parseInt(String(filters?.page ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(filters?.limit ?? '25'), 10) || 25));
    const qb = this.filterQuery(filters, user);
    const total = await qb.getCount();
    const rows = await qb.skip((page - 1) * limit).take(limit).getMany();
    for (const r of rows) this.stripUser(r);
    return { items: rows, total, page, limit };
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
    // Idempotency: a retried request returns the original sale for the same cashier.
    if (dto.idempotencyKey) {
      const existing = await this.saleRepo.findOne({ where: { idempotencyKey: dto.idempotencyKey }, relations: ['items', 'payments', 'cashier'] });
      if (existing) {
        const ownerId = existing.cashierId ?? existing.cashier?.id;
        if (ownerId !== undefined && ownerId !== user.id) {
          throw new ForbiddenException('Idempotency key belongs to another user');
        }
        this.stripUser(existing);
        return existing;
      }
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

    const unitIds = dto.items.filter((i: any) => i.unitId).map((i: any) => Number(i.unitId));
    const units = unitIds.length && this.unitRepo ? await this.unitRepo.findBy(unitIds.map((id: number) => ({ id }))) : [];
    const unitMap = new Map(units.map((u) => [u.id, u]));

    const lineItems: { product: Product; unit: ProductUnit | null; qty: number; baseQty: number; price: number; costPrice: number; displayName: string }[] = [];
    const stockNeededByProduct = new Map<number, { product: Product; baseQty: number }>();

    for (const it of dto.items) {
      const qty = Number(it.qty);
      if (!Number.isInteger(qty) || qty <= 0) throw new BadRequestException(`Invalid quantity for ${it.name ?? 'item'}`);
      const prod = it.productId ? productMap.get(Number(it.productId)) : null;
      if (!prod || !prod.active) throw new BadRequestException(`Product is not available: ${it.name ?? it.productId}`);
      const unit = it.unitId ? unitMap.get(Number(it.unitId)) ?? null : null;
      if (unit && unit.productId !== prod.id) throw new BadRequestException('Unit does not belong to product');

      const unitQty = unit ? unit.qtyPerUnit : 1;
      const baseQty = qty * unitQty;
      const unitPrice = unit ? unit.price : prod.price;
      const costPrice = (prod.cost ?? 0) * unitQty;
      const displayName = unit ? `${prod.name} (${unit.unitName})` : prod.name;

      lineItems.push({ product: prod, unit, qty, baseQty, price: unitPrice, costPrice, displayName });
      const prev = stockNeededByProduct.get(prod.id);
      stockNeededByProduct.set(prod.id, { product: prod, baseQty: (prev?.baseQty ?? 0) + baseQty });
    }
    if (lineItems.length === 0) throw new BadRequestException('Cart is empty');

    for (const { product, baseQty } of stockNeededByProduct.values()) {
      if (product.stock < baseQty) throw new BadRequestException(`Not enough stock for ${product.name} (${product.stock} left)`);
    }

    const subtotal = lineItems.reduce((sum, l) => sum + l.price * l.qty, 0);

    // Manager override PIN check for cashier manual discounts.
    let managerOverrideBy: number | null = null;
    const requestedDiscount = Math.max(0, Math.round(Number(dto.discount ?? 0)));
    if (requestedDiscount > 0 && !['MANAGER', 'OWNER'].includes(user.role)) {
      if (dto.managerPin && this.userRepo) {
        const mgr = await this.userRepo.findOne({ where: { pin: String(dto.managerPin) } });
        if (!mgr || !mgr.active || ![Role.MANAGER, Role.OWNER].includes(mgr.role)) {
          throw new ForbiddenException('Invalid manager override PIN');
        }
        managerOverrideBy = mgr.id;
      } else {
        throw new ForbiddenException('Only a manager or owner can apply a discount');
      }
    }
    if (requestedDiscount > subtotal) throw new BadRequestException('Discount cannot exceed the subtotal');

    // Automatic promotions
    let promoDiscount = 0;
    if (this.promotions) {
      const activePromos = await this.promotions.findActive();
      const promoRes = this.promotions.computeCartDiscount(
        lineItems.map((l) => ({ productId: l.product.id, categoryId: l.product.categoryId, qty: l.qty, unitPrice: l.price })),
        activePromos,
      );
      promoDiscount = Math.min(promoRes.totalDiscount, Math.max(0, subtotal - requestedDiscount));
    }

    // Loyalty points redemption (100 pts = $1.00 = 100 cents -> 1 pt = 1 cent)
    let loyaltyRedeemed = Math.max(0, Math.round(Number(dto.loyaltyPointsRedeemed ?? 0)));
    let loyaltyDiscount = 0;
    if (loyaltyRedeemed > 0) {
      if (!dto.customerId || !this.customerRepo) throw new BadRequestException('Select a customer to redeem loyalty points');
      const cust = await this.customerRepo.findOne({ where: { id: Number(dto.customerId) } });
      if (!cust) throw new BadRequestException('Customer not found');
      if ((cust.loyaltyPoints ?? 0) < loyaltyRedeemed) throw new BadRequestException('Not enough loyalty points');
      loyaltyDiscount = Math.min(loyaltyRedeemed, Math.max(0, subtotal - requestedDiscount - promoDiscount));
      loyaltyRedeemed = loyaltyDiscount;
    }

    // A coupon adds to the manual + promo discount. Cashiers may use coupons.
    let coupon: Coupon | null = null;
    let couponDiscount = 0;
    if (dto.couponCode) {
      coupon = await this.coupons.findUsable(dto.couponCode);
      couponDiscount = Math.min(this.coupons.computeDiscount(coupon, subtotal), Math.max(0, subtotal - requestedDiscount - promoDiscount - loyaltyDiscount));
    }
    const totalDiscount = Math.min(subtotal, requestedDiscount + promoDiscount + loyaltyDiscount + couponDiscount);

    const totals = this.pricing.computeTotals({
      subtotalUsdCents: subtotal,
      discountUsdCents: totalDiscount,
      vatRateBps,
      exchangeRateKhrPerUsd: exchangeRate,
    });

    // Payments: validate that the tender covers the total.
    const rawPayments = Array.isArray(dto.payments) ? dto.payments : [];
    if (totals.totalUsdCents > 0 && rawPayments.length === 0) throw new BadRequestException('A payment is required');
    let paidUsdCents = 0;
    const payments: { method: string; currency: string; amount: number }[] = [];
    for (const p of rawPayments) {
      const method = String(p.method ?? '').toUpperCase();
      const currency = String(p.currency ?? 'USD').toUpperCase();
      const amount = Math.round(Number(p.amount ?? 0));
      if (!PAYMENT_METHODS.includes(method)) throw new BadRequestException('Unknown payment method');
      if (!CURRENCIES.includes(currency)) throw new BadRequestException('Unknown currency');
      if (!Number.isFinite(amount) || amount <= 0) continue;
      payments.push({ method, currency, amount });
      paidUsdCents += this.pricing.toUsdCents(amount, currency, exchangeRate);
    }
    if (totals.totalUsdCents > 0 && payments.length === 0) throw new BadRequestException('Payment amount is required');
    if (paidUsdCents < totals.totalUsdCents) throw new BadRequestException('Payment is less than the total');

    const hasCash = payments.some((p) => p.method === 'CASH');
    const changeUsd = hasCash ? Math.max(0, paidUsdCents - totals.totalUsdCents) : 0;
    const changeKhr = changeUsd > 0 ? this.pricing.changeKhr(changeUsd, exchangeRate) : 0;

    let receiptNo = '';
    const savedSale = await this.ds.transaction(async (manager) => {
      if (dto.idempotencyKey) {
        const dup = await manager.findOne(Sale, { where: { idempotencyKey: dto.idempotencyKey } });
        if (dup) {
          if (dup.cashierId !== user.id) throw new ForbiddenException('Idempotency key belongs to another user');
          return dup;
        }
      }

      const shift = await manager.findOne(Shift, { where: { id: dto.shiftId } });
      if (!shift || shift.status !== ShiftStatus.OPEN) {
        throw new BadRequestException('Shift is not open');
      }
      if (shift.userId !== user.id && !['MANAGER', 'OWNER'].includes(user.role)) {
        throw new ForbiddenException('You can only record sales on your own shift');
      }

      receiptNo = await this.genReceiptNo(manager);
      const loyaltyEarned = dto.customerId ? Math.floor(totals.totalUsdCents / 100) : 0;
      const sale = manager.create(Sale, {
        receiptNo,
        shiftId: dto.shiftId,
        customerId: dto.customerId ?? null,
        cashierId: user.id,
        subtotal: totals.subtotalUsdCents,
        discount: totals.discountUsdCents,
        couponId: coupon?.id ?? null,
        couponCode: coupon?.code ?? null,
        couponDiscount,
        tax: totals.taxUsdCents,
        total: totals.totalUsdCents,
        totalKhr: totals.totalKhr,
        vatRateBps,
        changeUsd,
        changeKhr,
        exchangeRate: exchangeRate.toString(),
        status: SaleStatus.PAID,
        idempotencyKey: dto.idempotencyKey ?? null,
        managerOverrideBy,
        overrideReason: dto.overrideReason ? String(dto.overrideReason).slice(0, 200) : null,
        loyaltyPointsEarned: loyaltyEarned,
        loyaltyPointsRedeemed: loyaltyRedeemed,
      });
      const s = await manager.save(sale);

      for (const l of lineItems) {
        await manager.save(manager.create(SaleItem, {
          saleId: s.id,
          productId: l.product.id,
          name: l.displayName,
          price: l.price,
          costPrice: l.costPrice,
          unitName: l.unit?.unitName ?? null,
          unitQty: l.unit?.qtyPerUnit ?? 1,
          qty: l.qty,
        }));
        const prod = await manager.findOne(Product, { where: { id: l.product.id }, lock: { mode: 'pessimistic_write' } });
        if (!prod || prod.stock < l.baseQty) throw new BadRequestException(`Not enough stock for ${l.product.name}`);
        prod.stock -= l.baseQty;
        await manager.save(prod);
        await manager.save(manager.create(StockMovement, {
          productId: l.product.id, qtyChange: -l.baseQty, reason: `Sale ${receiptNo}`, userId: user.id,
        }));
      }

      // Customer Credit (AR) & Loyalty Points
      const creditUsdCents = payments
        .filter((p) => p.method === 'CREDIT')
        .reduce((sum, p) => sum + this.pricing.toUsdCents(p.amount, p.currency, exchangeRate), 0);
      if (creditUsdCents > 0 && !dto.customerId) {
        throw new BadRequestException('Select a customer to charge to Store Credit');
      }
      if (dto.customerId && this.customerRepo) {
        const cust = await manager.findOne(Customer, { where: { id: Number(dto.customerId) }, lock: { mode: 'pessimistic_write' } });
        if (cust) {
          if (creditUsdCents > 0) {
            if ((cust.creditLimit ?? 0) > 0 && (cust.creditBalance ?? 0) + creditUsdCents > cust.creditLimit) {
              throw new BadRequestException(`Customer credit limit exceeded`);
            }
            cust.creditBalance = (cust.creditBalance ?? 0) + creditUsdCents;
          }
          cust.loyaltyPoints = Math.max(0, (cust.loyaltyPoints ?? 0) - loyaltyRedeemed + loyaltyEarned);
          await manager.save(cust);
        }
      }

      for (const p of payments) {
        await manager.save(manager.create(Payment, {
          saleId: s.id, method: p.method as any, currency: p.currency as any, amount: p.amount,
        }));
      }

      if (coupon) {
        const fresh = await manager.findOne(Coupon, { where: { id: coupon.id }, lock: { mode: 'pessimistic_write' } });
        if (!fresh || !fresh.active) throw new BadRequestException('Coupon is not active');
        if (fresh.usageLimit !== null && fresh.usedCount >= fresh.usageLimit) {
          throw new BadRequestException('Coupon has reached its usage limit');
        }
        fresh.usedCount += 1;
        await manager.save(fresh);
      }
      return s;
    });

    await this.audit.log(user.id, 'SALE_CREATED', `sale:${savedSale.id}`, null, {
      receiptNo, total: totals.totalUsdCents, couponCode: coupon?.code ?? null, couponDiscount,
    });

    const full = await this.findOne(savedSale.id);
    return full;
  }

  async voidSale(id: number, user: { id: number; role: string }, reason: string) {
    if (!reason) throw new BadRequestException('A void reason is required');
    return this.ds.transaction(async (manager) => {
      const sale = await manager.findOne(Sale, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!sale) throw new BadRequestException('Sale not found');
      if (sale.status === SaleStatus.VOIDED) throw new BadRequestException('Sale is already voided');
      if (sale.status === SaleStatus.REFUNDED) throw new BadRequestException('A refunded sale cannot be voided');
      const items = await manager.find(SaleItem, { where: { saleId: sale.id } });
      const oldStatus = sale.status;
      sale.status = SaleStatus.VOIDED;
      await manager.save(sale);
      for (const it of items) {
        if (it.productId) {
          const prod = await manager.findOne(Product, { where: { id: it.productId }, lock: { mode: 'pessimistic_write' } });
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

  private async genReceiptNo(manager?: EntityManager): Promise<string> {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    const prefix = `RP-${y}${m}${d}-`;
    if (manager && typeof manager.query === 'function') {
      await manager.query('SELECT pg_advisory_xact_lock(982451)');
      const rows = await manager.query(
        'SELECT receipt_no FROM sales WHERE receipt_no LIKE $1 ORDER BY id DESC LIMIT 1',
        [`${prefix}%`],
      );
      const last = rows?.[0]?.receipt_no as string | undefined;
      const seq = last ? (parseInt(last.slice(prefix.length), 10) || 0) + 1 : 1;
      return `${prefix}${String(seq).padStart(4, '0')}`;
    }
    const count = await this.saleRepo.createQueryBuilder('s').where('s.receiptNo LIKE :p', { p: `${prefix}%` }).getCount();
    return `${prefix}${String(count + 1).padStart(4, '0')}`;
  }
}
