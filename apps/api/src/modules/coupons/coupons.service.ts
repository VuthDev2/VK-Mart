import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Coupon, CouponType } from './entities/coupon.entity';
import { CreateCouponDto, UpdateCouponDto } from './dto/coupon.dto';

@Injectable()
export class CouponsService {
  constructor(@InjectRepository(Coupon) private repo: Repository<Coupon>) {}

  findAll() {
    return this.repo.find({ order: { createdAt: 'DESC' } });
  }

  async findOne(id: number) {
    const c = await this.repo.findOne({ where: { id } });
    if (!c) throw new NotFoundException('Coupon not found');
    return c;
  }

  async create(dto: CreateCouponDto) {
    this.checkValue(dto.type, dto.value);
    const exists = await this.repo.findOne({ where: { code: dto.code } });
    if (exists) throw new BadRequestException('A coupon with this code already exists');
    const c = this.repo.create({
      code: dto.code,
      description: dto.description?.trim() || null,
      type: dto.type as CouponType,
      value: dto.value,
      minSubtotal: dto.minSubtotal ?? 0,
      maxDiscount: dto.maxDiscount ?? null,
      active: dto.active ?? true,
      startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
      expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      usageLimit: dto.usageLimit ?? null,
    });
    this.checkWindow(c);
    return this.repo.save(c);
  }

  async update(id: number, dto: UpdateCouponDto) {
    const c = await this.findOne(id);
    if (dto.code && dto.code !== c.code) {
      const exists = await this.repo.findOne({ where: { code: dto.code } });
      if (exists) throw new BadRequestException('A coupon with this code already exists');
      c.code = dto.code;
    }
    if (dto.type !== undefined) c.type = dto.type as CouponType;
    if (dto.value !== undefined) c.value = dto.value;
    this.checkValue(c.type, c.value);
    if (dto.description !== undefined) c.description = dto.description?.trim() || null;
    if (dto.minSubtotal !== undefined) c.minSubtotal = dto.minSubtotal;
    if (dto.maxDiscount !== undefined) c.maxDiscount = dto.maxDiscount ?? null;
    if (dto.active !== undefined) c.active = dto.active;
    if (dto.startsAt !== undefined) c.startsAt = dto.startsAt ? new Date(dto.startsAt) : null;
    if (dto.expiresAt !== undefined) c.expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
    if (dto.usageLimit !== undefined) c.usageLimit = dto.usageLimit ?? null;
    this.checkWindow(c);
    return this.repo.save(c);
  }

  async remove(id: number) {
    const c = await this.findOne(id);
    await this.repo.delete(c.id);
    return { deleted: true, id: c.id };
  }

  /** Load a coupon and reject it when it cannot be used right now. */
  async findUsable(code: string) {
    const normalized = String(code ?? '').trim().toUpperCase();
    const c = await this.repo.findOne({ where: { code: normalized } });
    if (!c) throw new BadRequestException('Coupon code was not found');
    if (!c.active) throw new BadRequestException('Coupon is not active');
    const now = Date.now();
    if (c.startsAt && new Date(c.startsAt).getTime() > now) throw new BadRequestException('Coupon is not valid yet');
    if (c.expiresAt && new Date(c.expiresAt).getTime() < now) throw new BadRequestException('Coupon has expired');
    if (c.usageLimit !== null && c.usedCount >= c.usageLimit) throw new BadRequestException('Coupon has reached its usage limit');
    return c;
  }

  /** Discount in USD cents for a given cart subtotal. */
  computeDiscount(coupon: Coupon, subtotalCents: number) {
    const subtotal = Math.max(0, Math.round(subtotalCents));
    if (subtotal <= 0) throw new BadRequestException('Cart is empty');
    if (subtotal < coupon.minSubtotal) {
      throw new BadRequestException(`Coupon needs a subtotal of at least $${(coupon.minSubtotal / 100).toFixed(2)}`);
    }
    let discount = coupon.type === CouponType.PERCENT
      ? Math.round((subtotal * coupon.value) / 100)
      : coupon.value;
    if (coupon.maxDiscount !== null) discount = Math.min(discount, coupon.maxDiscount);
    return Math.min(discount, subtotal);
  }

  /** Preview a coupon for the POS screen without saving anything. */
  async preview(code: string, subtotal: number) {
    const c = await this.findUsable(code);
    return {
      code: c.code,
      description: c.description,
      type: c.type,
      value: c.value,
      discount: this.computeDiscount(c, subtotal),
    };
  }

  private checkValue(type: string, value: number) {
    if (type === CouponType.PERCENT && (value < 1 || value > 100)) {
      throw new BadRequestException('Percent value must be between 1 and 100');
    }
  }

  private checkWindow(c: Coupon) {
    if (c.startsAt && c.expiresAt && new Date(c.startsAt) >= new Date(c.expiresAt)) {
      throw new BadRequestException('Start date must be before the end date');
    }
  }
}
