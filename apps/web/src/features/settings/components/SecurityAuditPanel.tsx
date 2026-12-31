import { Link } from 'react-router-dom';
import { Button, Card, Field } from '@/components/ui';
import { Download, ExternalLink, History, ShieldCheck } from 'lucide-react';
import type { SettingsFormState } from '../types';

export function SecurityAuditPanel({
  form,
  readOnly,
  onChange,
  onOpenHistory,
  onExportJson,
}: {
  form: SettingsFormState;
  readOnly: boolean;
  onChange: (patch: Partial<SettingsFormState>) => void;
  onOpenHistory: () => void;
  onExportJson: () => void;
}) {
  const patchSec = (p: Partial<SettingsFormState['security']>) => onChange({ security: { ...form.security, ...p } });

  return (
    <div className="space-y-6">
      <Card
        title={
          <span className="flex items-center gap-2">
            <ShieldCheck size={17} className="text-emerald-600" /> Authentication &amp; Lockout Policy
          </span>
        }
        subtitle="Protect staff accounts and POS terminals from unauthorized access"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Min PIN length">
            <input
              className="input"
              type="number"
              min="4"
              max="8"
              disabled={readOnly}
              value={form.security.minPinLength}
              onChange={(e) => patchSec({ minPinLength: Math.max(4, Math.min(8, Number(e.target.value) || 4)) })}
            />
          </Field>
          <Field label="Min password length">
            <input
              className="input"
              type="number"
              min="6"
              max="32"
              disabled={readOnly}
              value={form.security.minPasswordLength}
              onChange={(e) => patchSec({ minPasswordLength: Math.max(6, Math.min(32, Number(e.target.value) || 6)) })}
            />
          </Field>
          <Field label="Max failed logins">
            <input
              className="input"
              type="number"
              min="3"
              max="20"
              disabled={readOnly}
              value={form.security.maxFailedLogins}
              onChange={(e) => patchSec({ maxFailedLogins: Math.max(3, Number(e.target.value) || 8) })}
            />
          </Field>
          <Field label="Lockout / idle (min)">
            <input
              className="input"
              type="number"
              min="1"
              max="120"
              disabled={readOnly}
              value={form.security.idleLockMinutes}
              onChange={(e) => patchSec({ idleLockMinutes: Math.max(1, Number(e.target.value) || 10) })}
            />
          </Field>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { key: 'requireManagerPinForRefund' as const, label: 'Manager PIN for refunds' },
            { key: 'requireManagerPinForVoid' as const, label: 'Manager PIN for voids' },
            { key: 'requireManagerPinForPriceOverride' as const, label: 'Manager PIN for overrides' },
          ].map((item) => (
            <label key={item.key} className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 p-3 hover:bg-slate-50/70">
              <input
                type="checkbox"
                className="h-4 w-4 accent-emerald-600"
                disabled={readOnly}
                checked={form.security[item.key]}
                onChange={(e) => patchSec({ [item.key]: e.target.checked })}
              />
              <span className="text-xs font-semibold text-slate-800">{item.label}</span>
            </label>
          ))}
        </div>
      </Card>

      <Card title="Access Control &amp; Compliance" subtitle="Manage staff roles, inspect audit trails, and export configuration">
        <div className="flex flex-wrap gap-3">
          <Link to="/users">
            <Button type="button" variant="secondary" icon={<ExternalLink size={15} />}>Manage Staff &amp; Roles</Button>
          </Link>
          <Link to="/audit">
            <Button type="button" variant="secondary" icon={<ExternalLink size={15} />}>Open Full Audit Logs</Button>
          </Link>
          <Button type="button" variant="secondary" icon={<History size={15} />} onClick={onOpenHistory}>
            Effective-Dated Change History
          </Button>
          <Button type="button" variant="soft" icon={<Download size={15} />} onClick={onExportJson}>
            Export Config Snapshot (JSON)
          </Button>
        </div>
      </Card>
    </div>
  );
}
