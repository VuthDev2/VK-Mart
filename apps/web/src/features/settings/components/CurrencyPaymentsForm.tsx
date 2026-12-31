import { Badge, Card, Field } from '@/components/ui';
import { khr, usd } from '@/lib/format';
import { AlertTriangle, ArrowDown, ArrowUp, Banknote, Info } from 'lucide-react';
import type { SettingsFormState } from '../types';

const METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash (USD / KHR)',
  KHQR: 'KHQR (Bakong / Bank QR)',
  CARD: 'Card Terminal',
};

export function CurrencyPaymentsForm({
  form,
  initialExchangeRate,
  readOnly,
  onChange,
}: {
  form: SettingsFormState;
  initialExchangeRate: string;
  readOnly: boolean;
  onChange: (patch: Partial<SettingsFormState>) => void;
}) {
  const patchCurrency = (p: Partial<SettingsFormState['currency']>) => onChange({ currency: { ...form.currency, ...p } });
  const patchPayments = (p: Partial<SettingsFormState['payments']>) => onChange({ payments: { ...form.payments, ...p } });

  const rateChanged = form.exchangeRate !== initialExchangeRate;
  const rateNum = Math.max(1, Number(form.exchangeRate) || 4060);
  const taxPct = Math.max(0, Math.min(100, Number(form.taxPct) || 0));
  const sampleTotalUsd = 1000 + Math.round((1000 * taxPct) / 100);
  const sampleTotalKhr = Math.round(((sampleTotalUsd / 100) * rateNum) / 100) * 100;

  const moveMethod = (idx: number, dir: -1 | 1) => {
    const next = [...form.payments.displayOrder];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    patchPayments({ displayOrder: next });
  };

  return (
    <div className="space-y-6">
      <Card
        title={
          <span className="flex items-center gap-2">
            <Banknote size={17} className="text-emerald-600" /> Dual-Currency &amp; Exchange Rate
          </span>
        }
        subtitle="USD base accounting with live KHR counter conversion"
        action={
          <Badge tone={form.currency.rateSource === 'NBC_REFERENCE' ? 'green' : 'amber'}>
            {form.currency.rateSource === 'NBC_REFERENCE' ? 'NBC Reference' : 'Manual Rate'}
          </Badge>
        }
      >
        {rateChanged && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-600" />
            <span>
              Changing the exchange rate mid-day affects new checkouts immediately. Open shifts will use the rate stored on each sale when calculating drawer variance.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Base reporting currency">
            <input className="input font-semibold" disabled value="USD ($ · Cents)" />
          </Field>
          <Field label="Secondary display currency">
            <input className="input font-semibold" disabled value="KHR (៛ · Riel)" />
          </Field>
          <Field label="Rate source">
            <select
              className="input"
              disabled={readOnly}
              value={form.currency.rateSource}
              onChange={(e) => patchCurrency({ rateSource: e.target.value as 'NBC_REFERENCE' | 'MANUAL' })}
            >
              <option value="NBC_REFERENCE">NBC Official Reference</option>
              <option value="MANUAL">Manual Store Rate</option>
            </select>
          </Field>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Active exchange rate (KHR per 1 USD)" hint={`Effective since ${new Date(form.currency.effectiveFrom).toLocaleString()}`}>
            <div className="space-y-2">
              <input
                className="input font-mono text-base font-semibold"
                type="number"
                min="1"
                step="1"
                disabled={readOnly}
                value={form.exchangeRate}
                onChange={(e) => onChange({ exchangeRate: e.target.value })}
              />
              <div className="flex flex-wrap gap-1.5">
                {['4000', '4060', '4100'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={readOnly}
                    onClick={() => onChange({ exchangeRate: preset })}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      form.exchangeRate === preset ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {Number(preset).toLocaleString()} ៛
                  </button>
                ))}
              </div>
            </div>
          </Field>

          <Field label="KHR cash change rounding" hint="Cash change in Riel is rounded to this increment.">
            <select
              className="input"
              disabled={readOnly}
              value={form.currency.changeRoundingKhr}
              onChange={(e) => patchCurrency({ changeRoundingKhr: Number(e.target.value) as 100 | 500 | 1000 })}
            >
              <option value={100}>Nearest 100 ៛ (Standard)</option>
              <option value={500}>Nearest 500 ៛</option>
              <option value={1000}>Nearest 1,000 ៛</option>
            </select>
          </Field>
        </div>

        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3.5 hover:bg-slate-50/70">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-emerald-600"
            disabled={readOnly}
            checked={form.currency.allowDualCurrencyTender}
            onChange={(e) => patchCurrency({ allowDualCurrencyTender: e.target.checked })}
          />
          <div>
            <div className="text-sm font-semibold text-slate-800">Allow dual-currency cash tender</div>
            <div className="text-xs text-slate-500">
              Customers can pay part USD and part KHR in the same cash transaction (sample: {usd(sampleTotalUsd)} = {khr(sampleTotalKhr)}).
            </div>
          </div>
        </label>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs text-sky-900">
          <Info size={15} className="mt-0.5 shrink-0 text-sky-600" />
          <span>Applies to new sales only; historical receipts retain the exchange rate captured at checkout.</span>
        </div>
      </Card>

      <Card title="Payment Methods &amp; Discount Controls" subtitle="Enable tender types, set POS button order, and cap cashier discounts">
        <div className="space-y-3">
          {form.payments.displayOrder.map((method, idx) => (
            <div key={method} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-emerald-600"
                  disabled={readOnly || method === 'CASH'}
                  checked={
                    method === 'CASH'
                      ? form.payments.cashEnabled
                      : method === 'KHQR'
                        ? form.payments.khqrEnabled
                        : form.payments.cardEnabled
                  }
                  onChange={(e) => {
                    if (method === 'KHQR') patchPayments({ khqrEnabled: e.target.checked });
                    if (method === 'CARD') patchPayments({ cardEnabled: e.target.checked });
                  }}
                />
                <div>
                  <div className="text-sm font-semibold text-slate-800">{METHOD_LABELS[method] ?? method}</div>
                  {method === 'CASH' && <div className="text-xs text-slate-500">Required primary tender for retail checkout</div>}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={readOnly || idx === 0}
                  onClick={() => moveMethod(idx, -1)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 disabled:opacity-30"
                  aria-label="Move up"
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  type="button"
                  disabled={readOnly || idx === form.payments.displayOrder.length - 1}
                  onClick={() => moveMethod(idx, 1)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 disabled:opacity-30"
                  aria-label="Move down"
                >
                  <ArrowDown size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="KHQR merchant / account label">
            <input
              className="input"
              disabled={readOnly || !form.payments.khqrEnabled}
              value={form.payments.khqrLabel}
              onChange={(e) => patchPayments({ khqrLabel: e.target.value })}
            />
          </Field>
          <Field label="Card terminal confirmation note">
            <input
              className="input"
              disabled={readOnly || !form.payments.cardEnabled}
              value={form.payments.cardNote}
              onChange={(e) => patchPayments({ cardNote: e.target.value })}
            />
          </Field>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Max discount % without manager approval" hint="Discounts above this threshold require Manager/Owner.">
            <input
              className="input"
              type="number"
              min="0"
              max="100"
              disabled={readOnly}
              value={form.payments.maxCashierDiscountPct}
              onChange={(e) => patchPayments({ maxCashierDiscountPct: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
            />
          </Field>
          <div className="flex flex-col justify-end gap-2">
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-emerald-600"
                disabled={readOnly}
                checked={form.payments.allowSplitPayment}
                onChange={(e) => patchPayments({ allowSplitPayment: e.target.checked })}
              />
              <span className="font-medium text-slate-800">Enable split payments</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-emerald-600"
                disabled={readOnly}
                checked={form.payments.khqrRequireRef}
                onChange={(e) => patchPayments({ khqrRequireRef: e.target.checked })}
              />
              <span className="font-medium text-slate-800">Prompt KHQR reference check</span>
            </label>
          </div>
        </div>
      </Card>
    </div>
  );
}
