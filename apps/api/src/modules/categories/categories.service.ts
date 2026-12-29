import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from './entities/category.entity';

@Injectable()
export class CategoriesService {
  constructor(@InjectRepository(Category) private repo: Repository<Category>) {}
  findAll() { return this.repo.find({ order: { name: 'ASC' } }); }
  findOne(id: number) { return this.repo.findOne({ where: { id } }); }
  async create(dto: any) {
    try {
      return await this.repo.save(this.repo.create(dto));
    } catch (err: any) {
      if (err?.code === '23505') throw new BadRequestException('Category name already exists');
      throw err;
    }
  }
  async update(id: number, dto: any) {
    const existing = await this.repo.findOne({ where: { id } });
    if (!existing) throw new NotFoundException('Category not found');
    try {
      await this.repo.update(id, dto);
      return this.repo.findOne({ where: { id } });
    } catch (err: any) {
      if (err?.code === '23505') throw new BadRequestException('Category name already exists');
      throw err;
    }
  }
  async remove(id: number) {
    try {
      return await this.repo.delete(id);
    } catch (err: any) {
      if (err?.code === '23503') throw new BadRequestException('Cannot delete category that is used by products');
      throw err;
    }
  }
}
