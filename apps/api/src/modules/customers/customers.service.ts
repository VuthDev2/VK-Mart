import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Customer } from './entities/customer.entity';
import { Sale } from '../sales/entities/sale.entity';

@Injectable()
export class CustomersService {
  constructor(
    @InjectRepository(Customer) private repo: Repository<Customer>,
    @InjectRepository(Sale) private sales: Repository<Sale>,
  ) {}
  findAll(q?: { search?: string }) {
    if (q?.search) return this.repo.createQueryBuilder('c').where('c.name ILIKE :s OR c.phone ILIKE :s', { s: `%${q.search}%` }).getMany();
    return this.repo.find({ order: { name: 'ASC' } });
  }
  findOne(id: number) { return this.repo.findOne({ where: { id } }); }
  create(dto: any) { return this.repo.save(this.repo.create(dto)); }
  async update(id: number, dto: any) {
    const existing = await this.repo.findOne({ where: { id } });
    if (!existing) throw new NotFoundException('Customer not found');
    Object.assign(existing, dto);
    return this.repo.save(existing);
  }
  async settleCredit(id: number, amountCents: number) {
    const existing = await this.repo.findOne({ where: { id } });
    if (!existing) throw new NotFoundException('Customer not found');
    const pay = Math.max(0, Math.round(Number(amountCents) || 0));
    existing.creditBalance = Math.max(0, (existing.creditBalance ?? 0) - pay);
    return this.repo.save(existing);
  }
  history(id: number) { return this.sales.find({ where: { customerId: id }, order: { createdAt: 'DESC' }, relations: ['items', 'payments'] }); }
}
