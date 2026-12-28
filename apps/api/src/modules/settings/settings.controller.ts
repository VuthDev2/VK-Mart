import { Controller, Get, Put, Body, UseGuards } from '@nestjs/common';
import { SettingsService } from './settings.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('settings')
export class SettingsController {
  constructor(private svc: SettingsService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  get() { return this.svc.get(); }

  @Put()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('OWNER')
  update(@Body() body: any) { return this.svc.update(body); }
}
