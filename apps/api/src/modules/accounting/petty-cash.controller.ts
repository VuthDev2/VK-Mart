import { Controller, Get, Post, Delete, Body, Param, Query, UseGuards, Request, ParseIntPipe } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { PettyCashService } from './petty-cash.service';

@Controller('petty-cash')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PettyCashController {
  constructor(private svc: PettyCashService) {}

  @Get()
  findAll(@Query('shiftId') shiftId?: string, @Query('from') from?: string, @Query('to') to?: string) {
    return this.svc.findAll({ shiftId: shiftId ? Number(shiftId) : undefined, from, to });
  }

  @Post()
  create(@Body() body: any, @Request() req: any) {
    return this.svc.create(body, req.user);
  }

  @Delete(':id')
  @Roles('MANAGER', 'OWNER')
  remove(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.svc.remove(id, req.user);
  }
}
