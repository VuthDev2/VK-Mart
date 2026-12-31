import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PettyCashExpense } from './entities/petty-cash-expense.entity';
import { PettyCashService } from './petty-cash.service';
import { PettyCashController } from './petty-cash.controller';
import { SettingsModule } from '../settings/settings.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [TypeOrmModule.forFeature([PettyCashExpense]), SettingsModule, AuditModule],
  providers: [PettyCashService],
  controllers: [PettyCashController],
  exports: [PettyCashService],
})
export class AccountingModule {}
