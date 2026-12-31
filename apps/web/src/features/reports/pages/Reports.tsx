import { useEffect, useState } from 'react';
import api from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { Badge, Button, Card, EmptyState, ErrorBanner, Field, PageHeader } from '@/components/ui';
import { errMsg, fmtDate, fmtDateTime, khr, todayInput, usd } from '@/lib/format';
import { useI18n } from '@/i18n';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, FileText, RefreshCw, TrendingUp } from 'lucide-react';

export default function Reports() {
  const { user } = useAuth();
  const { t } = useI18n();
  const isOwner = user?.role === 'OWNER';
  const [tab, setTab] = useState<'z' | 'x' | 'pnl'>(isOwner ? 'z' : 'x');
  const [date, setDate] = useState(todayInput());
  const [z, setZ] = useState<any>(null);
  const [pnl, setPnl] = useState<any>(null);
  const [shifts, setShifts] = useState<any[]>([]);
  const [shiftId, setShiftId] = useState('');
  const [x, setX] = useState<any>(null);
  const [from, setFrom] = useState(todayInput());
  const [to, setTo] = useState(todayInput());
  const [byProduct, setByProduct] = useState<any[]>([]);
  const [byCashier, setByCashier] = useState<any[]>([]);
  const [daily, setDaily] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadZ = async (d = date) => {
    if (!isOwner) return;
    setLoading(true); setError('');
    try { const r = await api.get('/reports/z', { params: { date: d } }); setZ(r.data); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };

  const loadX = async (id = shiftId) => {
    if (!id) return;
    setLoading(true); setError('');
    try { const r = await api.get('/reports/x', { params: { shiftId: id } }); setX(r.data); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };

  const loadBreakdown = async (f = from, t = to) => {
    setLoading(true); setError('');
    try {
      const [bp, bc, d, p] = await Promise.all([
        api.get('/reports/by-product', { params: { from: f, to: t } }),
        api.get('/reports/by-cashier', { params: { from: f, to: t } }),
        api.get('/reports/daily', { params: { from: f, to: t } }),
        api.get('/reports/pnl', { params: { from: f, to: t } }),
      ]);
      setByProduct(bp.data); setByCashier(bc.data);
      setDaily(d.data.map((r: any) => ({ ...r, dollars: +(r.revenue / 100).toFixed(2) })));
      setPnl(p.data);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    if (isOwner) loadZ(todayInput());
    api.get('/shifts').then((r) => {
      setShifts(r.data);
      if (r.data.length) {
        const preferred = r.data.find((s: any) => s.status === 'OPEN') ?? r.data[0];
        setShiftId(String(preferred.id));
        loadX(String(preferred.id));
      }
    }).catch(() => {});
    loadBreakdown(todayInput(), todayInput());
  }, []);

  const csvCell = (val: unknown) => {
    let s = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };

  const exportProductsCsv = () => {
    const rows = [['Product', 'Qty sold', 'Revenue USD'], ...byProduct.map((p) => [csvCell(p.name), p.qty, (p.revenue / 100).toFixed(2)])];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `sales-by-product-${from}-to-${to}.csv`; a.click(); URL.revokeObjectURL(url);
  };

  const SummaryCards = ({ r }: { r: any }) => (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
      {[
        { label: t('Revenue'), value: usd(r.revenue) },
        { label: t('Orders'), value: r.salesCount },
        { label: t('VAT collected'), value: usd(r.tax) },
        { label: t('Discounts'), value: usd(r.discount) },
        { label: t('Items sold'), value: r.itemsSold },
      ].map((k) => (
        <div key={k.label} className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
          <div className="text-xs text-slate-500">{k.label}</div>
          <div className="mt-1 text-xl font-bold text-slate-900">{k.value}</div>
        </div>
      ))}
    </div>
  );

  const MethodBreakdown = ({ m }: { m: any }) => (
    <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
      <div className="rounded-xl border border-slate-100 p-4"><div className="text-xs text-slate-500">{t('Cash · USD')}</div><div className="mt-1 font-bold text-slate-900">{usd(m?.CASH?.USD ?? 0)}</div></div>
      <div className="rounded-xl border border-slate-100 p-4"><div className="text-xs text-slate-500">{t('Cash · KHR')}</div><div className="mt-1 font-bold text-slate-900">{khr(m?.CASH?.KHR ?? 0)}</div></div>
      <div className="rounded-xl border border-slate-100 p-4"><div className="text-xs text-slate-500">KHQR</div><div className="mt-1 font-bold text-slate-900">{usd(m?.KHQR ?? 0)}</div></div>
      <div className="rounded-xl border border-slate-100 p-4"><div className="text-xs text-slate-500">{t('Card')}</div><div className="mt-1 font-bold text-slate-900">{usd(m?.CARD ?? 0)}</div></div>
    </div>
  );

  return (
    <div className="p-4 lg:p-8">
      <PageHeader title={t('Reports')} subtitle={t('X-Reports for shifts and Z-Reports for the day')} />
      <ErrorBanner message={error} />

      <div className="mb-5 inline-flex rounded-xl border border-slate-200 bg-white p-1">
        <button onClick={() => setTab('z')} disabled={!isOwner} className={`flex h-10 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${tab === 'z' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>
          <FileText size={15} /> {t('Z-Report')}
        </button>
        <button onClick={() => setTab('x')} className={`flex h-10 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold transition-colors ${tab === 'x' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>
          <RefreshCw size={15} /> {t('X-Report')}
        </button>
        <button onClick={() => setTab('pnl')} className={`flex h-10 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold transition-colors ${tab === 'pnl' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>
          <TrendingUp size={15} /> P&amp;L &amp; Accounting
        </button>
      </div>
      {!isOwner && <p className="mb-4 -mt-2 text-xs text-slate-500">{t('Z-Reports are available to the owner only.')}</p>}

      {tab === 'z' && isOwner && (
        <Card
          title={t('Z-Report (end of day)')}
          subtitle={t('Daily sales summary across the whole store')}
          action={
            <div className="flex items-center gap-2">
              <input type="date" className="input w-40" value={date} onChange={(e) => setDate(e.target.value)} />
              <Button onClick={() => loadZ(date)} loading={loading}>{t('Load')}</Button>
            </div>
          }
        >
          {z ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between"><h4 className="text-sm font-semibold text-slate-700">{fmtDate(`${z.date}T00:00:00`)}</h4><Badge tone="green">Z-REPORT</Badge></div>
              <SummaryCards r={z} />
              <div>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">{t('Payments by method')}</div>
                <MethodBreakdown m={z.totalsByMethod} />
              </div>
              <p className="text-xs text-slate-500">{t('Closed shifts on this day: {n}', { n: z.closedShifts })}</p>
            </div>
          ) : <EmptyState title={t('Load a Z-Report')} description={t('Choose a date and press Load.')} />}
        </Card>
      )}

      {tab === 'x' && (
        <Card
          title={t('X-Report (shift)')}
          subtitle={t('Interim report for a shift. It does not close the shift.')}
          action={
            <div className="flex items-center gap-2">
              <select className="input w-56" value={shiftId} onChange={(e) => setShiftId(e.target.value)}>
                <option value="">{t('Select shift')}</option>
                {shifts.map((s) => <option key={s.id} value={s.id}>#{s.id} · {s.user?.name ?? ''} · {fmtDateTime(s.openedAt)}</option>)}
              </select>
              <Button onClick={() => loadX(shiftId)} loading={loading}>{t('Load')}</Button>
            </div>
          }
        >
          {x ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-slate-700">{t('Shift #{id} · {name}', { id: x.shift?.id, name: x.shift?.user?.name ?? '—' })}</h4>
                  <p className="text-xs text-slate-500">{t('Opened {date}', { date: fmtDateTime(x.shift?.openedAt) })}{x.shift?.closedAt ? ` · ${t('Closed {date}', { date: fmtDateTime(x.shift.closedAt) })}` : ''}</p>
                </div>
                <Badge tone={x.shift?.status === 'OPEN' ? 'green' : 'slate'}>{x.shift?.status}</Badge>
              </div>
              <SummaryCards r={x} />
              <div>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">{t('Payments by method')}</div>
                <MethodBreakdown m={x.totalsByMethod} />
              </div>
            </div>
          ) : <EmptyState title={t('Load an X-Report')} description={t('Select a shift and press Load.')} />}
        </Card>
      )}

      {tab === 'pnl' && (
        <Card
          title="Profit & Loss & Accounting Summary"
          subtitle="COGS, Gross Profit, Petty Cash Expenses, Net Profit, and AP/AR balances"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <input type="date" className="input w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
              <input type="date" className="input w-40" value={to} onChange={(e) => setTo(e.target.value)} />
              <Button onClick={() => loadBreakdown(from, to)} loading={loading}>{t('Load')}</Button>
            </div>
          }
        >
          {pnl ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                  <div className="text-xs text-slate-500">Revenue (incl. VAT)</div>
                  <div className="mt-1 text-xl font-bold text-slate-900">{usd(pnl.revenue)}</div>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                  <div className="text-xs text-slate-500">COGS</div>
                  <div className="mt-1 text-xl font-bold text-slate-900">{usd(pnl.cogs ?? 0)}</div>
                </div>
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
                  <div className="text-xs text-emerald-700">Gross Profit ({pnl.marginPct ?? 0}%)</div>
                  <div className="mt-1 text-xl font-bold text-emerald-700">{usd(pnl.grossProfit ?? 0)}</div>
                </div>
                <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-4">
                  <div className="text-xs text-amber-700">Petty Cash Expenses</div>
                  <div className="mt-1 text-xl font-bold text-amber-700">-{usd(pnl.expensesUsdCents ?? 0)}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-xs text-slate-500">Net Profit</div>
                  <div className={`mt-1 text-xl font-bold ${(pnl.netProfit ?? 0) >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>{usd(pnl.netProfit ?? 0)}</div>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Accounts Payable (Suppliers Owed)</div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">{usd(pnl.apOutstandingCents ?? 0)}</div>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Accounts Receivable (Customer Tabs)</div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">{usd(pnl.arOutstandingCents ?? 0)}</div>
                </div>
              </div>
            </div>
          ) : <EmptyState title="Load P&L" description="Choose a date range and press Load." />}
        </Card>
      )}

      <div className="mt-6">
        <Card
          title={t('Sales breakdown')}
          subtitle={t('By product and by cashier for a date range')}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Field label=""><input type="date" className="input w-40" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
              <input type="date" className="input w-40" value={to} onChange={(e) => setTo(e.target.value)} />
              <Button onClick={() => loadBreakdown(from, to)} loading={loading}>{t('Load')}</Button>
              <Button variant="secondary" icon={<Download size={15} />} onClick={exportProductsCsv}>CSV</Button>
            </div>
          }
        >
          <div className="mb-6 h-64 w-full">
            {daily.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">{t('No sales in this range.')}</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={daily} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2f0" vertical={false} />
                  <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `$${v}`} width={44} />
                  <Tooltip formatter={(v: any) => [`$${Number(v).toFixed(2)}`, t('Revenue')]} contentStyle={{ borderRadius: 12, border: '1px solid #e6ebe8', fontSize: 12 }} />
                  <Bar dataKey="dollars" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 text-sm font-semibold text-slate-700">{t('By product')}</div>
              {byProduct.length === 0 ? <EmptyState title={t('No product sales')} /> : (
                <div className="max-h-80 overflow-auto scrollbar">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-white"><tr className="border-b border-slate-100 text-left text-xs text-slate-500"><th className="px-4 py-2.5 font-medium">{t('Product')}</th><th className="px-4 py-2.5 text-right font-medium">{t('Qty')}</th><th className="px-4 py-2.5 text-right font-medium">{t('Revenue')}</th><th className="px-4 py-2.5 text-right font-medium">Profit</th></tr></thead>
                    <tbody className="divide-y divide-slate-50">
                      {byProduct.map((p, i) => (
                        <tr key={i}><td className="px-4 py-2.5 font-medium text-slate-800">{p.name}</td><td className="px-4 py-2.5 text-right text-slate-600">{p.qty}</td><td className="px-4 py-2.5 text-right font-semibold text-slate-900">{usd(p.revenue)}</td><td className="px-4 py-2.5 text-right font-semibold text-emerald-700">{usd(p.grossProfit ?? 0)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 text-sm font-semibold text-slate-700">{t('By cashier')}</div>
              {byCashier.length === 0 ? <EmptyState title={t('No cashier sales')} /> : (
                <div className="max-h-80 overflow-auto scrollbar">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-white"><tr className="border-b border-slate-100 text-left text-xs text-slate-500"><th className="px-4 py-2.5 font-medium">{t('Cashier')}</th><th className="px-4 py-2.5 text-right font-medium">{t('Sales')}</th><th className="px-4 py-2.5 text-right font-medium">{t('Revenue')}</th></tr></thead>
                    <tbody className="divide-y divide-slate-50">
                      {byCashier.map((c, i) => (
                        <tr key={i}><td className="px-4 py-2.5 font-medium text-slate-800">{c.name}</td><td className="px-4 py-2.5 text-right text-slate-600">{c.count}</td><td className="px-4 py-2.5 text-right font-semibold text-slate-900">{usd(c.revenue)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
