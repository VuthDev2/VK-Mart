import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import api from '@/services/api';
import { Badge, Button, EmptyState, ErrorBanner, Field, Modal, PageHeader, Spinner } from '@/components/ui';
import ProductImage from '@/components/shared/ProductImage';
import { errMsg, usd, usdToCents } from '@/lib/format';
import { useI18n } from '@/i18n';
import { Plus, Search, Pencil, EyeOff, Package } from 'lucide-react';

const emptyForm = { name: '', barcode: '', categoryId: '', price: '', cost: '', minStock: '5' };
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function Products() {
  const { t } = useI18n();
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<null | { editing: any | null }>(null);
  const [form, setForm] = useState<any>(emptyForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);

  const load = async () => {
    setLoading(true); setError('');
    try {
      const [p, c] = await Promise.all([api.get('/products'), api.get('/categories')]);
      setProducts(p.data); setCategories(c.data);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => products.filter((p) => {
    if (catFilter && String(p.categoryId) !== catFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      if (!p.name.toLowerCase().includes(q) && !(p.barcode ?? '').toLowerCase().includes(q)) return false;
    }
    return true;
  }), [products, search, catFilter]);

  const openAdd = () => {
    setForm(emptyForm); setFormError(''); setImageFile(null); setImagePreview(null); setRemoveImage(false);
    setModal({ editing: null });
  };
  const openEdit = (p: any) => {
    setForm({
      name: p.name, barcode: p.barcode ?? '', categoryId: p.categoryId ? String(p.categoryId) : '',
      price: (p.price / 100).toFixed(2), cost: (p.cost / 100).toFixed(2), minStock: String(p.minStock), active: p.active,
    });
    setFormError(''); setImageFile(null); setImagePreview(p.imageUrl ?? p.photoUrl ?? null); setRemoveImage(false);
    setModal({ editing: p });
  };

  const pickImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) { setFormError(t('Image must be a JPG, PNG or WebP file.')); return; }
    if (file.size > MAX_IMAGE_BYTES) { setFormError(t('Image must be 2 MB or smaller.')); return; }
    setFormError(''); setImageFile(file); setRemoveImage(false);
    setImagePreview(URL.createObjectURL(file));
  };

  const clearImage = () => { setImageFile(null); setImagePreview(null); setRemoveImage(true); };
  const closeModal = () => { if (imageFile && imagePreview) URL.revokeObjectURL(imagePreview); setModal(null); };

  const save = async () => {
    setFormError('');
    if (!form.name.trim()) { setFormError(t('Product name is required.')); return; }
    if (form.price === '' || +form.price < 0) { setFormError(t('Enter a valid price.')); return; }
    if (form.cost !== '' && +form.cost < 0) { setFormError(t('Enter a valid cost.')); return; }
    const body: any = {
      name: form.name.trim(), barcode: form.barcode.trim() || null,
      categoryId: form.categoryId ? +form.categoryId : null,
      price: usdToCents(form.price), cost: usdToCents(form.cost || 0),
      minStock: Math.max(0, Math.round(+form.minStock || 0)),
    };
    if (modal?.editing) body.active = form.active;
    if (removeImage && !imageFile) body.imageUrl = null;
    setSaving(true);
    try {
      const saved = modal?.editing
        ? (await api.put(`/products/${modal.editing.id}`, body)).data
        : (await api.post('/products', body)).data;
      if (imageFile && saved?.id) {
        const fd = new FormData();
        fd.append('image', imageFile);
        try {
          await api.post(`/products/${saved.id}/image`, fd);
        } catch (e) {
          closeModal();
          await load();
          setError(t('Product saved, but the image could not be uploaded: {msg}', { msg: errMsg(e) }));
          return;
        }
      }
      closeModal(); await load();
    } catch (e) { setFormError(errMsg(e)); }
    finally { setSaving(false); }
  };

  const deactivate = async (p: any) => {
    if (!confirm(t('Deactivate "{name}"? It will no longer show in the POS.', { name: p.name }))) return;
    try { await api.delete(`/products/${p.id}`); await load(); } catch (e) { setError(errMsg(e)); }
  };

  return (
    <div className="p-4 lg:p-8">
      <PageHeader
        title={t('Products')}
        subtitle={t('Manage your product catalog, prices and barcodes')}
        actions={<Button icon={<Plus size={16} />} onClick={openAdd}>{t('Add product')}</Button>}
      />
      <ErrorBanner message={error} />

      <div className="card mb-5 p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input pl-10" placeholder={t('Search by name or barcode...')} value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="input sm:w-52" value={catFilter} onChange={(e) => setCatFilter(e.target.value)} aria-label={t('Category')}>
            <option value="">{t('All categories')}</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex justify-center p-12"><Spinner /></div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={<Package size={22} />} title={t('No products found')} description={t('Add your first product or clear the filters.')} action={<Button size="sm" onClick={openAdd}>{t('Add product')}</Button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                  <th className="px-5 py-3 font-medium">{t('Product')}</th>
                  <th className="px-5 py-3 font-medium">{t('Barcode')}</th>
                  <th className="px-5 py-3 font-medium">{t('Category')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('Price')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('Cost')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('Stock')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map((p) => (
                  <tr key={p.id} className={`hover:bg-slate-50/60 ${p.active ? '' : 'opacity-50'}`}>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-100 bg-white p-1">
                          <ProductImage src={p.imageUrl} alt={p.name} className="h-full w-full object-contain" />
                        </div>
                        <span className="font-medium text-slate-900">{p.name}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-slate-500">{p.barcode ?? '—'}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600">{p.category?.name ?? t('Uncategorized')}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-emerald-700">{usd(p.price)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right text-slate-500">{usd(p.cost)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <Badge tone={p.stock <= p.minStock ? 'amber' : 'slate'}>{p.stock}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button onClick={() => openEdit(p)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800" title={t('Edit')}><Pencil size={15} /></button>
                        {p.active && <button onClick={() => deactivate(p)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" title={t('Deactivate')}><EyeOff size={15} /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <Modal
          title={modal.editing ? t('Edit product') : t('Add product')}
          subtitle={modal.editing ? modal.editing.name : t('Create a new product for the POS catalog')}
          onClose={closeModal}
          footer={<>
            <Button variant="secondary" onClick={closeModal} disabled={saving}>{t('Cancel')}</Button>
            <Button loading={saving} onClick={save}>{modal.editing ? t('Save changes') : t('Add product')}</Button>
          </>}
        >
          <ErrorBanner message={formError} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label={t('Product image')} hint={t('JPG, PNG or WebP. Max 2 MB. Shown on the POS product card.')}>
                <div className="flex items-center gap-3">
                  <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5">
                    <ProductImage src={imagePreview} alt={form.name || t('Product image')} className="h-full w-full object-contain" />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:border-emerald-400 hover:text-emerald-700">
                      {imagePreview ? t('Change image') : t('Upload image')}
                      <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" onChange={pickImage} />
                    </label>
                    {imagePreview && (
                      <button type="button" onClick={clearImage} className="inline-flex h-10 items-center rounded-xl px-3 text-sm font-medium text-slate-500 hover:bg-red-50 hover:text-red-600">
                        {t('Remove image')}
                      </button>
                    )}
                  </div>
                </div>
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label={t('Product name')}>
                <input className="input" placeholder={t('e.g. Angkor Water 500ml')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
              </Field>
            </div>
            <Field label={t('Barcode')} hint={t('Must be unique. Scanned at the POS.')}>
              <input className="input font-mono" placeholder="8850000100011" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
            </Field>
            <Field label={t('Category')}>
              <select className="input" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                <option value="">{t('Uncategorized')}</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label={t('Selling price (USD)')}>
              <input className="input" type="number" min="0" step="0.01" placeholder="0.00" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </Field>
            <Field label={t('Cost price (USD)')} hint={t('Used for weighted average cost.')}>
              <input className="input" type="number" min="0" step="0.01" placeholder="0.00" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} />
            </Field>
            <Field label={t('Minimum stock level')}>
              <input className="input" type="number" min="0" step="1" value={form.minStock} onChange={(e) => setForm({ ...form, minStock: e.target.value })} />
            </Field>
            {modal.editing && (
              <div className="flex items-end pb-3">
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={form.active ?? true} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
                  {t('Active in POS')}
                </label>
              </div>
            )}
          </div>
          {!modal.editing && <p className="mt-3 text-xs text-slate-500">{t('New products start with 0 stock. Add stock with Inventory adjustment or a purchase order.')}</p>}
        </Modal>
      )}
    </div>
  );
}
