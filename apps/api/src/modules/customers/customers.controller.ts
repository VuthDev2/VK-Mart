import { Controller, Get, Post, Put, Body, Param, Query, UseGuards } from '@nestjs/common';
import { CustomersService } from './customers.service';
import { CustomerDto } from './dto/customer.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@Controller('customers')
@UseGuards(JwtAuthGuard)
export class CustomersController {
  constructor(private svc: CustomersService) {}
  @Get() findAll(@Query() q: any) { return this.svc.findAll(q); }
  @Get(':id') findOne(@Param('id') id: string) { return this.svc.findOne(+id); }
  @Get(':id/history') history(@Param('id') id: string) { return this.svc.history(+id); }
  @Post() create(@Body() body: CustomerDto) { return this.svc.create(body); }
  @Put(':id') update(@Param('id') id: string, @Body() body: CustomerDto) { return this.svc.update(+id, body); }
}
