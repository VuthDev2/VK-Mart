import { useEffect, useMemo, useState } from 'react';
import api from '@/services/api';
import { Button, EmptyState, ErrorBanner, Field, Modal, PageHeader, Spinner } from '@/components/ui';
import { errMsg } from '@/lib/format';
import { useI18n } from '@/i18n';
import { Plus, Search, Pencil, Users } from 'lucide-react';

const empty = { name: '', phone: '' };

export default function Customers() {
  const { t } = useI18n();
  const [customers, setCustomers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<null | { editing: any | null }>(null);
  const [form, setForm] = useState<any>(empty);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true); setError('');
    try { const r = await api.get('/customers'); setCustomers(r.data); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return customers.filter((c) => !q || c.name.toLowerCase().includes(q) || (c.phone ?? '').includes(q));
  }, [customers, search]);

  const openAdd = () => { setForm(empty); setFormError(''); setModal({ editing: null }); };
  const openEdit = (c: any) => { setForm({ name: c.name, phone: c.phone ?? '' }); setFormError(''); setModal({ editing: c }); };

  const save = async () => {
    setFormError('');
    if (!form.name.trim()) { setFormError(t('Customer name is required.')); return; }
    setSaving(true);
    try {
      if (modal?.editing) await api.put(`/customers/${modal.editing.id}`, form);
      else await api.post('/customers', form);
      setModal(null); await load();
    } catch (e) { setFormError(errMsg(e)); }
    finally { setSaving(false); }
  };

  return (
    <div className="p-4 lg:p-8">
      <PageHeader title={t('Customers')} subtitle={t('Keep customer contact details for receipts and history')} actions={<Button icon={<Plus size={16} />} onClick={openAdd}>{t('Add customer')}</Button>} />
      <ErrorBanner message={error} />
      <div className="card mb-5 p-4">
        <div className="relative max-w-md">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-10" placeholder={t('Search by name or phone...')} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>
      <div className="card overflow-hidden">
        {loading ? <div className="flex justify-center p-12"><Spinner /></div> : filtered.length === 0 ? (
          <EmptyState icon={<Users size={22} />} title={t('No customers found')} description={t('Add a customer to attach them to sales.')} action={<Button size="sm" onClick={openAdd}>{t('Add customer')}</Button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                  <th className="px-5 py-3 font-medium">{t('Customer')}</th>
                  <th className="px-5 py-3 font-medium">{t('Phone')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-xs font-bold text-emerald-700">{c.name.charAt(0).toUpperCase()}</div>
                        <span className="font-medium text-slate-900">{c.name}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600">{c.phone ?? '—'}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <button onClick={() => openEdit(c)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800" title={t('Edit')}><Pencil size={15} /></button>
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
          title={modal.editing ? t('Edit customer') : t('Add customer')}
          onClose={() => setModal(null)}
          footer={<>
            <Button variant="secondary" onClick={() => setModal(null)} disabled={saving}>{t('Cancel')}</Button>
            <Button loading={saving} onClick={save}>{modal.editing ? t('Save changes') : t('Add customer')}</Button>
          </>}
        >
          <ErrorBanner message={formError} />
          <div className="space-y-4">
            <Field label={t('Full name')}><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus /></Field>
            <Field label={t('Phone')}><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="012 345 678" /></Field>
          </div>
        </Modal>
      )}
    </div>
  );
}
