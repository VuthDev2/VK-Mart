import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { PurchaseOrder, PurchaseItem, SupplierPayment, POStatus } from './entities/purchase-order.entity';
import { Product } from '../products/entities/product.entity';
import { StockMovement } from '../stock/entities/stock-movement.entity';
import { StockBatch } from '../stock/entities/stock-batch.entity';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class PurchaseOrdersService {
  constructor(
    @InjectRepository(PurchaseOrder) private poRepo: Repository<PurchaseOrder>,
    @InjectRepository(PurchaseItem) private itemRepo: Repository<PurchaseItem>,
    @InjectRepository(Product) private prodRepo: Repository<Product>,
    @InjectRepository(StockMovement) private smRepo: Repository<StockMovement>,
    private audit: AuditService,
    private ds: DataSource,
  ) {}

  async findAll() {
    const rows = await this.poRepo.find({ relations: ['items', 'supplier', 'payments'], order: { createdAt: 'DESC' } });
    return rows.map((p) => this.withTotal(p));
  }
  async findOne(id: number) {
    const po = await this.poRepo.findOne({ where: { id }, relations: ['items', 'supplier', 'payments'] });
    return po ? this.withTotal(po) : null;
  }

  private withTotal(po: PurchaseOrder) {
    const total = (po.items ?? []).reduce((sum, i) => sum + i.qtyOrdered * i.cost, 0);
    return Object.assign(po, { total });
  }

  async create(dto: any, userId: number) {
    if (!dto.supplierId) throw new BadRequestException('Supplier is required');
    if (!Array.isArray(dto.items) || dto.items.length === 0) throw new BadRequestException('Add at least one purchase item');
    for (const it of dto.items) {
      if (!it.productId) throw new BadRequestException('Select a product for every line');
      if (!Number.isInteger(Number(it.qty)) || Number(it.qty) <= 0) throw new BadRequestException('Quantity must be a positive whole number');
      if (!Number.isFinite(Number(it.cost)) || Number(it.cost) < 0) throw new BadRequestException('Cost must be zero or more');
    }
    const saved = await this.ds.transaction(async (manager) => {
      const supplierExists = await manager.query('SELECT id FROM suppliers WHERE id = $1', [Number(dto.supplierId)]);
      if (!supplierExists?.length) throw new BadRequestException('Supplier not found');
      const productIds: number[] = [...new Set<number>(dto.items.map((it: any) => Number(it.productId)))];
      const existingProducts = await manager.findBy(Product, productIds.map((id) => ({ id })));
      if (existingProducts.length !== productIds.length) {
        throw new BadRequestException('One or more products were not found');
      }
      const po = manager.create(PurchaseOrder, {
        supplierId: Number(dto.supplierId),
        createdById: userId,
        status: POStatus.OPEN,
        dueDate: dto.dueDate || null,
        invoiceNo: dto.invoiceNo ? String(dto.invoiceNo).trim().slice(0, 80) : null,
      });
      const s = await manager.save(po);
      for (const it of dto.items) {
        await manager.save(manager.create(PurchaseItem, {
          poId: s.id,
          productId: Number(it.productId),
          qtyOrdered: Number(it.qty),
          cost: Math.round(Number(it.cost)),
          batchNo: it.batchNo ? String(it.batchNo).trim().slice(0, 60) : null,
          expiryDate: it.expiryDate || null,
        }));
      }
      return s;
    });
    await this.audit.log(userId, 'PO_CREATED', `purchase-order:${saved.id}`, null, { supplierId: dto.supplierId, lines: dto.items.length });
    return this.findOne(saved.id);
  }

  async receive(id: number, dto: any, userId: number) {
    let inputItems: any[] = [];
    await this.ds.transaction(async (manager) => {
      const po = await manager.findOne(PurchaseOrder, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!po) throw new BadRequestException('Purchase order not found');
      if (po.status === POStatus.CANCELLED) throw new BadRequestException('Purchase order is cancelled');
      if (po.status === POStatus.RECEIVED) throw new BadRequestException('Purchase order is already fully received');

      const poItems = await manager.find(PurchaseItem, { where: { poId: po.id }, lock: { mode: 'pessimistic_write' } });
      // dto.items: [{ itemId, qtyReceived }] = total received to date for that line. Empty body receives all remaining.
      const input = Array.isArray(dto?.items) && dto.items.length > 0
        ? dto.items
        : poItems.map((i) => ({ itemId: i.id, qtyReceived: i.qtyOrdered }));
      inputItems = input;

      for (const r of input) {
        const item = poItems.find((i) => i.id === Number(r.itemId));
        if (!item) continue;
        const target = Math.round(Number(r.qtyReceived ?? 0));
        if (target < 0) throw new BadRequestException('Received quantity cannot be negative');
        if (target > item.qtyOrdered) throw new BadRequestException(`Cannot receive more than ordered for item #${item.id}`);
        const add = target - (item.qtyReceived ?? 0);
        if (add <= 0) continue;
        const prod = await manager.findOne(Product, { where: { id: item.productId }, lock: { mode: 'pessimistic_write' } });
        if (!prod) continue;
        // Weighted average cost across old stock and the newly received units.
        const oldStock = Math.max(0, prod.stock);
        const newStock = oldStock + add;
        prod.cost = Math.round((oldStock * prod.cost + add * item.cost) / newStock);
        prod.stock = newStock;
        await manager.save(prod);
        item.qtyReceived = target;
        await manager.save(item);
        await manager.save(manager.create(StockMovement, {
          productId: item.productId, qtyChange: add, reason: `PO #${po.id} received`, userId,
        }));
        const batchNo = r.batchNo ? String(r.batchNo).trim() : item.batchNo;
        const expiryDate = r.expiryDate || item.expiryDate;
        if (batchNo || expiryDate) {
          await manager.save(manager.create(StockBatch, {
            productId: item.productId,
            poId: po.id,
            batchNo: (batchNo || `PO-${po.id}`).slice(0, 60),
            expiryDate: expiryDate || null,
            qtyRemaining: add,
            cost: item.cost,
          }));
        }
      }
      const allReceived = poItems.every((i) => i.qtyReceived >= i.qtyOrdered);
      const anyReceived = poItems.some((i) => i.qtyReceived > 0);
      po.status = allReceived ? POStatus.RECEIVED : (anyReceived ? POStatus.PARTIAL : POStatus.OPEN);
      await manager.save(PurchaseOrder, { id: po.id, status: po.status });
    });

    await this.audit.log(userId, 'PO_RECEIVED', `purchase-order:${id}`, null, { items: inputItems });
    return this.findOne(id);
  }

  async addPayment(id: number, dto: { amount: number; method?: string; reference?: string }, userId: number) {
    const amount = Math.round(Number(dto.amount ?? 0));
    if (!Number.isFinite(amount) || amount <= 0) throw new BadRequestException('Payment amount must be greater than zero');
    await this.ds.transaction(async (manager) => {
      const po = await manager.findOne(PurchaseOrder, { where: { id }, relations: ['items'], lock: { mode: 'pessimistic_write' } });
      if (!po) throw new BadRequestException('Purchase order not found');
      const total = (po.items ?? []).reduce((sum, i) => sum + i.qtyOrdered * i.cost, 0);
      const nextPaid = Math.min(total, (po.paidAmount ?? 0) + amount);
      await manager.save(manager.create(SupplierPayment, {
        poId: po.id,
        amount,
        method: String(dto.method ?? 'CASH').toUpperCase().slice(0, 20),
        reference: dto.reference ? String(dto.reference).trim().slice(0, 100) : null,
        paidBy: userId,
      }));
      po.paidAmount = nextPaid;
      po.paymentStatus = nextPaid >= total ? 'PAID' : (nextPaid > 0 ? 'PARTIAL' : 'UNPAID');
      await manager.save(PurchaseOrder, { id: po.id, paidAmount: po.paidAmount, paymentStatus: po.paymentStatus });
    });
    await this.audit.log(userId, 'PO_PAYMENT_RECORDED', `purchase-order:${id}`, null, { amount, method: dto.method ?? 'CASH' });
    return this.findOne(id);
  }
}
