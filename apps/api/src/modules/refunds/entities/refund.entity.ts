import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, OneToMany, CreateDateColumn } from 'typeorm';
import { Currency, PaymentMethod, Sale } from '../../sales/entities/sale.entity';
import { User } from '../../users/entities/user.entity';

@Entity('refunds')
export class Refund {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'sale_id' })
  saleId: number;

  @ManyToOne(() => Sale)
  @JoinColumn({ name: 'sale_id' })
  sale: Sale;

  @Column({ length: 300 })
  reason: string;

  @Column({ type: 'int', comment: 'refund amount cents' })
  amount: number;

  @Column({ type: 'enum', enum: PaymentMethod, default: PaymentMethod.CASH, comment: 'how the money went back' })
  method: PaymentMethod;

  @Column({ type: 'enum', enum: Currency, default: Currency.USD, comment: 'currency paid back; amount stays in USD cents' })
  currency: Currency;

  @Column({ name: 'approved_by' })
  approvedById: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'approved_by' })
  approvedBy: User;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @OneToMany(() => RefundItem, (i) => i.refund, { cascade: true })
  items: RefundItem[];
}

@Entity('refund_items')
export class RefundItem {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'refund_id' })
  refundId: number;

  @ManyToOne(() => Refund, (r) => r.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'refund_id' })
  refund: Refund;

  @Column({ name: 'sale_item_id' })
  saleItemId: number;

  @Column({ type: 'int' })
  qty: number;

  @Column({ default: true })
  resellable: boolean;
}
