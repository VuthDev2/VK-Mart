import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, ParseIntPipe } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { PromotionsService } from './promotions.service';

@Controller('promotions')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PromotionsController {
  constructor(private svc: PromotionsService) {}

  @Get()
  findAll() {
    return this.svc.findAll();
  }

  @Get('active')
  findActive() {
    return this.svc.findActive();
  }

  @Post()
  @Roles('MANAGER', 'OWNER')
  create(@Body() body: any) {
    return this.svc.create(body);
  }

  @Patch(':id')
  @Roles('MANAGER', 'OWNER')
  update(@Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.svc.update(id, body);
  }

  @Delete(':id')
  @Roles('MANAGER', 'OWNER')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.svc.remove(id);
  }
}
