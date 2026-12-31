import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';

@Entity('petty_cash_expenses')
export class PettyCashExpense {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'shift_id', type: 'int', nullable: true })
  shiftId: number | null;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'user_id' })
  userId: number;

  @Column({ length: 60 })
  category: string;

  @Column({ length: 300 })
  description: string;

  @Column({ length: 10, default: 'USD' })
  currency: 'USD' | 'KHR';

  @Column({ type: 'int' })
  amount: number;

  @Column({ name: 'amount_usd_cents', type: 'int', default: 0 })
  amountUsdCents: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
