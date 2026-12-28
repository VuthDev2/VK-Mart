import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, Role } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private repo: Repository<User>) {}

  findAll() { return this.repo.find({ select: ['id', 'name', 'username', 'pin', 'role', 'active', 'createdAt'] }); }
  findOne(id: number) { return this.repo.findOne({ where: { id } }); }

  async create(dto: any) {
    const hash = await bcrypt.hash(dto.password ?? '123456', 10);
    const u = this.repo.create({ name: dto.name, username: dto.username, pin: dto.pin ?? null, passwordHash: hash, role: dto.role ?? Role.CASHIER, active: dto.active ?? true });
    return this.repo.save(u);
  }

  async update(id: number, dto: any) {
    const u = await this.repo.findOne({ where: { id } });
    if (!u) return null;
    if (dto.name !== undefined) u.name = dto.name;
    if (dto.username !== undefined) u.username = dto.username;
    if (dto.pin !== undefined) u.pin = dto.pin;
    if (dto.role !== undefined) u.role = dto.role;
    if (dto.active !== undefined) u.active = dto.active;
    if (dto.password) u.passwordHash = await bcrypt.hash(dto.password, 10);
    return this.repo.save(u);
  }

  remove(id: number) { return this.repo.update(id, { active: false }); }
}
