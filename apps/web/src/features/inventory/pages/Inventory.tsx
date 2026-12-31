import { useEffect, useMemo, useState } from 'react';
import api from '@/services/api';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, Modal, PageHeader, Spinner } from '@/components/ui';
import { errMsg, fmtDateTime, usd } from '@/lib/format';
import { useI18n } from '@/i18n';
import { AlertTriangle, ArrowDownUp, Boxes, History, Plus, Minus, ClipboardList } from 'lucide-react';

export default function Inventory() {
  const { t } = useI18n();
  const [products, setProducts] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [expiring, setExpiring] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<any | null>(null);
  const [form, setForm] = useState({ productId: '', qtyChange: '1', reason: '' });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [countOpen, setCountOpen] = useState(false);
  const [counts, setCounts] = useState<Record<number, string>>({});
  const [countSearch, setCountSearch] = useState('');
  const [countError, setCountError] = useState('');
  const [countSaving, setCountSaving] = useState(false);
  const [countSaved, setCountSaved] = useState(0);

  const load = async () => {
    setLoading(true); setError('');
    try {
      const [p, m, ex] = await Promise.all([
        api.get('/products'),
        api.get('/stock/movements'),
        api.get('/stock/expiring', { params: { days: 45 } }).catch(() => ({ data: [] })),
      ]);
      setProducts(p.data); setMovements(m.data); setExpiring(ex.data ?? []);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const lowStock = products.filter((p) => p.active && p.stock <= p.minStock);
  const stockValue = products.reduce((sum, p) => sum + p.stock * p.cost, 0);
  const totalUnits = products.reduce((sum, p) => sum + p.stock, 0);
  const filtered = useMemo(() => {
    if (!search) return products;
    const q = search.toLowerCase();
    return products.filter((p) => p.name.toLowerCase().includes(q) || (p.barcode ?? '').toLowerCase().includes(q));
  }, [products, search]);

  const openAdjust = (productId?: number) => {
    setForm({ productId: productId ? String(productId) : '', qtyChange: '1', reason: '' });
    setFormError(''); setModal({});
  };

  const save = async () => {
    setFormError('');
    if (!form.productId) { setFormError(t('Select a product.')); return; }
    if (!form.reason.trim()) { setFormError(t('Enter a reason for the adjustment.')); return; }
    if (!Number.isInteger(Number(form.qtyChange)) || Number(form.qtyChange) === 0) { setFormError(t('Enter a non-zero whole number (use minus for stock out).')); return; }
    setSaving(true);
    try {
      await api.post('/stock/adjustments', { productId: +form.productId, qtyChange: Number(form.qtyChange), reason: form.reason.trim() });
      setModal(null); await load();
    } catch (e) { setFormError(errMsg(e)); }
    finally { setSaving(false); }
  };

  const selected = products.find((p) => String(p.id) === form.productId);

  const openCount = () => {
    setCounts({}); setCountSearch(''); setCountError(''); setCountSaved(0); setCountOpen(true);
  };

  const countRows = useMemo(() => {
    const q = countSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q) || (p.barcode ?? '').toLowerCase().includes(q));
  }, [products, countSearch]);

  const enteredCounts = Object.values(counts).filter((v) => v !== '').length;

  const saveCount = async () => {
    setCountError('');
    const items = products
      .filter((p) => counts[p.id] !== undefined && counts[p.id] !== '')
      .map((p) => ({ productId: p.id, actual: Number(counts[p.id]) }));
    const invalid = items.find((i) => !Number.isInteger(i.actual) || i.actual < 0);
    if (invalid) { setCountError(t('Counted quantities must be whole numbers, zero or more.')); return; }
    if (items.length === 0) { setCountError(t('Enter at least one counted quantity.')); return; }
    setCountSaving(true);
    try {
      await api.post('/stock/count', { items });
      setCountSaved(items.length);
      await load();
    } catch (e) { setCountError(errMsg(e)); }
    finally { setCountSaving(false); }
  };

  return (
    <div className="p-4 lg:p-8">
      <PageHeader
        title={t('Inventory')}
        subtitle={t('Stock levels, adjustments and movement history')}
        actions={<>
          <Button variant="secondary" icon={<ClipboardList size={16} />} onClick={openCount}>{t('Stock count')}</Button>
          <Button icon={<ArrowDownUp size={16} />} onClick={() => openAdjust()}>{t('Adjust stock')}</Button>
        </>}
      />
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card flex items-center gap-4 p-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><Boxes size={20} /></div>
          <div><div className="text-xs text-slate-500">{t('Total units in stock')}</div><div className="text-2xl font-bold text-slate-900">{totalUnits.toLocaleString()}</div></div>
        </div>
        <div className="card flex items-center gap-4 p-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600"><History size={20} /></div>
          <div><div className="text-xs text-slate-500">{t('Stock value at cost')}</div><div className="text-2xl font-bold text-slate-900">{usd(stockValue)}</div></div>
        </div>
        <div className="card flex items-center gap-4 p-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><AlertTriangle size={20} /></div>
          <div><div className="text-xs text-slate-500">{t('Low-stock products')}</div><div className="text-2xl font-bold text-slate-900">{lowStock.length}</div></div>
        </div>
      </div>

      {lowStock.length > 0 && (
        <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="mb-2 text-sm font-semibold text-amber-800">{t('Low stock alert')}</div>
          <div className="flex flex-wrap gap-2">
            {lowStock.map((p) => (
              <button key={p.id} onClick={() => openAdjust(p.id)} className="rounded-full border border-amber-200 bg-white px-3 py-1.5 text-xs font-medium text-amber-800 hover:border-amber-400">
                {t('{name} · {n} left (min {min})', { name: p.name, n: p.stock, min: p.minStock })}
              </button>
            ))}
          </div>
        </div>
      )}

      {expiring.length > 0 && (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
          <div className="mb-2 text-sm font-semibold text-rose-800">Near-Expiry &amp; Expired Batches (Next 45 Days · FEFO)</div>
          <div className="flex flex-wrap gap-2">
            {expiring.map((b) => (
              <span key={b.id} className="rounded-full border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-800">
                {b.product?.name ?? `#${b.productId}`} · Batch {b.batchNo} · Exp {b.expiryDate} ({b.qtyRemaining} units)
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-5">
        <Card title={t('Stock levels')} subtitle={t('Current quantity per product')} className="xl:col-span-3" bodyClassName="p-0">
          <div className="border-b border-slate-100 px-5 py-3">
            <input className="input" placeholder={t('Search product or barcode...')} value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {loading ? <div className="flex justify-center p-10"><Spinner /></div> : (
            <div className="max-h-[520px] overflow-auto scrollbar">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-50/95 backdrop-blur">
                  <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                    <th className="px-5 py-2.5 font-medium">{t('Product')}</th>
                    <th className="px-5 py-2.5 text-right font-medium">{t('Stock')}</th>
                    <th className="px-5 py-2.5 text-right font-medium">{t('Min')}</th>
                    <th className="px-5 py-2.5 text-right font-medium">{t('Value')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filtered.map((p) => (
                    <tr key={p.id} className={`hover:bg-slate-50/60 ${p.active ? '' : 'opacity-50'}`}>
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-800">{p.name}</div>
                        <div className="text-xs text-slate-400">{p.category?.name ?? t('Uncategorized')}</div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right"><Badge tone={p.stock <= p.minStock ? 'amber' : 'slate'}>{p.stock}</Badge></td>
                      <td className="px-5 py-3 text-right text-slate-500">{p.minStock}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-right text-slate-600">{usd(p.stock * p.cost)}</td>
                    </tr>
                  ))}
                  {filtered.length === 0 && <tr><td colSpan={4}><EmptyState title={t('No products found')} /></td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title={t('Stock movements')} subtitle={t('Latest adjustments, sales, receipts and refunds')} className="xl:col-span-2" bodyClassName="p-0">
          {loading ? <div className="flex justify-center p-10"><Spinner /></div> : movements.length === 0 ? (
            <EmptyState title={t('No stock movements yet')} />
          ) : (
            <div className="max-h-[580px] overflow-auto scrollbar">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-50/95 backdrop-blur">
                  <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                    <th className="px-4 py-2.5 font-medium">{t('Product')}</th>
                    <th className="px-4 py-2.5 text-right font-medium">{t('Change')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('Reason')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('When')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {movements.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-2.5 font-medium text-slate-800">{m.product?.name ?? `#${m.productId}`}</td>
                      <td className={`whitespace-nowrap px-4 py-2.5 text-right font-semibold ${m.qtyChange > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        {m.qtyChange > 0 ? '+' : ''}{m.qtyChange}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-500">{m.reason}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-400">{fmtDateTime(m.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {countOpen && (
        <Modal
          title={t('Stock count')}
          subtitle={t('Enter the quantity you counted for each product. Only filled rows are saved.')}
          onClose={() => setCountOpen(false)}
          width="max-w-3xl"
          footer={countSaved > 0 ? (
            <Button onClick={() => setCountOpen(false)}>{t('Close')}</Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setCountOpen(false)} disabled={countSaving}>{t('Cancel')}</Button>
              <Button loading={countSaving} onClick={saveCount}>{t('Save count ({n} rows)', { n: enteredCounts })}</Button>
            </>
          )}
        >
          {countSaved > 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              {t('Saved stock counts for {n} product(s).', { n: countSaved })}
            </div>
          ) : (
            <>
              <ErrorBanner message={countError} />
              <input className="input mb-3" placeholder={t('Search product or barcode...')} value={countSearch} onChange={(e) => setCountSearch(e.target.value)} />
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="max-h-[420px] overflow-auto scrollbar">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-slate-50/95 backdrop-blur">
                      <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                        <th className="px-4 py-2.5 font-medium">{t('Product')}</th>
                        <th className="px-4 py-2.5 text-right font-medium">{t('In system')}</th>
                        <th className="px-4 py-2.5 text-center font-medium">{t('Counted')}</th>
                        <th className="px-4 py-2.5 text-right font-medium">{t('Difference')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {countRows.map((p) => {
                        const raw = counts[p.id] ?? '';
                        const diff = raw === '' || !Number.isInteger(+raw) ? null : Math.round(+raw) - p.stock;
                        return (
                          <tr key={p.id} className="hover:bg-slate-50/60">
                            <td className="px-4 py-2.5">
                              <div className="font-medium text-slate-800">{p.name}</div>
                              <div className="text-xs text-slate-400">{p.barcode ?? p.category?.name ?? t('Uncategorized')}</div>
                            </td>
                            <td className="px-4 py-2.5 text-right text-slate-600">{p.stock}</td>
                            <td className="px-4 py-2.5 text-center">
                              <input
                                type="number" min={0} step={1} inputMode="numeric"
                                className="h-9 w-24 rounded-lg border border-slate-200 px-2 text-center text-sm outline-none focus:border-emerald-500"
                                value={raw} placeholder={String(p.stock)}
                                onChange={(e) => setCounts({ ...counts, [p.id]: e.target.value })}
                              />
                            </td>
                            <td className={`px-4 py-2.5 text-right font-semibold ${diff === null ? 'text-slate-400' : diff === 0 ? 'text-slate-500' : diff > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                              {diff === null ? '—' : diff > 0 ? `+${diff}` : diff}
                            </td>
                          </tr>
                        );
                      })}
                      {countRows.length === 0 && <tr><td colSpan={4}><EmptyState title={t('No products found')} /></td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </Modal>
      )}

      {modal && (
        <Modal
          title={t('Stock adjustment')}
          subtitle={t('Use a positive number to add stock, negative to remove stock.')}
          onClose={() => setModal(null)}
          footer={<>
            <Button variant="secondary" onClick={() => setModal(null)} disabled={saving}>{t('Cancel')}</Button>
            <Button loading={saving} onClick={save}>{t('Apply adjustment')}</Button>
          </>}
        >
          <ErrorBanner message={formError} />
          <div className="space-y-4">
            <Field label={t('Product')}>
              <select className="input" value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })}>
                <option value="">{t('Select a product')}</option>
                {products.map((p) => <option key={p.id} value={p.id}>{t('{name} — {n} in stock', { name: p.name, n: p.stock })}</option>)}
              </select>
            </Field>
            {selected && (
              <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm">
                <span className="text-slate-500">{t('Current stock')}</span>
                <span className="font-semibold text-slate-900">{selected.stock} → {Math.max(0, selected.stock + Math.round(+form.qtyChange || 0))}</span>
              </div>
            )}
            <Field label={t('Quantity change')}>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setForm({ ...form, qtyChange: String((+form.qtyChange || 0) - 1) })} className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"><Minus size={16} /></button>
                <input className="input text-center" type="number" step="1" value={form.qtyChange} onChange={(e) => setForm({ ...form, qtyChange: e.target.value })} />
                <button type="button" onClick={() => setForm({ ...form, qtyChange: String((+form.qtyChange || 0) + 1) })} className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"><Plus size={16} /></button>
              </div>
            </Field>
            <Field label={t('Reason')} hint={t('Example: damaged goods, stock count correction, expired items.')}>
              <input className="input" placeholder={t('Enter reason')} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
            </Field>
          </div>
        </Modal>
      )}
    </div>
  );
}
