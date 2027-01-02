import { useState } from 'react';
import { Badge, Button, Card, Field } from '@/components/ui';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { openCustomerDisplayWindow } from '@/lib/customerDisplay';
import { ExternalLink, Monitor, Printer, ScanBarcode, Wifi } from 'lucide-react';
import type { SettingsFormState } from '../types';

export function HardwareDevicesPanel({
  form,
  readOnly,
  onChange,
}: {
  form: SettingsFormState;
  readOnly: boolean;
  onChange: (patch: Partial<SettingsFormState>) => void;
}) {
  const online = useOnlineStatus();
  const [scanTest, setScanTest] = useState('');
  const [lastScanned, setLastScanned] = useState('');
  const patchHw = (p: Partial<SettingsFormState['hardware']>) => onChange({ hardware: { ...form.hardware, ...p } });

  return (
    <div className="space-y-6">
      <Card
        title={
          <span className="flex items-center gap-2">
            <Printer size={17} className="text-emerald-600" /> 80mm Thermal Printer &amp; Cash Drawer
          </span>
        }
        subtitle="ESC/POS receipt printing and RJ11 drawer kick"
        action={<Badge tone={form.hardware.printerEnabled ? 'green' : 'slate'}>{form.hardware.printerEnabled ? 'Spooler Ready' : 'Disabled'}</Badge>}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Connection type">
            <select
              className="input"
              disabled={readOnly}
              value={form.hardware.printerConnection}
              onChange={(e) => patchHw({ printerConnection: e.target.value as any })}
            >
              <option value="USB_ESC_POS">USB ESC/POS (Direct)</option>
              <option value="NETWORK_TCP">Network TCP/IP (Port 9100)</option>
              <option value="BROWSER_PRINT">Browser Print Dialog</option>
            </select>
          </Field>
          <Field label="Printer host / device path">
            <input
              className="input font-mono"
              disabled={readOnly || form.hardware.printerConnection === 'BROWSER_PRINT'}
              value={form.hardware.printerHost}
              onChange={(e) => patchHw({ printerHost: e.target.value })}
            />
          </Field>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3.5 hover:bg-slate-50/70">
            <input
              type="checkbox"
              className="h-4 w-4 accent-emerald-600"
              disabled={readOnly}
              checked={form.hardware.paperCut}
              onChange={(e) => patchHw({ paperCut: e.target.checked })}
            />
            <div>
              <div className="text-sm font-semibold text-slate-800">Auto paper cut</div>
              <div className="text-xs text-slate-500">Send full-cut command after receipt footer</div>
            </div>
          </label>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3.5 hover:bg-slate-50/70">
            <input
              type="checkbox"
              className="h-4 w-4 accent-emerald-600"
              disabled={readOnly}
              checked={form.hardware.openDrawerOnCash}
              onChange={(e) => patchHw({ openDrawerOnCash: e.target.checked })}
            />
            <div>
              <div className="text-sm font-semibold text-slate-800">Open cash drawer on cash sale</div>
              <div className="text-xs text-slate-500">Trigger drawer kick for CASH &amp; split cash sales</div>
            </div>
          </label>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <Card
          title={
            <span className="flex items-center gap-2">
              <ScanBarcode size={17} className="text-emerald-600" /> HID Barcode Scanner
            </span>
          }
          action={<Badge tone={form.hardware.scannerEnabled ? 'green' : 'slate'}>{form.hardware.scannerEnabled ? 'Active' : 'Off'}</Badge>}
        >
          <div className="space-y-4">
            <Field label="Terminator suffix">
              <select
                className="input"
                disabled={readOnly}
                value={form.hardware.scannerSuffix}
                onChange={(e) => patchHw({ scannerSuffix: e.target.value as 'ENTER' | 'TAB' })}
              >
                <option value="ENTER">Carriage Return (ENTER)</option>
                <option value="TAB">Tab (TAB)</option>
              </select>
            </Field>
            <Field label="Test scanner input" hint={lastScanned ? `Last scan: ${lastScanned}` : 'Focus here and scan any barcode'}>
              <input
                className="input font-mono"
                placeholder="Scan barcode to test..."
                value={scanTest}
                onChange={(e) => setScanTest(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && scanTest.trim()) {
                    e.preventDefault();
                    setLastScanned(scanTest.trim());
                    setScanTest('');
                  }
                }}
              />
            </Field>
          </div>
        </Card>

        <Card
          title={
            <span className="flex items-center gap-2">
              <Monitor size={17} className="text-emerald-600" /> Customer Display &amp; Sync
            </span>
          }
          action={<Badge tone={online ? 'green' : 'amber'}><Wifi size={11} /> {online ? 'Online' : 'Offline'}</Badge>}
        >
          <div className="space-y-4">
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3">
              <input
                type="checkbox"
                className="h-4 w-4 accent-emerald-600"
                disabled={readOnly}
                checked={form.hardware.customerDisplayEnabled}
                onChange={(e) => patchHw({ customerDisplayEnabled: e.target.checked })}
              />
              <div className="text-sm font-semibold text-slate-800">Enable pole / secondary display</div>
            </label>
            <Button type="button" variant="secondary" size="sm" icon={<ExternalLink size={14} />} onClick={openCustomerDisplayWindow}>
              Open Customer Display Window
            </Button>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Print retries">
                <input
                  className="input"
                  type="number"
                  min="0"
                  max="10"
                  disabled={readOnly}
                  value={form.hardware.printRetryAttempts}
                  onChange={(e) => patchHw({ printRetryAttempts: Math.max(0, Number(e.target.value) || 0) })}
                />
              </Field>
              <Field label="Cart retention (hrs)">
                <input
                  className="input"
                  type="number"
                  min="1"
                  max="168"
                  disabled={readOnly}
                  value={form.hardware.offlineCartRetentionHours}
                  onChange={(e) => patchHw({ offlineCartRetentionHours: Math.max(1, Number(e.target.value) || 24) })}
                />
              </Field>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
