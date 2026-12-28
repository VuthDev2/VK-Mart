import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from '../categories/entities/category.entity';
import { Product } from '../products/entities/product.entity';
import { Customer } from '../customers/entities/customer.entity';
import { Supplier } from '../suppliers/entities/supplier.entity';
import { Sale, SaleItem, Payment, SaleStatus, PaymentMethod, Currency } from '../sales/entities/sale.entity';
import { Shift, ShiftStatus } from '../shifts/entities/shift.entity';
import { StockMovement } from '../stock/entities/stock-movement.entity';
import { Setting } from '../settings/entities/setting.entity';
import { User, Role } from '../users/entities/user.entity';
import { computeSaleTotals } from '../../common/helpers/money.util';

const CATEGORIES = ['Beverages', 'Snacks', 'Dairy & Breakfast', 'Household', 'Personal Care', 'Stationery'];

// name, barcode, category, price(cents), cost(cents), stock, minStock, image file
const PRODUCTS: [string, string, string, number, number, number, number, string][] = [
  ['Angkor Water 500ml', '8850000100011', 'Beverages', 50, 30, 96, 24, 'angkor-water-500ml.jpg'],
  ['Coca-Cola 330ml Can', '8850000100028', 'Beverages', 60, 40, 72, 24, 'coca-cola-330ml-can.jpg'],
  ['Sting Energy 330ml', '8850000100035', 'Beverages', 75, 50, 84, 24, 'sting-energy-330ml.jpg'],
  ['Angkor Beer 330ml', '8850000100042', 'Beverages', 90, 65, 60, 18, 'angkor-beer-330ml.jpg'],
  ['Milo 3in1 Sachet', '8850000100059', 'Beverages', 40, 28, 180, 40, 'milo-3in1-sachet.jpg'],
  ['Coconut Water 1L', '8850000100066', 'Beverages', 155, 110, 4, 6, 'coconut-water-1l.jpg'],
  ["Lay's Classic 55g", '8850000200017', 'Snacks', 65, 45, 54, 15, 'lays-classic-55g.jpg'],
  ['Oreo Original 133g', '8850000200024', 'Snacks', 125, 90, 36, 10, 'oreo-original-133g.jpg'],
  ['Pringles Original 107g', '8850000200031', 'Snacks', 190, 135, 22, 8, 'pringles-original-107g.jpg'],
  ['Mama Instant Noodles', '8850000200048', 'Snacks', 35, 22, 140, 36, 'mama-instant-noodles.jpg'],
  ['Ajinomoto MSG 100g', '8850000200055', 'Snacks', 80, 55, 30, 8, 'ajinomoto-msg-100g.jpg'],
  ['Anchor Milk 1L', '8850000300013', 'Dairy & Breakfast', 220, 170, 28, 8, 'anchor-milk-1l.jpg'],
  ['Tide Detergent 1kg', '8850000400019', 'Household', 320, 240, 18, 6, 'tide-detergent-1kg.jpg'],
  ['Sunlight Dish Soap 500ml', '8850000400026', 'Household', 110, 75, 26, 8, 'sunlight-dish-soap-500ml.jpg'],
  ['Lifebuoy Soap 90g', '8850000500015', 'Personal Care', 55, 35, 42, 12, 'lifebuoy-soap-90g.jpg'],
  ['Colgate Toothpaste 100g', '8850000500022', 'Personal Care', 140, 95, 32, 8, 'colgate-toothpaste-100g.jpg'],
  ['BIC Ballpoint Pen', '8850000600011', 'Stationery', 25, 12, 150, 40, 'bic-ballpoint-pen.jpg'],
  ['A4 Notebook 200 Pages', '8850000600028', 'Stationery', 115, 80, 34, 10, 'a4-notebook-200-pages.jpg'],
];

