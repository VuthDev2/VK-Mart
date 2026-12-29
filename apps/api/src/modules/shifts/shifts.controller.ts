import { Controller, Get, Post, Body, Param, ParseIntPipe, UseGuards, Request } from '@nestjs/common';
import { ShiftsService } from './shifts.service';
import { CloseShiftDto, OpenShiftDto } from './dto/shift.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@Controller('shifts')
@UseGuards(JwtAuthGuard)
export class ShiftsController {
  constructor(private svc: ShiftsService) {}
  @Get('open') openShift(@Request() req: any) { return this.svc.findOpen(req.user.id); }
  @Post('open') open(@Request() req: any, @Body() body: OpenShiftDto) { return this.svc.open(req.user.id, body); }
  @Post(':id/close') close(@Param('id', ParseIntPipe) id: number, @Body() body: CloseShiftDto, @Request() req: any) { return this.svc.close(id, body, req.user); }
  @Get(':id/x-report') xReport(@Param('id', ParseIntPipe) id: number, @Request() req: any) { return this.svc.xReport(id, req.user); }
  @Get() findAll(@Request() req: any) { return this.svc.findAll(req.user); }
  @Get(':id') findOne(@Param('id', ParseIntPipe) id: number, @Request() req: any) { return this.svc.findOne(id, req.user); }
}
