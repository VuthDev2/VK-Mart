import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

export enum CouponType {
  PERCENT = 'PERCENT',
  AMOUNT = 'AMOUNT',
}

@Entity('coupons')
export class Coupon {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 40, unique: true })
  code: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  description: string | null;

  @Column({ type: 'enum', enum: CouponType, default: CouponType.PERCENT })
  type: CouponType;

  @Column({ type: 'int', comment: 'percent (1-100) for PERCENT, USD cents for AMOUNT' })
  value: number;

  @Column({ name: 'min_subtotal', type: 'int', default: 0, comment: 'minimum subtotal in USD cents' })
  minSubtotal: number;

  @Column({ name: 'max_discount', type: 'int', nullable: true, comment: 'cap in USD cents' })
  maxDiscount: number | null;

  @Column({ type: 'boolean', default: true })
  active: boolean;

  @Column({ name: 'starts_at', type: 'timestamptz', nullable: true })
  startsAt: Date | null;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt: Date | null;

  @Column({ name: 'usage_limit', type: 'int', nullable: true })
  usageLimit: number | null;

  @Column({ name: 'used_count', type: 'int', default: 0 })
  usedCount: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
