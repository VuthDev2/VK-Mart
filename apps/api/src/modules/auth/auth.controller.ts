import { Controller, Post, Body, Get, UseGuards, Request, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { ChangePasswordDto, LoginDto, PinLoginDto, RefreshTokenDto } from './dto/login.dto';
import { LoginThrottle } from './login-throttle';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService, private throttle: LoginThrottle) {}

  @Post('login')
  async login(@Body() body: LoginDto, @Request() req: any) {
    return this.guardedLogin(`${req.ip ?? 'unknown'}:${String(body.username).toLowerCase()}`, () =>
      this.auth.login(body.username, body.password),
    );
  }

  @Post('login-pin')
  async loginPin(@Body() body: PinLoginDto, @Request() req: any) {
    return this.guardedLogin(`pin:${req.ip ?? 'unknown'}`, () => this.auth.loginWithPin(body.pin));
  }

  @Post('verify-pin')
  @UseGuards(JwtAuthGuard)
  async verifyPin(@Body() body: PinLoginDto, @Request() req: any) {
    return this.guardedLogin(`override:${req.user?.id ?? req.ip ?? 'unknown'}`, () => this.auth.verifyManagerPin(body.pin));
  }

  @Post('refresh')
  refresh(@Body() body: RefreshTokenDto) {
    return this.auth.refresh(body.refreshToken);
  }

  @Post('logout')
  logout(@Body() body: Partial<RefreshTokenDto>) {
    return this.auth.logout(body?.refreshToken);
  }

  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  changePassword(@Body() body: ChangePasswordDto, @Request() req: any) {
    return this.auth.changePassword(req.user.id, body.currentPassword, body.newPassword);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Request() req: any) {
    return req.user;
  }

  /** Count a failed sign-in and block after too many tries from the same key. */
  private async guardedLogin(key: string, login: () => Promise<any>) {
    this.throttle.assertAllowed(key);
    try {
      const result = await login();
      this.throttle.reset(key);
      return result;
    } catch (err) {
      if (err instanceof UnauthorizedException) this.throttle.recordFailure(key);
      throw err;
    }
  }
}
