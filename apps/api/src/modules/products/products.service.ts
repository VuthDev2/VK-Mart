import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomUUID } from 'node:crypto';
import { Product } from './entities/product.entity';
import { Category } from '../categories/entities/category.entity';
import { ProductUnit } from './entities/product-unit.entity';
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
  constructor(
    @InjectRepository(Product) private repo: Repository<Product>,
    @InjectRepository(Category) private categoryRepo: Repository<Category>,
    @InjectRepository(ProductUnit) private unitRepo: Repository<ProductUnit>,
    private audit: AuditService,
  ) {}

  private query(q?: { search?: string; category?: number; active?: string; stockStatus?: string }) {
    const qb = this.repo.createQueryBuilder('p')
      .leftJoinAndSelect('p.category', 'c')
      .leftJoinAndSelect('p.units', 'u');
    if (q?.search) {
      qb.andWhere('(p.name ILIKE :s OR p.barcode ILIKE :b OR u.barcode ILIKE :b)', { s: `%${q.search}%`, b: `%${q.search}%` });
    }
    if (q?.category) qb.andWhere('p.categoryId = :c', { c: Number(q.category) });
    if (q?.active === 'true' || q?.active === 'false') {
      qb.andWhere('p.active = :a', { a: q.active === 'true' });
    }
    if (q?.stockStatus === 'low') {
      qb.andWhere('p.stock > 0 AND p.stock <= p.minStock');
    } else if (q?.stockStatus === 'out') {
      qb.andWhere('p.stock = 0');
    } else if (q?.stockStatus === 'in') {
      qb.andWhere('p.stock > p.minStock');
    }
    return qb;
  }

  private applySort(qb: ReturnType<Repository<Product>['createQueryBuilder']>, sort?: string) {
    switch (sort) {
      case 'name_desc': return qb.orderBy('p.name', 'DESC');
      case 'price_asc': return qb.orderBy('p.price', 'ASC').addOrderBy('p.name', 'ASC');
      case 'price_desc': return qb.orderBy('p.price', 'DESC').addOrderBy('p.name', 'ASC');
      case 'stock_asc': return qb.orderBy('p.stock', 'ASC').addOrderBy('p.name', 'ASC');
      case 'stock_desc': return qb.orderBy('p.stock', 'DESC').addOrderBy('p.name', 'ASC');
      case 'newest': return qb.orderBy('p.id', 'DESC');
      default: return qb.orderBy('p.name', 'ASC');
    }
  }

  findAll(q?: { search?: string; category?: number; active?: string; stockStatus?: string; sort?: string }) {
    return this.applySort(this.query(q), q?.sort).getMany();
  }

  /** One page of products for the catalog and POS screens. */
  async findPage(q: { search?: string; category?: number; active?: string; stockStatus?: string; sort?: string; page?: string; limit?: string }) {
    const page = Math.max(1, parseInt(String(q?.page ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(q?.limit ?? '25'), 10) || 25));
    const [items, total] = await this.applySort(this.query(q), q?.sort)
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return { items, total, page, limit };
  }

  findOne(id: number) { return this.repo.findOne({ where: { id }, relations: ['category', 'units'] }); }

  async findByBarcode(bc: string) {
    const code = String(bc ?? '').trim();
    if (!code) return null;
    const direct = await this.repo.findOne({ where: { barcode: code }, relations: ['category', 'units'] });
    if (direct) return direct;
    const unit = await this.unitRepo.findOne({ where: { barcode: code, active: true } });
    if (!unit) return null;
    const prod = await this.repo.findOne({ where: { id: unit.productId }, relations: ['category', 'units'] });
    if (!prod) return null;
    return { ...prod, matchedUnit: unit };
  }

  listUnits(productId: number) {
    return this.unitRepo.find({ where: { productId }, order: { qtyPerUnit: 'ASC' } });
  }

  async addUnit(productId: number, dto: { unitName: string; barcode?: string | null; qtyPerUnit: number; price: number }) {
    const prod = await this.repo.findOne({ where: { id: productId } });
    if (!prod) throw new BadRequestException('Product not found');
    const unitName = String(dto.unitName ?? '').trim();
    const qtyPerUnit = Math.round(Number(dto.qtyPerUnit ?? 1));
    const price = Math.round(Number(dto.price ?? 0));
    if (!unitName) throw new BadRequestException('Unit name is required');
    if (!Number.isInteger(qtyPerUnit) || qtyPerUnit < 1) throw new BadRequestException('Quantity per unit must be >= 1');
    if (!Number.isInteger(price) || price < 0) throw new BadRequestException('Unit price must be >= 0');
    const barcode = this.normalizeBarcode(dto.barcode);
    if (barcode) {
      const dupUnit = await this.unitRepo.findOne({ where: { barcode } });
      if (dupUnit) throw new BadRequestException('A unit with this barcode already exists');
      const dupProd = await this.repo.findOne({ where: { barcode } });
      if (dupProd) throw new BadRequestException('A product with this barcode already exists');
    }
    return this.unitRepo.save(this.unitRepo.create({ productId, unitName: unitName.slice(0, 40), barcode, qtyPerUnit, price, active: true }));
  }

  async removeUnit(unitId: number) {
    await this.unitRepo.delete(unitId);
    return { ok: true };
  }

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

  private normalizeBarcode(raw: string | null | undefined): string | null {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    return trimmed ? trimmed : null;
  }

  private async assertBarcodeFree(barcode: string | null | undefined, currentId?: number) {
    if (!barcode) return;
    const existing = await this.repo.findOne({ where: { barcode } });
    if (existing && existing.id !== currentId) throw new BadRequestException(`Barcode "${barcode}" is already used by ${existing.name}`);
  }

  async create(dto: any, userId: number | null = null) {
    this.validate(dto);
    const barcode = this.normalizeBarcode(dto.barcode);
    await this.assertBarcodeFree(barcode);
    const p = this.repo.create({
      name: String(dto.name).trim(), barcode,
      categoryId: dto.categoryId ?? null, price: Number(dto.price), cost: Number(dto.cost ?? 0),
      stock: Number(dto.stock ?? 0), minStock: Number(dto.minStock ?? 0),
      imageUrl: dto.imageUrl ?? dto.photoUrl ?? null, photoUrl: dto.imageUrl ?? dto.photoUrl ?? null,
      active: dto.active ?? true,
    });
    const saved = await this.repo.save(p);
    await this.audit.log(userId, 'PRODUCT_CREATED', `product:${saved.id}`, null, { name: saved.name, price: saved.price });
    return this.findOne(saved.id);
  }

  async update(id: number, dto: any, userId: number | null = null) {
    const existing = await this.repo.findOne({ where: { id } });
    if (!existing) throw new BadRequestException('Product not found');
    const merged = {
      name: dto.name ?? existing.name, price: dto.price ?? existing.price, cost: dto.cost ?? existing.cost,
      stock: dto.stock ?? existing.stock, minStock: dto.minStock ?? existing.minStock, barcode: dto.barcode !== undefined ? dto.barcode : existing.barcode,
      imageUrl: dto.imageUrl !== undefined ? dto.imageUrl : (dto.photoUrl !== undefined ? dto.photoUrl : existing.imageUrl),
    };
    this.validate(merged);
    const barcode = this.normalizeBarcode(merged.barcode);
    await this.assertBarcodeFree(barcode, id);
    const nextImage = merged.imageUrl ?? null;
    await this.repo.update(id, {
      name: String(merged.name).trim(), barcode,
      categoryId: dto.categoryId !== undefined ? dto.categoryId : existing.categoryId,
      price: Number(merged.price), cost: Number(merged.cost), stock: Number(merged.stock), minStock: Number(merged.minStock),
      imageUrl: nextImage, photoUrl: nextImage,
      active: dto.active !== undefined ? dto.active : existing.active,
    });
    await this.audit.log(userId, 'PRODUCT_UPDATED', `product:${id}`, { name: existing.name, price: existing.price }, { name: String(merged.name).trim(), price: Number(merged.price) });
    return this.repo.findOne({ where: { id }, relations: ['category'] });
  }

  async uploadImage(id: number, file: any, userId: number | null = null) {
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
    await this.audit.log(userId, 'PRODUCT_IMAGE_UPDATED', `product:${id}`, null, { imageUrl });
    return this.findOne(id);
  }

  async deactivate(id: number, userId: number | null = null) {
    const existing = await this.repo.findOne({ where: { id } });
    if (!existing) throw new BadRequestException('Product not found');
    await this.repo.update(id, { active: false });
    await this.audit.log(userId, 'PRODUCT_DEACTIVATED', `product:${id}`, { active: existing.active }, { active: false });
    return { ok: true };
  }

  lowStock() { return this.repo.createQueryBuilder('p').where('p.stock <= p.minStock AND p.active = true').orderBy('p.stock', 'ASC').getMany(); }

  async bulkAction(
    dto: { ids: number[]; action: string; categoryId?: number | null; percent?: number; minStock?: number },
    userId: number | null = null,
  ) {
    const ids = [...new Set((dto.ids ?? []).map(Number).filter((n) => Number.isInteger(n) && n > 0))];
    if (ids.length === 0) throw new BadRequestException('Select at least one product');

    const rows = await this.repo.findBy({ id: In(ids) });
    if (rows.length === 0) throw new BadRequestException('No matching products found');

    if (dto.action === 'ACTIVATE' || dto.action === 'DEACTIVATE') {
      const active = dto.action === 'ACTIVATE';
      await this.repo.update(ids, { active });
    } else if (dto.action === 'SET_CATEGORY') {
      await this.repo.update(ids, { categoryId: dto.categoryId ?? null });
    } else if (dto.action === 'SET_MIN_STOCK') {
      const minStock = Math.max(0, Math.round(Number(dto.minStock ?? 0)));
      await this.repo.update(ids, { minStock });
    } else if (dto.action === 'ADJUST_PRICE_PCT') {
      const pct = Number(dto.percent ?? 0);
      if (!Number.isFinite(pct) || pct <= -100 || pct > 500) {
        throw new BadRequestException('Price adjustment percentage must be between -99% and +500%');
      }
      for (const r of rows) {
        const nextPrice = Math.max(0, Math.round(r.price * (1 + pct / 100)));
        await this.repo.update(r.id, { price: nextPrice });
      }
    } else {
      throw new BadRequestException('Unsupported bulk action');
    }

    await this.audit.log(userId, 'PRODUCTS_BULK_UPDATED', `products:${ids.length}`, null, {
      action: dto.action,
      count: rows.length,
      ids,
    });
    return { ok: true, updated: rows.length };
  }

  /**
   * Bulk import from CSV rows. Prices and costs are decimal USD values
   * (e.g. "1.25"); the backend stores cents. A category name is created
   * when it does not exist yet.
   */
  async importCsv(rows: any[]) {
    if (!Array.isArray(rows) || rows.length === 0) throw new BadRequestException('CSV has no data rows');
    if (rows.length > 500) throw new BadRequestException('Import at most 500 rows at a time');
    const results: { row: number; name: string; ok: boolean; error?: string }[] = [];
    const categories = new Map((await this.categoryRepo.find()).map((c) => [c.name.trim().toLowerCase(), c.id]));
    let imported = 0;

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i] ?? {};
      const name = String(r.name ?? '').trim();
      try {
        if (!name) throw new BadRequestException('Name is required');
        const priceRaw = String(r.price ?? '').trim();
        const priceUsd = Number(priceRaw);
        if (priceRaw === '' || !Number.isFinite(priceUsd) || priceUsd < 0) throw new BadRequestException('Price must be a number, e.g. 1.25');

        let categoryId: number | null = null;
        const catName = String(r.category ?? r.categoryName ?? '').trim();
        if (catName) {
          const key = catName.toLowerCase();
          categoryId = categories.get(key) ?? null;
          if (!categoryId) {
            const saved = await this.categoryRepo.save(this.categoryRepo.create({ name: catName.slice(0, 100) }));
            categoryId = saved.id;
            categories.set(key, saved.id);
          }
        }

        const costRaw = String(r.cost ?? '').trim();
        const costUsd = costRaw === '' ? 0 : Number(costRaw);
        if (!Number.isFinite(costUsd) || costUsd < 0) throw new BadRequestException('Cost must be zero or more');

        const stock = r.stock === undefined || r.stock === '' ? 0 : Number(r.stock);
        const minStock = r.minStock === undefined || r.minStock === '' ? 0 : Number(r.minStock);
        if (!Number.isInteger(stock) || stock < 0) throw new BadRequestException('Stock must be a whole number, zero or more');
        if (!Number.isInteger(minStock) || minStock < 0) throw new BadRequestException('Minimum stock must be a whole number, zero or more');

        await this.create({
          name,
          barcode: String(r.barcode ?? '').trim() || null,
          categoryId,
          price: Math.round(priceUsd * 100),
          cost: Math.round(costUsd * 100),
          stock,
          minStock,
          active: true,
        });
        results.push({ row: i + 1, name, ok: true });
        imported++;
      } catch (e: any) {
        results.push({ row: i + 1, name, ok: false, error: e.message });
      }
    }
    return { imported, failed: rows.length - imported, results };
  }
}
