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
}
