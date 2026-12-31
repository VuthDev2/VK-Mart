import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('customers')
export class Customer {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 200 })
  name: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  phone: string | null;

  @Column({ name: 'loyalty_points', type: 'int', default: 0 })
  loyaltyPoints: number;

  @Column({ name: 'credit_balance', type: 'int', default: 0, comment: 'store tab owed in cents' })
  creditBalance: number;

  @Column({ name: 'credit_limit', type: 'int', default: 0, comment: 'max store tab in cents' })
  creditLimit: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
