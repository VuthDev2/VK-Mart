import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { CouponsService } from './coupons.service';
import { CreateCouponDto, UpdateCouponDto, ValidateCouponDto } from './dto/coupon.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('coupons')
@UseGuards(JwtAuthGuard)
export class CouponsController {
  constructor(private svc: CouponsService) {}

  /** Any signed-in user (a cashier too) can check a code at the till. */
  @Post('validate')
  validate(@Body() body: ValidateCouponDto) {
    return this.svc.preview(body.code, body.subtotal);
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles('MANAGER', 'OWNER')
  findAll() {
    return this.svc.findAll();
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles('MANAGER', 'OWNER')
  create(@Body() body: CreateCouponDto) {
    return this.svc.create(body);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles('MANAGER', 'OWNER')
  update(@Param('id', ParseIntPipe) id: number, @Body() body: UpdateCouponDto) {
    return this.svc.update(id, body);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles('MANAGER', 'OWNER')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.svc.remove(id);
  }
}
