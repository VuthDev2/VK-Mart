import { Entity, PrimaryGeneratedColumn, Column, UpdateDateColumn } from 'typeorm';

@Entity('settings')
export class Setting {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'shop_name', length: 200, default: 'VK Mart' })
  shopName: string;

  @Column({ type: 'varchar', length: 300, nullable: true })
  address: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  phone: string | null;

  @Column({ name: 'tax_rate', type: 'numeric', precision: 5, scale: 4, default: 0.1 })
  taxRate: string;

  @Column({ name: 'exchange_rate', type: 'numeric', precision: 12, scale: 4, default: 4100 })
  exchangeRate: string;

  @Column({ name: 'receipt_footer', type: 'varchar', length: 300, nullable: true })
  receiptFooter: string | null;

  @Column({ name: 'logo_url', type: 'varchar', length: 500, nullable: true })
  logoUrl: string | null;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  config: Record<string, any>;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
