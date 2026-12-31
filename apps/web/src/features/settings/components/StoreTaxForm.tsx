import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, Field } from '@/components/ui';
import { ExternalLink, Info, Lock, Receipt, Store, Upload } from 'lucide-react';
import type { SettingsFormState } from '../types';

export function StoreTaxForm({
  form,
  readOnly,
  uploadingLogo,
  onChange,
  onUploadLogo,
}: {
  form: SettingsFormState;
  readOnly: boolean;
  uploadingLogo: boolean;
  onChange: (patch: Partial<SettingsFormState>) => void;
  onUploadLogo: (file: File) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const patchStore = (p: Partial<SettingsFormState['store']>) => onChange({ store: { ...form.store, ...p } });
  const patchTax = (p: Partial<SettingsFormState['tax']>) => onChange({ tax: { ...form.tax, ...p } });
  const logoSrc = form.logoUrl.trim() || '/logo.png';

  return (
    <div className="space-y-6">
      <Card
        title={
          <span className="flex items-center gap-2">
            <Store size={17} className="text-emerald-600" /> Store Profile &amp; Legal Identity
          </span>
        }
        subtitle="Printed on official tax invoices, thermal receipts, and Z-reports"
      >
        <div className="mb-5 flex flex-col gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:items-center">
          <img
            src={logoSrc}
            alt={form.shopName || 'VK Mart'}
            onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/logo.png'; }}
            className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1.5"
          />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) onUploadLogo(file);
                }}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={uploadingLogo}
                disabled={readOnly}
                icon={<Upload size={14} />}
                onClick={() => fileRef.current?.click()}
              >
                Upload logo
              </Button>
              {form.logoUrl && !readOnly && (
                <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ logoUrl: '' })}>
                  Reset to default
                </Button>
              )}
            </div>
            <Field hint="PNG, JPG, or WebP up to 2 MB, or enter a custom URL below.">
              <input
                className="input"
                placeholder="/logo.png"
                disabled={readOnly}
                value={form.logoUrl}
                onChange={(e) => onChange({ logoUrl: e.target.value })}
              />
            </Field>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Trading name (Receipt title)">
            <input className="input" disabled={readOnly} value={form.shopName} onChange={(e) => onChange({ shopName: e.target.value })} />
          </Field>
          <Field label="Legal entity name">
            <input className="input" disabled={readOnly} value={form.store.legalName} onChange={(e) => patchStore({ legalName: e.target.value })} />
          </Field>
          <Field label="VAT / TIN registration number">
            <input className="input font-mono" disabled={readOnly} value={form.store.tin} onChange={(e) => patchStore({ tin: e.target.value })} />
          </Field>
          <Field label="Branch code">
            <input className="input font-mono" disabled={readOnly} value={form.store.branchCode} onChange={(e) => patchStore({ branchCode: e.target.value })} />
          </Field>
          <Field label="Store phone">
            <input className="input" disabled={readOnly} value={form.phone} onChange={(e) => onChange({ phone: e.target.value })} />
          </Field>
          <Field label="Operations email">
            <input className="input" type="email" disabled={readOnly} value={form.store.email} onChange={(e) => patchStore({ email: e.target.value })} />
          </Field>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Store address">
            <textarea className="input" rows={2} disabled={readOnly} value={form.address} onChange={(e) => onChange({ address: e.target.value })} />
          </Field>
          <Field label="Store timezone">
            <select className="input" disabled={readOnly} value={form.store.timezone} onChange={(e) => patchStore({ timezone: e.target.value })}>
              <option value="Asia/Phnom_Penh">Asia/Phnom_Penh (ICT · UTC+7)</option>
              <option value="Asia/Bangkok">Asia/Bangkok (ICT · UTC+7)</option>
              <option value="UTC">UTC</option>
            </select>
          </Field>
        </div>
      </Card>

      <Card
        title={
          <span className="flex items-center gap-2">
            <Receipt size={17} className="text-emerald-600" /> Receipt Formatting &amp; Numbering
          </span>
        }
        subtitle="Bilingual receipt text, sequence rules, and reprint watermark"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Receipt header note">
              <input className="input" disabled={readOnly} value={form.store.receiptHeader} onChange={(e) => patchStore({ receiptHeader: e.target.value })} />
            </Field>
            <Field label="Invoice / receipt numbering format" hint="Example: RP-20261230-0001">
              <input className="input font-mono" disabled={readOnly} value={form.store.receiptPrefix} onChange={(e) => patchStore({ receiptPrefix: e.target.value })} />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Receipt footer (English)">
              <input className="input" disabled={readOnly} value={form.receiptFooter} onChange={(e) => onChange({ receiptFooter: e.target.value })} />
            </Field>
            <Field label="Receipt footer (Khmer)">
              <input className="input khmer" disabled={readOnly} value={form.store.receiptFooterKm} onChange={(e) => patchStore({ receiptFooterKm: e.target.value })} />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3.5 hover:bg-slate-50/70">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-emerald-600"
                disabled={readOnly}
                checked={form.store.sequenceResetGuard}
                onChange={(e) => patchStore({ sequenceResetGuard: e.target.checked })}
              />
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                  <Lock size={13} className="text-slate-400" /> Sequence reset guard
                </div>
                <div className="text-xs text-slate-500">Prevent resetting daily receipt numbers when paid sales exist.</div>
              </div>
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3.5 hover:bg-slate-50/70">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-emerald-600"
                disabled={readOnly}
                checked={form.store.reprintWatermark}
                onChange={(e) => patchStore({ reprintWatermark: e.target.checked })}
              />
              <div>
                <div className="text-sm font-semibold text-slate-800">Reprint &ldquo;COPY&rdquo; watermark</div>
                <div className="text-xs text-slate-500">Print a COPY badge whenever a receipt is reprinted from Sales History.</div>
              </div>
            </label>
          </div>
        </div>
      </Card>

      <Card
        title="Tax Rules &amp; Rounding"
        subtitle="Cambodia VAT configuration and shelf-price behavior"
        action={
          <Link to="/products" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline">
            Per-category / product overrides <ExternalLink size={12} />
          </Link>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Standard VAT rate (%)">
            <div className="space-y-2">
              <input
                className="input"
                type="number"
                min="0"
                max="100"
                step="0.01"
                disabled={readOnly}
                value={form.taxPct}
                onChange={(e) => onChange({ taxPct: e.target.value })}
              />
              <div className="flex gap-1.5">
                {['0', '10'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={readOnly}
                    onClick={() => onChange({ taxPct: preset })}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      form.taxPct === preset ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {preset}%
                  </button>
                ))}
              </div>
            </div>
          </Field>

          <Field label="Shelf price mode">
            <select
              className="input"
              disabled={readOnly}
              value={form.tax.pricingMode}
              onChange={(e) => patchTax({ pricingMode: e.target.value as 'EXCLUSIVE' | 'INCLUSIVE' })}
            >
              <option value="EXCLUSIVE">Tax-exclusive (VAT added at till)</option>
              <option value="INCLUSIVE">Tax-inclusive (VAT inside price)</option>
            </select>
          </Field>

          <Field label="USD rounding mode">
            <select
              className="input"
              disabled={readOnly}
              value={form.tax.roundingMode}
              onChange={(e) => patchTax({ roundingMode: e.target.value as 'HALF_UP' | 'HALF_EVEN' })}
            >
              <option value="HALF_UP">Half-Up to $0.01</option>
              <option value="HALF_EVEN">Banker&apos;s (Half-Even) to $0.01</option>
            </select>
          </Field>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs text-sky-900">
          <Info size={15} className="mt-0.5 shrink-0 text-sky-600" />
          <span>Applies to new sales only; historical receipts and filed tax reports remain immutable with their recorded VAT rate.</span>
        </div>
      </Card>
    </div>
  );
}
