import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';

export enum ShiftStatus {
  OPEN = 'OPEN',
  CLOSED = 'CLOSED',
}

@Entity('shifts')
export class Shift {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'user_id' })
  userId: number;

  @Column({ name: 'opened_at', type: 'timestamptz', default: () => 'NOW()' })
  openedAt: Date;

  @Column({ name: 'closed_at', type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  @Column({ name: 'opening_cash_usd', type: 'int', default: 0 })
  openingCashUsd: number;

  @Column({ name: 'opening_cash_khr', type: 'int', default: 0 })
  openingCashKhr: number;

  @Column({ name: 'counted_cash_usd', type: 'int', nullable: true })
  countedCashUsd: number | null;

  @Column({ name: 'counted_cash_khr', type: 'int', nullable: true })
  countedCashKhr: number | null;

  @Column({ name: 'expected_cash_usd', type: 'int', nullable: true })
  expectedCashUsd: number | null;

  @Column({ name: 'expected_cash_khr', type: 'int', nullable: true })
  expectedCashKhr: number | null;

  @Column({ name: 'variance_usd', type: 'int', nullable: true })
  varianceUsd: number | null;

  @Column({ name: 'variance_khr', type: 'int', nullable: true })
  varianceKhr: number | null;

  @Column({ type: 'enum', enum: ShiftStatus, default: ShiftStatus.OPEN })
  status: ShiftStatus;
}
