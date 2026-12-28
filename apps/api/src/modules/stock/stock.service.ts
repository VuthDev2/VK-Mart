import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StockMovement } from './entities/stock-movement.entity';
import { Product } from '../products/entities/product.entity';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class StockService {
  constructor(
    @InjectRepository(StockMovement) private smRepo: Repository<StockMovement>,
    @InjectRepository(Product) private prodRepo: Repository<Product>,
    private audit: AuditService,
  ) {}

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
    const prod = await this.prodRepo.findOne({ where: { id: productId } });
    if (!prod) throw new BadRequestException('Product not found');
    if (prod.stock + qtyChange < 0) throw new BadRequestException('Stock cannot go below zero');
    const before = prod.stock;
    prod.stock += qtyChange;
    await this.prodRepo.save(prod);
    const movement = await this.smRepo.save(this.smRepo.create({ productId, qtyChange, reason: reason.slice(0, 100), userId }));
    await this.audit.log(userId, 'STOCK_ADJUSTED', `product:${productId}`, { stock: before }, { stock: prod.stock, reason });
    return movement;
  }

  async countApply(items: { productId: number; actual: number }[], userId: number) {
    if (!Array.isArray(items) || items.length === 0) throw new BadRequestException('No stock count items');
    const results = [];
    for (const it of items) {
      const prod = await this.prodRepo.findOne({ where: { id: Number(it.productId) } });
      if (!prod) continue;
      const actual = Math.round(Number(it.actual));
      if (!Number.isInteger(actual) || actual < 0) throw new BadRequestException('Counted quantity must be zero or more');
      const diff = actual - prod.stock;
      prod.stock = actual;
      await this.prodRepo.save(prod);
      const sm = await this.smRepo.save(this.smRepo.create({ productId: prod.id, qtyChange: diff, reason: 'Stock count', userId }));
      results.push({ productId: prod.id, diff, movement: sm });
    }
    await this.audit.log(userId, 'STOCK_COUNTED', 'stock', null, { items: results.map((r) => ({ productId: r.productId, diff: r.diff })) });
    return results;
  }
}
