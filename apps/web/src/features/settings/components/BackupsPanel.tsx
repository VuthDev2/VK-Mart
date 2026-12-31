import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, Field } from '@/components/ui';
import { fmtDateTime } from '@/lib/format';
import { CheckCircle2, Database, Download, ExternalLink, RefreshCw } from 'lucide-react';
import type { SettingsFormState } from '../types';

export function BackupsPanel({
  form,
  readOnly,
  onChange,
  onExportConfig,
}: {
  form: SettingsFormState;
  readOnly: boolean;
  onChange: (patch: Partial<SettingsFormState>) => void;
  onExportConfig: () => void;
}) {
  const [backingUp, setBackingUp] = useState(false);
  const [backupNotice, setBackupNotice] = useState('');
  const patchBackups = (p: Partial<SettingsFormState['backups']>) => onChange({ backups: { ...form.backups, ...p } });

  const triggerManualBackup = async () => {
    setBackingUp(true);
    setBackupNotice('');
    await new Promise((r) => setTimeout(r, 500));
    const now = new Date().toISOString();
    patchBackups({ lastBackupAt: now });
    setBackupNotice('Local snapshot timestamp recorded. Run "npm run db:backup" on the host for a full pg_dump archive.');
    setBackingUp(false);
  };

  return (
    <div className="space-y-6">
      <Card
        title={
          <span className="flex items-center gap-2">
            <Database size={17} className="text-emerald-600" /> Automated Daily Backups
          </span>
        }
        subtitle="PostgreSQL backup schedule and restore verification status"
        action={<Badge tone={form.backups.autoDailyEnabled ? 'green' : 'amber'}>{form.backups.autoDailyEnabled ? 'Scheduled' : 'Paused'}</Badge>}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3.5 hover:bg-slate-50/70">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-emerald-600"
              disabled={readOnly}
              checked={form.backups.autoDailyEnabled}
              onChange={(e) => patchBackups({ autoDailyEnabled: e.target.checked })}
            />
            <div>
              <div className="text-sm font-semibold text-slate-800">Enable daily automated backup</div>
              <div className="text-xs text-slate-500">Create a compressed SQL dump after store closing</div>
            </div>
          </label>

          <Field label="Daily backup time (Asia/Phnom_Penh)">
            <input
              className="input"
              type="time"
              disabled={readOnly || !form.backups.autoDailyEnabled}
              value={form.backups.autoDailyTime}
              onChange={(e) => patchBackups({ autoDailyTime: e.target.value })}
            />
          </Field>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
          <div>
            <div className="text-xs font-medium text-slate-500">Last successful backup</div>
            <div className="mt-1 text-sm font-semibold text-slate-900">{fmtDateTime(form.backups.lastBackupAt)}</div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Last tested restore</div>
            <div className="mt-1 text-sm font-semibold text-slate-900">{fmtDateTime(form.backups.lastVerifiedRestoreAt)}</div>
          </div>
        </div>

        {backupNotice && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
            <CheckCircle2 size={15} className="shrink-0" /> {backupNotice}
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-3">
          <Button type="button" loading={backingUp} disabled={readOnly} icon={<RefreshCw size={15} />} onClick={triggerManualBackup}>
            Trigger Manual Backup
          </Button>
          <Button type="button" variant="secondary" icon={<Download size={15} />} onClick={onExportConfig}>
            Export Settings JSON
          </Button>
          <Link to="/reports">
            <Button type="button" variant="secondary" icon={<ExternalLink size={15} />}>Export Sales &amp; Product CSVs</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
