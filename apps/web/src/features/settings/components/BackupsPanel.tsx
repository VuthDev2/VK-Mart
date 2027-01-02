import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '@/services/api';
import { errMsg, fmtDateTime } from '@/lib/format';
import { Badge, Button, Card, ErrorBanner, Field } from '@/components/ui';
import { CheckCircle2, Database, Download, ExternalLink, RefreshCw } from 'lucide-react';
import type { SettingsFormState } from '../types';

type BackupFile = {
  filename: string;
  sizeBytes: number;
  createdAt: string;
};

function fmtBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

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
  const [loadingList, setLoadingList] = useState(false);
  const [downloading, setDownloading] = useState('');
  const [backupNotice, setBackupNotice] = useState('');
  const [backupError, setBackupError] = useState('');
  const [files, setFiles] = useState<BackupFile[]>([]);

  const patchBackups = (p: Partial<SettingsFormState['backups']>) => onChange({ backups: { ...form.backups, ...p } });

  const loadBackups = useCallback(async () => {
    if (readOnly) return;
    setLoadingList(true);
    try {
      const r = await api.get<BackupFile[]>('/settings/backups');
      setFiles(r.data ?? []);
    } catch {
      // Ignore if non-owner or offline
    } finally {
      setLoadingList(false);
    }
  }, [readOnly]);

  useEffect(() => {
    void loadBackups();
  }, [loadBackups]);

  const triggerManualBackup = async () => {
    setBackingUp(true);
    setBackupNotice('');
    setBackupError('');
    try {
      const r = await api.post('/settings/backups');
      const { filename, sizeBytes, lastBackupAt } = r.data;
      patchBackups({ lastBackupAt });
      setBackupNotice(`Backup created: ${filename} (${fmtBytes(sizeBytes)}).`);
      await loadBackups();
    } catch (err) {
      setBackupError(errMsg(err));
    } finally {
      setBackingUp(false);
    }
  };

  const downloadFile = async (filename: string) => {
    setDownloading(filename);
    setBackupError('');
    try {
      const r = await api.get(`/settings/backups/${encodeURIComponent(filename)}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setBackupError(errMsg(err));
    } finally {
      setDownloading('');
    }
  };

  return (
    <div className="space-y-6">
      <Card
        title={
          <span className="flex items-center gap-2">
            <Database size={17} className="text-emerald-600" /> Automated Daily Backups
          </span>
        }
        subtitle="PostgreSQL pg_dump schedule and downloadable SQL archives"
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
              <div className="text-xs text-slate-500">Runs pg_dump automatically once per day after the scheduled time</div>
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

        {backupError && <div className="mt-4"><ErrorBanner message={backupError} /></div>}

        {backupNotice && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
            <CheckCircle2 size={15} className="shrink-0" /> {backupNotice}
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-3">
          <Button type="button" loading={backingUp} disabled={readOnly} icon={<RefreshCw size={15} />} onClick={triggerManualBackup}>
            Create Backup Now
          </Button>
          <Button type="button" variant="secondary" icon={<Download size={15} />} onClick={onExportConfig}>
            Export Settings JSON
          </Button>
          <Link to="/reports">
            <Button type="button" variant="secondary" icon={<ExternalLink size={15} />}>Export Sales &amp; Product CSVs</Button>
          </Link>
        </div>

        {!readOnly && (
          <div className="mt-6 border-t border-slate-100 pt-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-sm font-semibold text-slate-800">Saved SQL Archives ({files.length})</div>
              <Button type="button" variant="ghost" size="sm" loading={loadingList} onClick={loadBackups}>Refresh</Button>
            </div>
            {files.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
                No SQL backups found yet in <code className="font-mono">backups/</code>.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {files.slice(0, 10).map((f) => (
                  <div key={f.filename} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                    <div className="min-w-0">
                      <div className="truncate font-mono text-xs font-semibold text-slate-800">{f.filename}</div>
                      <div className="text-[11px] text-slate-500">{fmtDateTime(f.createdAt)} · {fmtBytes(f.sizeBytes)}</div>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      loading={downloading === f.filename}
                      icon={<Download size={13} />}
                      onClick={() => downloadFile(f.filename)}
                    >
                      Download
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
