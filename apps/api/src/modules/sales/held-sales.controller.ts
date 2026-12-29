import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Request, UseGuards } from '@nestjs/common';
import { HeldSalesService } from './held-sales.service';
import { CreateHeldSaleDto } from './dto/held-sale.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@Controller('held-sales')
@UseGuards(JwtAuthGuard)
export class HeldSalesController {
  constructor(private svc: HeldSalesService) {}

  @Get() findAll(@Request() req: any) {
    return this.svc.findAll(req.user);
  }

  @Get(':id') findOne(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.svc.findOne(id, req.user);
  }

  @Post() create(@Body() body: CreateHeldSaleDto, @Request() req: any) {
    return this.svc.create(body, req.user);
  }

  @Delete(':id') remove(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.svc.remove(id, req.user);
  }
}
