import { useEffect, useState } from 'react';
import api from '@/services/api';
import { Badge, Button, EmptyState, ErrorBanner, PageHeader, Spinner } from '@/components/ui';
import { errMsg, fmtDateTime } from '@/lib/format';
import { useI18n } from '@/i18n';
import { Search, ScrollText } from 'lucide-react';

const PAGE_SIZE = 25;

const tone = (action: string) => {
  if (action.includes('VOID') || action.includes('REFUND')) return 'red';
  if (action.includes('SALE')) return 'green';
  if (action.includes('STOCK') || action.includes('PO_')) return 'blue';
  return 'slate';
};

export default function AuditLogs() {
  const { t } = useI18n();
  const [logs, setLogs] = useState<any[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState<number | null>(null);

  const load = async (targetPage = page, query = search) => {
    setLoading(true); setError('');
    try {
      const r = await api.get('/audit', { params: { page: targetPage, limit: PAGE_SIZE, search: query || undefined } });
      const items = r.data.items ?? [];
      setLogs(items);
      setTotal(r.data.total ?? items.length);
      setPage(targetPage);
      setExpanded(null);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(1, ''); }, []);

  const applySearch = () => {
    setSearch(searchInput.trim());
    load(1, searchInput.trim());
  };
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="p-4 lg:p-8">
      <PageHeader title={t('Audit Logs')} subtitle={t('A record of important actions: sales, refunds, voids, stock and purchasing')} />
      <ErrorBanner message={error} />
      <div className="card mb-5 p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative max-w-md flex-1">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className="input pl-10"
              placeholder={t('Filter by action, user or record...')}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && applySearch()}
            />
          </div>
          <Button onClick={applySearch} icon={<Search size={16} />}>{t('Search')}</Button>
          {search && (
            <Button variant="secondary" onClick={() => { setSearchInput(''); setSearch(''); load(1, ''); }}>{t('Reset')}</Button>
          )}
        </div>
      </div>
      <div className="card overflow-hidden">
        {loading ? <div className="flex justify-center p-12"><Spinner /></div> : logs.length === 0 ? (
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
                {logs.map((l) => (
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
        {total > PAGE_SIZE && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-500 sm:flex-row">
            <span>{t('Showing {from}–{to} of {total}', { from: (page - 1) * PAGE_SIZE + 1, to: Math.min(page * PAGE_SIZE, total), total })}</span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" disabled={loading || page <= 1} onClick={() => load(page - 1)}>{t('Previous')}</Button>
              <span>{t('Page {page} of {pages}', { page, pages: lastPage })}</span>
              <Button size="sm" variant="secondary" disabled={loading || page >= lastPage} onClick={() => load(page + 1)}>{t('Next')}</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
