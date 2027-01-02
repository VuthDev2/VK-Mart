import { useState } from 'react';
import { Printer, Usb } from 'lucide-react';
import { Button, ErrorBanner, Modal } from '@/components/ui';
import { usd, khr, errMsg } from '@/lib/format';
import { buildEscPosReceipt, isWebSerialSupported, printEscPosViaSerial } from '@/lib/escpos';
import { useI18n } from '@/i18n';

export function ReceiptBody({ receipt, settings }: { receipt: any; settings: any }) {
  const { t } = useI18n();
  if (!receipt) return null;
  const rate = parseFloat(receipt.exchangeRate ?? settings?.exchangeRate ?? '4060');
  const vatPct = receipt.vatRateBps !== undefined ? receipt.vatRateBps / 100 : parseFloat(settings?.taxRate ?? '0.1') * 100;
  const payLabel = (p: any) => `${p.method}${p.method === 'CASH' ? ` (${p.currency})` : ''}`;
  return (
    <div id="receipt-print" className="mx-auto w-full max-w-[80mm] bg-white px-4 py-5 font-mono text-[11px] leading-relaxed text-slate-900" style={{ fontFamily: "'Noto Sans Khmer', 'Inter', monospace" }}>
      <div className="text-center">
        <img src={settings?.logoUrl || '/logo.png'} alt={settings?.shopName ?? 'VK Mart'} className="mx-auto mb-1.5 h-10 w-10 object-contain" />
        <div className="text-[15px] font-bold tracking-wide">{settings?.shopName ?? 'VK Mart'}</div>
        {settings?.address && <div className="text-[10px] text-slate-600">{settings.address}</div>}
        {settings?.phone && <div className="text-[10px] text-slate-600">Tel: {settings.phone}</div>}
      </div>
      <div className="my-2.5 border-t border-dashed border-slate-400" />
      <div className="space-y-0.5">
        <div className="flex justify-between"><span>{t('Receipt')}</span><span className="font-semibold">{receipt.receiptNo}</span></div>
        <div className="flex justify-between"><span>{t('Date')}</span><span>{new Date(receipt.createdAt).toLocaleString()}</span></div>
        <div className="flex justify-between"><span>{t('Cashier')}</span><span>{receipt.cashier?.name ?? '—'}</span></div>
        {receipt.customer && <div className="flex justify-between"><span>{t('Customer')}</span><span>{receipt.customer.name}</span></div>}
      </div>
      <div className="my-2.5 border-t border-dashed border-slate-400" />
      <div className="space-y-1">
        {(receipt.items ?? []).map((it: any) => (
          <div key={it.id ?? `${it.name}-${it.price}`}>
            <div className="flex justify-between gap-2">
              <span className="min-w-0 break-words">{it.name}</span>
              <span className="shrink-0">{usd(it.price * it.qty)}</span>
            </div>
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>{it.qty} × {usd(it.price)}</span>
              {it.refundedQty > 0 && <span>{t('refunded {n}', { n: it.refundedQty })}</span>}
            </div>
          </div>
        ))}
      </div>
      <div className="my-2.5 border-t border-dashed border-slate-400" />
      <div className="space-y-0.5">
        <div className="flex justify-between"><span>{t('Subtotal')}</span><span>{usd(receipt.subtotal)}</span></div>
        {receipt.discount - (receipt.couponDiscount ?? 0) > 0 && <div className="flex justify-between"><span>{t('Discount')}</span><span>-{usd(receipt.discount - (receipt.couponDiscount ?? 0))}</span></div>}
        {(receipt.couponDiscount ?? 0) > 0 && <div className="flex justify-between"><span>{t('Coupon {code}', { code: receipt.couponCode ?? '' })}</span><span>-{usd(receipt.couponDiscount)}</span></div>}
        <div className="flex justify-between"><span>VAT ({vatPct}%)</span><span>{usd(receipt.tax)}</span></div>
        <div className="mt-1 flex justify-between border-t border-slate-300 pt-1 text-[13px] font-bold"><span>{t('TOTAL')}</span><span>{usd(receipt.total)}</span></div>
        <div className="flex justify-between text-[10px] text-slate-600"><span>{t('In Riel')}</span><span>{khr(receipt.totalKhr ?? Math.round((receipt.total / 100) * rate))}</span></div>
        <div className="flex justify-between text-[10px] text-slate-500"><span>{t('Exchange rate')}</span><span>1 USD = {rate.toLocaleString()} KHR</span></div>
      </div>
      <div className="my-2.5 border-t border-dashed border-slate-400" />
      <div className="space-y-0.5">
        {(receipt.payments ?? []).map((p: any, idx: number) => (
          <div key={p.id ?? idx} className="flex justify-between">
            <span>{payLabel(p)}</span>
            <span>{p.currency === 'USD' ? usd(p.amount) : khr(p.amount)}</span>
          </div>
        ))}
        {receipt.changeUsd > 0 && (
          <>
            <div className="flex justify-between font-semibold"><span>{t('Change (USD)')}</span><span>{usd(receipt.changeUsd)}</span></div>
            <div className="flex justify-between text-[10px] text-slate-600"><span>{t('Change (KHR)')}</span><span>{khr(receipt.changeKhr)}</span></div>
          </>
        )}
      </div>
      <div className="my-2.5 border-t border-dashed border-slate-400" />
      <div className="text-center">
        <div className="text-[10px] text-slate-600">{settings?.receiptFooter ?? 'Thank you for shopping with us!'}</div>
        <div className="mt-1 text-[10px] text-slate-400">Thank you · អរគុណ</div>
      </div>
    </div>
  );
}

export default function ReceiptModal({ receipt, settings, onClose, onNewSale, closeLabel }: {
  receipt: any; settings: any; onClose: () => void; onNewSale?: () => void; closeLabel?: string;
}) {
  const { t } = useI18n();
  const [printingEscPos, setPrintingEscPos] = useState(false);
  const [escPosErr, setEscPosErr] = useState('');
  const hw = settings?.config?.hardware;
  const showEscPos = isWebSerialSupported() && hw?.printerEnabled !== false && hw?.printerConnection === 'USB_ESC_POS';

  const handleEscPos = async () => {
    setPrintingEscPos(true);
    setEscPosErr('');
    try {
      const hasCash = (receipt?.payments ?? []).some((p: any) => p.method === 'CASH');
      const bytes = buildEscPosReceipt(receipt, settings, {
        paperWidth: '80mm',
        cut: hw?.paperCut !== false,
        openDrawer: Boolean(hw?.openDrawerOnCash && hasCash),
      });
      await printEscPosViaSerial(bytes);
    } catch (e) {
      setEscPosErr(errMsg(e));
    } finally {
      setPrintingEscPos(false);
    }
  };

  return (
    <Modal
      title={t('Receipt')}
      subtitle={receipt?.receiptNo}
      onClose={onClose}
      width="max-w-sm"
      bodyClassName="bg-slate-50 p-4"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{closeLabel ?? t('Close')}</Button>
          {onNewSale && <Button onClick={onNewSale}>{t('New Sale')}</Button>}
          {showEscPos && (
            <Button variant="secondary" loading={printingEscPos} icon={<Usb size={15} />} onClick={handleEscPos}>
              ESC/POS
            </Button>
          )}
          <Button icon={<Printer size={16} />} onClick={() => window.print()}>{t('Print receipt')}</Button>
        </>
      }
    >
      {escPosErr && <div className="mb-3"><ErrorBanner message={escPosErr} /></div>}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <ReceiptBody receipt={receipt} settings={settings} />
      </div>
    </Modal>
  );
}
