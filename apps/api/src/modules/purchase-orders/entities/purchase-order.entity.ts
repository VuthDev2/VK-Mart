import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, OneToMany, CreateDateColumn } from 'typeorm';
import { Supplier } from '../../suppliers/entities/supplier.entity';
import { User } from '../../users/entities/user.entity';

export enum POStatus {
  OPEN = 'OPEN',
  PARTIAL = 'PARTIAL',
  RECEIVED = 'RECEIVED',
  CANCELLED = 'CANCELLED',
}

@Entity('purchase_orders')
export class PurchaseOrder {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Supplier)
  @JoinColumn({ name: 'supplier_id' })
  supplier: Supplier;

  @Column({ name: 'supplier_id' })
  supplierId: number;

  @Column({ type: 'enum', enum: POStatus, default: POStatus.OPEN })
  status: POStatus;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by' })
  createdByUser: User;

  @Column({ name: 'created_by' })
  createdById: number;

  @Column({ name: 'payment_status', length: 20, default: 'UNPAID' })
  paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID';

  @Column({ name: 'paid_amount', type: 'int', default: 0 })
  paidAmount: number;

  @Column({ name: 'due_date', type: 'date', nullable: true })
  dueDate: string | null;

  @Column({ name: 'invoice_no', type: 'varchar', length: 80, nullable: true })
  invoiceNo: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @OneToMany(() => PurchaseItem, (i) => i.purchaseOrder, { cascade: true })
  items: PurchaseItem[];

  @OneToMany(() => SupplierPayment, (p) => p.purchaseOrder)
  payments: SupplierPayment[];
}

@Entity('purchase_items')
export class PurchaseItem {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => PurchaseOrder, (po) => po.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'po_id' })
  purchaseOrder: PurchaseOrder;

  @Column({ name: 'po_id' })
  poId: number;

  @Column({ name: 'product_id' })
  productId: number;

  @Column({ name: 'qty_ordered', type: 'int' })
  qtyOrdered: number;

  @Column({ name: 'qty_received', type: 'int', default: 0 })
  qtyReceived: number;

  @Column({ type: 'int', comment: 'cost in cents' })
  cost: number;

  @Column({ name: 'batch_no', type: 'varchar', length: 60, nullable: true })
  batchNo: string | null;

  @Column({ name: 'expiry_date', type: 'date', nullable: true })
  expiryDate: string | null;
}

@Entity('supplier_payments')
export class SupplierPayment {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => PurchaseOrder, (po) => po.payments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'po_id' })
  purchaseOrder: PurchaseOrder;

  @Column({ name: 'po_id' })
  poId: number;

  @Column({ type: 'int' })
  amount: number;

  @Column({ length: 20, default: 'CASH' })
  method: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  reference: string | null;

  @Column({ name: 'paid_by', type: 'int', nullable: true })
  paidBy: number | null;

  @CreateDateColumn({ name: 'paid_at' })
  paidAt: Date;
}
