import { useEffect, useState } from 'react';
import api from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { Badge, Button, EmptyState, ErrorBanner, Field, Modal, PageHeader, Spinner, statusTone } from '@/components/ui';
import ReceiptModal from '@/components/shared/ReceiptModal';
import { errMsg, fmtDateTime, usd } from '@/lib/format';
import { useI18n } from '@/i18n';
import { Eye, Printer, RotateCcw, Ban, Search } from 'lucide-react';

const PAGE_SIZE = 25;

export default function SalesHistory() {
  const { user } = useAuth();
  const { t } = useI18n();
  const canManage = user?.role === 'MANAGER' || user?.role === 'OWNER';
  const [sales, setSales] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [receiptQuery, setReceiptQuery] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState<any>(null);
  const [receipt, setReceipt] = useState<any>(null);
  const [refundSale, setRefundSale] = useState<any>(null);
  const [voidSale, setVoidSale] = useState<any>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const load = async (targetPage = page, silent = false, filters?: { receipt?: string; from?: string; to?: string }) => {
    if (!silent) setLoading(true);
    setError('');
    const qReceipt = filters?.receipt !== undefined ? filters.receipt : receiptQuery;
    const qFrom = filters?.from !== undefined ? filters.from : from;
    const qTo = filters?.to !== undefined ? filters.to : to;
    try {
      const [s, st] = await Promise.all([
        api.get('/sales', { params: { receipt: qReceipt || undefined, from: qFrom || undefined, to: qTo || undefined, page: targetPage, limit: PAGE_SIZE } }),
        api.get('/settings'),
      ]);
      const items = s.data.items ?? [];
      setSales(items);
      setTotal(s.data.total ?? items.length);
      setPage(targetPage);
      setSettings(st.data);
      if (detail) setDetail(items.find((x: any) => x.id === detail.id) ?? null);
    } catch (e) { setError(errMsg(e)); }
    finally { if (!silent) setLoading(false); }
  };
  useEffect(() => { load(1); }, []);

  const refresh = async () => { await load(page, true); };
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="p-4 lg:p-8">
      <PageHeader title={t('Sales History')} subtitle={canManage ? t('Find receipts, reprint, refund or void a sale') : t('Find your receipts and reprint them')} />
      <ErrorBanner message={error} />

      <div className="card mb-5 p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <div className="flex-1">
            <label className="label">{t('Receipt number')}</label>
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input className="input pl-10" placeholder="e.g. RP-20261228-0001" value={receiptQuery} onChange={(e) => setReceiptQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load(1)} />
            </div>
          </div>
          <div className="w-full md:w-44">
            <label className="label">{t('From')}</label>
            <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="w-full md:w-44">
            <label className="label">{t('To')}</label>
            <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <Button onClick={() => load(1)} icon={<Search size={16} />}>{t('Search')}</Button>
          <Button variant="secondary" onClick={() => { setReceiptQuery(''); setFrom(''); setTo(''); load(1, false, { receipt: '', from: '', to: '' }); }}>{t('Reset')}</Button>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex justify-center p-12"><Spinner /></div>
        ) : sales.length === 0 ? (
          <EmptyState title={t('No sales found')} description={t('Try another receipt number or date range.')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                  <th className="px-5 py-3 font-medium">{t('Receipt')}</th>
                  <th className="px-5 py-3 font-medium">{t('Date')}</th>
                  {canManage && <th className="px-5 py-3 font-medium">{t('Cashier')}</th>}
                  <th className="px-5 py-3 font-medium">{t('Items')}</th>
                  <th className="px-5 py-3 font-medium">{t('Status')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('Total')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {sales.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-semibold text-emerald-700">{s.receiptNo}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-500">{fmtDateTime(s.createdAt)}</td>
                    {canManage && <td className="whitespace-nowrap px-5 py-3 text-slate-700">{s.cashier?.name ?? '—'}</td>}
                    <td className="whitespace-nowrap px-5 py-3 text-slate-500">{s.items?.reduce((a: number, i: any) => a + i.qty, 0) ?? 0}</td>
                    <td className="px-5 py-3"><Badge tone={statusTone(s.status)}>{s.status.replace('_', ' ')}</Badge></td>
                    <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-slate-900">{usd(s.total)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button onClick={() => setDetail(s)} className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800" title={t('View details')} aria-label={t('View details')}><Eye size={17} /></button>
                        <button onClick={() => setReceipt(s)} className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800" title={t('Receipt preview / reprint')} aria-label={t('Receipt preview / reprint')}><Printer size={17} /></button>
                        {canManage && s.status !== 'VOIDED' && s.status !== 'REFUNDED' && (
                          <button onClick={() => setRefundSale(s)} className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-amber-600 hover:bg-amber-50" title={t('Refund items')} aria-label={t('Refund items')}><RotateCcw size={17} /></button>
                        )}
                        {canManage && s.status !== 'VOIDED' && (
                          <button onClick={() => setVoidSale(s)} className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-red-600 hover:bg-red-50" title={t('Void sale')} aria-label={t('Void sale')}><Ban size={17} /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {total > PAGE_SIZE && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-500 sm:flex-row">
            <span>{t('Showing {from}–{to} of {total}', { from: (page - 1) * PAGE_SIZE + 1, to: Math.min(page * PAGE_SIZE, total), total })}</span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" disabled={loading || page <= 1} onClick={() => load(page - 1)}>{t('Previous')}</Button>
              <span>{t('Page {page} of {pages}', { page, pages: lastPage })}</span>
              <Button size="sm" variant="secondary" disabled={loading || page >= lastPage} onClick={() => load(page + 1)}>{t('Next')}</Button>
            </div>
          </div>
        )}
      </div>

      {detail && (
        <Modal
          title={t('Sale {no}', { no: detail.receiptNo })}
          subtitle={t('{date} · Cashier {name}', { date: fmtDateTime(detail.createdAt), name: detail.cashier?.name ?? '—' })}
          onClose={() => setDetail(null)}
          width="max-w-2xl"
          footer={<>
            <Button variant="secondary" onClick={() => setDetail(null)}>{t('Close')}</Button>
            <Button icon={<Printer size={16} />} onClick={() => { setReceipt(detail); }}>{t('Receipt')}</Button>
          </>}
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusTone(detail.status)}>{detail.status.replace('_', ' ')}</Badge>
              <span className="text-xs text-slate-500">{t('Exchange rate: 1 USD = {rate} KHR', { rate: Number(detail.exchangeRate).toLocaleString() })}</span>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs text-slate-500">
                  <tr><th className="px-4 py-2.5 font-medium">{t('Item')}</th><th className="px-4 py-2.5 text-right font-medium">{t('Price')}</th><th className="px-4 py-2.5 text-right font-medium">{t('Qty')}</th><th className="px-4 py-2.5 text-right font-medium">{t('Refunded')}</th><th className="px-4 py-2.5 text-right font-medium">{t('Line total')}</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detail.items?.map((it: any) => (
                    <tr key={it.id}>
                      <td className="px-4 py-2.5 font-medium text-slate-800">{it.name}</td>
                      <td className="px-4 py-2.5 text-right text-slate-600">{usd(it.price)}</td>
                      <td className="px-4 py-2.5 text-right text-slate-600">{it.qty}</td>
                      <td className="px-4 py-2.5 text-right text-slate-600">{it.refundedQty ?? 0}</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-slate-900">{usd(it.price * it.qty)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-4 text-sm space-y-1.5">
                <div className="flex justify-between text-slate-600"><span>{t('Subtotal')}</span><span>{usd(detail.subtotal)}</span></div>
                <div className="flex justify-between text-slate-600"><span>{t('Discount')}</span><span>-{usd(detail.discount)}</span></div>
                <div className="flex justify-between text-slate-600"><span>VAT</span><span>{usd(detail.tax)}</span></div>
                <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold text-slate-900"><span>{t('Total')}</span><span>{usd(detail.total)}</span></div>
                <div className="flex justify-between text-xs text-slate-500"><span>{t('In Riel')}</span><span>{Math.round(detail.totalKhr ?? 0).toLocaleString()} ៛</span></div>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 text-sm space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">{t('Payments')}</div>
                {detail.payments?.map((p: any) => (
                  <div key={p.id} className="flex justify-between text-slate-600">
                    <span>{p.method} ({p.currency})</span>
                    <span>{p.currency === 'USD' ? usd(p.amount) : `${p.amount.toLocaleString()} ៛`}</span>
                  </div>
                ))}
                {detail.changeUsd > 0 && <div className="flex justify-between text-slate-500"><span>{t('Change')}</span><span>{usd(detail.changeUsd)}</span></div>}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {refundSale && (
        <RefundModal
          sale={refundSale}
          onClose={() => setRefundSale(null)}
          onDone={async () => { setRefundSale(null); await refresh(); }}
        />
      )}

      {voidSale && (
        <VoidModal
          sale={voidSale}
          onClose={() => setVoidSale(null)}
          onDone={async () => { setVoidSale(null); await refresh(); }}
        />
      )}

      {receipt && settings && (
        <ReceiptModal receipt={receipt} settings={settings} onClose={() => { setReceipt(null); if (detail) setDetail(null); }} closeLabel={t('Close')} />
      )}
    </div>
  );
}

function RefundModal({ sale, onClose, onDone }: { sale: any; onClose: () => void; onDone: () => Promise<void> }) {
  const { t } = useI18n();
  const [qtys, setQtys] = useState<Record<number, number>>({});
  const [resell, setResell] = useState<Record<number, boolean>>({});
  const [reason, setReason] = useState('');
  const [method, setMethod] = useState('CASH');
  const [currency, setCurrency] = useState('USD');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const rate = Number(sale.exchangeRate) || 4100;
  const ratio = sale.subtotal - sale.discount > 0 ? sale.total / (sale.subtotal - sale.discount) : 1;
  const estimate = sale.items.reduce((sum: number, it: any) => sum + Math.round(it.price * (qtys[it.id] ?? 0) * ratio), 0);

  const submit = async () => {
    setError('');
    const items = sale.items
      .filter((it: any) => (qtys[it.id] ?? 0) > 0)
      .map((it: any) => ({ saleItemId: it.id, qty: Math.min(qtys[it.id], it.qty - (it.refundedQty ?? 0)), resellable: resell[it.id] ?? true }));
    if (items.length === 0) { setError(t('Select at least one item and quantity to refund.')); return; }
    if (!reason.trim()) { setError(t('Enter the refund reason.')); return; }
    setLoading(true);
    try {
      await api.post('/refunds', { saleId: sale.id, reason: reason.trim(), method, currency, items });
      await onDone();
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };

  return (
    <Modal
      title={t('Refund items · {no}', { no: sale.receiptNo })}
      subtitle={t('Only items from this sale can be refunded, up to the quantity sold.')}
      onClose={onClose}
      width="max-w-2xl"
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={loading}>{t('Cancel')}</Button>
        <Button variant="danger" loading={loading} onClick={submit}>{t('Refund {amount}', { amount: usd(estimate) })}</Button>
      </>}
    >
      <ErrorBanner message={error} />
      <div className="overflow-hidden rounded-xl border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-500">
            <tr>
              <th className="px-4 py-2.5 font-medium">{t('Item')}</th>
              <th className="px-4 py-2.5 text-right font-medium">{t('Sold')}</th>
              <th className="px-4 py-2.5 text-right font-medium">{t('Refunded')}</th>
              <th className="px-4 py-2.5 text-center font-medium">{t('Refund qty')}</th>
              <th className="px-4 py-2.5 text-center font-medium">{t('Restock')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sale.items.map((it: any) => {
              const available = it.qty - (it.refundedQty ?? 0);
              return (
                <tr key={it.id} className={available <= 0 ? 'opacity-50' : ''}>
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-slate-800">{it.name}</div>
                    <div className="text-xs text-slate-500">{t('{price} each', { price: usd(it.price) })}</div>
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-600">{it.qty}</td>
                  <td className="px-4 py-2.5 text-right text-slate-600">{it.refundedQty ?? 0}</td>
                  <td className="px-4 py-2.5 text-center">
                    <input
                      type="number" min={0} max={available} disabled={available <= 0}
                      className="h-9 w-20 rounded-lg border border-slate-200 px-2 text-center text-sm outline-none focus:border-emerald-500"
                      value={qtys[it.id] ?? ''} placeholder="0"
                      onChange={(e) => setQtys({ ...qtys, [it.id]: Math.max(0, Math.min(available, Math.round(+e.target.value || 0))) })}
                    />
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    <input type="checkbox" className="h-4 w-4 accent-emerald-600" disabled={available <= 0} checked={resell[it.id] ?? true} onChange={(e) => setResell({ ...resell, [it.id]: e.target.checked })} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={t('Refund method')} hint={t('How the money goes back to the customer.')}>
          <select
            className="input"
            value={method}
            onChange={(e) => {
              const next = e.target.value;
              setMethod(next);
              if (next !== 'CASH') setCurrency('USD');
            }}
          >
            <option value="CASH">{t('Cash')}</option>
            <option value="KHQR">KHQR</option>
            <option value="CARD">{t('Card')}</option>
          </select>
        </Field>
        <Field label={t('Refund currency')} hint={method === 'CASH' ? t('Cash refunds are taken from the shift drawer.') : t('Bank refunds do not change the cash drawer.')}>
          <select className="input" value={currency} onChange={(e) => setCurrency(e.target.value)} disabled={method !== 'CASH'}>
            <option value="USD">USD · {usd(estimate)}</option>
            <option value="KHR">KHR · {Math.round((estimate / 100) * rate).toLocaleString()} ៛</option>
          </select>
        </Field>
      </div>
      <div className="mt-4">
        <Field label={t('Refund reason')} hint={t('The refund total includes the VAT charged on the original sale.')}>
          <textarea className="input" rows={2} placeholder={t('e.g. Damaged product, customer changed mind')} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

function VoidModal({ sale, onClose, onDone }: { sale: any; onClose: () => void; onDone: () => Promise<void> }) {
  const { t } = useI18n();
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    if (!reason.trim()) { setError(t('Enter the void reason.')); return; }
    setLoading(true); setError('');
    try {
      await api.post(`/sales/${sale.id}/void`, { reason: reason.trim() });
      await onDone();
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  return (
    <Modal
      title={t('Void sale {no}?', { no: sale.receiptNo })}
      subtitle={t('Voiding keeps the original record for audit, restores stock and marks the sale VOIDED.')}
      onClose={onClose}
      width="max-w-md"
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={loading}>{t('Cancel')}</Button>
        <Button variant="danger" loading={loading} onClick={submit}>{t('Void sale')}</Button>
      </>}
    >
      <ErrorBanner message={error} />
      <div className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
        {t('Total {amount} will be removed from sales reports. This cannot be undone.', { amount: usd(sale.total) })}
      </div>
      <Field label={t('Void reason')}>
        <textarea className="input" rows={2} placeholder={t('Why is this sale voided?')} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
      </Field>
    </Modal>
  );
}
