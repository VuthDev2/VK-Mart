import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, Modal, PageHeader, Spinner } from '@/components/ui';
import { errMsg, fmtDateTime, usd, usdToCents, khr } from '@/lib/format';
import { useI18n } from '@/i18n';
import { Clock, FileText, Lock, Unlock, ShoppingCart, Receipt } from 'lucide-react';

export default function Shifts() {
  const { t } = useI18n();
  const { user } = useAuth();
  const canManage = user?.role === 'MANAGER' || user?.role === 'OWNER';
  const [shift, setShift] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openUsd, setOpenUsd] = useState('200');
  const [openKhr, setOpenKhr] = useState('200000');
  const [xReport, setXReport] = useState<any>(null);
  const [closeOpen, setCloseOpen] = useState(false);
  const [closePreview, setClosePreview] = useState<any>(null);
  const [countedUsd, setCountedUsd] = useState('');
  const [countedKhr, setCountedKhr] = useState('');
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState('');
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [pettyCash, setPettyCash] = useState<any[]>([]);
  const [pettyOpen, setPettyOpen] = useState(false);
  const [pettyForm, setPettyForm] = useState({ category: 'Ice / Supplies', description: '', currency: 'USD', amount: '' });
  const [pettySaving, setPettySaving] = useState(false);

  const load = async () => {
    setLoading(true); setError('');
    try {
      const [o, h] = await Promise.all([
        api.get('/shifts/open').catch(() => ({ data: null })),
        api.get('/shifts'),
      ]);
      setShift(o.data); setHistory(h.data);
      if (o.data?.id) {
        const pc = await api.get('/petty-cash', { params: { shiftId: o.data.id } }).catch(() => ({ data: [] }));
        setPettyCash(pc.data ?? []);
      } else {
        setPettyCash([]);
      }
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const addPettyCash = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shift) return;
    setPettySaving(true); setError('');
    try {
      const amt = pettyForm.currency === 'KHR' ? Math.round(+pettyForm.amount || 0) : usdToCents(pettyForm.amount);
      await api.post('/petty-cash', {
        shiftId: shift.id,
        category: pettyForm.category,
        description: pettyForm.description,
        currency: pettyForm.currency,
        amount: amt,
      });
      setPettyOpen(false);
      setPettyForm({ category: 'Ice / Supplies', description: '', currency: 'USD', amount: '' });
      await load();
    } catch (err) { setError(errMsg(err)); }
    finally { setPettySaving(false); }
  };

  const openShift = async () => {
    setBusy(true); setError('');
    try {
      await api.post('/shifts/open', { openingCashUsd: Math.round((+openUsd || 0) * 100), openingCashKhr: Math.round(+openKhr || 0) });
      await load();
    } catch (e) { setError(errMsg(e)); }
    finally { setBusy(false); }
  };

  const viewX = async () => {
    if (!shift) return;
    setError('');
    try { const r = await api.get(`/shifts/${shift.id}/x-report`); setXReport(r.data); }
    catch (e) { setError(errMsg(e)); }
  };

  const viewXFor = async (id: number) => {
    setError('');
    try { const r = await api.get(`/shifts/${id}/x-report`); setXReport(r.data); }
    catch (e) { setError(errMsg(e)); }
  };

  const openClose = async () => {
    setCountedUsd(''); setCountedKhr(''); setCloseError(''); setClosePreview(null); setCloseOpen(true);
    if (!shift) return;
    try { const r = await api.get(`/shifts/${shift.id}/x-report`); setClosePreview(r.data); }
    catch { /* the preview is optional; closing still works */ }
  };

  const closeShift = async () => {
    setCloseError('');
    if (countedUsd === '' || countedKhr === '') { setCloseError(t('Enter the counted cash for both currencies.')); return; }
    setClosing(true);
    try {
      const r = await api.post(`/shifts/${shift.id}/close`, { countedCashUsd: Math.round((+countedUsd || 0) * 100), countedCashKhr: Math.round(+countedKhr || 0) });
      setCloseOpen(false); setClosePreview(null); setResult(r.data); setXReport(null); await load();
    } catch (e) { setCloseError(errMsg(e)); }
    finally { setClosing(false); }
  };

  if (loading) return <div className="flex h-full items-center justify-center"><Spinner /></div>;

  return (
    <div className="p-4 lg:p-8">
      <PageHeader
        title={t('Shifts')}
        subtitle={t('Open and close your register, and review shift reports')}
        actions={<Link to="/pos"><Button icon={<ShoppingCart size={16} />}>{t('Go to POS')}</Button></Link>}
      />
      <ErrorBanner message={error} />

      {shift ? (
        <Card title={t('Current shift')} subtitle={t('Opened {date}', { date: fmtDateTime(shift.openedAt) })} action={<Badge tone="green">{t('OPEN')}</Badge>} className="mb-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">{t('Opening USD')}</div><div className="mt-1 font-semibold text-slate-900">{usd(shift.openingCashUsd)}</div></div>
            <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">{t('Opening KHR')}</div><div className="mt-1 font-semibold text-slate-900">{khr(shift.openingCashKhr)}</div></div>
            <div className="flex items-center sm:col-span-2 sm:justify-end">
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" icon={<Receipt size={16} />} onClick={() => setPettyOpen(true)}>Petty Cash</Button>
                <Button variant="secondary" icon={<FileText size={16} />} onClick={viewX}>{t('X-Report')}</Button>
                <Button variant="danger" icon={<Lock size={16} />} onClick={openClose}>{t('Close shift')}</Button>
              </div>
            </div>
          </div>
          {pettyCash.length > 0 && (
            <div className="mt-4 rounded-xl border border-amber-100 bg-amber-50/50 p-3.5">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-800">Petty Cash Expenses ({pettyCash.length})</div>
              <div className="space-y-1.5 text-xs">
                {pettyCash.map((pc) => (
                  <div key={pc.id} className="flex items-center justify-between text-slate-700">
                    <span><span className="font-semibold">{pc.category}</span> · {pc.description}</span>
                    <span className="font-bold text-amber-800">-{pc.currency === 'KHR' ? khr(pc.amount) : usd(pc.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {xReport && (
            <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-900">{t('X-Report · shift #{id}', { id: xReport.shift?.id })}</h4>
                <button onClick={() => setXReport(null)} className="text-xs text-slate-500 hover:text-slate-700">{t('Hide')}</button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div><div className="text-xs text-slate-500">{t('Sales')}</div><div className="text-lg font-bold text-slate-900">{xReport.salesCount}</div></div>
                <div><div className="text-xs text-slate-500">{t('Revenue')}</div><div className="text-lg font-bold text-slate-900">{usd(xReport.totalSales)}</div></div>
                <div><div className="text-xs text-slate-500">{t('Cash USD')}</div><div className="text-lg font-bold text-slate-900">{usd(xReport.totalsByMethod?.CASH?.USD ?? 0)}</div></div>
                <div><div className="text-xs text-slate-500">{t('Cash KHR')}</div><div className="text-lg font-bold text-slate-900">{khr(xReport.totalsByMethod?.CASH?.KHR ?? 0)}</div></div>
              </div>
              <div className="mt-2 text-xs text-slate-500">{t('KHQR {x} · Card {y}', { x: usd(xReport.totalsByMethod?.KHQR ?? 0), y: usd(xReport.totalsByMethod?.CARD ?? 0) })}</div>
              <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 rounded-lg bg-white/70 px-3 py-2 text-xs text-slate-600">
                <span>{t('Expected cash USD')}: <span className="font-bold text-slate-900">{usd(xReport.expectedCashUsd ?? 0)}</span></span>
                <span>{t('Expected cash KHR')}: <span className="font-bold text-slate-900">{khr(xReport.expectedCashKhr ?? 0)}</span></span>
              </div>
            </div>
          )}
        </Card>
      ) : (
        <Card title={t('Open a new shift')} subtitle={t('Count the opening cash in the drawer')} className="mb-6 max-w-lg">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t('Opening cash — USD')}><input className="input" type="number" min="0" step="0.01" value={openUsd} onChange={(e) => setOpenUsd(e.target.value)} /></Field>
            <Field label={t('Opening cash — KHR')}><input className="input" type="number" min="0" step="100" value={openKhr} onChange={(e) => setOpenKhr(e.target.value)} /></Field>
          </div>
          <Button className="mt-4" loading={busy} icon={<Unlock size={16} />} onClick={openShift}>{t('Open shift')}</Button>
        </Card>
      )}

      <Card title={t('Shift history')} subtitle={t('All recorded shifts')} bodyClassName="p-0">
        {history.length === 0 ? <EmptyState icon={<Clock size={22} />} title={t('No shifts yet')} /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                  {canManage && <th className="px-5 py-3 font-medium">{t('Cashier')}</th>}
                  <th className="px-5 py-3 font-medium">{t('Opened')}</th>
                  <th className="px-5 py-3 font-medium">{t('Closed')}</th>
                  <th className="px-5 py-3 font-medium">{t('Status')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('Variance USD')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('Variance KHR')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('Report')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {history.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50/60">
                    {canManage && <td className="px-5 py-3 font-medium text-slate-800">{h.user?.name ?? '—'}</td>}
                    <td className="whitespace-nowrap px-5 py-3 text-slate-500">{fmtDateTime(h.openedAt)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-500">{h.closedAt ? fmtDateTime(h.closedAt) : '—'}</td>
                    <td className="px-5 py-3"><Badge tone={h.status === 'OPEN' ? 'green' : 'slate'}>{h.status}</Badge></td>
                    <td className={`whitespace-nowrap px-5 py-3 text-right font-semibold ${h.varianceUsd == null ? 'text-slate-400' : h.varianceUsd === 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                      {h.varianceUsd == null ? '—' : `${h.varianceUsd > 0 ? '+' : ''}${usd(h.varianceUsd)}`}
                    </td>
                    <td className={`whitespace-nowrap px-5 py-3 text-right font-semibold ${h.varianceKhr == null ? 'text-slate-400' : h.varianceKhr === 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                      {h.varianceKhr == null ? '—' : `${h.varianceKhr > 0 ? '+' : ''}${khr(h.varianceKhr)}`}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button onClick={() => viewXFor(h.id)} className="inline-flex min-h-11 items-center rounded-lg px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">{t('X-Report')}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {xReport && !shift && (
        <Modal title={t('X-Report · shift #{id}', { id: xReport.shift?.id })} subtitle={xReport.shift?.user?.name} onClose={() => setXReport(null)} footer={<Button variant="secondary" onClick={() => setXReport(null)}>{t('Close')}</Button>}>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">{t('Sales')}</div><div className="text-xl font-bold text-slate-900">{xReport.salesCount}</div></div>
            <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">{t('Revenue')}</div><div className="text-xl font-bold text-slate-900">{usd(xReport.totalSales)}</div></div>
            <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">{t('Cash USD')}</div><div className="text-xl font-bold text-slate-900">{usd(xReport.totalsByMethod?.CASH?.USD ?? 0)}</div></div>
            <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">{t('Cash KHR')}</div><div className="text-xl font-bold text-slate-900">{khr(xReport.totalsByMethod?.CASH?.KHR ?? 0)}</div></div>
            <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">KHQR</div><div className="text-xl font-bold text-slate-900">{usd(xReport.totalsByMethod?.KHQR ?? 0)}</div></div>
            <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">{t('Card')}</div><div className="text-xl font-bold text-slate-900">{usd(xReport.totalsByMethod?.CARD ?? 0)}</div></div>
            <div className="rounded-xl bg-emerald-50 p-4"><div className="text-xs text-slate-500">{t('Expected USD')}</div><div className="text-xl font-bold text-slate-900">{usd(xReport.expectedCashUsd ?? 0)}</div></div>
            <div className="rounded-xl bg-emerald-50 p-4"><div className="text-xs text-slate-500">{t('Expected KHR')}</div><div className="text-xl font-bold text-slate-900">{khr(xReport.expectedCashKhr ?? 0)}</div></div>
          </div>
        </Modal>
      )}

      {closeOpen && (
        <Modal
          title={t('Close shift')}
          subtitle={t('Count the cash in the drawer. The system compares it with expected cash.')}
          onClose={() => setCloseOpen(false)}
          width="max-w-md"
          footer={<>
            <Button variant="secondary" onClick={() => setCloseOpen(false)} disabled={closing}>{t('Cancel')}</Button>
            <Button variant="danger" loading={closing} onClick={closeShift}>{t('Close shift')}</Button>
          </>}
        >
          <ErrorBanner message={closeError} />
          {closePreview && (
            <div className="mb-4 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-emerald-700">{t('Expected in the drawer')}</div>
              <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
                <div><div className="text-xs text-slate-500">{t('Expected USD')}</div><div className="font-bold text-slate-900">{usd(closePreview.expectedCashUsd ?? 0)}</div></div>
                <div><div className="text-xs text-slate-500">{t('Expected KHR')}</div><div className="font-bold text-slate-900">{khr(closePreview.expectedCashKhr ?? 0)}</div></div>
              </div>
              <div className="mt-2 text-xs text-slate-500">{t('{n} sale(s) · {total} revenue', { n: closePreview.salesCount ?? 0, total: usd(closePreview.totalSales ?? 0) })}</div>
            </div>
          )}
          <div className="space-y-4">
            <Field label={t('Counted cash — USD')}><input className="input" type="number" min="0" step="0.01" value={countedUsd} onChange={(e) => setCountedUsd(e.target.value)} autoFocus /></Field>
            <Field label={t('Counted cash — KHR')}><input className="input" type="number" min="0" step="100" value={countedKhr} onChange={(e) => setCountedKhr(e.target.value)} /></Field>
          </div>
        </Modal>
      )}

      {result && (
        <Modal
          title={t('Shift closed')}
          subtitle={t('Shift #{id}', { id: result.id })}
          onClose={() => setResult(null)}
          width="max-w-md"
          footer={<>
            <Button variant="secondary" onClick={() => setResult(null)}>{t('Done')}</Button>
            <Link to="/pos"><Button icon={<ShoppingCart size={16} />}>{t('New Sale')}</Button></Link>
          </>}
        >
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">{t('Expected USD')}</div><div className="font-bold text-slate-900">{usd(result.expectedCashUsd)}</div></div>
            <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">{t('Counted USD')}</div><div className="font-bold text-slate-900">{usd(result.countedCashUsd)}</div></div>
            <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">{t('Expected KHR')}</div><div className="font-bold text-slate-900">{khr(result.expectedCashKhr)}</div></div>
            <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">{t('Counted KHR')}</div><div className="font-bold text-slate-900">{khr(result.countedCashKhr)}</div></div>
            <div className={`col-span-2 rounded-xl p-4 font-semibold ${result.varianceUsd === 0 && result.varianceKhr === 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>
              {t('Variance: {usd} · {khr}', { usd: usd(result.varianceUsd), khr: khr(result.varianceKhr) })}
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">{t('The shift report is saved and can be viewed in the history table.')}</p>
        </Modal>
      )}

      {pettyOpen && (
        <Modal
          title="Record Petty Cash Expense"
          subtitle="Cash paid out of the register drawer"
          onClose={() => setPettyOpen(false)}
          width="max-w-md"
        >
          <form onSubmit={addPettyCash} className="space-y-4">
            <Field label="Category">
              <select className="input" value={pettyForm.category} onChange={(e) => setPettyForm({ ...pettyForm, category: e.target.value })}>
                <option value="Ice / Supplies">Ice / Supplies</option>
                <option value="Delivery / TukTuk">Delivery / TukTuk</option>
                <option value="Utilities">Utilities</option>
                <option value="Staff Meal">Staff Meal</option>
                <option value="Other">Other</option>
              </select>
            </Field>
            <Field label="Description">
              <input className="input" required placeholder="e.g. Ice for drink cooler" value={pettyForm.description} onChange={(e) => setPettyForm({ ...pettyForm, description: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Currency">
                <select className="input" value={pettyForm.currency} onChange={(e) => setPettyForm({ ...pettyForm, currency: e.target.value })}>
                  <option value="USD">USD ($)</option>
                  <option value="KHR">KHR (៛)</option>
                </select>
              </Field>
              <Field label="Amount">
                <input className="input" type="number" min="0" step={pettyForm.currency === 'KHR' ? '100' : '0.01'} required value={pettyForm.amount} onChange={(e) => setPettyForm({ ...pettyForm, amount: e.target.value })} />
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setPettyOpen(false)}>Cancel</Button>
              <Button type="submit" loading={pettySaving}>Save Expense</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
