import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Refund, RefundItem } from './entities/refund.entity';
import { Currency, PaymentMethod, Sale, SaleItem, SaleStatus } from '../sales/entities/sale.entity';
import { Product } from '../products/entities/product.entity';
import { StockMovement } from '../stock/entities/stock-movement.entity';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class RefundsService {
  constructor(
    @InjectRepository(Refund) private refundRepo: Repository<Refund>,
    @InjectRepository(RefundItem) private riRepo: Repository<RefundItem>,
    @InjectRepository(Sale) private saleRepo: Repository<Sale>,
    @InjectRepository(SaleItem) private siRepo: Repository<SaleItem>,
    @InjectRepository(Product) private prodRepo: Repository<Product>,
    @InjectRepository(StockMovement) private smRepo: Repository<StockMovement>,
    private audit: AuditService,
    private ds: DataSource,
  ) {}

  async create(dto: any, userId: number, reasonInput?: string) {
    const reason = String(dto.reason ?? reasonInput ?? '').trim();
    if (!reason) throw new BadRequestException('A refund reason is required');
    if (!Array.isArray(dto.items) || dto.items.length === 0) throw new BadRequestException('Select at least one item to refund');

    const method = (dto.method ?? 'CASH') as PaymentMethod;
    const currency = (dto.currency ?? 'USD') as Currency;

    const { savedRefund, saleId, refundAmount } = await this.ds.transaction(async (manager) => {
      const sale = await manager.findOne(Sale, { where: { id: dto.saleId }, lock: { mode: 'pessimistic_write' } });
      if (!sale) throw new BadRequestException('Sale not found');
      if (sale.status === SaleStatus.VOIDED) throw new BadRequestException('A voided sale cannot be refunded');
      const saleItems = await manager.find(SaleItem, { where: { saleId: sale.id } });

      // The tax rate charged on the original sale. Refunds include their share of VAT.
      // When the sale was 100% discounted (taxable <= 0 or total <= 0), refund amount is 0.
      const taxable = sale.subtotal - sale.discount;
      const ratio = taxable > 0 && sale.total > 0 ? sale.total / taxable : 0;

      // Aggregate duplicate saleItemId entries so quantity caps cannot be bypassed.
      const mergedItems = new Map<number, { saleItem: SaleItem; qty: number; resellable: boolean }>();
      for (const r of dto.items) {
        const si = saleItems.find((i) => i.id === Number(r.saleItemId));
        if (!si) throw new BadRequestException('Sale item not found');
        const qty = Math.round(Number(r.qty ?? 0));
        if (!Number.isInteger(qty) || qty <= 0) continue;
        const prev = mergedItems.get(si.id);
        mergedItems.set(si.id, {
          saleItem: si,
          qty: (prev?.qty ?? 0) + qty,
          resellable: (prev?.resellable ?? true) && (r.resellable ?? true),
        });
      }

      const itemsToRefund = [...mergedItems.values()];
      if (itemsToRefund.length === 0) throw new BadRequestException('Select at least one item to refund');

      let refundAmount = 0;
      for (const r of itemsToRefund) {
        const available = r.saleItem.qty - (r.saleItem.refundedQty ?? 0);
        if (r.qty > available) throw new BadRequestException(`Cannot refund more than ${available} of ${r.saleItem.name}`);
        refundAmount += Math.round(r.saleItem.price * r.qty * ratio);
      }

      // Cap cumulative refunds against the original sale total.
      const priorRefunds = await manager.find(Refund, { where: { saleId: sale.id } });
      const alreadyRefundedAmount = priorRefunds.reduce((sum, rf) => sum + (rf.amount ?? 0), 0);
      const remainingRefundable = Math.max(0, sale.total - alreadyRefundedAmount);
      refundAmount = Math.min(refundAmount, remainingRefundable);

      const refund = manager.create(Refund, {
        saleId: sale.id, reason, amount: refundAmount, approvedById: userId, method, currency,
      });
      const savedRefund = await manager.save(refund);

      for (const r of itemsToRefund) {
        await manager.save(manager.create(RefundItem, {
          refundId: savedRefund.id, saleItemId: r.saleItem.id, qty: r.qty, resellable: r.resellable,
        }));
        r.saleItem.refundedQty = (r.saleItem.refundedQty ?? 0) + r.qty;
        await manager.save(r.saleItem);

        if (r.resellable && r.saleItem.productId) {
          const prod = await manager.findOne(Product, { where: { id: r.saleItem.productId }, lock: { mode: 'pessimistic_write' } });
          if (prod) {
            prod.stock += r.qty;
            await manager.save(prod);
            await manager.save(manager.create(StockMovement, {
              productId: r.saleItem.productId, qtyChange: r.qty, reason: `Refund #${savedRefund.id}`, userId,
            }));
          }
        }
      }

      const allRefunded = saleItems.every((i) => (i.refundedQty ?? 0) >= i.qty);
      const anyRefunded = saleItems.some((i) => (i.refundedQty ?? 0) > 0);
      sale.status = allRefunded ? SaleStatus.REFUNDED : (anyRefunded ? SaleStatus.PARTIALLY_REFUNDED : sale.status);
      await manager.save(sale);
      return { savedRefund, saleId: sale.id, refundAmount };
    });

    await this.audit.log(userId, 'REFUND_CREATED', `sale:${saleId}`, null, { refundId: savedRefund.id, amount: refundAmount, method, currency, reason });
    return this.refundRepo.findOne({ where: { id: savedRefund.id }, relations: ['items', 'sale'] });
  }

  async findAll() { return this.refundRepo.find({ order: { createdAt: 'DESC' }, relations: ['items', 'sale'] }); }
}
