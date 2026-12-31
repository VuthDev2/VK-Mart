import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ShiftsService } from './shifts.service';
import { ShiftsController } from './shifts.controller';
import { Shift } from './entities/shift.entity';
import { Sale } from '../sales/entities/sale.entity';
import { Refund } from '../refunds/entities/refund.entity';
import { PettyCashExpense } from '../accounting/entities/petty-cash-expense.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Shift, Sale, Refund, PettyCashExpense])],
  providers: [ShiftsService],
  controllers: [ShiftsController],
  exports: [ShiftsService],
})
export class ShiftsModule {}
