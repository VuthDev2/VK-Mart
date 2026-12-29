import { Controller, Get, Post, Put, Delete, Body, Param, ParseIntPipe, UseGuards } from '@nestjs/common';
import { SuppliersService } from './suppliers.service';
import { SupplierDto } from './dto/supplier.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('suppliers')
@UseGuards(JwtAuthGuard)
export class SuppliersController {
  constructor(private svc: SuppliersService) {}
  @Get() findAll() { return this.svc.findAll(); }
  @Get(':id') findOne(@Param('id', ParseIntPipe) id: number) { return this.svc.findOne(id); }
  @Post() @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER') create(@Body() body: SupplierDto) { return this.svc.create(body); }
  @Put(':id') @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER') update(@Param('id', ParseIntPipe) id: number, @Body() body: SupplierDto) { return this.svc.update(id, body); }
  @Delete(':id') @UseGuards(RolesGuard) @Roles('MANAGER', 'OWNER') remove(@Param('id', ParseIntPipe) id: number) { return this.svc.remove(id); }
}
