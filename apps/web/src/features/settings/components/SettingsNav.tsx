import React from 'react';
import { Banknote, Clock, Database, Printer, ShieldCheck, Store } from 'lucide-react';
import type { SettingsTabId } from '../types';

export const SETTINGS_TABS: { id: SettingsTabId; label: string; desc: string; icon: React.ElementType }[] = [
  { id: 'store-tax', label: 'Store & Tax', desc: 'Entity, receipts, VAT rules', icon: Store },
  { id: 'currency-payments', label: 'Currency & Payments', desc: 'USD/KHR rate, KHQR, tender', icon: Banknote },
  { id: 'shifts-drawer', label: 'Shifts & Cash Drawer', desc: 'Counts, variance, stock rules', icon: Clock },
  { id: 'hardware', label: 'Hardware & Printing', desc: 'Printer, scanner, offline sync', icon: Printer },
  { id: 'security-audit', label: 'Security & Audit', desc: 'PIN policy, approvals, history', icon: ShieldCheck },
  { id: 'backups', label: 'Backups & Data', desc: 'Schedule, restore, exports', icon: Database },
];

export function SettingsNav({
  active,
  onSelect,
}: {
  active: SettingsTabId;
  onSelect: (id: SettingsTabId) => void;
}) {
  return (
    <>
      {/* Tablet / Mobile: horizontal pill tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 xl:hidden scrollbar">
        {SETTINGS_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = active === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelect(tab.id)}
              className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
                isActive
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon size={15} className={isActive ? 'text-emerald-600' : 'text-slate-400'} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Desktop: left sub-navigation rail */}
      <nav className="hidden w-56 shrink-0 space-y-1 xl:block" aria-label="Settings sections">
        {SETTINGS_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = active === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelect(tab.id)}
              className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                isActive
                  ? 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/15'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <Icon size={17} className={`mt-0.5 shrink-0 ${isActive ? 'text-emerald-600' : 'text-slate-400'}`} />
              <div className="min-w-0">
                <div className="text-[13px] font-semibold leading-tight">{tab.label}</div>
                <div className="mt-0.5 truncate text-[11px] text-slate-400">{tab.desc}</div>
              </div>
            </button>
          );
        })}
      </nav>
    </>
  );
}
