import { useState } from 'react';
import { Badge, Button } from '@/components/ui';
import { khr, usd } from '@/lib/format';
import { CheckCircle2, Printer, Wifi } from 'lucide-react';
import type { SettingsFormState } from '../types';

export function ReceiptPreviewPane({
  form,
  readOnly,
  onTestPrint,
}: {
  form: SettingsFormState;
  readOnly: boolean;
  onTestPrint: (paperWidth: '80mm' | '58mm', mode: 'en' | 'km') => Promise<string>;
}) {
  const [paperWidth, setPaperWidth] = useState<'80mm' | '58mm'>('80mm');
  const [mode, setMode] = useState<'en' | 'km'>('en');
  const [printing, setPrinting] = useState(false);
  const [printMsg, setPrintMsg] = useState('');

  const rate = Math.max(1, Number(form.exchangeRate) || 4060);
  const taxPct = Math.max(0, Math.min(100, Number(form.taxPct) || 0));
  const sampleSubtotal = 1000;
  const sampleTax = Math.round((sampleSubtotal * taxPct) / 100);
  const sampleTotal = sampleSubtotal + sampleTax;
  const rounding = form.currency.changeRoundingKhr || 100;
  const sampleKhr = Math.round(((sampleTotal / 100) * rate) / rounding) * rounding;
  const logoSrc = form.logoUrl.trim() || '/logo.png';

  const handleTestPrint = async () => {
    setPrinting(true);
    setPrintMsg('');
    try {
      const msg = await onTestPrint(paperWidth, mode);
      setPrintMsg(msg);
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div className="space-y-4 xl:sticky xl:top-6">
      <div className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900">Live Receipt &amp; Hardware</h3>
            <p className="text-xs text-slate-500">Updates in real time as you edit</p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            loading={printing}
            disabled={readOnly}
            icon={<Printer size={14} />}
            onClick={handleTestPrint}
          >
            Test Print
          </Button>
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            {(['80mm', '58mm'] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setPaperWidth(w)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  paperWidth === w ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setMode('en')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                mode === 'en' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setMode('km')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                mode === 'km' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              ខ្មែរ
            </button>
          </div>
        </div>

        {printMsg && (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            <CheckCircle2 size={14} className="shrink-0" /> {printMsg}
          </div>
        )}

        <div className="rounded-2xl bg-slate-100/80 p-4">
          <div
            className={`mx-auto w-full rounded-lg border border-slate-200 bg-white px-4 py-5 font-mono text-[11px] leading-relaxed text-slate-900 shadow-sm transition-all ${
              paperWidth === '58mm' ? 'max-w-[228px] px-3 text-[10px]' : 'max-w-[300px]'
            }`}
            style={{ fontFamily: "'Noto Sans Khmer', 'Inter', monospace" }}
          >
            <div className="text-center">
              <img
                src={logoSrc}
                alt={form.shopName || 'VK Mart'}
                onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/logo.png'; }}
                className="mx-auto mb-1.5 h-10 w-10 object-contain"
              />
              <div className="text-[15px] font-bold tracking-wide">{form.shopName.trim() || 'VK Mart'}</div>
              {form.store.tin && <div className="text-[10px] text-slate-500">TIN: {form.store.tin}</div>}
              {form.address.trim() && <div className="text-[10px] text-slate-600">{form.address.trim()}</div>}
              {form.phone.trim() && <div className="text-[10px] text-slate-600">Tel: {form.phone.trim()}</div>}
              {form.store.receiptHeader && <div className="mt-1 text-[10px] font-semibold uppercase text-slate-700">{form.store.receiptHeader}</div>}
              {form.store.reprintWatermark && (
                <div className="mt-1 inline-block rounded border border-slate-300 px-1.5 py-0.5 text-[9px] font-bold tracking-widest text-slate-500">
                  SAMPLE / COPY
                </div>
              )}
            </div>

            <div className="my-2.5 border-t border-dashed border-slate-400" />
            <div className="space-y-0.5 text-[10px]">
              <div className="flex justify-between">
                <span>{mode === 'km' ? 'វិក្កយបត្រ' : 'Receipt'}</span>
                <span className="font-semibold">{form.store.receiptPrefix || 'RP-20261230-0001'}</span>
              </div>
              <div className="flex justify-between">
                <span>{mode === 'km' ? 'អ្នកគិតលុយ' : 'Cashier'}</span>
                <span>Owner · {form.store.branchCode || 'PP-271-01'}</span>
              </div>
            </div>

            <div className="my-2.5 border-t border-dashed border-slate-400" />
            <div className="space-y-1">
              <div>
                <div className="flex justify-between"><span>Angkor Water 500ml</span><span>$1.00</span></div>
                <div className="text-[10px] text-slate-500">2 × $0.50</div>
              </div>
              <div>
                <div className="flex justify-between"><span>Iced Coffee</span><span>$9.00</span></div>
                <div className="text-[10px] text-slate-500">3 × $3.00</div>
              </div>
            </div>

            <div className="my-2.5 border-t border-dashed border-slate-400" />
            <div className="space-y-0.5">
              <div className="flex justify-between">
                <span>{mode === 'km' ? 'សរុបរង' : 'Subtotal'}</span>
                <span>{usd(sampleSubtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>VAT ({taxPct}%)</span>
                <span>{usd(sampleTax)}</span>
              </div>
              <div className="mt-1 flex justify-between border-t border-slate-300 pt-1 text-[13px] font-bold">
                <span>{mode === 'km' ? 'សរុប' : 'TOTAL'}</span>
                <span>{usd(sampleTotal)}</span>
              </div>
              <div className="flex justify-between text-[10px] text-slate-600">
                <span>{mode === 'km' ? 'ជាប្រាក់រៀល' : 'In Riel'}</span>
                <span>{khr(sampleKhr)}</span>
              </div>
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>{mode === 'km' ? 'អត្រាប្តូរប្រាក់' : 'Rate'}</span>
                <span>1 USD = {rate.toLocaleString()} KHR</span>
              </div>
            </div>

            <div className="my-2.5 border-t border-dashed border-slate-400" />
            <div className="text-center text-[10px] text-slate-600">
              {mode === 'km'
                ? form.store.receiptFooterKm || 'សូមអរគុណសម្រាប់ការទិញទំនិញនៅ VK Mart!'
                : form.receiptFooter.trim() || 'Thank you for shopping at VK Mart!'}
            </div>
          </div>
        </div>

        {/* Hardware status strip */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2 font-medium text-slate-700">
            <Wifi size={14} className="text-emerald-600" />
            <span>{form.hardware.printerConnection.replace(/_/g, ' ')}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Badge tone={form.hardware.printerEnabled ? 'green' : 'slate'}>
              {form.hardware.printerEnabled ? 'Printer OK' : 'Printer Off'}
            </Badge>
            <Badge tone={form.hardware.scannerEnabled ? 'green' : 'slate'}>
              {form.hardware.scannerEnabled ? 'Scanner OK' : 'Scanner Off'}
            </Badge>
          </div>
        </div>
      </div>
    </div>
  );
}
