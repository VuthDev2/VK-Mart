import { Controller, Get, Post, Body, Param, Query, UseGuards, Request, Headers } from '@nestjs/common';
import { SalesService } from './sales.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('sales')
@UseGuards(JwtAuthGuard)
export class SalesController {
  constructor(private svc: SalesService) {}
  @Get() findAll(@Query() q: any, @Request() req: any) { return this.svc.findAll(q, req.user); }
  @Get(':id') findOne(@Param('id') id: string, @Request() req: any) { return this.svc.findOne(+id, req.user); }
  @Post() create(@Body() body: any, @Request() req: any, @Headers('idempotency-key') idempotencyKey?: string) {
    if (idempotencyKey) body.idempotencyKey = body.idempotencyKey ?? idempotencyKey;
    return this.svc.create(body, req.user);
  }
  @Post(':id/void') @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER') voidSale(@Param('id') id: string, @Body() body: any, @Request() req: any) {
    return this.svc.voidSale(+id, req.user, body?.reason ?? '');
  }
}
