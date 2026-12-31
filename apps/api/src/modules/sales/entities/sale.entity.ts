import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, OneToMany, CreateDateColumn } from 'typeorm';
import { Shift } from '../../shifts/entities/shift.entity';
import { Customer } from '../../customers/entities/customer.entity';
import { User } from '../../users/entities/user.entity';

export enum SaleStatus {
  PAID = 'PAID',
  PARTIALLY_REFUNDED = 'PARTIALLY_REFUNDED',
  REFUNDED = 'REFUNDED',
  VOIDED = 'VOIDED',
}

@Entity('sales')
export class Sale {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'receipt_no', length: 30, unique: true })
  receiptNo: string;

  @ManyToOne(() => Shift)
  @JoinColumn({ name: 'shift_id' })
  shift: Shift;

  @Column({ name: 'shift_id' })
  shiftId: number;

  @ManyToOne(() => Customer, { nullable: true })
  @JoinColumn({ name: 'customer_id' })
  customer: Customer | null;

  @Column({ name: 'customer_id', type: 'int', nullable: true })
  customerId: number | null;

  @Column({ name: 'cashier_id' })
  cashierId: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'cashier_id' })
  cashier: User;

  @Column({ type: 'int', default: 0, comment: 'subtotal cents' })
  subtotal: number;

  @Column({ type: 'int', default: 0, comment: 'discount cents' })
  discount: number;

  @Column({ name: 'coupon_id', type: 'int', nullable: true })
  couponId: number | null;

  @Column({ name: 'coupon_code', type: 'varchar', length: 40, nullable: true })
  couponCode: string | null;

  @Column({ name: 'coupon_discount', type: 'int', default: 0, comment: 'coupon discount cents, included in discount' })
  couponDiscount: number;

  @Column({ type: 'int', default: 0, comment: 'tax cents' })
  tax: number;

  @Column({ type: 'int', default: 0, comment: 'total cents' })
  total: number;

  @Column({ name: 'exchange_rate', type: 'numeric', precision: 12, scale: 4, default: 4100 })
  exchangeRate: string;

  @Column({ type: 'enum', enum: SaleStatus, default: SaleStatus.PAID })
  status: SaleStatus;

  @Column({ name: 'vat_rate_bps', type: 'int', default: 1000, comment: 'VAT rate in basis points at time of sale' })
  vatRateBps: number;

  @Column({ name: 'total_khr', type: 'int', default: 0, comment: 'total rounded to nearest 100 KHR' })
  totalKhr: number;

  @Column({ name: 'change_usd', type: 'int', default: 0, comment: 'cash change in USD cents' })
  changeUsd: number;

  @Column({ name: 'change_khr', type: 'int', default: 0, comment: 'cash change in KHR, rounded to nearest 100' })
  changeKhr: number;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 64, nullable: true, unique: true })
  idempotencyKey: string | null;

  @Column({ name: 'manager_override_by', type: 'int', nullable: true })
  managerOverrideBy: number | null;

  @Column({ name: 'override_reason', type: 'varchar', length: 200, nullable: true })
  overrideReason: string | null;

  @Column({ name: 'loyalty_points_earned', type: 'int', default: 0 })
  loyaltyPointsEarned: number;

  @Column({ name: 'loyalty_points_redeemed', type: 'int', default: 0 })
  loyaltyPointsRedeemed: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @OneToMany(() => SaleItem, (i) => i.sale, { cascade: true })
  items: SaleItem[];

  @OneToMany(() => Payment, (p) => p.sale, { cascade: true })
  payments: Payment[];
}

@Entity('sale_items')
export class SaleItem {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Sale, (s) => s.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'sale_id' })
  sale: Sale;

  @Column({ name: 'sale_id' })
  saleId: number;

  @Column({ name: 'product_id', type: 'int', nullable: true })
  productId: number | null;

  @Column({ name: 'name', length: 200 })
  name: string;

  @Column({ type: 'int', comment: 'price at time of sale cents' })
  price: number;

  @Column({ name: 'cost_price', type: 'int', default: 0, comment: 'cost snapshot at sale cents' })
  costPrice: number;

  @Column({ name: 'unit_name', type: 'varchar', length: 40, nullable: true })
  unitName: string | null;

  @Column({ name: 'unit_qty', type: 'int', default: 1 })
  unitQty: number;

  @Column({ type: 'int' })
  qty: number;

  @Column({ name: 'refunded_qty', type: 'int', default: 0 })
  refundedQty: number;
}

export enum PaymentMethod {
  CASH = 'CASH',
  KHQR = 'KHQR',
  CARD = 'CARD',
  CREDIT = 'CREDIT',
}

export enum Currency {
  USD = 'USD',
  KHR = 'KHR',
}

@Entity('payments')
export class Payment {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Sale, (s) => s.payments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'sale_id' })
  sale: Sale;

  @Column({ name: 'sale_id' })
  saleId: number;

  @Column({ type: 'enum', enum: PaymentMethod })
  method: PaymentMethod;

  @Column({ type: 'enum', enum: Currency })
  currency: Currency;

  @Column({ type: 'int', comment: 'amount in currency minor units: cents for USD, whole for KHR' })
  amount: number;
}
