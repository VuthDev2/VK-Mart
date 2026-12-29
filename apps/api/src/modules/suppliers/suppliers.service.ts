import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Supplier } from './entities/supplier.entity';

@Injectable()
export class SuppliersService {
  constructor(@InjectRepository(Supplier) private repo: Repository<Supplier>) {}
  findAll() { return this.repo.find({ order: { name: 'ASC' } }); }
  findOne(id: number) { return this.repo.findOne({ where: { id } }); }
  create(dto: any) { return this.repo.save(this.repo.create(dto)); }
  async update(id: number, dto: any) {
    const existing = await this.repo.findOne({ where: { id } });
    if (!existing) throw new NotFoundException('Supplier not found');
    Object.assign(existing, dto);
    return this.repo.save(existing);
  }
  async remove(id: number) {
    try {
      return await this.repo.delete(id);
    } catch (err: any) {
      if (err?.code === '23503') {
        throw new BadRequestException('Cannot delete supplier with existing purchase orders');
      }
      throw err;
    }
  }
}
