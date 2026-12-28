import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomUUID } from 'node:crypto';
import { Product } from './entities/product.entity';
import { AuditService } from '../audit/audit.service';
import { PRODUCT_IMAGE_DIR, PRODUCT_IMAGE_URL_PREFIX, ensureProductImageDir } from '../../common/uploads';

export const MAX_PRODUCT_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES: Record<string, { ext: string; magic: (b: Buffer) => boolean }> = {
  'image/jpeg': { ext: 'jpg', magic: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': { ext: 'png', magic: (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  'image/webp': { ext: 'webp', magic: (b) => b.length > 12 && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP' },
};
export function isAllowedProductImage(mimetype: string) {
  return Object.prototype.hasOwnProperty.call(IMAGE_TYPES, mimetype);
}

@Injectable()
export class ProductsService {
  constructor(@InjectRepository(Product) private repo: Repository<Product>, private audit: AuditService) {}

  findAll(q?: { search?: string; category?: number; active?: string }) {
    const qb = this.repo.createQueryBuilder('p')
      .leftJoinAndSelect('p.category', 'c');
    if (q?.search) {
      qb.where('(p.name ILIKE :s OR p.barcode ILIKE :b)', { s: `%${q.search}%`, b: `%${q.search}%` });
    }
    if (q?.category) qb.andWhere('p.categoryId = :c', { c: Number(q.category) });
    if (q?.active !== undefined) qb.andWhere('p.active = :a', { a: q.active === 'true' });
    return qb.orderBy('p.name', 'ASC').getMany();
  }

  findOne(id: number) { return this.repo.findOne({ where: { id }, relations: ['category'] }); }
  findByBarcode(bc: string) { return this.repo.findOne({ where: { barcode: bc }, relations: ['category'] }); }

  private validate(dto: any, currentId?: number) {
    if (!dto.name || !String(dto.name).trim()) throw new BadRequestException('Product name is required');
    const price = Number(dto.price);
    if (!Number.isInteger(price) || price < 0) throw new BadRequestException('Price must be zero or more (in cents)');
    const cost = dto.cost === undefined ? 0 : Number(dto.cost);
    if (!Number.isInteger(cost) || cost < 0) throw new BadRequestException('Cost must be zero or more (in cents)');
    const stock = dto.stock === undefined ? 0 : Number(dto.stock);
    const minStock = dto.minStock === undefined ? 0 : Number(dto.minStock);
    if (!Number.isInteger(stock) || stock < 0) throw new BadRequestException('Stock must be zero or more');
    if (!Number.isInteger(minStock) || minStock < 0) throw new BadRequestException('Minimum stock must be zero or more');
    const imageUrl = dto.imageUrl;
    if (imageUrl !== undefined && imageUrl !== null && (typeof imageUrl !== 'string' || imageUrl.length > 500)) {
      throw new BadRequestException('Image URL must be a text value of 500 characters or less');
    }
  }

  private async assertBarcodeFree(barcode: string | null | undefined, currentId?: number) {
    if (!barcode) return;
    const existing = await this.repo.findOne({ where: { barcode } });
    if (existing && existing.id !== currentId) throw new BadRequestException(`Barcode "${barcode}" is already used by ${existing.name}`);
  }

  async create(dto: any) {
    this.validate(dto);
    await this.assertBarcodeFree(dto.barcode);
    const p = this.repo.create({
      name: String(dto.name).trim(), barcode: dto.barcode ? String(dto.barcode).trim() : null,
      categoryId: dto.categoryId ?? null, price: Number(dto.price), cost: Number(dto.cost ?? 0),
      stock: Number(dto.stock ?? 0), minStock: Number(dto.minStock ?? 0),
      imageUrl: dto.imageUrl ?? dto.photoUrl ?? null, photoUrl: dto.imageUrl ?? dto.photoUrl ?? null,
      active: dto.active ?? true,
    });
    const saved = await this.repo.save(p);
    await this.audit.log(null, 'PRODUCT_CREATED', `product:${saved.id}`, null, { name: saved.name, price: saved.price });
    return this.findOne(saved.id);
  }

