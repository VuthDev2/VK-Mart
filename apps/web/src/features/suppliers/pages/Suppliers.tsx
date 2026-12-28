import { useEffect, useMemo, useState } from 'react';
import api from '@/services/api';
import { Button, EmptyState, ErrorBanner, Field, Modal, PageHeader, Spinner } from '@/components/ui';
import { errMsg } from '@/lib/format';
import { useI18n } from '@/i18n';
import { Plus, Search, Pencil, Trash2, Building2 } from 'lucide-react';

const empty = { name: '', phone: '', address: '' };

export default function Suppliers() {
  const { t } = useI18n();
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<null | { editing: any | null }>(null);
  const [form, setForm] = useState<any>(empty);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true); setError('');
    try { const r = await api.get('/suppliers'); setSuppliers(r.data); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return suppliers.filter((s) => !q || s.name.toLowerCase().includes(q) || (s.phone ?? '').includes(q));
  }, [suppliers, search]);

  const openAdd = () => { setForm(empty); setFormError(''); setModal({ editing: null }); };
  const openEdit = (s: any) => { setForm({ name: s.name, phone: s.phone ?? '', address: s.address ?? '' }); setFormError(''); setModal({ editing: s }); };

  const save = async () => {
    setFormError('');
    if (!form.name.trim()) { setFormError(t('Supplier name is required.')); return; }
    setSaving(true);
    try {
      if (modal?.editing) await api.put(`/suppliers/${modal.editing.id}`, form);
      else await api.post('/suppliers', form);
      setModal(null); await load();
    } catch (e) { setFormError(errMsg(e)); }
    finally { setSaving(false); }
  };

  const remove = async (s: any) => {
    if (!confirm(t('Delete supplier "{name}"?', { name: s.name }))) return;
    try { await api.delete(`/suppliers/${s.id}`); await load(); } catch (e) { setError(errMsg(e)); }
  };

  return (
    <div className="p-4 lg:p-8">
      <PageHeader title={t('Suppliers')} subtitle={t('Manage the companies you buy stock from')} actions={<Button icon={<Plus size={16} />} onClick={openAdd}>{t('Add supplier')}</Button>} />
      <ErrorBanner message={error} />
      <div className="card mb-5 p-4">
        <div className="relative max-w-md">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-10" placeholder={t('Search suppliers...')} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>
      <div className="card overflow-hidden">
        {loading ? <div className="flex justify-center p-12"><Spinner /></div> : filtered.length === 0 ? (
          <EmptyState icon={<Building2 size={22} />} title={t('No suppliers found')} description={t('Add a supplier to start creating purchase orders.')} action={<Button size="sm" onClick={openAdd}>{t('Add supplier')}</Button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                  <th className="px-5 py-3 font-medium">{t('Supplier')}</th>
                  <th className="px-5 py-3 font-medium">{t('Phone')}</th>
                  <th className="px-5 py-3 font-medium">{t('Address')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3 font-medium text-slate-900">{s.name}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600">{s.phone ?? '—'}</td>
                    <td className="px-5 py-3 text-slate-500">{s.address ?? '—'}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button onClick={() => openEdit(s)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800" title={t('Edit')}><Pencil size={15} /></button>
                        <button onClick={() => remove(s)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" title={t('Delete')}><Trash2 size={15} /></button>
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
          title={modal.editing ? t('Edit supplier') : t('Add supplier')}
          onClose={() => setModal(null)}
          footer={<>
            <Button variant="secondary" onClick={() => setModal(null)} disabled={saving}>{t('Cancel')}</Button>
            <Button loading={saving} onClick={save}>{modal.editing ? t('Save changes') : t('Add supplier')}</Button>
          </>}
        >
          <ErrorBanner message={formError} />
          <div className="space-y-4">
            <Field label={t('Company name')}><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus /></Field>
            <Field label={t('Phone')}><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label={t('Address')}><textarea className="input" rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
          </div>
        </Modal>
      )}
    </div>
  );
}
