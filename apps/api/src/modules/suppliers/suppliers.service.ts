import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Supplier } from './entities/supplier.entity';

@Injectable()
export class SuppliersService {
  constructor(@InjectRepository(Supplier) private repo: Repository<Supplier>) {}
  findAll() { return this.repo.find({ order: { name: 'ASC' } }); }
  findOne(id: number) { return this.repo.findOne({ where: { id } }); }
  create(dto: any) { return this.repo.save(this.repo.create(dto)); }
  update(id: number, dto: any) { return this.repo.save(Object.assign(new Supplier(), { id }, dto)); }
  remove(id: number) { return this.repo.delete(id); }
}
