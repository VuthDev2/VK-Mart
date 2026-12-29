import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from './entities/audit-log.entity';

@Injectable()
export class AuditService {
  constructor(@InjectRepository(AuditLog) private repo: Repository<AuditLog>) {}
  log(userId: number | null, action: string, record?: string, oldValue?: any, newValue?: any) {
    return this.repo.save(this.repo.create({
      userId, action, record: record ?? null,
      oldValue: oldValue ? JSON.stringify(oldValue) : null,
      newValue: newValue ? JSON.stringify(newValue) : null,
    }));
  }
  findAll() { return this.repo.find({ order: { createdAt: 'DESC' }, take: 500, relations: ['user'] }); }

  /** One page of audit logs, optionally filtered by action, record or user name. */
  async findPage(query: { page?: string; limit?: string; search?: string }) {
    const page = Math.max(1, parseInt(String(query?.page ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(query?.limit ?? '25'), 10) || 25));
    const qb = this.repo.createQueryBuilder('a')
      .leftJoinAndSelect('a.user', 'u')
      .orderBy('a.createdAt', 'DESC');
    if (query?.search) {
      qb.where('a.action ILIKE :s OR a.record ILIKE :s OR u.name ILIKE :s', { s: `%${query.search}%` });
    }
    const total = await qb.getCount();
    const items = await qb.skip((page - 1) * limit).take(limit).getMany();
    return { items, total, page, limit };
  }
}
