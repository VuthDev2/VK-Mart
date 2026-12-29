import { BadRequestException, Controller, Get, Post, Body, Param, ParseIntPipe, Query, UseGuards, Request, Headers } from '@nestjs/common';
import { SalesService } from './sales.service';
import { CreateSaleDto, VoidSaleDto } from './dto/sale.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('sales')
@UseGuards(JwtAuthGuard)
export class SalesController {
  constructor(private svc: SalesService) {}
  @Get() findAll(@Query() q: any, @Request() req: any) {
    // With ?page= or ?limit= the response is { items, total, page, limit }.
    // Without them the response stays a plain array for existing callers.
    if (q?.page !== undefined || q?.limit !== undefined) {
      const result = this.svc.findPage(q, req.user);
      return result.then((r) => ({ items: r.items, total: r.total, page: r.page, limit: r.limit }));
    }
    return this.svc.findAll(q, req.user);
  }
  @Get(':id') findOne(@Param('id', ParseIntPipe) id: number, @Request() req: any) { return this.svc.findOne(id, req.user); }
  @Post() create(@Body() body: CreateSaleDto, @Request() req: any, @Headers('idempotency-key') idempotencyKey?: string) {
    if (idempotencyKey) {
      if (idempotencyKey.length > 64) {
        throw new BadRequestException('idempotency-key header must be at most 64 characters');
      }
      body.idempotencyKey = body.idempotencyKey ?? idempotencyKey;
    }
    return this.svc.create(body, req.user);
  }
  @Post(':id/void') @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER') voidSale(@Param('id', ParseIntPipe) id: number, @Body() body: VoidSaleDto, @Request() req: any) {
    return this.svc.voidSale(id, req.user, body.reason);
  }
}
