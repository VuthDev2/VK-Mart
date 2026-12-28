import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { usd, khr, fmtTime, fmtDateTime, errMsg } from '@/lib/format';
import { Badge, Button, Card, EmptyState, ErrorBanner, PageHeader, Spinner, statusTone } from '@/components/ui';
import ReceiptModal from '@/components/shared/ReceiptModal';
import { useI18n } from '@/i18n';
import {
  ShoppingBag, Wallet, PackageCheck, ShoppingCart, ReceiptText, Clock, ArrowRight, TrendingUp, Printer,
} from 'lucide-react';

export default function CashierHome() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [data, setData] = useState<any>(null);
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<any>(null);

  const reprint = async (sale: any) => {
    setError('');
    try {
      const r = await api.get(`/sales/${sale.id}`);
      setReceipt(r.data);
    } catch (e) { setError(errMsg(e)); }
  };

  const load = async () => {
    setLoading(true); setError('');
    try {
      const [d, s] = await Promise.all([api.get('/dashboard/summary'), api.get('/settings')]);
      setData(d.data); setSettings(s.data);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  if (loading) return <div className="flex h-full items-center justify-center"><Spinner /></div>;

  const rate = parseFloat(settings?.exchangeRate ?? '4060');
  const hour = new Date().getHours();
  const greeting = hour < 12 ? t('Good morning') : hour < 18 ? t('Good afternoon') : t('Good evening');
  const today = data?.today ?? { revenue: 0, orders: 0, avgOrder: 0, productsSold: 0 };
  const shift = data?.shift;

  const stats = [
    { label: t('My sales today'), value: usd(today.revenue), sub: `≈ ${khr(Math.round((today.revenue / 100) * rate))}`, icon: Wallet, tint: 'bg-emerald-50 text-emerald-600' },
    { label: t('Total orders'), value: today.orders, sub: t('Paid sales today'), icon: ShoppingBag, tint: 'bg-sky-50 text-sky-600' },
    { label: t('Average order value'), value: usd(today.avgOrder), sub: t('Per transaction'), icon: TrendingUp, tint: 'bg-violet-50 text-violet-600' },
    { label: t('Products sold'), value: today.productsSold, sub: t('Units today'), icon: PackageCheck, tint: 'bg-amber-50 text-amber-600' },
  ];

  return (
    <div className="p-4 lg:p-8">
      <PageHeader
        title={`${greeting}, ${user?.name?.split(' ')[0] ?? ''}`}
        subtitle={`${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} · ${t('Cashier')}`}
        actions={<Link to="/pos"><Button icon={<ShoppingCart size={16} />}>{t('New Sale')}</Button></Link>}
      />
      <ErrorBanner message={error} />

      <Card className="mb-6" bodyClassName="p-5">
        {shift ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><Clock size={20} /></div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-[15px] font-semibold text-slate-900">{t('Current shift')}</h3>
                  <Badge tone="green">{t('OPEN')}</Badge>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">{t('Since {time}', { time: fmtTime(shift.openedAt) })}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {t('Opening cash USD')}: <span className="font-semibold text-slate-700">{usd(shift.openingCashUsd)}</span> · {t('Opening cash KHR')}: <span className="font-semibold text-slate-700">{khr(shift.openingCashKhr)}</span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/pos"><Button size="lg" icon={<ShoppingCart size={17} />}>{t('Start selling')}</Button></Link>
              <Link to="/shifts"><Button size="lg" variant="secondary" icon={<ReceiptText size={17} />}>{t('My shift')}</Button></Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><Clock size={20} /></div>
              <div>
                <h3 className="text-[15px] font-semibold text-slate-900">{t('No open shift')}</h3>
                <p className="mt-0.5 text-sm text-slate-500">{t('Open a shift to start selling.')}</p>
              </div>
            </div>
            <Link to="/pos"><Button size="lg" icon={<Clock size={17} />}>{t('Open shift')}</Button></Link>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">{s.label}</div>
                  <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{s.value}</div>
                  <div className="mt-1 text-xs text-slate-400">{s.sub}</div>
                </div>
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${s.tint}`}><Icon size={19} /></div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card
          title={t('My recent sales')}
          subtitle={t('Latest sales')}
          className="xl:col-span-2"
          bodyClassName="p-0"
          action={<Link to="/sales-history" className="inline-flex min-h-11 items-center px-2 text-xs font-semibold text-emerald-700 hover:text-emerald-800">{t('View all')}</Link>}
        >
          {(data?.recent ?? []).length === 0 ? (
            <EmptyState title={t('No sales yet')} description={t('Your first sale will appear here.')} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                    <th className="px-5 py-3 font-medium">{t('Receipt')}</th>
                    <th className="px-5 py-3 font-medium">{t('Time')}</th>
                    <th className="px-5 py-3 font-medium">{t('Status')}</th>
                    <th className="px-5 py-3 text-right font-medium">{t('Total')}</th>
                    <th className="px-5 py-3 text-right font-medium">{t('Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {data.recent.map((s: any) => (
                    <tr key={s.id} className="hover:bg-slate-50/60">
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-medium text-emerald-700">{s.receiptNo}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-slate-500">{fmtDateTime(s.createdAt)}</td>
                      <td className="px-5 py-3"><Badge tone={statusTone(s.status)}>{s.status.replace('_', ' ')}</Badge></td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-slate-900">{usd(s.total)}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        <button onClick={() => reprint(s)} className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800" title={t('Reprint receipt')} aria-label={t('Reprint receipt')}>
                          <Printer size={17} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title={t('Payment mix')} subtitle={t('Today by method')}>
          {(data?.paymentMix ?? []).length === 0 ? (
            <p className="text-sm text-slate-400">{t('No payments yet today.')}</p>
          ) : (
            <div className="space-y-3">
              {data.paymentMix.map((p: any) => (
                <div key={p.method} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium text-slate-700">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />{p.method}
                  </span>
                  <span className="font-semibold text-slate-900">{usd(p.amount)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="mt-6">
        <Card title={t('Quick actions')} bodyClassName="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Link to="/pos" className="flex min-h-20 flex-col items-start justify-center gap-2 rounded-xl border border-slate-200 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50">
            <ShoppingCart size={20} className="text-emerald-600" /><span className="text-sm font-semibold text-slate-700">{t('Start a sale')}</span>
          </Link>
          <Link to="/sales-history" className="flex min-h-20 flex-col items-start justify-center gap-2 rounded-xl border border-slate-200 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50">
            <ReceiptText size={20} className="text-emerald-600" /><span className="text-sm font-semibold text-slate-700">{t('Find a receipt')}</span>
          </Link>
          <Link to="/shifts" className="flex min-h-20 flex-col items-start justify-center gap-2 rounded-xl border border-slate-200 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50">
            <ArrowRight size={20} className="text-emerald-600" /><span className="text-sm font-semibold text-slate-700">{t('My shift')}</span>
          </Link>
        </Card>
      </div>

      {receipt && settings && (
        <ReceiptModal receipt={receipt} settings={settings} onClose={() => setReceipt(null)} closeLabel={t('Close')} />
      )}
    </div>
  );
}
