import React, { useEffect, useState } from 'react';
import api from '@/services/api';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, Modal, PageHeader, Spinner } from '@/components/ui';
import { errMsg, usd, usdToCents } from '@/lib/format';
import { Plus, Sparkles, Trash2 } from 'lucide-react';

export default function Promotions() {
  const [promos, setPromos] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  const [name, setName] = useState('');
  const [type, setType] = useState<'BUY_X_GET_Y' | 'PERCENT_OFF' | 'BUNDLE_PRICE'>('BUY_X_GET_Y');
  const [targetKind, setTargetKind] = useState<'product' | 'category'>('product');
  const [productId, setProductId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [buyQty, setBuyQty] = useState('2');
  const [getQty, setGetQty] = useState('1');
  const [discountPct, setDiscountPct] = useState('10');
  const [bundlePrice, setBundlePrice] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [pr, p, c] = await Promise.all([api.get('/promotions'), api.get('/products'), api.get('/categories')]);
      setPromos(pr.data);
      setProducts(p.data.filter((x: any) => x.active));
      setCategories(c.data);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/promotions', {
        name,
        type,
        productId: targetKind === 'product' && productId ? +productId : null,
        categoryId: targetKind === 'category' && categoryId ? +categoryId : null,
        buyQty: +buyQty || 1,
        getQty: +getQty || 0,
        discountPct: +discountPct || 0,
        bundlePrice: bundlePrice ? usdToCents(bundlePrice) : 0,
      });
      setOpen(false);
      setName('');
      await load();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (p: any) => {
    try {
      await api.patch(`/promotions/${p.id}`, { active: !p.active });
      await load();
    } catch (e) { setError(errMsg(e)); }
  };

  const remove = async (id: number) => {
    if (!confirm('Delete this promotion?')) return;
    try {
      await api.delete(`/promotions/${id}`);
      await load();
    } catch (e) { setError(errMsg(e)); }
  };

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Promotions"
        subtitle="Automatic Buy X Get Y, percentage markdowns, and bundle deals applied at POS checkout."
        actions={<Button icon={<Plus size={16} />} onClick={() => setOpen(true)}>New promotion</Button>}
      />
      <ErrorBanner message={error} />

      <Card>
        {loading ? (
          <div className="flex justify-center py-12"><Spinner /></div>
        ) : promos.length === 0 ? (
          <EmptyState icon={<Sparkles size={36} />} title="No promotions yet" description="Create automatic Buy 2 Get 1 or bundle deals for your store." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                  <th className="pb-3 font-semibold">Name</th>
                  <th className="pb-3 font-semibold">Type</th>
                  <th className="pb-3 font-semibold">Target</th>
                  <th className="pb-3 font-semibold">Rule</th>
                  <th className="pb-3 font-semibold">Status</th>
                  <th className="pb-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {promos.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 font-semibold text-slate-900">{p.name}</td>
                    <td className="py-3"><Badge tone="blue">{p.type.replace(/_/g, ' ')}</Badge></td>
                    <td className="py-3 text-slate-600">{p.product?.name ?? p.category?.name ?? '—'}</td>
                    <td className="py-3 text-slate-700">
                      {p.type === 'BUY_X_GET_Y' && `Buy ${p.buyQty}, Get ${p.getQty} Free`}
                      {p.type === 'PERCENT_OFF' && `${p.discountPct}% Off`}
                      {p.type === 'BUNDLE_PRICE' && `${p.buyQty} for ${usd(p.bundlePrice)}`}
                    </td>
                    <td className="py-3">
                      <button onClick={() => toggleActive(p)}>
                        <Badge tone={p.active ? 'green' : 'slate'}>{p.active ? 'Active' : 'Paused'}</Badge>
                      </button>
                    </td>
                    <td className="py-3 text-right">
                      <button onClick={() => remove(p.id)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600">
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {open && (
        <Modal title="New promotion" onClose={() => setOpen(false)}>
          <form onSubmit={create} className="space-y-4">
            <Field label="Promotion name">
              <input className="input" required placeholder="e.g. Buy 2 Get 1 Angkor Beer" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Type">
                <select className="input" value={type} onChange={(e) => setType(e.target.value as any)}>
                  <option value="BUY_X_GET_Y">Buy X Get Y Free</option>
                  <option value="PERCENT_OFF">Percent Off (%)</option>
                  <option value="BUNDLE_PRICE">Bundle Price (N for $X)</option>
                </select>
              </Field>
              <Field label="Applies to">
                <select className="input" value={targetKind} onChange={(e) => setTargetKind(e.target.value as any)}>
                  <option value="product">Specific Product</option>
                  <option value="category">Entire Category</option>
                </select>
              </Field>
            </div>
            {targetKind === 'product' ? (
              <Field label="Product">
                <select className="input" required value={productId} onChange={(e) => setProductId(e.target.value)}>
                  <option value="">Select product...</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({usd(p.price)})</option>)}
                </select>
              </Field>
            ) : (
              <Field label="Category">
                <select className="input" required value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  <option value="">Select category...</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
            )}
            {type === 'BUY_X_GET_Y' && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Buy Qty"><input className="input" type="number" min="1" value={buyQty} onChange={(e) => setBuyQty(e.target.value)} /></Field>
                <Field label="Get Free Qty"><input className="input" type="number" min="1" value={getQty} onChange={(e) => setGetQty(e.target.value)} /></Field>
              </div>
            )}
            {type === 'PERCENT_OFF' && (
              <Field label="Discount %"><input className="input" type="number" min="1" max="100" value={discountPct} onChange={(e) => setDiscountPct(e.target.value)} /></Field>
            )}
            {type === 'BUNDLE_PRICE' && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Bundle Qty"><input className="input" type="number" min="2" value={buyQty} onChange={(e) => setBuyQty(e.target.value)} /></Field>
                <Field label="Bundle Total (USD)"><input className="input" type="number" step="0.01" min="0" value={bundlePrice} onChange={(e) => setBundlePrice(e.target.value)} /></Field>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Save promotion</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
