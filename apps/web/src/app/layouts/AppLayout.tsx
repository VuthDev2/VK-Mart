import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/i18n';
import api from '@/services/api';
import { errMsg } from '@/lib/format';
import { Button, ErrorBanner, Field, Modal } from '@/components/ui';
import {
  LayoutDashboard, ShoppingCart, ReceiptText, Clock, Package, Boxes, Truck, Building2, Users,
  BarChart3, UserCog, Settings, ScrollText, LogOut, Menu, X, Languages, KeyRound, Ticket, Sparkles, ChevronsUpDown,
} from 'lucide-react';

type NavItem = { to: string; label: string; icon: React.ElementType; roles: string[]; end?: boolean };

const groups: { title: string; items: NavItem[] }[] = [
  {
    title: 'Operations',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ['CASHIER', 'MANAGER', 'OWNER'], end: true },
      { to: '/pos', label: 'POS Checkout', icon: ShoppingCart, roles: ['CASHIER', 'MANAGER', 'OWNER'] },
      { to: '/sales-history', label: 'Sales History', icon: ReceiptText, roles: ['CASHIER', 'MANAGER', 'OWNER'] },
      { to: '/shifts', label: 'Shifts', icon: Clock, roles: ['CASHIER', 'MANAGER', 'OWNER'] },
    ],
  },
  {
    title: 'Store',
    items: [
      { to: '/products', label: 'Products', icon: Package, roles: ['MANAGER', 'OWNER'] },
      { to: '/inventory', label: 'Inventory', icon: Boxes, roles: ['MANAGER', 'OWNER'] },
      { to: '/purchasing', label: 'Purchasing', icon: Truck, roles: ['MANAGER', 'OWNER'] },
      { to: '/suppliers', label: 'Suppliers', icon: Building2, roles: ['MANAGER', 'OWNER'] },
      { to: '/customers', label: 'Customers', icon: Users, roles: ['MANAGER', 'OWNER'] },
      { to: '/coupons', label: 'Coupons', icon: Ticket, roles: ['MANAGER', 'OWNER'] },
      { to: '/promotions', label: 'Promotions', icon: Sparkles, roles: ['MANAGER', 'OWNER'] },
    ],
  },
  {
    title: 'Management',
    items: [
      { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['MANAGER', 'OWNER'] },
      { to: '/users', label: 'Users', icon: UserCog, roles: ['OWNER'] },
      { to: '/settings', label: 'Settings', icon: Settings, roles: ['OWNER'] },
      { to: '/audit', label: 'Audit Logs', icon: ScrollText, roles: ['OWNER'] },
    ],
  },
];

