import { useEffect, useMemo, useState } from 'react';
import api from '@/services/api';
import { Badge, Button, EmptyState, ErrorBanner, Field, Modal, PageHeader, Spinner } from '@/components/ui';
import { errMsg, fmtDate, usd, usdToCents } from '@/lib/format';
import { useI18n } from '@/i18n';
import { Plus, Search, Pencil, Trash2, Ticket } from 'lucide-react';

const emptyForm = {
  code: '', description: '', type: 'PERCENT', value: '', minSubtotal: '', maxDiscount: '', usageLimit: '', expiresAt: '', active: true,
};

export default function Coupons() {
  const { t } = useI18n();
  const [coupons, setCoupons] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<null | { editing: any | null }>(null);
  const [form, setForm] = useState<any>(emptyForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true); setError('');
    try { const r = await api.get('/coupons'); setCoupons(r.data); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return coupons.filter((c) => !q || c.code.toLowerCase().includes(q) || (c.description ?? '').toLowerCase().includes(q));
  }, [coupons, search]);

  const openAdd = () => { setForm(emptyForm); setFormError(''); setModal({ editing: null }); };
  const openEdit = (c: any) => {
    setForm({
      code: c.code,
      description: c.description ?? '',
      type: c.type,
      value: c.type === 'AMOUNT' ? (c.value / 100).toFixed(2) : String(c.value),
      minSubtotal: c.minSubtotal ? (c.minSubtotal / 100).toFixed(2) : '',
      maxDiscount: c.maxDiscount ? (c.maxDiscount / 100).toFixed(2) : '',
      usageLimit: c.usageLimit ? String(c.usageLimit) : '',
      expiresAt: c.expiresAt ? (() => { const d = new Date(c.expiresAt); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })() : '',
      active: c.active,
    });
    setFormError(''); setModal({ editing: c });
  };

  const save = async () => {
    setFormError('');
    const code = form.code.trim().toUpperCase();
    if (code.length < 2) { setFormError(t('Enter a coupon code of at least 2 characters.')); return; }
    const value = form.type === 'PERCENT' ? Math.round(+form.value) : usdToCents(form.value);
    if (!value || value < 1) { setFormError(t('Enter a value for the coupon.')); return; }
    if (form.type === 'PERCENT' && value > 100) { setFormError(t('Percent value must be between 1 and 100.')); return; }
    const body: any = {
      code,
      description: form.description.trim() || undefined,
      type: form.type,
      value,
      minSubtotal: form.minSubtotal ? usdToCents(form.minSubtotal) : 0,
      maxDiscount: form.type === 'PERCENT' && form.maxDiscount ? usdToCents(form.maxDiscount) : null,
      usageLimit: form.usageLimit ? Math.round(+form.usageLimit) : null,
      expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).toISOString() : null,
      active: form.active,
    };
    setSaving(true);
    try {
      if (modal?.editing) await api.patch(`/coupons/${modal.editing.id}`, body);
      else await api.post('/coupons', body);
      setModal(null); await load();
    } catch (e) { setFormError(errMsg(e)); }
    finally { setSaving(false); }
  };

  const toggle = async (c: any) => {
    try { await api.patch(`/coupons/${c.id}`, { active: !c.active }); await load(); }
    catch (e) { setError(errMsg(e)); }
  };

  const remove = async (c: any) => {
    if (!confirm(t('Delete coupon "{code}"?', { code: c.code }))) return;
    try { await api.delete(`/coupons/${c.id}`); await load(); } catch (e) { setError(errMsg(e)); }
  };

  const valueLabel = (c: any) => (c.type === 'PERCENT' ? t('{n}% off', { n: c.value }) : t('{amount} off', { amount: usd(c.value) }));

  return (
    <div className="p-4 lg:p-8">
      <PageHeader
        title={t('Coupons')}
        subtitle={t('Promotional codes that give a discount at the till')}
        actions={<Button icon={<Plus size={16} />} onClick={openAdd}>{t('Add coupon')}</Button>}
      />
      <ErrorBanner message={error} />
      <div className="card mb-5 p-4">
        <div className="relative max-w-md">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-10" placeholder={t('Search coupons...')} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>
      <div className="card overflow-hidden">
        {loading ? <div className="flex justify-center p-12"><Spinner /></div> : filtered.length === 0 ? (
          <EmptyState
            icon={<Ticket size={22} />}
            title={t('No coupons found')}
            description={t('Add a coupon to give customers a discount at the till.')}
            action={<Button size="sm" onClick={openAdd}>{t('Add coupon')}</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                  <th className="px-5 py-3 font-medium">{t('Code')}</th>
                  <th className="px-5 py-3 font-medium">{t('Discount')}</th>
                  <th className="px-5 py-3 font-medium">{t('Minimum subtotal')}</th>
                  <th className="px-5 py-3 font-medium">{t('Used')}</th>
                  <th className="px-5 py-3 font-medium">{t('Expires')}</th>
                  <th className="px-5 py-3 font-medium">{t('Status')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3">
                      <div className="font-semibold text-slate-900">{c.code}</div>
                      {c.description && <div className="text-xs text-slate-500">{c.description}</div>}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-700">{valueLabel(c)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600">{c.minSubtotal ? usd(c.minSubtotal) : '—'}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600">{c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-600">{c.expiresAt ? fmtDate(c.expiresAt) : '—'}</td>
                    <td className="whitespace-nowrap px-5 py-3">{c.active ? <Badge tone="green">{t('Active')}</Badge> : <Badge tone="slate">{t('Inactive')}</Badge>}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button onClick={() => toggle(c)} className="rounded-lg px-2 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800">
                          {c.active ? t('Pause') : t('Activate')}
                        </button>
                        <button onClick={() => openEdit(c)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800" title={t('Edit')}><Pencil size={15} /></button>
                        <button onClick={() => remove(c)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" title={t('Delete')}><Trash2 size={15} /></button>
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
          title={modal.editing ? t('Edit coupon') : t('Add coupon')}
          onClose={() => setModal(null)}
          width="max-w-lg"
          footer={<>
            <Button variant="secondary" onClick={() => setModal(null)} disabled={saving}>{t('Cancel')}</Button>
            <Button loading={saving} onClick={save}>{modal.editing ? t('Save changes') : t('Add coupon')}</Button>
          </>}
        >
          <ErrorBanner message={formError} />
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={t('Code')}>
                <input className="input font-semibold uppercase" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="SAVE10" autoFocus />
              </Field>
              <Field label={t('Description (optional)')}>
                <input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </Field>
              <Field label={t('Discount type')}>
                <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                  <option value="PERCENT">{t('Percent off')}</option>
                  <option value="AMOUNT">{t('Fixed amount off (USD)')}</option>
                </select>
              </Field>
              <Field label={form.type === 'PERCENT' ? t('Percent (1-100)') : t('Amount (USD)')}>
                <input className="input" type="number" min="0" step={form.type === 'PERCENT' ? '1' : '0.01'} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
              </Field>
              <Field label={t('Minimum subtotal (USD)')}>
                <input className="input" type="number" min="0" step="0.01" placeholder="0.00" value={form.minSubtotal} onChange={(e) => setForm({ ...form, minSubtotal: e.target.value })} />
              </Field>
              {form.type === 'PERCENT' && (
                <Field label={t('Maximum discount (USD)')}>
                  <input className="input" type="number" min="0" step="0.01" placeholder="—" value={form.maxDiscount} onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })} />
                </Field>
              )}
              <Field label={t('Usage limit (optional)')}>
                <input className="input" type="number" min="1" step="1" placeholder="—" value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: e.target.value })} />
              </Field>
              <Field label={t('Expires on (optional)')}>
                <input className="input" type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" className="h-4 w-4 rounded border-slate-300" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
              {t('Active — usable at the till')}
            </label>
          </div>
        </Modal>
      )}
    </div>
  );
}
