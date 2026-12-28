import { useEffect, useState } from 'react';
import api from '@/services/api';
import { Badge, Button, EmptyState, ErrorBanner, Field, Modal, PageHeader, Spinner } from '@/components/ui';
import { errMsg, fmtDate } from '@/lib/format';
import { useI18n } from '@/i18n';
import { Plus, Pencil, UserCog } from 'lucide-react';

const empty = { name: '', username: '', password: '', role: 'CASHIER', pin: '', active: true };

export default function Users() {
  const { t } = useI18n();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<null | { editing: any | null }>(null);
  const [form, setForm] = useState<any>(empty);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true); setError('');
    try { const r = await api.get('/users'); setUsers(r.data); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const openAdd = () => { setForm(empty); setFormError(''); setModal({ editing: null }); };
  const openEdit = (u: any) => {
    setForm({ name: u.name, username: u.username, password: '', role: u.role, pin: u.pin ?? '', active: u.active });
    setFormError(''); setModal({ editing: u });
  };

  const save = async () => {
    setFormError('');
    if (!form.name.trim() || !form.username.trim()) { setFormError(t('Name and username are required.')); return; }
    if (!modal?.editing && form.password.length < 6) { setFormError(t('Password must be at least 6 characters.')); return; }
    if (modal?.editing && form.password && form.password.length < 6) { setFormError(t('New password must be at least 6 characters.')); return; }
    setSaving(true);
    try {
      const body: any = { name: form.name.trim(), username: form.username.trim(), role: form.role, active: form.active, pin: form.pin.trim() || null };
      if (form.password) body.password = form.password;
      if (modal?.editing) await api.put(`/users/${modal.editing.id}`, body);
      else await api.post('/users', body);
      setModal(null); await load();
    } catch (e) { setFormError(errMsg(e)); }
    finally { setSaving(false); }
  };

  const roleTone = (r: string) => r === 'OWNER' ? 'green' : r === 'MANAGER' ? 'blue' : 'slate';

  return (
    <div className="p-4 lg:p-8">
      <PageHeader title={t('Users')} subtitle={t('Manage staff accounts and roles')} actions={<Button icon={<Plus size={16} />} onClick={openAdd}>{t('Add user')}</Button>} />
      <ErrorBanner message={error} />
      <div className="card overflow-hidden">
        {loading ? <div className="flex justify-center p-12"><Spinner /></div> : users.length === 0 ? (
          <EmptyState icon={<UserCog size={22} />} title={t('No users')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                  <th className="px-5 py-3 font-medium">{t('Name')}</th>
                  <th className="px-5 py-3 font-medium">{t('Username')}</th>
                  <th className="px-5 py-3 font-medium">{t('Role')}</th>
                  <th className="px-5 py-3 font-medium">{t('Status')}</th>
                  <th className="px-5 py-3 font-medium">{t('Created')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {users.map((u) => (
                  <tr key={u.id} className={`hover:bg-slate-50/60 ${u.active ? '' : 'opacity-50'}`}>
                    <td className="px-5 py-3 font-medium text-slate-900">{u.name}</td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">{u.username}</td>
                    <td className="px-5 py-3"><Badge tone={roleTone(u.role)}>{t(u.role === 'OWNER' ? 'Owner' : u.role === 'MANAGER' ? 'Manager' : 'Cashier')}</Badge></td>
                    <td className="px-5 py-3"><Badge tone={u.active ? 'green' : 'slate'}>{u.active ? t('Active') : t('Inactive')}</Badge></td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-500">{fmtDate(u.createdAt)}</td>
                    <td className="px-5 py-3 text-right">
                      <button onClick={() => openEdit(u)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800" title={t('Edit')}><Pencil size={15} /></button>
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
          title={modal.editing ? t('Edit user') : t('Add user')}
          onClose={() => setModal(null)}
          footer={<>
            <Button variant="secondary" onClick={() => setModal(null)} disabled={saving}>{t('Cancel')}</Button>
            <Button loading={saving} onClick={save}>{modal.editing ? t('Save changes') : t('Add user')}</Button>
          </>}
        >
          <ErrorBanner message={formError} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t('Full name')}><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus /></Field>
            <Field label={t('Username')}><input className="input" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></Field>
            <Field label={modal.editing ? t('New password') : t('Password')} hint={modal.editing ? t('Leave empty to keep the current password.') : t('At least 6 characters.')}>
              <input className="input" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" />
            </Field>
            <Field label={t('Role')}>
              <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="CASHIER">{t('Cashier')}</option><option value="MANAGER">{t('Manager')}</option><option value="OWNER">{t('Owner')}</option>
              </select>
            </Field>
            <Field label={t('PIN (optional)')} hint={t('Quick login code, unique.')}><input className="input" value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value })} /></Field>
            <div className="flex items-end pb-3">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> {t('Active account')}
              </label>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
