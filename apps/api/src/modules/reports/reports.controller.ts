import { Controller, Get, Query, UseGuards, Post, Body } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('MANAGER', 'OWNER')
export class ReportsController {
  constructor(private svc: ReportsService) {}
  @Get('x') x(@Query('shiftId') shiftId: string) { return this.svc.x(+shiftId); }
  @Get('z') @Roles('OWNER') z(@Query('date') date?: string) { return this.svc.z(date); }
  @Post('z') @Roles('OWNER') zPost(@Body() body: any) { return this.svc.z(body?.date); }
  @Get('sales') sales(@Query() q: any) { return this.svc.salesByDate(q.from, q.to); }
  @Get('by-product') byProduct(@Query() q: any) { return this.svc.salesByProduct(q.from, q.to); }
  @Get('by-cashier') byCashier(@Query() q: any) { return this.svc.salesByCashier(q.from, q.to); }
  @Get('daily') daily(@Query() q: any) { return this.svc.dailySeries(q.from, q.to); }
  @Get('pnl') pnl(@Query() q: any) { return this.svc.profitAndLoss(q.from, q.to); }
}
