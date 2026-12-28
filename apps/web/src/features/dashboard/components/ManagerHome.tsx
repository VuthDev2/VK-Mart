import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { usd, khr, fmtTime, fmtDateTime, errMsg } from '@/lib/format';
import { Badge, Button, Card, EmptyState, ErrorBanner, PageHeader, Spinner, statusTone } from '@/components/ui';
import { useI18n } from '@/i18n';
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  TrendingUp, ShoppingBag, Wallet, PackageCheck, ShoppingCart, ReceiptText, AlertTriangle, Clock, ArrowRight, Boxes,
} from 'lucide-react';

export default function ManagerHome() {
  const { user } = useAuth();
  const { t } = useI18n();
  const roleLabel: Record<string, string> = { OWNER: t('Owner'), MANAGER: t('Manager'), CASHIER: t('Cashier') };
  const [data, setData] = useState<any>(null);
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try {
      const [d, s] = await Promise.all([api.get('/dashboard/summary'), api.get('/settings')]);
      setData(d.data); setSettings(s.data);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const rate = parseFloat(settings?.exchangeRate ?? '4060');
  const canManage = user?.role === 'MANAGER' || user?.role === 'OWNER';
  const isOwner = user?.role === 'OWNER';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? t('Good morning') : hour < 18 ? t('Good afternoon') : t('Good evening');

  if (loading) return <div className="flex h-full items-center justify-center"><Spinner /></div>;

  const today = data?.today ?? { revenue: 0, orders: 0, avgOrder: 0, productsSold: 0 };
  const stats = [
    { label: t("Today's revenue"), value: usd(today.revenue), sub: `≈ ${khr(Math.round((today.revenue / 100) * rate))}`, icon: Wallet, tint: 'bg-emerald-50 text-emerald-600' },
    { label: t('Total orders'), value: today.orders, sub: t('Paid sales today'), icon: ShoppingBag, tint: 'bg-sky-50 text-sky-600' },
    { label: t('Average order value'), value: usd(today.avgOrder), sub: t('Per transaction'), icon: TrendingUp, tint: 'bg-violet-50 text-violet-600' },
    { label: t('Products sold'), value: today.productsSold, sub: t('Units today'), icon: PackageCheck, tint: 'bg-amber-50 text-amber-600' },
  ];

  const maxTopQty = Math.max(1, ...(data?.topProducts ?? []).map((p: any) => p.qty));
  const chartData = (data?.salesChart ?? []).map((d: any) => ({ ...d, dollars: +(d.revenue / 100).toFixed(2) }));
  const shift = data?.shift;

  return (
    <div className="p-4 lg:p-8">
      <PageHeader
        title={`${greeting}, ${user?.name?.split(' ')[0] ?? ''}`}
        subtitle={`${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} · ${roleLabel[user?.role ?? ''] ?? ''}`}
        actions={
          <>
            <Link to="/pos"><Button icon={<ShoppingCart size={16} />}>{t('New Sale')}</Button></Link>
            {canManage && <Link to="/inventory"><Button variant="secondary" icon={<Boxes size={16} />}>{t('Inventory')}</Button></Link>}
            {canManage && <Link to="/reports"><Button variant="secondary" icon={<ReceiptText size={16} />}>{t('Reports')}</Button></Link>}
          </>
        }
      />
      <ErrorBanner message={error} />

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
        <Card title={t('Sales overview')} subtitle={t('Revenue for the last 7 days')} className="xl:col-span-2" bodyClassName="px-3 pb-4 pt-2">
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 16, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f0" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} tickFormatter={(v) => `$${v}`} width={48} />
                <Tooltip
                  formatter={(value: any) => [`$${Number(value).toFixed(2)}`, t('Revenue')]}
                  labelFormatter={(label, payload: any) => payload?.[0]?.payload?.date ?? label}
                  contentStyle={{ borderRadius: 12, border: '1px solid #e6ebe8', fontSize: 12 }}
                />
                <Area type="monotone" dataKey="dollars" stroke="#059669" strokeWidth={2.5} fill="url(#revenueFill)" activeDot={{ r: 5 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <div className="space-y-6">
          <Card title={t('Current shift')} subtitle={t('Your open register')}>
            {shift ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Badge tone="green">{t('OPEN')}</Badge>
                  <span className="text-xs text-slate-500">{t('Since {time}', { time: fmtTime(shift.openedAt) })}</span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="text-xs text-slate-500">{t('Opening cash USD')}</div>
                    <div className="mt-0.5 font-semibold text-slate-900">{usd(shift.openingCashUsd)}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="text-xs text-slate-500">{t('Opening cash KHR')}</div>
                    <div className="mt-0.5 font-semibold text-slate-900">{khr(shift.openingCashKhr)}</div>
                  </div>
                </div>
                <Link to="/shifts" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800">
                  {t('Manage shift')} <ArrowRight size={14} />
                </Link>
              </div>
            ) : (
              <div className="text-center">
                <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600"><Clock size={20} /></div>
                <p className="text-sm font-medium text-slate-700">{t('No open shift')}</p>
                <p className="mt-1 text-xs text-slate-500">{t('Open a shift on the POS screen to start selling.')}</p>
                <Link to="/pos" className="mt-4 inline-block"><Button size="sm">{t('Open POS')}</Button></Link>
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
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card title={t('Recent transactions')} subtitle={t('Latest sales')} className="xl:col-span-2" bodyClassName="p-0">
          {(data?.recent ?? []).length === 0 ? (
            <EmptyState title={t('No sales yet')} description={t('Your first sale will appear here.')} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                    <th className="px-5 py-3 font-medium">{t('Receipt')}</th>
                    <th className="px-5 py-3 font-medium">{t('Time')}</th>
                    <th className="px-5 py-3 font-medium">{t('Cashier')}</th>
                    <th className="px-5 py-3 font-medium">{t('Status')}</th>
                    <th className="px-5 py-3 text-right font-medium">{t('Total')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {data.recent.map((s: any) => (
                    <tr key={s.id} className="hover:bg-slate-50/60">
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-medium text-emerald-700">{s.receiptNo}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-slate-500">{fmtDateTime(s.createdAt)}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-slate-700">{s.cashier?.name ?? '—'}</td>
                      <td className="px-5 py-3"><Badge tone={statusTone(s.status)}>{s.status.replace('_', ' ')}</Badge></td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-slate-900">{usd(s.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card title={t('Top-selling products')} subtitle={t('Last 7 days')} bodyClassName="space-y-4">
            {(data?.topProducts ?? []).length === 0 ? (
              <p className="text-sm text-slate-400">{t('No product sales yet.')}</p>
            ) : (
              data.topProducts.map((p: any) => (
                <div key={p.name}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-medium text-slate-700">{p.name}</span>
                    <span className="shrink-0 text-xs text-slate-500">{t('{n} sold', { n: p.qty })}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.max(6, (p.qty / maxTopQty) * 100)}%` }} />
                  </div>
                </div>
              ))
            )}
          </Card>

          <Card
            title={t('Low-stock alerts')}
            subtitle={data?.lowStockCount ? t('{n} product(s) need restocking', { n: data.lowStockCount }) : t('All stock levels are healthy')}
            action={<Link to="/inventory" className="text-xs font-semibold text-emerald-700 hover:text-emerald-800">{t('View all')}</Link>}
            bodyClassName="space-y-2"
          >
            {(data?.lowStock ?? []).length === 0 ? (
              <p className="text-sm text-slate-400">{t('No low-stock products.')}</p>
            ) : (
              data.lowStock.map((p: any) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50/60 px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-800">{p.name}</div>
                    <div className="text-xs text-slate-500">{t('Min {n}', { n: p.minStock })}</div>
                  </div>
                  <Badge tone="amber"><AlertTriangle size={11} />{t('{n} left', { n: p.stock })}</Badge>
                </div>
              ))
            )}
          </Card>
        </div>
      </div>

      <div className="mt-6">
        <Card title={t('Quick actions')} bodyClassName="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Link to="/pos" className="flex min-h-20 flex-col items-start justify-center gap-2 rounded-xl border border-slate-200 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50">
            <ShoppingCart size={20} className="text-emerald-600" /><span className="text-sm font-semibold text-slate-700">{t('Start a sale')}</span>
          </Link>
          <Link to="/sales-history" className="flex min-h-20 flex-col items-start justify-center gap-2 rounded-xl border border-slate-200 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50">
            <ReceiptText size={20} className="text-emerald-600" /><span className="text-sm font-semibold text-slate-700">{t('Find a receipt')}</span>
          </Link>
          {canManage && (
            <Link to="/inventory" className="flex min-h-20 flex-col items-start justify-center gap-2 rounded-xl border border-slate-200 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50">
              <Boxes size={20} className="text-emerald-600" /><span className="text-sm font-semibold text-slate-700">{t('Adjust stock')}</span>
            </Link>
          )}
          {canManage && (
            <Link to="/purchasing" className="flex min-h-20 flex-col items-start justify-center gap-2 rounded-xl border border-slate-200 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50">
              <PackageCheck size={20} className="text-emerald-600" /><span className="text-sm font-semibold text-slate-700">{t('Receive order')}</span>
            </Link>
          )}
          {isOwner && (
            <Link to="/reports" className="flex min-h-20 flex-col items-start justify-center gap-2 rounded-xl border border-slate-200 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50">
              <TrendingUp size={20} className="text-emerald-600" /><span className="text-sm font-semibold text-slate-700">{t('View Z-report')}</span>
            </Link>
          )}
        </Card>
      </div>
    </div>
  );
}
