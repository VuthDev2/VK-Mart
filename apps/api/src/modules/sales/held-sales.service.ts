import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { HeldSale, HeldSaleItem } from './entities/held-sale.entity';
import { Product } from '../products/entities/product.entity';
import { CreateHeldSaleDto } from './dto/held-sale.dto';

type Actor = { id: number; role: string };

/** Parked carts: save the current cart and open it again later. */
@Injectable()
export class HeldSalesService {
  constructor(
    @InjectRepository(HeldSale) private heldRepo: Repository<HeldSale>,
    @InjectRepository(Product) private prodRepo: Repository<Product>,
  ) {}

  async create(dto: CreateHeldSaleDto, user: Actor) {
    if (!Array.isArray(dto.items) || dto.items.length === 0) throw new BadRequestException('Cart is empty');

    const ids = [...new Set(dto.items.map((i) => Number(i.productId)).filter((id) => Number.isInteger(id)))];
    const products = ids.length ? await this.prodRepo.findBy({ id: In(ids) }) : [];
    const map = new Map(products.map((p) => [p.id, p]));

    const merged = new Map<number, HeldSaleItem>();
    for (const it of dto.items) {
      const prod = map.get(Number(it.productId));
      if (!prod || !prod.active) throw new BadRequestException(`Product is not available: ${it.name ?? it.productId}`);
      const qty = Math.max(1, Math.min(9999, Math.round(Number(it.qty) || 1)));
      const prev = merged.get(prod.id);
      merged.set(prod.id, {
        productId: prod.id,
        name: prod.name,
        price: prod.price,
        qty: Math.min(9999, (prev?.qty ?? 0) + qty),
      });
    }
    const items = [...merged.values()];
    const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
    const discount = Math.max(0, Math.round(Number(dto.discount ?? 0)));
    if (discount > 0 && !['MANAGER', 'OWNER'].includes(user.role)) {
      throw new ForbiddenException('Only a manager or owner can apply a discount');
    }
    if (discount > subtotal) {
      throw new BadRequestException('Discount cannot exceed the subtotal');
    }

    const held = this.heldRepo.create({
      shiftId: dto.shiftId ?? null,
      cashierId: user.id,
      customerId: dto.customerId ?? null,
      label: dto.label?.trim() ? dto.label.trim() : null,
      discount,
      items,
    });
    return this.heldRepo.save(held);
  }

  async findAll(user: Actor) {
    const qb = this.heldRepo.createQueryBuilder('h')
      .leftJoinAndSelect('h.customer', 'customer')
      .leftJoinAndSelect('h.cashier', 'cashier')
      .orderBy('h.createdAt', 'DESC');
    if (user.role === 'CASHIER') qb.andWhere('h.cashierId = :id', { id: user.id });
    const rows = await qb.getMany();
    for (const r of rows) this.stripUser(r);
    return rows;
  }

  async findOne(id: number, user: Actor) {
    const held = await this.heldRepo.findOne({
      where: { id },
      relations: ['customer', 'cashier'],
    });
    if (!held) throw new NotFoundException('Held sale not found');
    if (user.role === 'CASHIER' && held.cashierId !== user.id) throw new ForbiddenException('You can only open your own held sales');
    this.stripUser(held);
    return held;
  }

  async remove(id: number, user: Actor) {
    const held = await this.findOne(id, user);
    await this.heldRepo.delete(held.id);
    return { deleted: true, id: held.id };
  }

  private stripUser(h: HeldSale) {
    if (h.cashier) { delete (h.cashier as any).passwordHash; delete (h.cashier as any).pin; }
  }
}
