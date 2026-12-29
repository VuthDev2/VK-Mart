import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, Role } from './entities/user.entity';

const SAFE_USER_FIELDS: (keyof User)[] = ['id', 'name', 'username', 'role', 'active', 'createdAt'];

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private repo: Repository<User>) {}

  private sanitize(u: User) {
    return {
      id: u.id,
      name: u.name,
      username: u.username,
      pin: u.pin ?? null,
      role: u.role,
      active: u.active,
      createdAt: u.createdAt,
    };
  }

  findAll() {
    return this.repo.find({ select: ['id', 'name', 'username', 'pin', 'role', 'active', 'createdAt'] });
  }

  findOne(id: number) {
    return this.repo.findOne({ where: { id }, select: SAFE_USER_FIELDS });
  }

  async create(dto: any) {
    if (!dto.password || String(dto.password).length < 6) {
      throw new BadRequestException('Password must be at least 6 characters');
    }
    const hash = await bcrypt.hash(dto.password, 10);
    const u = this.repo.create({
      name: dto.name,
      username: dto.username,
      pin: dto.pin ?? null,
      passwordHash: hash,
      role: dto.role ?? Role.CASHIER,
      active: dto.active ?? true,
    });
    const saved = await this.repo.save(u);
    return this.sanitize(saved);
  }

  async update(id: number, dto: any) {
    const u = await this.repo.findOne({ where: { id }, select: [...SAFE_USER_FIELDS, 'pin'] });
    if (!u) throw new NotFoundException('User not found');
    if (dto.name !== undefined) u.name = dto.name;
    if (dto.username !== undefined) u.username = dto.username;
    if (dto.pin !== undefined) u.pin = dto.pin;
    if (dto.role !== undefined) u.role = dto.role;
    if (dto.active !== undefined) u.active = dto.active;
    if (dto.password) u.passwordHash = await bcrypt.hash(dto.password, 10);
    const saved = await this.repo.save(u);
    return this.sanitize(saved);
  }

  remove(id: number) { return this.repo.update(id, { active: false }); }
}
