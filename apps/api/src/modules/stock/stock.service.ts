import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { StockMovement } from './entities/stock-movement.entity';
import { StockBatch } from './entities/stock-batch.entity';
import { Product } from '../products/entities/product.entity';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class StockService {
  constructor(
    @InjectRepository(StockMovement) private smRepo: Repository<StockMovement>,
    @InjectRepository(Product) private prodRepo: Repository<Product>,
    private audit: AuditService,
    @Optional() @InjectRepository(StockBatch) private batchRepo?: Repository<StockBatch>,
    @Optional() private ds?: DataSource,
  ) {}

  private runInTx<T>(fn: (repos: { findProd: (id: number) => Promise<Product | null>; saveProd: (p: Product) => Promise<Product>; saveMovement: (m: Partial<StockMovement>) => Promise<StockMovement> }) => Promise<T>): Promise<T> {
    if (this.ds) {
      return this.ds.transaction((manager) => fn({
        findProd: (id) => manager.findOne(Product, { where: { id }, lock: { mode: 'pessimistic_write' } }),
        saveProd: (p) => manager.save(Product, p),
        saveMovement: (m) => manager.save(StockMovement, manager.create(StockMovement, m)),
      }));
    }
    return fn({
      findProd: (id) => this.prodRepo.findOne({ where: { id } }),
      saveProd: (p) => this.prodRepo.save(p),
      saveMovement: (m) => this.smRepo.save(this.smRepo.create(m)),
    });
  }

  movements(productId?: number) {
    const where: any = {};
    if (productId) where.productId = productId;
    return this.smRepo.find({ where, order: { createdAt: 'DESC' }, take: 200, relations: ['product', 'user'] });
  }

  async adjust(dto: any, userId: number) {
    const productId = Number(dto.productId);
    const qtyChange = Math.round(Number(dto.qtyChange ?? dto.qty ?? 0));
    const reason = String(dto.reason ?? dto.type ?? '').trim();
    if (!productId) throw new BadRequestException('Select a product');
    if (!Number.isInteger(qtyChange) || qtyChange === 0) throw new BadRequestException('Quantity change must be a non-zero whole number');
    if (!reason) throw new BadRequestException('A reason is required for a stock adjustment');

    const { before, after, movement } = await this.runInTx(async ({ findProd, saveProd, saveMovement }) => {
      const prod = await findProd(productId);
      if (!prod) throw new BadRequestException('Product not found');
      if (prod.stock + qtyChange < 0) throw new BadRequestException('Stock cannot go below zero');
      const prev = prod.stock;
      prod.stock += qtyChange;
      await saveProd(prod);
      const mv = await saveMovement({ productId, qtyChange, reason: reason.slice(0, 100), userId });
      return { before: prev, after: prod.stock, movement: mv };
    });

    await this.audit.log(userId, 'STOCK_ADJUSTED', `product:${productId}`, { stock: before }, { stock: after, reason });
    return movement;
  }

  async countApply(items: { productId: number; actual: number }[], userId: number) {
    if (!Array.isArray(items) || items.length === 0) throw new BadRequestException('No stock count items');
    for (const it of items) {
      const actual = Math.round(Number(it.actual));
      if (!Number.isInteger(actual) || actual < 0) throw new BadRequestException('Counted quantity must be zero or more');
    }

    const results = await this.runInTx(async ({ findProd, saveProd, saveMovement }) => {
      const out = [];
      for (const it of items) {
        const prod = await findProd(Number(it.productId));
        if (!prod) continue;
        const actual = Math.round(Number(it.actual));
        const diff = actual - prod.stock;
        prod.stock = actual;
        await saveProd(prod);
        const sm = await saveMovement({ productId: prod.id, qtyChange: diff, reason: 'Stock count', userId });
        out.push({ productId: prod.id, diff, movement: sm });
      }
      return out;
    });

    await this.audit.log(userId, 'STOCK_COUNTED', 'stock', null, { items: results.map((r) => ({ productId: r.productId, diff: r.diff })) });
    return results;
  }

  async expiringBatches(days = 45) {
    if (!this.batchRepo) return [];
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() + Math.max(0, days));
    const cutoffStr = cutoff.toISOString().slice(0, 10);
    return this.batchRepo.createQueryBuilder('b')
      .leftJoinAndSelect('b.product', 'p')
      .where('b.qtyRemaining > 0')
      .andWhere('b.expiryDate IS NOT NULL')
      .andWhere('b.expiryDate <= :cutoff', { cutoff: cutoffStr })
      .orderBy('b.expiryDate', 'ASC')
      .getMany();
  }
}
