import { useState } from 'react';
import { Button, Card, Field } from '@/components/ui';
import { Clock, Plus, X } from 'lucide-react';
import type { SettingsFormState } from '../types';

export function ShiftsDrawerForm({
  form,
  readOnly,
  onChange,
}: {
  form: SettingsFormState;
  readOnly: boolean;
  onChange: (patch: Partial<SettingsFormState>) => void;
}) {
  const [reasonDraft, setReasonDraft] = useState('');
  const patchShifts = (p: Partial<SettingsFormState['shifts']>) => onChange({ shifts: { ...form.shifts, ...p } });

  const addReason = () => {
    const r = reasonDraft.trim();
    if (!r || form.shifts.pettyCashReasons.includes(r)) return;
    patchShifts({ pettyCashReasons: [...form.shifts.pettyCashReasons, r] });
    setReasonDraft('');
  };

  return (
    <div className="space-y-6">
      <Card
        title={
          <span className="flex items-center gap-2">
            <Clock size={17} className="text-emerald-600" /> Shift Opening &amp; Closing Controls
          </span>
        }
        subtitle="Drawer accountability and variance alert thresholds"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3.5 hover:bg-slate-50/70">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-emerald-600"
              disabled={readOnly}
              checked={form.shifts.requireOpeningCount}
              onChange={(e) => patchShifts({ requireOpeningCount: e.target.checked })}
            />
            <div>
              <div className="text-sm font-semibold text-slate-800">Require opening USD/KHR count</div>
              <div className="text-xs text-slate-500">Cashiers must count the float before accessing the POS till.</div>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3.5 hover:bg-slate-50/70">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-emerald-600"
              disabled={readOnly}
              checked={form.shifts.autoLockOnClose}
              onChange={(e) => patchShifts({ autoLockOnClose: e.target.checked })}
            />
            <div>
              <div className="text-sm font-semibold text-slate-800">Auto-lock terminal on shift close</div>
              <div className="text-xs text-slate-500">Return to PIN / login screen immediately after closing a shift.</div>
            </div>
          </label>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Close-shift count mode">
            <select
              className="input"
              disabled={readOnly}
              value={form.shifts.closeCountMode}
              onChange={(e) => patchShifts({ closeCountMode: e.target.value as 'BLIND' | 'GUIDED' })}
            >
              <option value="BLIND">Blind count (hide expected cash)</option>
              <option value="GUIDED">Guided count (show expected cash)</option>
            </select>
          </Field>

          <Field label="Variance alert — USD ($)" hint="Flag shift if over/short exceeds this">
            <input
              className="input"
              type="number"
              min="0"
              step="0.50"
              disabled={readOnly}
              value={(form.shifts.varianceAlertUsd / 100).toFixed(2)}
              onChange={(e) => patchShifts({ varianceAlertUsd: Math.max(0, Math.round((Number(e.target.value) || 0) * 100)) })}
            />
          </Field>

          <Field label="Variance alert — KHR (៛)" hint="Flag shift if KHR over/short exceeds this">
            <input
              className="input"
              type="number"
              min="0"
              step="1000"
              disabled={readOnly}
              value={form.shifts.varianceAlertKhr}
              onChange={(e) => patchShifts({ varianceAlertKhr: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
            />
          </Field>
        </div>
      </Card>

      <Card title="Petty Cash &amp; Cash-Drop Reason Codes" subtitle="Standardized reasons shown when recording drawer movements">
        <div className="flex flex-wrap gap-2">
          {form.shifts.pettyCashReasons.map((reason) => (
            <span
              key={reason}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700"
            >
              {reason}
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => patchShifts({ pettyCashReasons: form.shifts.pettyCashReasons.filter((x) => x !== reason) })}
                  className="rounded-full p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  aria-label={`Remove ${reason}`}
                >
                  <X size={12} />
                </button>
              )}
            </span>
          ))}
        </div>
        {!readOnly && (
          <div className="mt-4 flex gap-2">
            <input
              className="input max-w-xs"
              placeholder="Add reason code (e.g. Ice delivery)"
              value={reasonDraft}
              onChange={(e) => setReasonDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addReason(); } }}
            />
            <Button type="button" variant="secondary" icon={<Plus size={15} />} onClick={addReason}>
              Add
            </Button>
          </div>
        )}
      </Card>

      <Card title="Stock &amp; Checkout Policy" subtitle="Behavior when scanning out-of-stock or low-stock items">
        <Field label="Negative-stock checkout policy">
          <select
            className="input max-w-md"
            disabled={readOnly}
            value={form.shifts.negativeStockPolicy}
            onChange={(e) => patchShifts({ negativeStockPolicy: e.target.value as 'BLOCK' | 'MANAGER_PIN' })}
          >
            <option value="BLOCK">Block checkout when stock is 0 (Recommended)</option>
            <option value="MANAGER_PIN">Allow with Manager PIN override</option>
          </select>
        </Field>
      </Card>
    </div>
  );
}
