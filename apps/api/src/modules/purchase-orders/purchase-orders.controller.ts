import { Controller, Get, Post, Body, Param, ParseIntPipe, UseGuards, Request } from '@nestjs/common';
import { PurchaseOrdersService } from './purchase-orders.service';
import { CreatePurchaseOrderDto, ReceivePurchaseOrderDto } from './dto/purchase-order.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('purchase-orders')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('MANAGER', 'OWNER')
export class PurchaseOrdersController {
  constructor(private svc: PurchaseOrdersService) {}
  @Get() findAll() { return this.svc.findAll(); }
  @Get(':id') findOne(@Param('id', ParseIntPipe) id: number) { return this.svc.findOne(id); }
  @Post() create(@Body() body: CreatePurchaseOrderDto, @Request() req: any) { return this.svc.create(body, req.user.id); }
  @Post(':id/receive') receive(@Param('id', ParseIntPipe) id: number, @Body() body: ReceivePurchaseOrderDto, @Request() req: any) { return this.svc.receive(id, body, req.user.id); }
  @Post(':id/payments') addPayment(@Param('id', ParseIntPipe) id: number, @Body() body: any, @Request() req: any) { return this.svc.addPayment(id, body, req.user.id); }
}
