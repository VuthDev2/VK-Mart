import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Store, Lock, User, AlertCircle, Languages } from 'lucide-react';
import { Button } from '@/components/ui';
import { errMsg } from '@/lib/format';
import { useI18n } from '@/i18n';

export default function Login() {
  const { login } = useAuth();
  const { lang, setLang, t } = useI18n();
  const nav = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) { setErr(t('Enter your username and password.')); return; }
    setLoading(true); setErr('');
    try {
      await login(username.trim(), password);
      nav('/');
    } catch (e: any) {
      setErr(e.response?.status === 401 ? t('Wrong username or password.') : t(errMsg(e)));
    } finally { setLoading(false); }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f6f8f7] p-4">
      <div className="pointer-events-none absolute -top-32 right-0 h-80 w-80 rounded-full bg-emerald-100/70 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 left-0 h-80 w-80 rounded-full bg-emerald-50 blur-3xl" />
      <button
        onClick={() => setLang(lang === 'en' ? 'km' : 'en')}
        className="absolute right-4 top-4 inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
        aria-label={t('Language')}
      >
        <Languages size={15} /> {lang === 'en' ? 'ភាសាខ្មែរ' : 'English'}
      </button>
      <div className="card animate-in relative w-full max-w-md p-8 sm:p-10">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/25">
            <Store size={28} strokeWidth={2.1} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">VK Mart POS</h1>
          <p className="mt-1 text-sm text-slate-500">{t('Sign in to start your shift')}</p>
        </div>
        {err && (
          <div className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />{err}
          </div>
        )}
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="username">{t('Username')}</label>
            <div className="relative">
              <User size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input id="username" className="input pl-10" placeholder={t('Enter username')} value={username} onChange={(e) => setUsername(e.target.value)} autoFocus autoComplete="username" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="password">{t('Password')}</label>
            <div className="relative">
              <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input id="password" className="input pl-10" type="password" placeholder={t('Enter password')} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </div>
          </div>
          <Button type="submit" size="lg" loading={loading} className="mt-2 w-full">{loading ? t('Signing in...') : t('Sign in')}</Button>
        </form>
        <div className="mt-6 space-y-1 text-center text-xs text-slate-400">
          <p>{t('Demo owner account')}: <span className="font-mono text-slate-500">admin / admin123</span></p>
          <p>{t('Demo cashier account')}: <span className="font-mono text-slate-500">cashier / cashier123</span></p>
        </div>
      </div>
    </div>
  );
}
