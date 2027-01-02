import { useEffect, useState } from 'react';
import { Monitor, ShoppingBag, CheckCircle2, QrCode } from 'lucide-react';
import { khr, usd } from '@/lib/format';
import { QrCodeSvg } from '@/components/shared/QrCodeSvg';
import { subscribeCustomerDisplay, type CustomerDisplayPayload } from '@/lib/customerDisplay';
import { useI18n } from '@/i18n';

export default function CustomerDisplay() {
  const { t } = useI18n();
  const [state, setState] = useState<CustomerDisplayPayload>({
    type: 'IDLE',
    shopName: 'VK Mart',
    logoUrl: '/logo.png',
    exchangeRate: 4060,
  });

  useEffect(() => {
    const unsub = subscribeCustomerDisplay((msg) => setState(msg));
    return unsub;
  }, []);

  if (state.type === 'SALE_COMPLETE') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 p-8 text-white">
        <div className="w-full max-w-lg rounded-3xl border border-emerald-500/30 bg-slate-900 p-10 text-center shadow-2xl">
          <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
            <CheckCircle2 size={44} />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{t('Thank you!')}</h1>
          <p className="mt-2 font-mono text-sm text-slate-400">{state.receiptNo}</p>
          <div className="mt-8 space-y-3 rounded-2xl bg-slate-800/70 p-6">
            <div className="flex items-center justify-between text-slate-300">
              <span>{t('Total')}</span>
              <span className="text-xl font-bold text-white">{usd(state.total)} · {khr(state.totalKhr)}</span>
            </div>
            {state.changeUsd > 0 && (
              <div className="flex items-center justify-between border-t border-slate-700 pt-3 text-emerald-400">
                <span className="font-semibold">{t('Change due')}</span>
                <span className="text-2xl font-bold">{usd(state.changeUsd)} · {khr(state.changeKhr)}</span>
              </div>
            )}
          </div>
          <p className="mt-6 text-sm text-slate-400">{state.shopName} · សូមអរគុណ</p>
        </div>
      </div>
    );
  }

  const isCart = state.type === 'CART_UPDATE' && state.items.length > 0;

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-white">
      <header className="flex items-center justify-between border-b border-slate-800 px-8 py-5">
        <div className="flex items-center gap-3.5">
          <img
            src={state.logoUrl || '/logo.png'}
            alt={state.shopName}
            className="h-11 w-11 rounded-xl bg-white object-contain p-1"
          />
          <div>
            <div className="text-xl font-bold tracking-tight">{state.shopName}</div>
            <div className="text-xs text-slate-400">1 USD = {state.exchangeRate.toLocaleString()} KHR</div>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900 px-4 py-1.5 text-xs text-slate-300">
          <Monitor size={14} className="text-emerald-400" /> {t('Customer Display')}
        </div>
      </header>

      {!isCart ? (
        <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
          <div className="mb-5 flex h-24 w-24 items-center justify-center rounded-3xl bg-emerald-500/10 text-emerald-400">
            <ShoppingBag size={44} />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{t('Welcome to {name}', { name: state.shopName })}</h1>
          <p className="mt-2 text-slate-400">{t('Your items and total will appear here as they are scanned.')}</p>
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-1 gap-6 p-8 lg:grid-cols-12">
          <div className="flex flex-col overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 lg:col-span-7">
            <div className="border-b border-slate-800 px-6 py-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
              {t('Items')} ({state.items.reduce((a, i) => a + i.qty, 0)})
            </div>
            <div className="flex-1 divide-y divide-slate-800/80 overflow-y-auto px-6">
              {state.items.map((it, idx) => (
                <div key={`${it.name}-${idx}`} className="flex items-center justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <div className="truncate text-lg font-semibold text-white">
                      {it.name} {it.unitName ? <span className="text-sm text-sky-400">({it.unitName})</span> : null}
                    </div>
                    <div className="text-sm text-slate-400">{it.qty} × {usd(it.price)}</div>
                  </div>
                  <div className="shrink-0 text-xl font-bold text-emerald-400">{usd(it.price * it.qty)}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-6 lg:col-span-5">
            <div className="rounded-3xl border border-slate-800 bg-slate-900 p-7">
              <div className="space-y-3 text-base text-slate-300">
                <div className="flex justify-between"><span>{t('Subtotal')}</span><span>{usd(state.subtotal)}</span></div>
                {state.discount > 0 && (
                  <div className="flex justify-between text-emerald-400"><span>{t('Discount')}</span><span>-{usd(state.discount)}</span></div>
                )}
                <div className="flex justify-between"><span>{t('VAT')}</span><span>{usd(state.tax)}</span></div>
              </div>
              <div className="mt-5 border-t border-slate-800 pt-5">
                <div className="text-sm font-medium uppercase tracking-wider text-slate-400">{t('Total due')}</div>
                <div className="mt-1 text-5xl font-extrabold tracking-tight text-emerald-400">{usd(state.total)}</div>
                <div className="mt-2 text-2xl font-bold text-slate-200">
                  {khr(Math.round((state.total / 100) * state.exchangeRate))}
                </div>
              </div>
            </div>

            {state.khqrPayload && (
              <div className="flex flex-col items-center rounded-3xl border border-emerald-500/30 bg-white p-6 text-center text-slate-900 shadow-xl">
                <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-0.5 text-xs font-bold tracking-wider text-white">
                  <QrCode size={13} /> KHQR · BAKONG
                </div>
                <QrCodeSvg value={state.khqrPayload} size={210} />
                {state.khqrAmountLabel && (
                  <div className="mt-2 text-xl font-extrabold text-slate-900">{state.khqrAmountLabel}</div>
                )}
                <div className="mt-1 text-xs text-slate-500">{t('Scan with any Cambodian banking app to pay')}</div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
