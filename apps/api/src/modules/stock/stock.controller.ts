import { Controller, Get, Post, Body, ParseIntPipe, Query, UseGuards, Request } from '@nestjs/common';
import { StockService } from './stock.service';
import { AdjustStockDto, StockCountDto } from './dto/stock.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('stock')
@UseGuards(JwtAuthGuard)
export class StockController {
  constructor(private svc: StockService) {}
  @Get('movements') movements(@Query('productId', new ParseIntPipe({ optional: true })) pid?: number) { return this.svc.movements(pid); }
  @Get('expiring') expiring(@Query('days', new ParseIntPipe({ optional: true })) days?: number) { return this.svc.expiringBatches(days ?? 45); }
  @Post('adjustments') @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER') adjust(@Body() body: AdjustStockDto, @Request() req: any) { return this.svc.adjust(body, req.user.id); }
  @Post('count') @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER') count(@Body() body: StockCountDto, @Request() req: any) { return this.svc.countApply(body.items, req.user.id); }
}
