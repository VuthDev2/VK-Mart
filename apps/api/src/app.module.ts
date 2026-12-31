import dotenv from 'dotenv';
dotenv.config();
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { SettingsModule } from './modules/settings/settings.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { ProductsModule } from './modules/products/products.module';
import { CustomersModule } from './modules/customers/customers.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { PurchaseOrdersModule } from './modules/purchase-orders/purchase-orders.module';
import { ShiftsModule } from './modules/shifts/shifts.module';
import { SalesModule } from './modules/sales/sales.module';
import { RefundsModule } from './modules/refunds/refunds.module';
import { StockModule } from './modules/stock/stock.module';
import { AuditModule } from './modules/audit/audit.module';
import { ReportsModule } from './modules/reports/reports.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { SeedModule } from './modules/seed/seed.module';
import { User } from './modules/users/entities/user.entity';
import { Setting } from './modules/settings/entities/setting.entity';
import { Category } from './modules/categories/entities/category.entity';
import { Product } from './modules/products/entities/product.entity';
import { ProductUnit } from './modules/products/entities/product-unit.entity';
import { Customer } from './modules/customers/entities/customer.entity';
import { Supplier } from './modules/suppliers/entities/supplier.entity';
import { PurchaseOrder, PurchaseItem, SupplierPayment } from './modules/purchase-orders/entities/purchase-order.entity';
import { Shift } from './modules/shifts/entities/shift.entity';
import { Sale, SaleItem, Payment } from './modules/sales/entities/sale.entity';
import { HeldSale } from './modules/sales/entities/held-sale.entity';
import { StockMovement } from './modules/stock/entities/stock-movement.entity';
import { StockBatch } from './modules/stock/entities/stock-batch.entity';
import { Refund, RefundItem } from './modules/refunds/entities/refund.entity';
import { AuditLog } from './modules/audit/entities/audit-log.entity';
import { RefreshToken } from './modules/auth/entities/refresh-token.entity';
import { Coupon } from './modules/coupons/entities/coupon.entity';
import { CouponsModule } from './modules/coupons/coupons.module';
import { PettyCashExpense } from './modules/accounting/entities/petty-cash-expense.entity';
import { AccountingModule } from './modules/accounting/accounting.module';
import { Promotion } from './modules/promotions/entities/promotion.entity';
import { PromotionsModule } from './modules/promotions/promotions.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DATABASE_HOST ?? '127.0.0.1',
      port: parseInt(process.env.DATABASE_PORT ?? '5432', 10),
      username: process.env.DATABASE_USER ?? 'macos',
      password: process.env.DATABASE_PASSWORD ?? '',
      database: process.env.DATABASE_NAME ?? 'retailpoint',
      entities: [
        User, Setting, Category, Product, ProductUnit, Customer, Supplier, PurchaseOrder, PurchaseItem, SupplierPayment,
        Shift, Sale, SaleItem, Payment, HeldSale, StockMovement, StockBatch, Refund, RefundItem, AuditLog,
        RefreshToken, Coupon, PettyCashExpense, Promotion,
      ],
      // Schema changes go through SQL migrations (npm run db:migrate).
      // Set DATABASE_SYNCHRONIZE=true only for local experiments.
      synchronize: process.env.DATABASE_SYNCHRONIZE === 'true',
    }),
    AuthModule,
    UsersModule,
    SettingsModule,
    CategoriesModule,
    ProductsModule,
    CustomersModule,
    SuppliersModule,
    PurchaseOrdersModule,
    ShiftsModule,
    SalesModule,
    CouponsModule,
    RefundsModule,
    StockModule,
    AuditModule,
    ReportsModule,
    DashboardModule,
    AccountingModule,
    PromotionsModule,
    SeedModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
