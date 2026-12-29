import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Setting } from './entities/setting.entity';

@Injectable()
export class SettingsService {
  constructor(@InjectRepository(Setting) private repo: Repository<Setting>) {}

  async get(): Promise<Setting> {
    let s = await this.repo.findOne({ where: {} });
    if (!s) {
      s = this.repo.create({});
      await this.repo.save(s);
    }
    return s;
  }

  async update(dto: Partial<Setting>): Promise<Setting> {
    if (dto.taxRate !== undefined) {
      const tax = Number(dto.taxRate);
      if (!Number.isFinite(tax) || tax < 0 || tax > 1) {
        throw new BadRequestException('Tax rate must be between 0 and 1');
      }
    }
    if (dto.exchangeRate !== undefined) {
      const rate = Number(dto.exchangeRate);
      if (!Number.isFinite(rate) || rate <= 0) {
        throw new BadRequestException('Exchange rate must be greater than zero');
      }
    }
    if (dto.logoUrl !== undefined && dto.logoUrl !== null && dto.logoUrl !== '') {
      const url = String(dto.logoUrl).trim();
      if (!url.startsWith('/') && !/^https?:\/\//i.test(url)) {
        throw new BadRequestException('Logo URL must start with http://, https://, or /');
      }
      dto.logoUrl = url;
    }
    const s = await this.get();
    Object.assign(s, dto);
    return this.repo.save(s);
  }
}
