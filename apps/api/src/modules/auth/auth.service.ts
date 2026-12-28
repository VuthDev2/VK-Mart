import { Injectable, UnauthorizedException, OnModuleInit } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, Role } from '../users/entities/user.entity';

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(
    @InjectRepository(User) private users: Repository<User>,
    private jwt: JwtService,
  ) {}

  async onModuleInit() {
    await this.seedOwner();
  }

  async validate(username: string, password: string): Promise<User> {
    const user = await this.users.findOne({ where: { username } });
    if (!user || !user.active) throw new UnauthorizedException('Invalid credentials');
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');
    return user;
  }

  async login(username: string, password: string) {
    const user = await this.validate(username, password);
    const payload = { sub: user.id, role: user.role, username: user.username, name: user.name };
    return { access_token: this.jwt.sign(payload), user: { id: user.id, name: user.name, username: user.username, role: user.role } };
  }

  async seedOwner() {
    const exists = await this.users.findOne({ where: { username: 'admin' } });
    if (!exists) {
      const hash = await bcrypt.hash('admin123', 10);
      const u = this.users.create({ name: 'Owner', username: 'admin', passwordHash: hash, role: Role.OWNER, active: true });
      await this.users.save(u);
    }
  }
}
