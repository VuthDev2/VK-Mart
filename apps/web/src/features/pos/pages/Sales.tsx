import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { Button, ErrorBanner, Field, Modal, Spinner } from '@/components/ui';
import ReceiptModal from '@/components/shared/ReceiptModal';
import ProductImage from '@/components/shared/ProductImage';
import { errMsg, fmtTime, newIdempotencyKey, usd, usdToCents, khr } from '@/lib/format';
import { useI18n } from '@/i18n';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  Search, ScanBarcode, Plus, Minus, Trash2, ShoppingCart, Clock, WifiOff, Banknote, QrCode, CreditCard, SplitSquareHorizontal, X,
  PauseCircle, Archive, Ticket, Play,
} from 'lucide-react';

type HeldSale = { id: number; label?: string | null; createdAt: string; discount: number; customerId?: number | null; customer?: { name: string } | null; items: { productId: number; name: string; price: number; qty: number }[] };

type Product = { id: number; name: string; barcode?: string; price: number; stock: number; minStock: number; categoryId?: number; category?: { name: string }; imageUrl?: string | null; photoUrl?: string | null; active: boolean };
type Category = { id: number; name: string };
type CartItem = { productId: number; name: string; price: number; qty: number; stock: number };

export default function Sales() {
  const { user } = useAuth();
  const { t } = useI18n();
  const canDiscount = user?.role === 'MANAGER' || user?.role === 'OWNER';
  const cartKey = `vk_cart_${user?.id ?? 'guest'}`;

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<number | null>(null);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try { return JSON.parse(localStorage.getItem(cartKey) || '[]'); } catch { return []; }
  });
  const [discountInput, setDiscountInput] = useState('');
  const [customerId, setCustomerId] = useState<number | ''>('');
  const [shift, setShift] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scanError, setScanError] = useState('');
  const [payOpen, setPayOpen] = useState(false);
  const [receipt, setReceipt] = useState<any>(null);
  const [held, setHeld] = useState<HeldSale[]>([]);
  const [heldOpen, setHeldOpen] = useState(false);
  const [holding, setHolding] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [coupon, setCoupon] = useState<{ code: string; discount: number; description?: string | null } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const online = useOnlineStatus();
  const idemRef = useRef<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    setLoading(true); setError('');
    try {
      const [c, p, s, sh, cu, hs] = await Promise.all([
        api.get('/categories'), api.get('/products'), api.get('/settings'),
        api.get('/shifts/open').catch(() => ({ data: null })),
        api.get('/customers').catch(() => ({ data: [] })),
        api.get('/held-sales').catch(() => ({ data: [] })),
      ]);
      setCategories(c.data);
      setProducts(p.data.filter((x: Product) => x.active));
      setSettings(s.data);
      setShift(sh.data);
      setCustomers(cu.data);
      setHeld(hs.data);
    } catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  useEffect(() => { localStorage.setItem(cartKey, JSON.stringify(cart)); }, [cart, cartKey]);

  // Keep the scanner input ready: on first load and after a payment or receipt closes.
  useEffect(() => {
    if (shift && !payOpen && !receipt && !loading) {
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [shift, payOpen, receipt, loading]);

  // Keep cart quantities within current stock (stock can change after a sale elsewhere).
  useEffect(() => {
    if (!products.length || !cart.length) return;
    setCart((prev) => prev.map((it) => {
      const p = products.find((x) => x.id === it.productId);
      return p ? { ...it, stock: p.stock, qty: Math.min(it.qty, Math.max(1, p.stock)), price: p.price, name: p.name } : it;
    }).filter((it) => it.stock > 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products]);

  const rate = parseFloat(settings?.exchangeRate ?? '4060');
  const taxRate = parseFloat(settings?.taxRate ?? '0.1');

  const filtered = useMemo(() => products.filter((p) => {
    if (catFilter && p.categoryId !== catFilter) return false;
    if (search) {
      const q = search.trim().toLowerCase();
      if (!p.name.toLowerCase().includes(q) && !(p.barcode ?? '').toLowerCase().includes(q)) return false;
    }
    return true;
  }), [products, catFilter, search]);

  const mutateCart = (fn: (prev: CartItem[]) => CartItem[]) => {
    idemRef.current = null;
    setCart(fn);
    // The coupon discount depends on the cart, so ask for it again after a change.
    setCoupon(null);
    setCouponError('');
  };

  const addToCart = (p: Product) => {
    setScanError('');
    if (p.stock <= 0) { setScanError(t('{name} is out of stock.', { name: p.name })); return; }
    const existing = cart.find((i) => i.productId === p.id);
    if (existing && existing.qty >= p.stock) { setScanError(t('Only {n} of {name} in stock.', { n: p.stock, name: p.name })); return; }
    mutateCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === p.id);
      if (idx >= 0) { const copy = [...prev]; copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1, stock: p.stock, price: p.price }; return copy; }
      return [...prev, { productId: p.id, name: p.name, price: p.price, qty: 1, stock: p.stock }];
    });
  };

  const handleScan = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const code = search.trim();
    if (!code) return;
    const match = products.find((p) => p.barcode && p.barcode.toLowerCase() === code.toLowerCase());
    if (match) {
      addToCart(match);
      setSearch('');
      setScanError('');
      requestAnimationFrame(() => searchRef.current?.focus());
    } else {
      const named = filtered.length === 1 ? filtered[0] : null;
      if (named) { addToCart(named); setSearch(''); requestAnimationFrame(() => searchRef.current?.focus()); }
      else setScanError(t('No product matches barcode "{code}".', { code }));
    }
  };

  const updateQty = (idx: number, qty: number) => {
    mutateCart((prev) => prev.map((it, i) => (i === idx ? { ...it, qty: Math.max(1, Math.min(it.stock, Math.round(qty) || 1)) } : it)));
  };
  const removeItem = (idx: number) => mutateCart((prev) => prev.filter((_, i) => i !== idx));
  const clearCart = () => { if (cart.length && confirm(t('Clear the cart?'))) { mutateCart(() => []); setDiscountInput(''); setCustomerId(''); } };

  const refreshHeld = async () => {
    const r = await api.get('/held-sales').catch(() => null);
    if (r) setHeld(r.data);
  };

  const holdCart = async () => {
    if (!cart.length || holding) return;
    const label = window.prompt(t('Name for this held sale (optional)'), '');
    if (label === null) return;
    setHolding(true); setError('');
    try {
      await api.post('/held-sales', {
        shiftId: shift?.id ?? null,
        customerId: customerId || null,
        label: label.trim() || undefined,
        discount,
        items: cart.map((i) => ({ productId: i.productId, name: i.name, qty: i.qty })),
      });
      mutateCart(() => []);
      setDiscountInput(''); setCustomerId(''); setScanError('');
      await refreshHeld();
    } catch (e) { setError(errMsg(e)); }
    finally { setHolding(false); }
  };

  const resumeHeld = async (h: HeldSale) => {
    if (cart.length && !confirm(t('Replace the current cart with this held sale?'))) return;
    setError(''); setScanError('');
    const items: CartItem[] = [];
    let missing = 0;
    for (const it of h.items ?? []) {
      const p = products.find((x) => x.id === it.productId);
      if (!p || !p.active || p.stock <= 0) { missing += 1; continue; }
      items.push({ productId: p.id, name: p.name, price: p.price, qty: Math.min(it.qty, p.stock), stock: p.stock });
    }
    if (!items.length) { setError(t('These products are no longer in stock.')); return; }
    mutateCart(() => items);
    setDiscountInput(h.discount ? (h.discount / 100).toFixed(2) : '');
    setCustomerId(h.customerId ?? '');
    try { await api.delete(`/held-sales/${h.id}`); } catch (e) { setError(errMsg(e)); }
    setHeldOpen(false);
    await refreshHeld();
    if (missing > 0) setScanError(t('Removed {n} item(s) that are out of stock.', { n: missing }));
  };

  const deleteHeld = async (h: HeldSale) => {
    if (!confirm(t('Delete this held sale?'))) return;
    setError('');
    try { await api.delete(`/held-sales/${h.id}`); await refreshHeld(); }
    catch (e) { setError(errMsg(e)); }
  };

  const applyCoupon = async () => {
    const code = couponCode.trim();
    if (!code || couponLoading) return;
    if (!cart.length) { setCouponError(t('Add items before applying a coupon.')); return; }
    setCouponLoading(true); setCouponError('');
    try {
      const r = await api.post('/coupons/validate', { code, subtotal });
      setCoupon({ code: r.data.code, discount: r.data.discount, description: r.data.description });
      setCouponCode('');
      idemRef.current = null;
    } catch (e) { setCouponError(t(errMsg(e))); }
    finally { setCouponLoading(false); }
  };
  const removeCoupon = () => { setCoupon(null); setCouponCode(''); setCouponError(''); idemRef.current = null; };

  const subtotal = cart.reduce((a, i) => a + i.price * i.qty, 0);
  const discount = canDiscount ? Math.min(subtotal, Math.max(0, usdToCents(discountInput))) : 0;
  const couponDiscount = coupon ? Math.min(coupon.discount, Math.max(0, subtotal - discount)) : 0;
  const taxable = subtotal - discount - couponDiscount;
  const tax = Math.round(taxable * taxRate);
  const total = taxable + tax;
  const totalKhr = Math.round(((total / 100) * rate) / 100) * 100;

  const openShift = async (openingUsd: number, openingKhr: number) => {
    setError('');
    try {
      const r = await api.post('/shifts/open', { openingCashUsd: usdToCents(openingUsd), openingCashKhr: Math.round(openingKhr) });
      setShift(r.data);
    } catch (e) { setError(errMsg(e)); }
  };

  const completeSale = async (payments: { method: string; currency: string; amount: number }[]) => {
    if (!shift) { setError(t('Open a shift first.')); return; }
    if (!idemRef.current) idemRef.current = newIdempotencyKey();
    const body = {
      shiftId: shift.id,
      customerId: customerId || null,
      discount,
      couponCode: coupon?.code,
      items: cart.map((i) => ({ productId: i.productId, name: i.name, qty: i.qty })),
      payments,
    };
    try {
      const r = await api.post('/sales', body, { headers: { 'Idempotency-Key': idemRef.current } });
      setReceipt(r.data);
      setPayOpen(false);
      mutateCart(() => []);
      idemRef.current = null;
      setDiscountInput(''); setCustomerId(''); setSearch('');
      setCoupon(null); setCouponCode(''); setCouponError('');
      // Refresh stock so the grid reflects the sale.
      api.get('/products').then((p) => setProducts(p.data.filter((x: Product) => x.active))).catch(() => {});
    } catch (e) {
      throw e;
    }
  };

  if (loading) return <div className="flex h-full items-center justify-center"><Spinner /></div>;

  if (!shift) {
    return <OpenShiftScreen onOpen={openShift} error={error} />;
  }

  return (
    <div className="flex min-h-full flex-col gap-4 p-4 lg:h-full lg:flex-row lg:overflow-hidden lg:p-5">
      {/* Catalog */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <ScanBarcode size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchRef}
                className="input pl-10"
                placeholder={t('Scan barcode or search product...')}
                value={search}
                onChange={(e) => { setSearch(e.target.value); setScanError(''); }}
                onKeyDown={handleScan}
                autoFocus
              />
            </div>
            <div className="flex items-center gap-2">
              <select className="input w-full sm:w-44" value={catFilter ?? ''} onChange={(e) => setCatFilter(e.target.value ? +e.target.value : null)} aria-label={t('Category')}>
                <option value="">{t('All categories')}</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-500">{t('{n} product(s) · Shift opened {time}', { n: filtered.length, time: fmtTime(shift.openedAt) })}</span>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-slate-500"><Clock size={12} /> {t('Rate 1 USD = {rate} KHR', { rate: rate.toLocaleString() })}</span>
              <Link to="/shifts" className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 font-semibold text-emerald-700 hover:bg-emerald-50">
                <Clock size={12} /> {t('My shift')}
              </Link>
            </div>
          </div>
          {scanError && <div className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">{scanError}</div>}
        </div>

        <div className="min-h-0 flex-1 overflow-auto p-4 scrollbar">
          {filtered.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-16 text-slate-400">
              <Search size={40} strokeWidth={1.5} />
              <p className="mt-3 text-sm">{t('No products found')}</p>
              <button className="mt-2 text-xs font-medium text-emerald-700" onClick={() => { setSearch(''); setCatFilter(null); }}>{t('Clear filters')}</button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
              {filtered.map((p) => {
                const inCart = cart.find((i) => i.productId === p.id)?.qty ?? 0;
                const low = p.stock <= p.minStock;
                const out = p.stock <= 0 && inCart === 0;
                const maxed = inCart >= p.stock;
                return (
                  <button
                    key={p.id}
                    onClick={() => addToCart(p)}
                    disabled={out || maxed}
                    className={`group relative flex flex-col overflow-hidden rounded-2xl border text-left transition-all ${
                      out || maxed ? 'cursor-not-allowed border-slate-100 bg-slate-50 opacity-60' : 'border-slate-200 bg-white hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md'
                    }`}
                  >
                    <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden border-b border-slate-100 bg-white p-3">
                      <ProductImage src={p.imageUrl} alt={p.name} className="h-full w-full object-contain" />
                      {inCart > 0 && (
                        <span className="absolute right-2 top-2 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
                          {t('{n} in cart', { n: inCart })}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col px-3 pb-2.5 pt-2">
                      <div className="line-clamp-2 min-h-[2.4rem] text-[13px] font-semibold leading-snug text-slate-800">{p.name}</div>
                      <div className="mt-1 truncate text-[11px] text-slate-400">{p.category?.name ?? t('Uncategorized')}</div>
                      <div className="mt-auto flex w-full items-end justify-between gap-1.5 pt-2">
                        <div>
                          <div className="text-sm font-bold text-emerald-700">{usd(p.price)}</div>
                          <div className="text-[10px] text-slate-400">{khr(Math.round((p.price / 100) * rate))}</div>
                        </div>
                        <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${p.stock <= 0 ? 'bg-red-100 text-red-700' : low ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>
                          {p.stock <= 0 ? t('Out of stock') : t('{n} left', { n: p.stock })}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Cart */}
      <div className="flex w-full shrink-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm lg:w-[330px] xl:w-[380px] 2xl:w-[400px]">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingCart size={18} className="text-emerald-600" />
            <h2 className="font-bold text-slate-900">{t('Current order')}</h2>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{t('{n} items', { n: cart.reduce((a, i) => a + i.qty, 0) })}</span>
          </div>
          {cart.length > 0 && (
            <button onClick={clearCart} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-400 hover:bg-red-50 hover:text-red-600">
              <Trash2 size={13} /> {t('Clear')}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-2">
          <button
            onClick={holdCart}
            disabled={cart.length === 0 || holding}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-600 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <PauseCircle size={14} /> {t('Hold order')}
          </button>
          <button
            onClick={() => setHeldOpen(true)}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
          >
            <Archive size={14} /> {t('Held')} ({held.length})
          </button>
        </div>

        {!online && (
          <div className="flex items-center gap-2 bg-amber-50 px-5 py-2 text-xs font-medium text-amber-700">
            <WifiOff size={13} /> {t('You are offline. The cart is saved on this device.')}
          </div>
        )}
        <ErrorBanner message={error} />

        <div className="min-h-[160px] flex-1 space-y-2 overflow-auto px-4 py-3 scrollbar">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-10 text-center text-slate-400">
              <ShoppingCart size={38} strokeWidth={1.4} />
              <p className="mt-3 text-sm font-medium text-slate-500">{t('Cart is empty')}</p>
              <p className="text-xs">{t('Scan a barcode or tap a product')}</p>
            </div>
          ) : (
            cart.map((it, idx) => (
              <div key={it.productId} className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900">{it.name}</div>
                    <div className="text-[11px] text-slate-500">{t('{price} each · {stock} in stock', { price: usd(it.price), stock: it.stock })}</div>
                  </div>
                  <button onClick={() => removeItem(idx)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-white hover:text-red-600" aria-label={`Remove ${it.name}`}>
                    <X size={17} />
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center overflow-hidden rounded-lg border border-slate-200 bg-white">
                    <button onClick={() => updateQty(idx, it.qty - 1)} disabled={it.qty <= 1} className="flex h-12 w-12 items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-30" aria-label={t('Decrease quantity')}><Minus size={16} /></button>
                    <input
                      type="number"
                      className="h-12 w-12 border-0 bg-transparent text-center text-base font-semibold outline-none"
                      value={it.qty}
                      onChange={(e) => updateQty(idx, +e.target.value)}
                      aria-label={t('Quantity')}
                    />
                    <button onClick={() => updateQty(idx, it.qty + 1)} disabled={it.qty >= it.stock} className="flex h-12 w-12 items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-30" aria-label={t('Increase quantity')}><Plus size={16} /></button>
                  </div>
                  <div className="text-sm font-bold text-slate-900">{usd(it.price * it.qty)}</div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="space-y-3 border-t border-slate-100 bg-slate-50/40 px-5 py-4">
          <div className="flex justify-between text-sm text-slate-600"><span>{t('Subtotal')}</span><span className="font-medium text-slate-900">{usd(subtotal)}</span></div>
          {coupon ? (
            <div className="flex items-center justify-between gap-2 text-sm text-emerald-700">
              <span className="inline-flex items-center gap-1.5 truncate"><Ticket size={14} /> {t('Coupon {code}', { code: coupon.code })}</span>
              <span className="flex items-center gap-1 font-semibold">
                -{usd(couponDiscount)}
                <button onClick={removeCoupon} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={t('Remove coupon')}><X size={14} /></button>
              </span>
            </div>
          ) : (
            <div>
              <div className="flex gap-2">
                <input
                  className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-sm uppercase outline-none focus:border-emerald-500"
                  placeholder={t('Coupon code')}
                  value={couponCode}
                  onChange={(e) => { setCouponCode(e.target.value); setCouponError(''); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyCoupon(); } }}
                  aria-label={t('Coupon code')}
                />
                <Button variant="secondary" size="sm" onClick={applyCoupon} loading={couponLoading} disabled={!couponCode.trim()}>{t('Apply')}</Button>
              </div>
              {couponError && <div className="mt-1 text-xs text-red-600">{couponError}</div>}
            </div>
          )}
          {canDiscount && (
            <div className="flex items-center justify-between gap-3 text-sm text-slate-600">
              <span>{t('Discount (USD)')}</span>
              <input
                type="number" min={0} step="0.01" placeholder="0.00"
                className="h-9 w-28 rounded-lg border border-slate-200 bg-white px-2.5 text-right text-sm outline-none focus:border-emerald-500"
                value={discountInput}
                onChange={(e) => { setDiscountInput(e.target.value); idemRef.current = null; }}
              />
            </div>
          )}
          <div className="flex justify-between text-sm text-slate-600"><span>VAT ({+(taxRate * 100).toFixed(2)}%)</span><span className="font-medium text-slate-900">{usd(tax)}</span></div>
          <div className="flex items-end justify-between border-t border-dashed border-slate-200 pt-3">
            <span className="text-sm font-semibold text-slate-700">{t('Total')}</span>
            <div className="text-right">
              <div className="text-2xl font-bold leading-none text-emerald-700">{usd(total)}</div>
              <div className="mt-1 text-xs text-slate-500">{khr(totalKhr)}</div>
            </div>
          </div>
          <select className="input" value={customerId} onChange={(e) => { setCustomerId(e.target.value ? +e.target.value : ''); idemRef.current = null; }} aria-label={t('Customer')}>
            <option value="">{t('Walk-in customer')}</option>
            {customers.map((c: any) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>)}
          </select>
          <Button size="lg" className="w-full" disabled={cart.length === 0} onClick={() => { setError(''); setPayOpen(true); }} icon={<Banknote size={18} />}>
            {t('Charge {amount}', { amount: usd(total) })}
          </Button>
        </div>
      </div>

      {/* Tablet / phone: keep the total and Charge button in view while the catalog scrolls. */}
      {cart.length > 0 && (
        <div className="sticky bottom-0 z-20 -mx-4 -mb-4 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-4px_16px_rgba(15,23,42,0.08)] backdrop-blur lg:hidden">
          <div className="min-w-0">
            <div className="text-[11px] text-slate-500">{t('{n} items', { n: cart.reduce((a, i) => a + i.qty, 0) })}</div>
            <div className="text-lg font-bold leading-tight text-emerald-700">{usd(total)}</div>
            <div className="text-[11px] text-slate-500">{khr(totalKhr)}</div>
          </div>
          <Button size="lg" onClick={() => { setError(''); setPayOpen(true); }} icon={<Banknote size={18} />}>
            {t('Charge {amount}', { amount: usd(total) })}
          </Button>
        </div>
      )}

      {payOpen && (
        <PaymentModal
          total={total} totalKhr={totalKhr} rate={rate}
          onClose={() => setPayOpen(false)}
          onConfirm={completeSale}
        />
      )}
      {heldOpen && (
        <Modal
          title={t('Held sales')}
          subtitle={t('Parked carts on this device. Resume one to continue the sale.')}
          onClose={() => setHeldOpen(false)}
          width="max-w-xl"
          footer={<Button variant="secondary" onClick={() => setHeldOpen(false)}>{t('Close')}</Button>}
        >
          {held.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              <Archive size={34} className="mx-auto mb-3 text-slate-300" strokeWidth={1.4} />
              {t('No held sales yet.')}
            </div>
          ) : (
            <div className="space-y-2">
              {held.map((h) => {
                const count = (h.items ?? []).reduce((a, i) => a + i.qty, 0);
                const value = (h.items ?? []).reduce((a, i) => a + i.price * i.qty, 0) - (h.discount || 0);
                return (
                  <div key={h.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-slate-900">{h.label || t('Held sale #{id}', { id: h.id })}</div>
                      <div className="truncate text-xs text-slate-500">
                        {t('{n} items · {time}', { n: count, time: fmtTime(h.createdAt) })}{h.customer?.name ? ` · ${h.customer.name}` : ''}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="mr-1 text-sm font-bold text-slate-800">{usd(Math.max(0, value))}</span>
                      <Button size="sm" variant="soft" icon={<Play size={14} />} onClick={() => resumeHeld(h)}>{t('Resume')}</Button>
                      <button onClick={() => deleteHeld(h)} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={t('Delete')}><Trash2 size={15} /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Modal>
      )}
      {receipt && <ReceiptModal receipt={receipt} settings={settings} onClose={() => setReceipt(null)} onNewSale={() => setReceipt(null)} />}
    </div>
  );
}

function OpenShiftScreen({ onOpen, error }: { onOpen: (usdAmt: number, khrAmt: number) => Promise<void>; error: string }) {
  const { t } = useI18n();
  const [usdAmt, setUsdAmt] = useState('0');
  const [khrAmt, setKhrAmt] = useState('0');
  const [loading, setLoading] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try { await onOpen(+usdAmt || 0, +khrAmt || 0); } finally { setLoading(false); }
  };
  return (
    <div className="flex min-h-full items-center justify-center p-6">
      <div className="card animate-in w-full max-w-md p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600"><Clock size={26} /></div>
          <h2 className="text-xl font-bold text-slate-900">{t('Open your shift')}</h2>
          <p className="mt-1 text-sm text-slate-500">{t('Count the cash in the drawer, then start selling.')}</p>
        </div>
        <ErrorBanner message={error} />
        <form onSubmit={submit} className="space-y-4">
          <Field label={t('Opening cash — USD')}>
            <input className="input" type="number" min="0" step="0.01" value={usdAmt} onChange={(e) => setUsdAmt(e.target.value)} />
          </Field>
          <Field label={t('Opening cash — KHR')}>
            <input className="input" type="number" min="0" step="100" value={khrAmt} onChange={(e) => setKhrAmt(e.target.value)} />
          </Field>
          <Button type="submit" size="lg" loading={loading} className="w-full">{t('Open shift')}</Button>
        </form>
      </div>
    </div>
  );
}

type PayMode = 'cash' | 'khqr' | 'card' | 'split';

function PaymentModal({ total, totalKhr, rate, onClose, onConfirm }: {
  total: number; totalKhr: number; rate: number; onClose: () => void;
  onConfirm: (payments: { method: string; currency: string; amount: number }[]) => Promise<void>;
}) {
  const { t } = useI18n();
  const [mode, setMode] = useState<PayMode>('cash');
  const [usdInput, setUsdInput] = useState('');
  const [khrInput, setKhrInput] = useState('');
  const [splitLines, setSplitLines] = useState<{ method: string; currency: string; amount: string }[]>([
    { method: 'CASH', currency: 'USD', amount: (total / 100).toFixed(2) },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const usdCents = usdToCents(usdInput);
  const khrWhole = Math.round(+khrInput || 0);
  const paidUsdCents = usdCents + Math.round((khrWhole * 100) / rate);
  const changeUsdCents = Math.max(0, paidUsdCents - total);
  const changeKhr = Math.round(((changeUsdCents / 100) * rate) / 100) * 100;
  const cashCovers = paidUsdCents >= total;

  const splitPaid = splitLines.reduce((sum, l) => sum + (l.currency === 'USD' ? usdToCents(l.amount) : Math.round((+l.amount || 0) * 100 / rate)), 0);
  const splitCovers = splitPaid >= total;

  const quickUsd = [total / 100, 5, 10, 20, 50, 100];
  const quickKhr = [Math.ceil(totalKhr / 1000) * 1000, 10000, 20000, 50000];

  const confirm = async () => {
    setError('');
    let payments: { method: string; currency: string; amount: number }[] = [];
    if (mode === 'cash') {
      if (!cashCovers) { setError(t('Cash received is less than the total.')); return; }
      if (usdCents > 0) payments.push({ method: 'CASH', currency: 'USD', amount: usdCents });
      if (khrWhole > 0) payments.push({ method: 'CASH', currency: 'KHR', amount: khrWhole });
      if (total === 0 && payments.length === 0) {
        payments.push({ method: 'CASH', currency: 'USD', amount: 0 });
      }
    } else if (mode === 'khqr') {
      payments = [{ method: 'KHQR', currency: 'USD', amount: total }];
    } else if (mode === 'card') {
      payments = [{ method: 'CARD', currency: 'USD', amount: total }];
    } else {
      if (!splitCovers) { setError(t('Payments do not cover the total.')); return; }
      payments = splitLines
        .map((l) => ({ method: l.method, currency: l.currency, amount: l.currency === 'USD' ? usdToCents(l.amount) : Math.round(+l.amount || 0) }))
        .filter((p) => p.amount > 0);
    }
    if (payments.length === 0) { setError(t('Enter the payment amount.')); return; }
    setLoading(true);
    try {
      await onConfirm(payments);
    } catch (e: any) {
      setError(t(errMsg(e, 'Payment could not be completed. The cart is kept safe.')));
    } finally { setLoading(false); }
  };

  const modes: { id: PayMode; label: string; icon: React.ReactNode }[] = [
    { id: 'cash', label: t('Cash'), icon: <Banknote size={16} /> },
    { id: 'khqr', label: 'KHQR', icon: <QrCode size={16} /> },
    { id: 'card', label: t('Card'), icon: <CreditCard size={16} /> },
    { id: 'split', label: t('Split'), icon: <SplitSquareHorizontal size={16} /> },
  ];

  return (
    <Modal
      title={t('Payment')}
      subtitle={t('Amount due · {khr}', { khr: khr(totalKhr) })}
      onClose={() => !loading && onClose()}
      width="max-w-lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>{t('Cancel')}</Button>
          <Button size="lg" loading={loading} onClick={confirm} className="sm:min-w-44">
            {loading ? t('Processing...') : t('Confirm · {usd}', { usd: usd(total) })}
          </Button>
        </>
      }
    >
      <div className="mb-5 rounded-2xl bg-emerald-50 px-5 py-4 text-center">
        <div className="text-xs font-medium uppercase tracking-wide text-emerald-700">{t('Total due')}</div>
        <div className="mt-1 text-4xl font-bold tracking-tight text-emerald-800">{usd(total)}</div>
        <div className="mt-1 text-sm text-emerald-700/80">{khr(totalKhr)}</div>
      </div>

      <div className="mb-5 grid grid-cols-4 gap-2">
        {modes.map((m) => (
          <button
            key={m.id}
            onClick={() => { setMode(m.id); setError(''); }}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-xs font-semibold transition-colors sm:flex-row sm:gap-1.5 ${
              mode === m.id ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {m.icon}{m.label}
          </button>
        ))}
      </div>

      {error && <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</div>}

      {mode === 'cash' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={t('Cash received — USD')}>
              <input className="input" type="number" min="0" step="0.01" placeholder="0.00" value={usdInput} onChange={(e) => setUsdInput(e.target.value)} autoFocus />
            </Field>
            <Field label={t('Cash received — KHR')}>
              <input className="input" type="number" min="0" step="100" placeholder="0" value={khrInput} onChange={(e) => setKhrInput(e.target.value)} />
            </Field>
          </div>
          <div>
            <div className="label">{t('Quick tender')}</div>
            <div className="flex flex-wrap gap-2">
              {quickUsd.map((v, i) => (
                <button key={`u${i}`} onClick={() => { setUsdInput(v.toFixed(2)); setKhrInput(''); }} className="h-12 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-emerald-400 hover:text-emerald-700">
                  {i === 0 ? t('Exact {amount}', { amount: usd(total) }) : `$${v}`}
                </button>
              ))}
              {quickKhr.filter((v, i, a) => a.indexOf(v) === i).map((v) => (
                <button key={`k${v}`} onClick={() => { setKhrInput(String(v)); setUsdInput(''); }} className="h-12 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-emerald-400 hover:text-emerald-700">
                  {v.toLocaleString()} ៛
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 text-sm">
            <div className="flex justify-between text-slate-600"><span>{t('Tendered')}</span><span className="font-semibold text-slate-900">{usd(paidUsdCents)}</span></div>
            {cashCovers ? (
              <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">
                <div className="flex items-center justify-between font-semibold"><span>{t('Change due')}</span><span>{usd(changeUsdCents)}</span></div>
                <div className="mt-0.5 flex items-center justify-between text-xs"><span>{t('Or in Riel (nearest 100)')}</span><span>{khr(changeKhr)}</span></div>
              </div>
            ) : (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                {t('Short by {usd} ({khr})', { usd: usd(total - paidUsdCents), khr: khr(Math.round(((total - paidUsdCents) / 100) * rate)) })}
              </div>
            )}
          </div>
        </div>
      )}

      {mode === 'khqr' && (
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-5 text-center">
          <div className="mx-auto mb-3 flex h-28 w-28 items-center justify-center rounded-2xl border border-emerald-200 bg-white text-emerald-600"><QrCode size={64} strokeWidth={1.3} /></div>
          <p className="text-sm font-semibold text-slate-800">{t('Record KHQR payment of {amount}', { amount: usd(total) })}</p>
          <p className="mt-1 text-xs text-slate-500">{t('Ask the customer to scan with their banking app, then confirm the payment in your app and record it here.')}</p>
        </div>
      )}

      {mode === 'card' && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-slate-600 shadow-sm"><CreditCard size={26} /></div>
          <p className="text-sm font-semibold text-slate-800">{t('Record card payment of {amount}', { amount: usd(total) })}</p>
          <p className="mt-1 text-xs text-slate-500">{t('Complete the card payment on the terminal, then confirm here.')}</p>
        </div>
      )}

      {mode === 'split' && (
        <div className="space-y-3">
          {splitLines.map((l, i) => (
            <div key={i} className="flex gap-2">
              <select
                className="input w-28 px-2"
                value={l.method}
                onChange={(e) => {
                  const nextMethod = e.target.value;
                  const c = [...splitLines];
                  c[i] = { ...c[i], method: nextMethod, currency: nextMethod === 'CASH' ? c[i].currency : 'USD' };
                  setSplitLines(c);
                }}
                aria-label={t('Method')}
              >
                <option value="CASH">{t('Cash')}</option><option value="KHQR">KHQR</option><option value="CARD">{t('Card')}</option>
              </select>
              <select className="input w-24 px-2" value={l.currency} onChange={(e) => { const c = [...splitLines]; c[i] = { ...c[i], currency: e.target.value }; setSplitLines(c); }} aria-label={t('Currency')} disabled={l.method !== 'CASH'}>
                <option value="USD">USD</option><option value="KHR">KHR</option>
              </select>
              <input className="input flex-1 text-right" type="number" min="0" step={l.currency === 'USD' ? '0.01' : '100'} placeholder={l.currency === 'USD' ? '0.00' : '0'} value={l.amount} onChange={(e) => { const c = [...splitLines]; c[i] = { ...c[i], amount: e.target.value }; setSplitLines(c); }} aria-label="Amount" />
              <button onClick={() => setSplitLines(splitLines.filter((_, j) => j !== i))} disabled={splitLines.length === 1} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30" aria-label="Remove line"><Trash2 size={16} /></button>
            </div>
          ))}
          <button onClick={() => setSplitLines([...splitLines, { method: 'CASH', currency: 'USD', amount: '' }])} className="inline-flex h-12 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50">
            <Plus size={15} /> {t('Add payment line')}
          </button>
          <div className="rounded-xl bg-slate-50 p-4 text-sm">
            <div className="flex justify-between text-slate-600"><span>{t('Paid')}</span><span className="font-semibold text-slate-900">{usd(splitPaid)} / {usd(total)}</span></div>
            {splitCovers ? (
              <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">
                <div className="flex justify-between font-semibold"><span>{t('Change due')}</span><span>{usd(splitPaid - total)}</span></div>
                <div className="mt-0.5 flex justify-between text-xs"><span>{t('In Riel (nearest 100)')}</span><span>{khr(Math.round((((splitPaid - total) / 100) * rate) / 100) * 100)}</span></div>
              </div>
            ) : (
              <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-800">{t('Short by {usd}', { usd: usd(total - splitPaid) })}</div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
