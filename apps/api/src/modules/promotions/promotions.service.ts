import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Promotion } from './entities/promotion.entity';
import { Product } from '../products/entities/product.entity';

export type PromoLineInput = {
  productId: number;
  categoryId?: number | null;
  qty: number;
  unitPrice: number;
};

@Injectable()
export class PromotionsService {
  constructor(
    @InjectRepository(Promotion) private repo: Repository<Promotion>,
  ) {}

  findAll() {
    return this.repo.find({ relations: ['product', 'category'], order: { createdAt: 'DESC' } });
  }

  async findActive(now = new Date()) {
    const all = await this.repo.find({ where: { active: true } });
    return all.filter((p) => {
      if (p.startsAt && new Date(p.startsAt) > now) return false;
      if (p.endsAt && new Date(p.endsAt) < now) return false;
      return true;
    });
  }

  async create(dto: any) {
    const name = String(dto.name ?? '').trim();
    const type = String(dto.type ?? '').toUpperCase();
    if (!name) throw new BadRequestException('Promotion name is required');
    if (!['BUY_X_GET_Y', 'PERCENT_OFF', 'BUNDLE_PRICE'].includes(type)) {
      throw new BadRequestException('Invalid promotion type');
    }
    const row = this.repo.create({
      name: name.slice(0, 120),
      type: type as Promotion['type'],
      productId: dto.productId ? Number(dto.productId) : null,
      categoryId: dto.categoryId ? Number(dto.categoryId) : null,
      buyQty: Math.max(1, Math.round(Number(dto.buyQty ?? 1))),
      getQty: Math.max(0, Math.round(Number(dto.getQty ?? 0))),
      discountPct: Math.min(100, Math.max(0, Math.round(Number(dto.discountPct ?? 0)))),
      bundlePrice: Math.max(0, Math.round(Number(dto.bundlePrice ?? 0))),
      startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
      endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
      active: dto.active !== false,
    });
    return this.repo.save(row);
  }

  async update(id: number, dto: any) {
    const existing = await this.repo.findOne({ where: { id } });
    if (!existing) throw new NotFoundException('Promotion not found');
    Object.assign(existing, {
      ...(dto.name !== undefined ? { name: String(dto.name).trim() } : {}),
      ...(dto.active !== undefined ? { active: Boolean(dto.active) } : {}),
      ...(dto.buyQty !== undefined ? { buyQty: Math.max(1, Math.round(Number(dto.buyQty))) } : {}),
      ...(dto.getQty !== undefined ? { getQty: Math.max(0, Math.round(Number(dto.getQty))) } : {}),
      ...(dto.discountPct !== undefined ? { discountPct: Math.min(100, Math.max(0, Math.round(Number(dto.discountPct)))) } : {}),
      ...(dto.bundlePrice !== undefined ? { bundlePrice: Math.max(0, Math.round(Number(dto.bundlePrice))) } : {}),
    });
    return this.repo.save(existing);
  }

  async remove(id: number) {
    await this.repo.delete(id);
    return { ok: true };
  }

  /** Compute total automatic promotion discount in USD cents across cart lines. */
  computeCartDiscount(lines: PromoLineInput[], activePromos: Promotion[]): { totalDiscount: number; applied: { name: string; discount: number }[] } {
    let totalDiscount = 0;
    const applied: { name: string; discount: number }[] = [];

    for (const line of lines) {
      let bestLineDiscount = 0;
      let bestName = '';
      for (const promo of activePromos) {
        const matchesProduct = promo.productId && promo.productId === line.productId;
        const matchesCategory = promo.categoryId && line.categoryId && promo.categoryId === line.categoryId;
        if (!matchesProduct && !matchesCategory) continue;

        let d = 0;
        if (promo.type === 'BUY_X_GET_Y' && promo.buyQty > 0 && promo.getQty > 0) {
          const groupSize = promo.buyQty + promo.getQty;
          const freeUnits = Math.floor(line.qty / groupSize) * promo.getQty;
          d = freeUnits * line.unitPrice;
        } else if (promo.type === 'PERCENT_OFF' && promo.discountPct > 0) {
          d = Math.round((line.unitPrice * line.qty * promo.discountPct) / 100);
        } else if (promo.type === 'BUNDLE_PRICE' && promo.buyQty > 0 && promo.bundlePrice > 0) {
          const bundles = Math.floor(line.qty / promo.buyQty);
          const normal = bundles * promo.buyQty * line.unitPrice;
          const bundled = bundles * promo.bundlePrice;
          d = Math.max(0, normal - bundled);
        }

        if (d > bestLineDiscount) {
          bestLineDiscount = d;
          bestName = promo.name;
        }
      }
      if (bestLineDiscount > 0) {
        totalDiscount += bestLineDiscount;
        applied.push({ name: bestName, discount: bestLineDiscount });
      }
    }

    return { totalDiscount, applied };
  }
}
