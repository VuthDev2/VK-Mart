import { BadRequestException, Injectable, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';
import { User, Role } from '../users/entities/user.entity';
import { RefreshToken } from './entities/refresh-token.entity';

const REFRESH_TOKEN_DAYS = Math.max(1, parseInt(process.env.REFRESH_TOKEN_DAYS ?? '30', 10) || 30);

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(
    @InjectRepository(User) private users: Repository<User>,
    @InjectRepository(RefreshToken) private refreshTokens: Repository<RefreshToken>,
    private jwt: JwtService,
  ) {}

  async onModuleInit() {
    await this.seedOwner();
    await this.pruneExpiredTokens();
  }

  async validate(username: string, password: string): Promise<User> {
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.username = :username', { username })
      .getOne();
    if (!user || !user.active) throw new UnauthorizedException('Invalid credentials');
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');
    return user;
  }

  async login(username: string, password: string) {
    const user = await this.validate(username, password);
    return this.issueSession(user);
  }

  async loginWithPin(pin: string) {
    const user = await this.users.findOne({ where: { pin } });
    if (!user || !user.active) throw new UnauthorizedException('Wrong PIN.');
    return this.issueSession(user);
  }

  /** Verify a Manager/Owner PIN for an in-screen override without changing the active session. */
  async verifyManagerPin(pin: string) {
    const user = await this.users.findOne({ where: { pin } });
    if (!user || !user.active) throw new UnauthorizedException('Invalid manager PIN.');
    if (![Role.MANAGER, Role.OWNER].includes(user.role)) {
      throw new UnauthorizedException('PIN does not belong to a Manager or Owner.');
    }
    return { managerId: user.id, name: user.name, role: user.role };
  }

  /** Exchange a valid refresh token for a new access token and a rotated refresh token. */
  async refresh(refreshToken: string) {
    const row = await this.refreshTokens.findOne({
      where: { tokenHash: this.hashToken(refreshToken) },
      relations: ['user'],
    });
    if (!row || row.revokedAt || row.expiresAt.getTime() <= Date.now() || !row.user?.active) {
      throw new UnauthorizedException('Session expired. Sign in again.');
    }
    const revoked = await this.refreshTokens.update(
      { id: row.id, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
    if (!revoked.affected) {
      throw new UnauthorizedException('Session expired. Sign in again.');
    }
    return this.issueSession(row.user);
  }

  async logout(refreshToken?: string) {
    if (refreshToken) {
      await this.refreshTokens.update({ tokenHash: this.hashToken(refreshToken) }, { revokedAt: new Date() });
    }
    return { ok: true };
  }

  async changePassword(userId: number, currentPassword: string, newPassword: string) {
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.id = :id', { id: userId })
      .getOne();
    if (!user || !user.active) throw new UnauthorizedException('Sign in again.');
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw new BadRequestException('Current password is not correct.');
    if (currentPassword === newPassword) throw new BadRequestException('The new password must be different.');
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await this.users.save(user);
    // Other devices must sign in again after a password change. This device gets a fresh session.
    await this.refreshTokens.update({ userId, revokedAt: IsNull() }, { revokedAt: new Date() });
    return this.issueSession(user);
  }

  async seedOwner() {
    if (process.env.NODE_ENV === 'production' && process.env.SEED_ADMIN !== 'true') return;
    const exists = await this.users.findOne({ where: { username: 'admin' } });
    if (!exists) {
      const hash = await bcrypt.hash('admin123', 10);
      const u = this.users.create({ name: 'Owner', username: 'admin', passwordHash: hash, role: Role.OWNER, active: true });
      await this.users.save(u);
    }
  }

  private async issueSession(user: User) {
    const access_token = this.jwt.sign({
      sub: user.id, role: user.role, username: user.username, name: user.name,
    });
    const refresh_token = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);
    await this.refreshTokens.save(this.refreshTokens.create({
      userId: user.id,
      tokenHash: this.hashToken(refresh_token),
      expiresAt,
    }));
    return {
      access_token,
      refresh_token,
      user: { id: user.id, name: user.name, username: user.username, role: user.role },
    };
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private async pruneExpiredTokens() {
    await this.refreshTokens.delete({ expiresAt: LessThan(new Date()) });
  }
}
