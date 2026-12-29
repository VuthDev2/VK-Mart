import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuditService } from './audit.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('audit')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('OWNER')
export class AuditController {
  constructor(private svc: AuditService) {}
  @Get() findAll(@Query() q: any) {
    if (q?.page !== undefined || q?.limit !== undefined || q?.search) return this.svc.findPage(q);
    return this.svc.findAll();
  }
}
