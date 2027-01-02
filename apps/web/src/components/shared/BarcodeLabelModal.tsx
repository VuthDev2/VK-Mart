import { useState } from 'react';
import { Printer, Tag } from 'lucide-react';
import { Button, Modal } from '@/components/ui';
import { BarcodeSvg } from '@/components/shared/BarcodeSvg';
import { khr, usd } from '@/lib/format';
import { useI18n } from '@/i18n';

export type LabelProduct = {
  id: number;
  name: string;
  barcode?: string | null;
  price: number;
};

export function BarcodeLabelModal({
  products,
  exchangeRate = 4060,
  onClose,
}: {
  products: LabelProduct[];
  exchangeRate?: number;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [layout, setLayout] = useState<'sticker' | 'shelf'>('sticker');
  const [copies, setCopies] = useState<Record<number, number>>(() =>
    Object.fromEntries(products.map((p) => [p.id, 1])),
  );

  const labels: LabelProduct[] = [];
  for (const p of products) {
    const count = Math.min(50, Math.max(0, copies[p.id] ?? 1));
    for (let i = 0; i < count; i++) labels.push(p);
  }

  return (
    <Modal
      title={
        <span className="flex items-center gap-2">
          <Tag size={18} className="text-emerald-600" /> {t('Print Barcode Labels & Shelf Tags')}
        </span>
      }
      subtitle={t('{n} product(s) · {total} label(s)', { n: products.length, total: labels.length })}
      onClose={onClose}
      width="max-w-3xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('Close')}</Button>
          <Button icon={<Printer size={16} />} disabled={labels.length === 0} onClick={() => window.print()}>
            {t('Print Labels')} ({labels.length})
          </Button>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setLayout('sticker')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${layout === 'sticker' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600 border border-slate-200'}`}
          >
            {t('Product Sticker (40×30mm)')}
          </button>
          <button
            type="button"
            onClick={() => setLayout('shelf')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${layout === 'shelf' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600 border border-slate-200'}`}
          >
            {t('Shelf Price Tag (70×35mm)')}
          </button>
        </div>

        {products.length <= 6 && (
          <div className="flex flex-wrap items-center gap-3">
            {products.map((p) => (
              <label key={p.id} className="flex items-center gap-1.5 text-xs text-slate-600">
                <span className="max-w-28 truncate font-medium">{p.name}</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  className="input h-8 w-16 px-2 text-center text-xs"
                  value={copies[p.id] ?? 1}
                  onChange={(e) => setCopies({ ...copies, [p.id]: Math.max(0, Math.min(50, +e.target.value || 0)) })}
                />
              </label>
            ))}
          </div>
        )}
      </div>

      <div id="label-print-sheet" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {labels.map((p, idx) => {
          const code = p.barcode?.trim() || `VK${String(p.id).padStart(6, '0')}`;
          const priceKhr = Math.round(((p.price / 100) * exchangeRate) / 100) * 100;
          return layout === 'shelf' ? (
            <div key={`${p.id}-${idx}`} className="flex flex-col justify-between rounded-xl border-2 border-slate-800 bg-white p-3 text-slate-900 break-inside-avoid">
              <div className="line-clamp-2 text-xs font-bold leading-tight">{p.name}</div>
              <div className="my-1.5 flex items-baseline justify-between gap-2">
                <span className="text-xl font-extrabold text-emerald-700">{usd(p.price)}</span>
                <span className="text-xs font-bold text-slate-700">{khr(priceKhr)}</span>
              </div>
              <BarcodeSvg value={code} height={24} />
              <div className="mt-0.5 text-center font-mono text-[10px] text-slate-600">{code}</div>
            </div>
          ) : (
            <div key={`${p.id}-${idx}`} className="flex flex-col items-center rounded-xl border border-slate-300 bg-white p-2.5 text-center text-slate-900 break-inside-avoid">
              <div className="line-clamp-1 w-full text-[11px] font-bold">{p.name}</div>
              <div className="my-1 w-full"><BarcodeSvg value={code} height={28} /></div>
              <div className="font-mono text-[9px] text-slate-500">{code}</div>
              <div className="mt-0.5 text-xs font-extrabold text-slate-900">{usd(p.price)} · {khr(priceKhr)}</div>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
