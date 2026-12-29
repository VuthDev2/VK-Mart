import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { Shift } from '../../shifts/entities/shift.entity';
import { Customer } from '../../customers/entities/customer.entity';
import { User } from '../../users/entities/user.entity';

export type HeldSaleItem = { productId: number; name: string; price: number; qty: number };

@Entity('held_sales')
export class HeldSale {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'shift_id', type: 'int', nullable: true })
  shiftId: number | null;

  @ManyToOne(() => Shift, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'shift_id' })
  shift?: Shift | null;

  @Column({ name: 'cashier_id' })
  cashierId: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'cashier_id' })
  cashier?: User;

  @Column({ name: 'customer_id', type: 'int', nullable: true })
  customerId: number | null;

  @ManyToOne(() => Customer, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'customer_id' })
  customer?: Customer | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  label: string | null;

  @Column({ type: 'int', default: 0, comment: 'manual discount cents' })
  discount: number;

  @Column({ type: 'jsonb' })
  items: HeldSaleItem[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
