import { Controller, Get, Post, Body, Param, UseGuards, Request } from '@nestjs/common';
import { ShiftsService } from './shifts.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('shifts')
@UseGuards(JwtAuthGuard)
export class ShiftsController {
  constructor(private svc: ShiftsService) {}
  @Get('open') openShift(@Request() req: any) { return this.svc.findOpen(req.user.id); }
  @Post('open') open(@Request() req: any, @Body() body: any) { return this.svc.open(req.user.id, body); }
  @Post(':id/close') close(@Param('id') id: string, @Body() body: any, @Request() req: any) { return this.svc.close(+id, body, req.user); }
  @Get(':id/x-report') xReport(@Param('id') id: string, @Request() req: any) { return this.svc.xReport(+id, req.user); }
  @Get() findAll(@Request() req: any) { return this.svc.findAll(req.user); }
  @Get(':id') findOne(@Param('id') id: string, @Request() req: any) { return this.svc.findOne(+id, req.user); }
}
