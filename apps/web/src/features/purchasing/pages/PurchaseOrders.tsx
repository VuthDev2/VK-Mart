import { useEffect, useState } from 'react';
import api from '@/services/api';
import { Badge, Button, EmptyState, ErrorBanner, Field, Modal, PageHeader, Spinner, statusTone } from '@/components/ui';
import { errMsg, fmtDateTime, usd, usdToCents } from '@/lib/format';
import { useI18n } from '@/i18n';
import { Plus, Trash2, Truck, PackageCheck } from 'lucide-react';

type Line = { productId: string; qty: string; cost: string };

export default function PurchaseOrders() {
  const { t } = useI18n();
  const [pos, setPos] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [lines, setLines] = useState<Line[]>([{ productId: '', qty: '1', cost: '' }]);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [receivePo, setReceivePo] = useState<any>(null);
  const [payPo, setPayPo] = useState<any>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('CASH');
  const [payRef, setPayRef] = useState('');

  const recordPayment = async () => {
    if (!payPo) return;
    setSaving(true); setError('');
    try {
      await api.post(`/purchase-orders/${payPo.id}/payments`, {
        amount: usdToCents(payAmount),
        method: payMethod,
        reference: payRef || undefined,
      });
      setPayPo(null); setPayAmount(''); setPayRef('');
      await load();
    } catch (e) { setError(errMsg(e)); }
    finally { setSaving(false); }
  };

  const load = async () => {
    setLoading(true); setError('');
    try {
      const [p, s, pr] = await Promise.all([api.get('/purchase-orders'), api.get('/suppliers'), api.get('/products')]);
      setPos(p.data); setSuppliers(s.data); setProducts(pr.data);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const openCreate = () => { setSupplierId(''); setLines([{ productId: '', qty: '1', cost: '' }]); setFormError(''); setCreateOpen(true); };
  const updateLine = (i: number, patch: Partial<Line>) => {
    const next = [...lines]; next[i] = { ...next[i], ...patch };
    if (patch.productId) {
      const p = products.find((x) => String(x.id) === patch.productId);
      if (p && !next[i].cost) next[i].cost = (p.cost / 100).toFixed(2);
    }
    setLines(next);
  };

  const estimated = lines.reduce((sum, l) => sum + Math.round((+l.qty || 0) * usdToCents(l.cost || 0)), 0);

  const create = async () => {
    setFormError('');
    if (!supplierId) { setFormError(t('Select a supplier.')); return; }
    if (lines.some((l) => !l.productId)) { setFormError(t('Select a product for every line.')); return; }
    if (lines.some((l) => !Number.isInteger(+l.qty) || +l.qty <= 0)) { setFormError(t('Quantity must be a positive whole number.')); return; }
    if (lines.some((l) => l.cost === '' || +l.cost < 0)) { setFormError(t('Enter a valid cost for every line.')); return; }
    setSaving(true);
    try {
      await api.post('/purchase-orders', {
        supplierId: +supplierId,
        items: lines.map((l) => ({ productId: +l.productId, qty: +l.qty, cost: usdToCents(l.cost) })),
      });
      setCreateOpen(false); await load();
    } catch (e) { setFormError(errMsg(e)); }
    finally { setSaving(false); }
  };

  return (
    <div className="p-4 lg:p-8">
      <PageHeader
        title={t('Purchasing')}
        subtitle={t('Create purchase orders and receive stock from suppliers')}
        actions={<Button icon={<Plus size={16} />} onClick={openCreate}>{t('New purchase order')}</Button>}
      />
      <ErrorBanner message={error} />

      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex justify-center p-12"><Spinner /></div>
        ) : pos.length === 0 ? (
          <EmptyState icon={<Truck size={22} />} title={t('No purchase orders yet')} description={t('Create a purchase order to order stock from a supplier.')} action={<Button size="sm" onClick={openCreate}>{t('New purchase order')}</Button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                  <th className="px-5 py-3 font-medium">PO</th>
                  <th className="px-5 py-3 font-medium">{t('Supplier')}</th>
                  <th className="px-5 py-3 font-medium">{t('Created')}</th>
                  <th className="px-5 py-3 font-medium">{t('Progress')}</th>
                  <th className="px-5 py-3 font-medium">{t('Status')}</th>
                  <th className="px-5 py-3 font-medium">Payment (AP)</th>
                  <th className="px-5 py-3 text-right font-medium">{t('Total')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {pos.map((po) => {
                  const ordered = po.items.reduce((a: number, i: any) => a + i.qtyOrdered, 0);
                  const received = po.items.reduce((a: number, i: any) => a + i.qtyReceived, 0);
                  return (
                    <tr key={po.id} className="hover:bg-slate-50/60">
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-semibold text-emerald-700">#{String(po.id).padStart(4, '0')}</td>
                      <td className="px-5 py-3 font-medium text-slate-800">{po.supplier?.name ?? '—'}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-slate-500">{fmtDateTime(po.createdAt)}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-slate-600">{t('{received} / {ordered} units', { received, ordered })}</td>
                      <td className="px-5 py-3"><Badge tone={statusTone(po.status)}>{po.status}</Badge></td>
                      <td className="px-5 py-3">
                        <Badge tone={po.paymentStatus === 'PAID' ? 'green' : po.paymentStatus === 'PARTIAL' ? 'amber' : 'slate'}>
                          {po.paymentStatus ?? 'UNPAID'} ({usd(po.paidAmount ?? 0)})
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-slate-900">{usd(po.total)}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-right space-x-2">
                        {po.paymentStatus !== 'PAID' && po.status !== 'CANCELLED' && (
                          <button onClick={() => { setPayPo(po); setPayAmount(((po.total - (po.paidAmount ?? 0)) / 100).toFixed(2)); }} className="rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100">Pay</button>
                        )}
                        {po.status === 'RECEIVED' || po.status === 'CANCELLED' ? (
                          <button onClick={() => setReceivePo(po)} className="text-xs font-medium text-slate-400 hover:text-slate-600">{t('View')}</button>
                        ) : (
                          <Button size="sm" variant="soft" icon={<PackageCheck size={14} />} onClick={() => setReceivePo(po)}>{t('Receive')}</Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {createOpen && (
        <Modal
          title={t('New purchase order')}
          subtitle={t('Order stock from a supplier. Cost updates the weighted average product cost on receipt.')}
          onClose={() => setCreateOpen(false)}
          width="max-w-3xl"
          footer={<>
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={saving}>{t('Cancel')}</Button>
            <Button loading={saving} onClick={create}>{t('Create order · {amount}', { amount: usd(estimated) })}</Button>
          </>}
        >
          <ErrorBanner message={formError} />
          <div className="space-y-4">
            <Field label={t('Supplier')}>
              <select className="input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                <option value="">{t('Select supplier')}</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <div>
              <div className="label">{t('Items')}</div>
              <div className="space-y-2">
                {lines.map((l, i) => (
                  <div key={i} className="grid grid-cols-12 items-center gap-2">
                    <select className="input col-span-6 px-2.5" value={l.productId} onChange={(e) => updateLine(i, { productId: e.target.value })} aria-label={t('Product')}>
                      <option value="">{t('Select a product')}</option>
                      {products.map((p) => <option key={p.id} value={p.id}>{p.name} (stock {p.stock})</option>)}
                    </select>
                    <input className="input col-span-2 px-2.5 text-center" type="number" min="1" step="1" placeholder="Qty" value={l.qty} onChange={(e) => updateLine(i, { qty: e.target.value })} aria-label={t('Quantity')} />
                    <input className="input col-span-3 px-2.5 text-right" type="number" min="0" step="0.01" placeholder={t('Cost') + ' USD'} value={l.cost} onChange={(e) => updateLine(i, { cost: e.target.value })} aria-label={t('Unit cost') + ' USD'} />
                    <button onClick={() => setLines(lines.filter((_, j) => j !== i))} disabled={lines.length === 1} className="col-span-1 flex h-11 items-center justify-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30" aria-label="Remove line"><Trash2 size={16} /></button>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between">
                <button onClick={() => setLines([...lines, { productId: '', qty: '1', cost: '' }])} className="inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:text-emerald-800"><Plus size={15} /> {t('Add line')}</button>
                <div className="text-sm text-slate-500">{t('Estimated total')} <span className="ml-1 font-bold text-slate-900">{usd(estimated)}</span></div>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {receivePo && (
        <ReceiveModal
          po={receivePo}
          products={products}
          onClose={() => setReceivePo(null)}
          onDone={async () => { setReceivePo(null); await load(); }}
        />
      )}

      {payPo && (
        <Modal
          title={`Pay Supplier · PO #${String(payPo.id).padStart(4, '0')}`}
          subtitle={payPo.supplier?.name}
          onClose={() => setPayPo(null)}
          width="max-w-sm"
          footer={<>
            <Button variant="secondary" onClick={() => setPayPo(null)} disabled={saving}>{t('Cancel')}</Button>
            <Button loading={saving} onClick={recordPayment}>Record Payment</Button>
          </>}
        >
          <div className="space-y-3">
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              Total: <span className="font-bold text-slate-900">{usd(payPo.total)}</span> · Paid: <span className="font-bold text-emerald-700">{usd(payPo.paidAmount ?? 0)}</span> · Remaining: <span className="font-bold text-amber-700">{usd(Math.max(0, payPo.total - (payPo.paidAmount ?? 0)))}</span>
            </div>
            <Field label="Amount (USD)"><input className="input" type="number" min="0.01" step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} autoFocus /></Field>
            <Field label="Method">
              <select className="input" value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                <option value="CASH">Cash</option>
                <option value="BANK">Bank Transfer / ABA / ACLEDA</option>
                <option value="CHECK">Check</option>
              </select>
            </Field>
            <Field label="Reference (optional)"><input className="input" placeholder="Invoice / Transfer ref" value={payRef} onChange={(e) => setPayRef(e.target.value)} /></Field>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ReceiveModal({ po, products, onClose, onDone }: { po: any; products: any[]; onClose: () => void; onDone: () => Promise<void> }) {
  const { t } = useI18n();
  const editable = po.status !== 'RECEIVED' && po.status !== 'CANCELLED';
  const [now, setNow] = useState<Record<number, string>>(() =>
    Object.fromEntries(po.items.map((i: any) => [i.id, String(Math.max(0, i.qtyOrdered - i.qtyReceived))])),
  );
  const [batches, setBatches] = useState<Record<number, { batchNo: string; expiryDate: string }>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    const deltas = po.items.map((i: any) => ({ item: i, add: Math.round(+now[i.id] || 0) }));
    if (deltas.some((d: any) => d.add < 0)) {
      setError(t('Received quantity cannot be negative.')); return;
    }
    if (deltas.every((d: any) => d.add === 0)) {
      setError(t('Enter at least one quantity to receive.')); return;
    }
    const items = deltas.map((d: any) => ({
      itemId: d.item.id,
      qtyReceived: d.item.qtyReceived + d.add,
      batchNo: batches[d.item.id]?.batchNo || undefined,
      expiryDate: batches[d.item.id]?.expiryDate || undefined,
    }));
    if (items.some((x: any) => x.qtyReceived > po.items.find((i: any) => i.id === x.itemId).qtyOrdered)) {
      setError(t('Received quantity cannot be more than ordered.')); return;
    }
    setLoading(true);
    try {
      await api.post(`/purchase-orders/${po.id}/receive`, { items });
      await onDone();
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };

  return (
    <Modal
      title={t('Receive purchase order #{id}', { id: String(po.id).padStart(4, '0') })}
      subtitle={`${po.supplier?.name ?? ''} · ${po.status}`}
      onClose={onClose}
      width="max-w-2xl"
      footer={editable ? <>
        <Button variant="secondary" onClick={onClose} disabled={loading}>{t('Cancel')}</Button>
        <Button loading={loading} onClick={submit} icon={<PackageCheck size={16} />}>{t('Receive stock')}</Button>
      </> : <Button variant="secondary" onClick={onClose}>{t('Close')}</Button>}
    >
      <ErrorBanner message={error} />
      <div className="overflow-hidden rounded-xl border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-500">
            <tr>
              <th className="px-4 py-2.5 font-medium">{t('Product')}</th>
              <th className="px-4 py-2.5 text-right font-medium">{t('Ordered')}</th>
              <th className="px-4 py-2.5 text-right font-medium">{t('Received')}</th>
              <th className="px-4 py-2.5 text-right font-medium">{t('Unit cost')}</th>
              {editable && <th className="px-4 py-2.5 text-center font-medium">{t('Receive now')}</th>}
              {editable && <th className="px-4 py-2.5 font-medium">Batch / Expiry</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {po.items.map((i: any) => (
              <tr key={i.id}>
                <td className="px-4 py-2.5 font-medium text-slate-800">{products.find((p) => p.id === i.productId)?.name ?? `#${i.productId}`}</td>
                <td className="px-4 py-2.5 text-right text-slate-600">{i.qtyOrdered}</td>
                <td className="px-4 py-2.5 text-right text-slate-600">{i.qtyReceived}</td>
                <td className="px-4 py-2.5 text-right text-slate-600">{usd(i.cost)}</td>
                {editable && (
                  <td className="px-4 py-2.5 text-center">
                    <input
                      type="number" min={0} max={i.qtyOrdered - i.qtyReceived} step="1"
                      className="h-9 w-20 rounded-lg border border-slate-200 px-2 text-center text-sm outline-none focus:border-emerald-500"
                      value={now[i.id] ?? '0'}
                      onChange={(e) => setNow({ ...now, [i.id]: e.target.value })}
                    />
                  </td>
                )}
                {editable && (
                  <td className="px-4 py-2.5">
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        placeholder="Batch #"
                        className="h-9 w-24 rounded-lg border border-slate-200 px-2 text-xs outline-none focus:border-emerald-500"
                        value={batches[i.id]?.batchNo ?? ''}
                        onChange={(e) => setBatches({ ...batches, [i.id]: { batchNo: e.target.value, expiryDate: batches[i.id]?.expiryDate ?? '' } })}
                      />
                      <input
                        type="date"
                        className="h-9 rounded-lg border border-slate-200 px-2 text-xs outline-none focus:border-emerald-500"
                        value={batches[i.id]?.expiryDate ?? ''}
                        onChange={(e) => setBatches({ ...batches, [i.id]: { batchNo: batches[i.id]?.batchNo ?? '', expiryDate: e.target.value } })}
                      />
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-500">{t("Partial receiving is supported. Received stock updates the product's weighted average cost.")}</p>
    </Modal>
  );
}