const PRODUCT_IMAGE_BASE = '/images/products/';

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);
  constructor(
    @InjectRepository(Category) private categories: Repository<Category>,
    @InjectRepository(Product) private products: Repository<Product>,
    @InjectRepository(Customer) private customers: Repository<Customer>,
    @InjectRepository(Supplier) private suppliers: Repository<Supplier>,
    @InjectRepository(Sale) private sales: Repository<Sale>,
    @InjectRepository(Shift) private shifts: Repository<Shift>,
    @InjectRepository(StockMovement) private movements: Repository<StockMovement>,
    @InjectRepository(Setting) private settings: Repository<Setting>,
    @InjectRepository(User) private users: Repository<User>,
  ) {}

  async onApplicationBootstrap() {
    try {
      await this.seedSettings();
      if ((await this.products.count()) > 0) { await this.syncProductImages(); return; }
      await this.seedCatalog();
      await this.seedDemoSales();
      this.logger.log('Seeded demo catalog and sales data');
    } catch (e: any) {
      this.logger.warn(`Demo seed skipped: ${e.message}`);
    }
  }

  private async seedSettings() {
    if ((await this.settings.count()) > 0) return;
    await this.settings.save(this.settings.create({
      shopName: 'VK Mart', address: 'St. 271, Phnom Penh, Cambodia', phone: '+855 12 345 678',
      taxRate: '0.1000', exchangeRate: '4060.0000', receiptFooter: 'Thank you for shopping at VK Mart!',
    }));
  }

  private async seedCatalog() {
    const catMap = new Map<string, Category>();
    for (const name of CATEGORIES) catMap.set(name, await this.categories.save(this.categories.create({ name })));
    for (const [name, barcode, cat, price, cost, stock, minStock, image] of PRODUCTS) {
      const imageUrl = PRODUCT_IMAGE_BASE + image;
      await this.products.save(this.products.create({
        name, barcode, categoryId: catMap.get(cat)!.id, price, cost, stock, minStock, active: true,
        imageUrl, photoUrl: imageUrl,
      }));
    }
    await this.customers.save([
      this.customers.create({ name: 'Sokha Chan', phone: '012 345 678' }),
      this.customers.create({ name: 'Dara Kim', phone: '011 234 567' }),
      this.customers.create({ name: 'Sophea Meas', phone: '015 678 901' }),
    ]);
    await this.suppliers.save([
      this.suppliers.create({ name: 'Khmer Beverage Distributor', phone: '023 456 789', address: 'Khan Toul Kork, Phnom Penh' }),
      this.suppliers.create({ name: 'Phnom Penh Wholesale Mart', phone: '023 111 222', address: 'Khan Chamkarmon, Phnom Penh' }),
      this.suppliers.create({ name: 'Mekong Import Co.', phone: '023 333 444', address: 'Khan Sen Sok, Phnom Penh' }),
    ]);
  }

  /** Fill demo product images on databases seeded before imageUrl existed. */
  private async syncProductImages() {
    let updated = 0;
    for (const [, barcode, , , , , , image] of PRODUCTS) {
      const product = await this.products.findOne({ where: { barcode } });
      if (!product || product.imageUrl) continue;
      const imageUrl = PRODUCT_IMAGE_BASE + image;
      await this.products.update(product.id, { imageUrl, photoUrl: imageUrl });
      updated++;
    }
    if (updated > 0) this.logger.log(`Added demo images to ${updated} product(s)`);
  }

  private async seedDemoSales() {
    const owner = await this.users.findOne({ where: { role: Role.OWNER } });
    if (!owner) return;
    const setting = await this.settings.findOne({ where: {} });
    const exchangeRate = parseFloat(setting?.exchangeRate ?? '4060');
    const vatRateBps = Math.round(parseFloat(setting?.taxRate ?? '0.1') * 10000);
    const products = await this.products.find({ order: { id: 'ASC' } });
    const customers = await this.customers.find();

    // Deterministic pseudo-random sequence so seeded data is stable.
    let seed = 20261228;
    const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

    const now = new Date();
    for (let daysAgo = 7; daysAgo >= 0; daysAgo--) {
      const day = new Date(now); day.setDate(now.getDate() - daysAgo);
      day.setHours(0, 0, 0, 0);
      const openedAt = new Date(day); openedAt.setHours(8, 0, 0, 0);
      const closedAt = new Date(day); closedAt.setHours(21, 0, 0, 0);
      const shift = await this.shifts.save(this.shifts.create({
        userId: owner.id, openedAt, closedAt, openingCashUsd: 20000, openingCashKhr: 200000,
        countedCashUsd: 0, countedCashKhr: 0, expectedCashUsd: 0, expectedCashKhr: 0, varianceUsd: 0, varianceKhr: 0,
        status: ShiftStatus.CLOSED,
      }));
      const saleCount = daysAgo === 0 ? 4 : 5 + Math.floor(rand() * 3);
      for (let n = 0; n < saleCount; n++) {
        const createdAt = new Date(day);
        const hour = daysAgo === 0 ? Math.max(0, Math.min(now.getHours(), 8 + Math.floor(rand() * 9))) : 8 + Math.floor(rand() * 11);
        createdAt.setHours(hour, Math.floor(rand() * 60), Math.floor(rand() * 60), 0);
        if (createdAt > now) createdAt.setTime(now.getTime() - 60000 * (n + 1));

        const chosen = new Map<number, number>();
        const lineCount = 1 + Math.floor(rand() * 3);
        for (let l = 0; l < lineCount; l++) {
          const p = pick(products);
          if (!p.active) continue;
          chosen.set(p.id, (chosen.get(p.id) ?? 0) + 1 + Math.floor(rand() * 3));
        }
        const lines = [...chosen.entries()]
          .map(([id, qty]) => ({ product: products.find((p) => p.id === id)!, qty }))
          .filter((l) => l.product && l.product.stock >= l.qty);
        if (lines.length === 0) continue;
        const subtotal = lines.reduce((s, l) => s + l.product.price * l.qty, 0);
        const discount = rand() < 0.15 ? Math.round(subtotal * 0.05) : 0;
        const totals = computeSaleTotals({ subtotalUsdCents: subtotal, discountUsdCents: discount, vatRateBps, exchangeRateKhrPerUsd: exchangeRate });
        const methodRoll = rand();
        const method = methodRoll < 0.6 ? PaymentMethod.CASH : methodRoll < 0.85 ? PaymentMethod.KHQR : PaymentMethod.CARD;
        const currency = method === PaymentMethod.CASH && rand() < 0.4 ? Currency.KHR : Currency.USD;
        let amount = totals.totalUsdCents;
        if (currency === Currency.KHR) amount = Math.ceil((totals.totalUsdCents * exchangeRate) / 100 / 100) * 100 + (rand() < 0.5 ? 0 : 1000);
        else if (method === PaymentMethod.CASH) amount = Math.ceil(totals.totalUsdCents / 100) * 100;
        const paidUsd = currency === Currency.USD ? amount : Math.round((amount / exchangeRate) * 100);
        const changeUsd = Math.max(0, paidUsd - totals.totalUsdCents);
        const changeKhr = Math.round(((changeUsd / 100) * exchangeRate) / 100) * 100;
        const seq = (await this.sales.count({ where: { shiftId: shift.id } })) + 1;
        const dateStr = `${createdAt.getFullYear()}${String(createdAt.getMonth() + 1).padStart(2, '0')}${String(createdAt.getDate()).padStart(2, '0')}`;
        const sale = await this.sales.save(this.sales.create({
          receiptNo: `RP-${dateStr}-${String(seq).padStart(4, '0')}`, shiftId: shift.id,
          customerId: rand() < 0.4 ? pick(customers)?.id ?? null : null, cashierId: owner.id,
          subtotal: totals.subtotalUsdCents, discount: totals.discountUsdCents, tax: totals.taxUsdCents,
          total: totals.totalUsdCents, totalKhr: totals.totalKhr, vatRateBps, changeUsd, changeKhr,
          exchangeRate: exchangeRate.toString(), status: SaleStatus.PAID, createdAt,
        }));
        for (const l of lines) {
          await this.sales.manager.save(SaleItem, {
            saleId: sale.id, productId: l.product.id, name: l.product.name, price: l.product.price, qty: l.qty,
          });
          l.product.stock -= l.qty;
          await this.products.save(l.product);
          await this.movements.save(this.movements.create({
            productId: l.product.id, qtyChange: -l.qty, reason: `Sale ${sale.receiptNo}`, userId: owner.id,
          }));
        }
        await this.sales.manager.save(Payment, { saleId: sale.id, method, currency, amount });
      }
    }
  }
}
