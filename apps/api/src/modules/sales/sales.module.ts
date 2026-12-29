import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SalesService } from './sales.service';
import { SalesController } from './sales.controller';
import { PricingService } from './pricing.service';
import { Sale, SaleItem, Payment } from './entities/sale.entity';
import { HeldSale } from './entities/held-sale.entity';
import { HeldSalesController } from './held-sales.controller';
import { HeldSalesService } from './held-sales.service';
import { Product } from '../products/entities/product.entity';
import { StockMovement } from '../stock/entities/stock-movement.entity';
import { SettingsModule } from '../settings/settings.module';
import { AuditModule } from '../audit/audit.module';
import { CouponsModule } from '../coupons/coupons.module';

@Module({
  imports: [TypeOrmModule.forFeature([Sale, SaleItem, Payment, HeldSale, Product, StockMovement]), SettingsModule, AuditModule, CouponsModule],
  providers: [SalesService, PricingService, HeldSalesService],
  controllers: [SalesController, HeldSalesController],
  exports: [SalesService, HeldSalesService],
})
export class SalesModule {}
