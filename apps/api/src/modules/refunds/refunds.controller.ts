import { Controller, Get, Post, Body, UseGuards, Request } from '@nestjs/common';
import { RefundsService } from './refunds.service';
import { CreateRefundDto } from './dto/refund.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('refunds')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('MANAGER', 'OWNER')
export class RefundsController {
  constructor(private svc: RefundsService) {}
  @Get() findAll() { return this.svc.findAll(); }
  @Post() create(@Body() body: CreateRefundDto, @Request() req: any) { return this.svc.create(body, req.user.id, body.reason); }
}
