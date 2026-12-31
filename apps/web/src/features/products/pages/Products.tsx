import { useEffect, useState, type ChangeEvent } from 'react';
import api from '@/services/api';
import { Badge, Button, EmptyState, ErrorBanner, Field, Modal, PageHeader, Spinner } from '@/components/ui';
import ProductImage from '@/components/shared/ProductImage';
import { errMsg, usd, usdToCents } from '@/lib/format';
import { csvToProductRows } from '@/lib/csv';
import { useI18n } from '@/i18n';
import { Plus, Search, Pencil, EyeOff, Package, Upload, Download } from 'lucide-react';

const emptyForm = { name: '', barcode: '', categoryId: '', price: '', cost: '', minStock: '5' };
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const PAGE_SIZE = 25;

export default function Products() {
  const { t } = useI18n();
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<null | { editing: any | null }>(null);
  const [form, setForm] = useState<any>(emptyForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importRows, setImportRows] = useState<Record<string, string>[] | null>(null);
  const [importError, setImportError] = useState('');
  const [importResult, setImportResult] = useState<any | null>(null);
  const [importing, setImporting] = useState(false);
  const [unitsProd, setUnitsProd] = useState<any | null>(null);
  const [unitForm, setUnitForm] = useState({ unitName: '', qtyPerUnit: '6', price: '', barcode: '' });
  const [unitError, setUnitError] = useState('');
  const [unitSaving, setUnitSaving] = useState(false);

  const openUnits = async (p: any) => {
    setUnitError('');
    setUnitForm({ unitName: '', qtyPerUnit: '6', price: '', barcode: '' });
    setUnitsProd(p);
  };
  const addUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitsProd) return;
    setUnitSaving(true); setUnitError('');
    try {
      await api.post(`/products/${unitsProd.id}/units`, {
        unitName: unitForm.unitName,
        qtyPerUnit: +unitForm.qtyPerUnit || 1,
        price: usdToCents(unitForm.price),
        barcode: unitForm.barcode || null,
      });
      const updated = await api.get(`/products/${unitsProd.id}`);
      setUnitsProd(updated.data);
      setUnitForm({ unitName: '', qtyPerUnit: '6', price: '', barcode: '' });
      await load(page);
    } catch (err) { setUnitError(errMsg(err)); }
    finally { setUnitSaving(false); }
  };
  const deleteUnit = async (unitId: number) => {
    if (!unitsProd) return;
    setUnitError('');
    try {
      await api.delete(`/products/units/${unitId}`);
      const updated = await api.get(`/products/${unitsProd.id}`);
      setUnitsProd(updated.data);
      await load(page);
    } catch (err) { setUnitError(errMsg(err)); }
  };

  const load = async (targetPage = page) => {
    setLoading(true); setError('');
    try {
      const p = await api.get('/products/page', {
        params: { search: query || undefined, category: catFilter || undefined, page: targetPage, limit: PAGE_SIZE },
      });
      setProducts(p.data.items ?? []);
      setTotal(p.data.total ?? 0);
      setPage(targetPage);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { api.get('/categories').then((c) => setCategories(c.data)).catch((e) => setError(errMsg(e))); }, []);
  useEffect(() => { const id = setTimeout(() => setQuery(search.trim()), 300); return () => clearTimeout(id); }, [search]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(1); }, [query, catFilter]);
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));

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
    setImagePreview((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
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
      closeModal(); await load(page);
    } catch (e) { setFormError(errMsg(e)); }
    finally { setSaving(false); }
  };

  const deactivate = async (p: any) => {
    if (!confirm(t('Deactivate "{name}"? It will no longer show in the POS.', { name: p.name }))) return;
    try { await api.delete(`/products/${p.id}`); await load(page); } catch (e) { setError(errMsg(e)); }
  };

  const openImport = () => { setImportRows(null); setImportError(''); setImportResult(null); setImportOpen(true); };

  const pickCsv = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportResult(null); setImportError('');
    try {
      setImportRows(csvToProductRows(await file.text()));
    } catch (err) {
      setImportRows(null);
      setImportError(err instanceof Error ? err.message : String(err));
    }
  };

  const downloadTemplate = () => {
    const csv = 'name,barcode,category,price,cost,stock,minStock\nAngkor Water 500ml,8850000100011,Beverages,0.50,0.30,96,24\n';
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'products-template.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const runImport = async () => {
    if (!importRows || importRows.length === 0) return;
    setImporting(true); setImportError('');
    try {
      const r = await api.post('/products/import', { rows: importRows });
      setImportResult(r.data);
      if (r.data.imported > 0) await load(1);
    } catch (e) { setImportError(errMsg(e)); }
    finally { setImporting(false); }
  };

  return (
    <div className="p-4 lg:p-8">
      <PageHeader
        title={t('Products')}
        subtitle={t('Manage your product catalog, prices and barcodes')}
        actions={<>
          <Button variant="secondary" icon={<Upload size={16} />} onClick={openImport}>{t('Import CSV')}</Button>
          <Button icon={<Plus size={16} />} onClick={openAdd}>{t('Add product')}</Button>
        </>}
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
        ) : products.length === 0 ? (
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
                {products.map((p) => (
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
                        <button onClick={() => openUnits(p)} className="rounded-lg px-2 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-50" title="Pack / Case Units">Units ({(p.units ?? []).length})</button>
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

      {importOpen && (
        <Modal
          title={t('Import products from CSV')}
          subtitle={t('Add many products at once from a spreadsheet export')}
          onClose={() => setImportOpen(false)}
          width="max-w-2xl"
          footer={<>
            <Button variant="secondary" onClick={() => setImportOpen(false)} disabled={importing}>{t('Close')}</Button>
            <Button loading={importing} disabled={!importRows || importRows.length === 0 || !!importResult} onClick={runImport}>
              {t('Import {count} products', { count: importRows?.length ?? 0 })}
            </Button>
          </>}
        >
          <ErrorBanner message={importError} />
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              {t('Use a CSV file with a header row. Required columns: name and price (USD, e.g. 1.25). Optional columns: barcode, category, cost, stock, minStock. Missing categories are created.')}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:border-emerald-400 hover:text-emerald-700">
                <Upload size={15} />{t('Choose CSV file')}
                <input type="file" className="sr-only" accept=".csv,text/csv" onChange={pickCsv} />
              </label>
              <Button variant="secondary" size="sm" icon={<Download size={15} />} onClick={downloadTemplate}>{t('Download template')}</Button>
            </div>
            {importRows && !importResult && (
              <p className="text-sm font-medium text-slate-700">{t('{count} rows ready to import.', { count: importRows.length })}</p>
            )}
            {importResult && (
              <div className="space-y-2 rounded-xl border border-slate-200 p-4 text-sm">
                <p className="font-semibold text-slate-800">
                  {t('Imported {imported}, failed {failed}.', { imported: importResult.imported, failed: importResult.failed })}
                </p>
                {importResult.results?.filter((x: any) => !x.ok).length > 0 && (
                  <div className="max-h-48 space-y-1 overflow-auto rounded-lg bg-red-50 p-3 text-xs text-red-700">
                    {importResult.results.filter((x: any) => !x.ok).map((x: any) => (
                      <div key={x.row}>{t('Row {row}', { row: x.row })}: {x.error}</div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </Modal>
      )}

      {unitsProd && (
        <Modal
          title={`Sellable Units · ${unitsProd.name}`}
          subtitle={`Base unit: 1 × ${usd(unitsProd.price)}. Add Case or 6-Pack barcodes for fast checkout.`}
          onClose={() => setUnitsProd(null)}
          width="max-w-lg"
        >
          <div className="space-y-4">
            <ErrorBanner message={unitError} />
            {(unitsProd.units ?? []).length > 0 && (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {(unitsProd.units ?? []).map((u: any) => (
                  <div key={u.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                    <div>
                      <div className="font-semibold text-slate-900">{u.unitName} ({u.qtyPerUnit} base units)</div>
                      <div className="text-xs text-slate-500">Barcode: {u.barcode || '—'} · Price: {usd(u.price)}</div>
                    </div>
                    <button onClick={() => deleteUnit(u.id)} className="rounded-lg px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50">Remove</button>
                  </div>
                ))}
              </div>
            )}
            <form onSubmit={addUnit} className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4">
              <Field label="Unit Name"><input className="input" required placeholder="e.g. Case 24" value={unitForm.unitName} onChange={(e) => setUnitForm({ ...unitForm, unitName: e.target.value })} /></Field>
              <Field label="Base Units Inside"><input className="input" type="number" min="1" required value={unitForm.qtyPerUnit} onChange={(e) => setUnitForm({ ...unitForm, qtyPerUnit: e.target.value })} /></Field>
              <Field label="Unit Price (USD)"><input className="input" type="number" min="0" step="0.01" required value={unitForm.price} onChange={(e) => setUnitForm({ ...unitForm, price: e.target.value })} /></Field>
              <Field label="Unit Barcode (optional)"><input className="input" placeholder="Scan pack barcode" value={unitForm.barcode} onChange={(e) => setUnitForm({ ...unitForm, barcode: e.target.value })} /></Field>
              <div className="col-span-2 flex justify-end">
                <Button type="submit" loading={unitSaving} size="sm">Add Unit</Button>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
}
