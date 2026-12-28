import { useEffect, useState } from 'react';
import api from '@/services/api';
import { Button, ErrorBanner, Field, PageHeader, Spinner } from '@/components/ui';
import { errMsg } from '@/lib/format';
import { useI18n } from '@/i18n';
import { CheckCircle2, Store, Receipt } from 'lucide-react';

export default function Settings() {
  const { t } = useI18n();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [form, setForm] = useState({ shopName: '', address: '', phone: '', taxPct: '10', exchangeRate: '4060', receiptFooter: '' });

  const load = async () => {
    setLoading(true); setError('');
    try {
      const r = await api.get('/settings');
      const s = r.data;
      setForm({
        shopName: s.shopName ?? '', address: s.address ?? '', phone: s.phone ?? '',
        taxPct: String(+(parseFloat(s.taxRate ?? '0.1') * 100).toFixed(2)),
        exchangeRate: String(parseFloat(s.exchangeRate ?? '4060')),
        receiptFooter: s.receiptFooter ?? '',
      });
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    setError(''); setSaved('');
    if (!form.shopName.trim()) { setError(t('Shop name is required.')); return; }
    const taxPct = Number(form.taxPct);
    if (!Number.isFinite(taxPct) || taxPct < 0 || taxPct > 100) { setError(t('VAT must be between 0 and 100.')); return; }
    const rate = Number(form.exchangeRate);
    if (!Number.isFinite(rate) || rate <= 0) { setError(t('Exchange rate must be greater than zero.')); return; }
    setSaving(true);
    try {
      await api.put('/settings', {
        shopName: form.shopName.trim(), address: form.address.trim() || null, phone: form.phone.trim() || null,
        taxRate: (taxPct / 100).toFixed(4), exchangeRate: rate.toFixed(4), receiptFooter: form.receiptFooter.trim() || null,
      });
      setSaved(t('Settings saved.'));
    } catch (e) { setError(errMsg(e)); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="flex h-full items-center justify-center"><Spinner /></div>;

  return (
    <div className="p-4 lg:p-8">
      <PageHeader title={t('Settings')} subtitle={t('Store details, VAT and currency configuration')} />
      <ErrorBanner message={error} />
      {saved && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          <CheckCircle2 size={16} /> {saved}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="card p-6">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><Store size={19} /></div>
            <div><h3 className="font-semibold text-slate-900">{t('Store details')}</h3><p className="text-xs text-slate-500">{t('Shown on printed receipts')}</p></div>
          </div>
          <div className="space-y-4">
            <Field label={t('Shop name')}><input className="input" value={form.shopName} onChange={(e) => setForm({ ...form, shopName: e.target.value })} /></Field>
            <Field label={t('Address')}><textarea className="input" rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
            <Field label={t('Phone')}><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label={t('Receipt footer')}><input className="input" value={form.receiptFooter} onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })} /></Field>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><Receipt size={19} /></div>
              <div><h3 className="font-semibold text-slate-900">{t('Tax and currency')}</h3><p className="text-xs text-slate-500">{t('Applied to new sales')}</p></div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={t('VAT rate (%)')} hint={t('Default 10%. Prices in the POS exclude VAT.')}>
                <input className="input" type="number" min="0" max="100" step="0.01" value={form.taxPct} onChange={(e) => setForm({ ...form, taxPct: e.target.value })} />
              </Field>
              <Field label={t('Exchange rate (KHR per 1 USD)')} hint={t('Stored on every sale for reporting.')}>
                <input className="input" type="number" min="1" step="1" value={form.exchangeRate} onChange={(e) => setForm({ ...form, exchangeRate: e.target.value })} />
              </Field>
            </div>
            <div className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
              {t('KHR cash change is rounded to the nearest 100 KHR. USD amounts are stored in cents and KHR in whole riel, so there are no rounding errors.')}
            </div>
          </div>
          <Button size="lg" loading={saving} onClick={save} className="w-full sm:w-auto">{t('Save settings')}</Button>
        </div>
      </div>
    </div>
  );
}
