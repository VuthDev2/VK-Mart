import { useEffect, useMemo, useState } from 'react';
import api from '@/services/api';
import { Badge, EmptyState, ErrorBanner, PageHeader, Spinner } from '@/components/ui';
import { errMsg, fmtDateTime } from '@/lib/format';
import { useI18n } from '@/i18n';
import { Search, ScrollText } from 'lucide-react';

const tone = (action: string) => {
  if (action.includes('VOID') || action.includes('REFUND')) return 'red';
  if (action.includes('SALE')) return 'green';
  if (action.includes('STOCK') || action.includes('PO_')) return 'blue';
  return 'slate';
};

export default function AuditLogs() {
  const { t } = useI18n();
  const [logs, setLogs] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState<number | null>(null);

  const load = async () => {
    setLoading(true); setError('');
    try { const r = await api.get('/audit'); setLogs(r.data); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return logs.filter((l) => !q || l.action.toLowerCase().includes(q) || (l.record ?? '').toLowerCase().includes(q) || (l.user?.name ?? '').toLowerCase().includes(q));
  }, [logs, search]);

  return (
    <div className="p-4 lg:p-8">
      <PageHeader title={t('Audit Logs')} subtitle={t('A record of important actions: sales, refunds, voids, stock and purchasing')} />
      <ErrorBanner message={error} />
      <div className="card mb-5 p-4">
        <div className="relative max-w-md">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-10" placeholder={t('Filter by action, user or record...')} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>
      <div className="card overflow-hidden">
        {loading ? <div className="flex justify-center p-12"><Spinner /></div> : filtered.length === 0 ? (
          <EmptyState icon={<ScrollText size={22} />} title={t('No audit records')} description={t('Actions will appear here as staff use the system.')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                  <th className="px-5 py-3 font-medium">{t('Time')}</th>
                  <th className="px-5 py-3 font-medium">{t('User')}</th>
                  <th className="px-5 py-3 font-medium">{t('Action')}</th>
                  <th className="px-5 py-3 font-medium">{t('Record')}</th>
                  <th className="px-5 py-3 font-medium">{t('Details')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map((l) => (
                  <tr key={l.id} className="align-top hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-5 py-3 text-slate-500">{fmtDateTime(l.createdAt)}</td>
                    <td className="whitespace-nowrap px-5 py-3 font-medium text-slate-800">{l.user?.name ?? t('System')}</td>
                    <td className="px-5 py-3"><Badge tone={tone(l.action) as any}>{l.action}</Badge></td>
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-slate-500">{l.record ?? '—'}</td>
                    <td className="max-w-md px-5 py-3 text-xs text-slate-500">
                      {l.newValue ? (
                        <button onClick={() => setExpanded(expanded === l.id ? null : l.id)} className="block w-full text-left">
                          <span className={expanded === l.id ? 'block whitespace-pre-wrap break-all font-mono' : 'line-clamp-1 font-mono'}>{l.newValue}</span>
                        </button>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
