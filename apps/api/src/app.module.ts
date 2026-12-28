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
import { Customer } from './modules/customers/entities/customer.entity';
import { Supplier } from './modules/suppliers/entities/supplier.entity';
import { PurchaseOrder, PurchaseItem } from './modules/purchase-orders/entities/purchase-order.entity';
import { Shift } from './modules/shifts/entities/shift.entity';
import { Sale, SaleItem, Payment } from './modules/sales/entities/sale.entity';
import { StockMovement } from './modules/stock/entities/stock-movement.entity';
import { Refund, RefundItem } from './modules/refunds/entities/refund.entity';
import { AuditLog } from './modules/audit/entities/audit-log.entity';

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
        User, Setting, Category, Product, Customer, Supplier, PurchaseOrder, PurchaseItem,
        Shift, Sale, SaleItem, Payment, StockMovement, Refund, RefundItem, AuditLog,
      ],
      synchronize: true,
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
    RefundsModule,
    StockModule,
    AuditModule,
    ReportsModule,
    DashboardModule,
    SeedModule,
  ],
})
export class AppModule {}