export const routeRoles: Record<string, string[]> = Object.fromEntries(
  groups.flatMap((g) => g.items.map((i) => [i.to, i.roles])),
);

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useI18n();
  const roleLabel: Record<string, string> = { OWNER: t('Owner'), MANAGER: t('Manager'), CASHIER: t('Cashier') };
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const role = user?.role ?? '';

  useEffect(() => {
    if (!userMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) setUserMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setUserMenuOpen(false); };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey); };
  }, [userMenuOpen]);

  const visibleGroups = groups
    .map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) }))
    .filter((g) => g.items.length > 0);

  const sidebar = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
        <div className="flex items-center gap-2.5">
          <img src="/logo.png" alt="VK Mart" className="h-9 w-9 rounded-xl border border-slate-100 bg-white object-contain p-0.5 shadow-sm" />
          <div>
            <div className="text-[15px] font-bold leading-tight text-slate-900">VK Mart POS</div>
            <div className="text-[11px] text-slate-400">{t('Point of Sale')}</div>
          </div>
        </div>
        <button className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
          <X size={18} />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4 scrollbar">
        {visibleGroups.map((g) => (
          <div key={g.title}>
            <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{t(g.title)}</div>
            <div className="space-y-0.5">
              {g.items.map((i) => {
                const Icon = i.icon;
                return (
                  <NavLink
                    key={i.to}
                    to={i.to}
                    end={i.end}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${isActive ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon size={18} strokeWidth={isActive ? 2.2 : 1.8} className={isActive ? 'text-emerald-600' : 'text-slate-400'} />
                        {t(i.label)}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="relative border-t border-slate-100 p-3" ref={userMenuRef}>
        {userMenuOpen && (
          <div className="animate-in absolute bottom-full left-3 right-3 z-50 mb-2 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
            <button
              onClick={() => { setLang(lang === 'en' ? 'km' : 'en'); setUserMenuOpen(false); }}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              aria-label={t('Language')}
            >
              <Languages size={17} className="text-slate-400" />
              <span className="flex-1 text-left">{lang === 'en' ? 'ភាសាខ្មែរ' : 'English'}</span>
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500">{lang}</span>
            </button>
            <button
              onClick={() => { setUserMenuOpen(false); setPasswordOpen(true); setOpen(false); }}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <KeyRound size={17} className="text-slate-400" />
              {t('Change password')}
            </button>
            <div className="my-1 border-t border-slate-100" />
            <button
              onClick={() => { setUserMenuOpen(false); void logout(); nav('/login'); }}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
            >
              <LogOut size={17} />
              {t('Sign out')}
            </button>
          </div>
        )}
        <button
          onClick={() => setUserMenuOpen((v) => !v)}
          className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-slate-50"
          aria-expanded={userMenuOpen}
          aria-label="Account menu"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-700">
            {(user?.name ?? '?').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-slate-900">{user?.name}</div>
            <div className="text-[11px] text-slate-500">{roleLabel[role] ?? role}</div>
          </div>
          <ChevronsUpDown size={16} className="shrink-0 text-slate-400" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-[#f6f8f7]">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200/70 lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 border-r border-slate-200 bg-white shadow-xl">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200/70 bg-white/90 px-4 backdrop-blur lg:hidden">
          <button onClick={() => setOpen(true)} className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100" aria-label="Open menu">
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <img src="/logo.png" alt="VK Mart" className="h-8 w-8 rounded-lg border border-slate-100 bg-white object-contain p-0.5" />
            VK Mart POS
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-700">
            {(user?.name ?? '?').charAt(0).toUpperCase()}
          </div>
        </header>
        <main className="flex-1 overflow-auto scrollbar">{children}</main>
      </div>

      {passwordOpen && <ChangePasswordModal onClose={() => setPasswordOpen(false)} />}
    </div>
  );
}

function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { applySession } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setError('');
    if (!currentPassword) { setError(t('Enter your current password.')); return; }
    if (newPassword.length < 6) { setError(t('New password must be at least 6 characters.')); return; }
    if (newPassword !== confirmPassword) { setError(t('The new passwords do not match.')); return; }
    setSaving(true);
    try {
      const { data } = await api.post('/auth/change-password', { currentPassword, newPassword });
      applySession(data);
      setDone(true);
    } catch (e) { setError(errMsg(e)); }
    finally { setSaving(false); }
  };

  return (
    <Modal
      title={t('Change password')}
      subtitle={t('Use at least 6 characters. Other devices must sign in again.')}
      onClose={onClose}
      footer={done ? (
        <Button onClick={onClose}>{t('Close')}</Button>
      ) : (
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>{t('Cancel')}</Button>
          <Button loading={saving} onClick={save}>{t('Save changes')}</Button>
        </>
      )}
    >
      {done ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {t('Password changed.')}
        </div>
      ) : (
        <div className="space-y-4">
          <ErrorBanner message={error} />
          <Field label={t('Current password')}>
            <input className="input" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoFocus />
          </Field>
          <Field label={t('New password')}>
            <input className="input" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </Field>
          <Field label={t('Confirm new password')}>
            <input className="input" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </Field>
        </div>
      )}
    </Modal>
  );
}