  async update(id: number, dto: any) {
    const existing = await this.repo.findOne({ where: { id } });
    if (!existing) throw new BadRequestException('Product not found');
    const merged = {
      name: dto.name ?? existing.name, price: dto.price ?? existing.price, cost: dto.cost ?? existing.cost,
      stock: dto.stock ?? existing.stock, minStock: dto.minStock ?? existing.minStock, barcode: dto.barcode !== undefined ? dto.barcode : existing.barcode,
      imageUrl: dto.imageUrl !== undefined ? dto.imageUrl : (dto.photoUrl !== undefined ? dto.photoUrl : existing.imageUrl),
    };
    this.validate(merged);
    await this.assertBarcodeFree(merged.barcode ?? null, id);
    const nextImage = merged.imageUrl ?? null;
    await this.repo.update(id, {
      name: String(merged.name).trim(), barcode: merged.barcode ? String(merged.barcode).trim() : null,
      categoryId: dto.categoryId !== undefined ? dto.categoryId : existing.categoryId,
      price: Number(merged.price), cost: Number(merged.cost), stock: Number(merged.stock), minStock: Number(merged.minStock),
      imageUrl: nextImage, photoUrl: nextImage,
      active: dto.active !== undefined ? dto.active : existing.active,
    });
    return this.repo.findOne({ where: { id }, relations: ['category'] });
  }

  async uploadImage(id: number, file: any) {
    if (!file || !file.buffer || !file.size) throw new BadRequestException('Choose an image file.');
    if (file.size > MAX_PRODUCT_IMAGE_BYTES) throw new BadRequestException('Image must be 2 MB or smaller.');
    const spec = IMAGE_TYPES[file.mimetype];
    if (!spec) throw new BadRequestException('Image must be a JPG, PNG or WebP file.');
    if (!spec.magic(file.buffer)) throw new BadRequestException('This file is not a valid image.');
    const existing = await this.repo.findOne({ where: { id } });
    if (!existing) throw new BadRequestException('Product not found');

    ensureProductImageDir();
    const filename = `product-${id}-${Date.now()}-${randomUUID().slice(0, 8)}.${spec.ext}`;
    await fs.promises.writeFile(path.join(PRODUCT_IMAGE_DIR, filename), file.buffer);
    const imageUrl = `${PRODUCT_IMAGE_URL_PREFIX}${filename}`;
    await this.repo.update(id, { imageUrl, photoUrl: imageUrl });

    const old = existing.imageUrl ?? existing.photoUrl;
    if (old && old.startsWith(PRODUCT_IMAGE_URL_PREFIX) && old !== imageUrl) {
      const oldFile = path.join(PRODUCT_IMAGE_DIR, path.basename(old));
      fs.promises.unlink(oldFile).catch(() => {});
    }
    await this.audit.log(null, 'PRODUCT_IMAGE_UPDATED', `product:${id}`, null, { imageUrl });
    return this.findOne(id);
  }

  async deactivate(id: number) {
    const existing = await this.repo.findOne({ where: { id } });
    if (!existing) throw new BadRequestException('Product not found');
    await this.repo.update(id, { active: false });
    return { ok: true };
  }

  lowStock() { return this.repo.createQueryBuilder('p').where('p.stock <= p.minStock AND p.active = true').orderBy('p.stock', 'ASC').getMany(); }

  async importCsv(rows: any[]) {
    const results: any[] = [];
    for (const r of rows) {
      try {
        if (!r.name || !r.price) { results.push({ row: r, ok: false, error: 'missing name/price' }); continue; }
        await this.create({
          name: r.name, barcode: r.barcode || null, price: Math.round(parseFloat(r.price) * 100),
          cost: r.cost ? Math.round(parseFloat(r.cost) * 100) : 0,
          stock: parseInt(r.stock ?? '0', 10), minStock: parseInt(r.minStock ?? '0', 10), active: true,
        });
        results.push({ row: r, ok: true });
      } catch (e: any) {
        results.push({ row: r, ok: false, error: e.message });
      }
    }
    return results;
  }
}
