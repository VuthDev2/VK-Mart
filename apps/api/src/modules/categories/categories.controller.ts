import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { CategoriesService } from './categories.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('categories')
@UseGuards(JwtAuthGuard)
export class CategoriesController {
  constructor(private svc: CategoriesService) {}
  @Get() findAll() { return this.svc.findAll(); }
  @Post() @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER') create(@Body() body: any) { return this.svc.create(body); }
  @Put(':id') @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER') update(@Param('id') id: string, @Body() body: any) { return this.svc.update(+id, body); }
  @Delete(':id') @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER') remove(@Param('id') id: string) { return this.svc.remove(+id); }
}
