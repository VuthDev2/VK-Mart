import { Injectable } from '@nestjs/common';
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
    const s = await this.get();
    Object.assign(s, dto);
    return this.repo.save(s);
  }
}
