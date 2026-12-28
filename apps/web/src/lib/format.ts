export const usd = (cents: number | null | undefined) => `$${((Number(cents) || 0) / 100).toFixed(2)}`;
export const khr = (amount: number | null | undefined) => `${Math.round(Number(amount) || 0).toLocaleString('en-US')} ៛`;
export const usdToCents = (v: number | string) => Math.round((Number(v) || 0) * 100);
export const fmtDateTime = (d: string | Date) =>
  new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
export const fmtDate = (d: string | Date) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
export const fmtTime = (d: string | Date) => new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

export function errMsg(e: any, fallback = 'Something went wrong. Please try again.'): string {
  const m = e?.response?.data?.message;
  if (Array.isArray(m)) return m.join(', ');
  if (typeof m === 'string') return m;
  if (e?.code === 'ERR_NETWORK' || !e?.response) return 'Network problem. The cart is kept safe. Please try again.';
  return fallback;
}

export const todayInput = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const newIdempotencyKey = () =>
  (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
