import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SalesService } from './sales.service';
import { SalesController } from './sales.controller';
import { PricingService } from './pricing.service';
import { Sale, SaleItem, Payment } from './entities/sale.entity';
import { Product } from '../products/entities/product.entity';
import { StockMovement } from '../stock/entities/stock-movement.entity';
import { SettingsModule } from '../settings/settings.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [TypeOrmModule.forFeature([Sale, SaleItem, Payment, Product, StockMovement]), SettingsModule, AuditModule],
  providers: [SalesService, PricingService],
  controllers: [SalesController],
  exports: [SalesService],
})
export class SalesModule {}
