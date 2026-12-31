import { useEffect, useMemo, useState } from 'react';
import api from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { Badge, Button, ErrorBanner, Modal, Spinner } from '@/components/ui';
import { errMsg, fmtDateTime } from '@/lib/format';
import { useI18n } from '@/i18n';
import { AlertTriangle, CheckCircle2, Lock, RotateCcw, Save, X } from 'lucide-react';
import {
  DEFAULT_SETTINGS_FORM,
  mapApiToForm,
  mapFormToPayload,
  type SettingsFormState,
  type SettingsHistoryItem,
  type SettingsTabId,
} from '../types';
import { SettingsNav } from '../components/SettingsNav';
import { StoreTaxForm } from '../components/StoreTaxForm';
import { CurrencyPaymentsForm } from '../components/CurrencyPaymentsForm';
import { ShiftsDrawerForm } from '../components/ShiftsDrawerForm';
import { HardwareDevicesPanel } from '../components/HardwareDevicesPanel';
import { SecurityAuditPanel } from '../components/SecurityAuditPanel';
import { BackupsPanel } from '../components/BackupsPanel';
import { ReceiptPreviewPane } from '../components/ReceiptPreviewPane';

export default function Settings() {
  const { user } = useAuth();
  const { t } = useI18n();
  const isOwner = user?.role === 'OWNER';
  const readOnly = !isOwner;

  const [activeTab, setActiveTab] = useState<SettingsTabId>('store-tax');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [initial, setInitial] = useState<SettingsFormState>(DEFAULT_SETTINGS_FORM);
  const [form, setForm] = useState<SettingsFormState>(DEFAULT_SETTINGS_FORM);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyItems, setHistoryItems] = useState<SettingsHistoryItem[]>([]);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const r = await api.get('/settings');
      const mapped = mapApiToForm(r.data);
      setInitial(mapped);
      setForm(mapped);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(initial),
    [form, initial],
  );

  // Warn before closing/reloading browser tab with unsaved changes.
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const patchForm = (patch: Partial<SettingsFormState>) => {
    setSaved('');
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const highImpactChanges = useMemo(() => {
    const changes: string[] = [];
    if (form.taxPct !== initial.taxPct) changes.push(`VAT rate: ${initial.taxPct}% → ${form.taxPct}%`);
    if (form.exchangeRate !== initial.exchangeRate) changes.push(`Exchange rate: ${initial.exchangeRate} ៛ → ${form.exchangeRate} ៛`);
    if (form.store.receiptPrefix !== initial.store.receiptPrefix) {
      changes.push(`Receipt format: ${initial.store.receiptPrefix} → ${form.store.receiptPrefix}`);
    }
    return changes;
  }, [form, initial]);

  const validate = (): boolean => {
    setError('');
    if (!form.shopName.trim()) { setError(t('Shop name is required.')); return false; }
    const taxPct = Number(form.taxPct);
    if (!Number.isFinite(taxPct) || taxPct < 0 || taxPct > 100) { setError(t('VAT must be between 0 and 100.')); return false; }
    const rate = Number(form.exchangeRate);
    if (!Number.isFinite(rate) || rate <= 0) { setError(t('Exchange rate must be greater than zero.')); return false; }
    if (form.logoUrl.trim() && !form.logoUrl.trim().startsWith('/') && !/^https?:\/\//i.test(form.logoUrl.trim())) {
      setError('Logo URL must start with http://, https://, or /');
      return false;
    }
    return true;
  };

  const commitSave = async () => {
    setConfirmOpen(false);
    setSaving(true);
    setError('');
    setSaved('');
    try {
      const payload = mapFormToPayload(form);
      if (form.exchangeRate !== initial.exchangeRate) {
        payload.config.currency.effectiveFrom = new Date().toISOString();
      }
      const res = await api.patch('/settings', payload);
      const next = mapApiToForm(res.data);
      setInitial(next);
      setForm(next);
      setSaved(t('Settings saved.'));
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveClick = () => {
    if (readOnly || !validate()) return;
    if (highImpactChanges.length > 0) {
      setConfirmOpen(true);
      return;
    }
    void commitSave();
  };

  const handleUploadLogo = async (file: File) => {
    setUploadingLogo(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await api.post('/settings/logo', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      const nextUrl = res.data?.logoUrl ?? '';
      setInitial((p) => ({ ...p, logoUrl: nextUrl }));
      setForm((p) => ({ ...p, logoUrl: nextUrl }));
      setSaved('Store logo updated.');
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleTestPrint = async (paperWidth: '80mm' | '58mm', mode: 'en' | 'km') => {
    const res = await api.post('/settings/test-print', { paperWidth, mode });
    return res.data?.message ?? `Test receipt sent (${paperWidth}).`;
  };

  const openHistory = async () => {
    setHistoryOpen(true);
    setHistoryLoading(true);
    try {
      const res = await api.get('/settings/history');
      setHistoryItems(res.data ?? []);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setHistoryLoading(false);
    }
  };

  const exportConfigJson = () => {
    const blob = new Blob([JSON.stringify(mapFormToPayload(form), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vk-mart-settings-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="p-4 lg:p-8 space-y-6">
        <div className="h-14 animate-pulse rounded-2xl bg-white border border-slate-200" />
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl bg-white border border-slate-200 xl:col-span-8" />
          <div className="h-96 animate-pulse rounded-2xl bg-white border border-slate-200 xl:col-span-4" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full">
      {/* Sticky Header */}
      <div className="sticky top-0 z-20 border-b border-slate-200/80 bg-[#f6f8f7]/95 px-4 py-4 backdrop-blur lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t('Settings')}</h1>
              <p className="mt-0.5 text-sm text-slate-500">{t('Store details, VAT and currency configuration')}</p>
            </div>
            {isDirty && <Badge tone="amber">Unsaved changes</Badge>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={!isDirty || saving || readOnly}
              onClick={() => { setForm(initial); setError(''); setSaved(''); }}
              icon={<RotateCcw size={15} />}
            >
              Discard
            </Button>
            <Button
              type="button"
              loading={saving}
              disabled={!isDirty || saving || readOnly}
              onClick={handleSaveClick}
              icon={<Save size={16} />}
            >
              {t('Save settings')}
            </Button>
          </div>
        </div>
      </div>

      <div className="p-4 lg:p-8">
        {readOnly && (
          <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <Lock size={16} className="shrink-0 text-amber-600" />
            <span>Read-only mode: only an <strong>Owner</strong> can modify store, tax, hardware, and security settings.</span>
          </div>
        )}

        <ErrorBanner message={error} />
        {saved && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
            <CheckCircle2 size={16} /> {saved}
          </div>
        )}

        <div className="flex flex-col gap-6 xl:flex-row">
          <SettingsNav active={activeTab} onSelect={setActiveTab} />

          <div className="grid min-w-0 flex-1 grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="min-w-0 xl:col-span-7">
              {activeTab === 'store-tax' && (
                <StoreTaxForm
                  form={form}
                  readOnly={readOnly}
                  uploadingLogo={uploadingLogo}
                  onChange={patchForm}
                  onUploadLogo={handleUploadLogo}
                />
              )}
              {activeTab === 'currency-payments' && (
                <CurrencyPaymentsForm
                  form={form}
                  initialExchangeRate={initial.exchangeRate}
                  readOnly={readOnly}
                  onChange={patchForm}
                />
              )}
              {activeTab === 'shifts-drawer' && (
                <ShiftsDrawerForm form={form} readOnly={readOnly} onChange={patchForm} />
              )}
              {activeTab === 'hardware' && (
                <HardwareDevicesPanel form={form} readOnly={readOnly} onChange={patchForm} />
              )}
              {activeTab === 'security-audit' && (
                <SecurityAuditPanel
                  form={form}
                  readOnly={readOnly}
                  onChange={patchForm}
                  onOpenHistory={openHistory}
                  onExportJson={exportConfigJson}
                />
              )}
              {activeTab === 'backups' && (
                <BackupsPanel
                  form={form}
                  readOnly={readOnly}
                  onChange={patchForm}
                  onExportConfig={exportConfigJson}
                />
              )}
            </div>

            <div className="min-w-0 xl:col-span-5">
              <ReceiptPreviewPane form={form} readOnly={readOnly} onTestPrint={handleTestPrint} />
            </div>
          </div>
        </div>
      </div>

      {/* High-impact confirmation modal */}
      {confirmOpen && (
        <Modal
          title="Confirm high-impact changes"
          subtitle="These changes take effect immediately for all new sales."
          onClose={() => setConfirmOpen(false)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirmOpen(false)}>Cancel</Button>
              <Button loading={saving} onClick={commitSave}>Apply &amp; Save</Button>
            </>
          }
        >
          <div className="space-y-3">
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
              <span>Applies to new sales only; historical receipts remain immutable.</span>
            </div>
            <ul className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-800">
              {highImpactChanges.map((c) => (
                <li key={c} className="font-medium">• {c}</li>
              ))}
            </ul>
          </div>
        </Modal>
      )}

      {/* Effective-Dated Change History Drawer */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) setHistoryOpen(false); }}>
          <div className="animate-in flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Settings Change History</h2>
                <p className="text-xs text-slate-500">Effective-dated audit trail for VAT, FX &amp; store changes</p>
              </div>
              <button onClick={() => setHistoryOpen(false)} className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-auto p-5 scrollbar">
              {historyLoading ? (
                <div className="flex justify-center py-12"><Spinner /></div>
              ) : historyItems.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500">No settings changes recorded yet.</div>
              ) : (
                historyItems.map((h) => (
                  <div key={h.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{h.action}</span>
                      <span className="text-slate-400">{fmtDateTime(h.createdAt)}</span>
                    </div>
                    <div className="mt-1 text-slate-600">By: {h.user?.name ?? 'System'}</div>
                    {h.newValue && (
                      <pre className="mt-2 overflow-x-auto rounded-lg bg-white p-2 font-mono text-[11px] text-slate-700 border border-slate-100">
                        {h.newValue}
                      </pre>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
