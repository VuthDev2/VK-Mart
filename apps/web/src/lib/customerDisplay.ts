export type CustomerDisplayPayload =
  | {
      type: 'CART_UPDATE';
      shopName: string;
      logoUrl?: string | null;
      exchangeRate: number;
      items: { name: string; unitName?: string | null; qty: number; price: number }[];
      subtotal: number;
      discount: number;
      tax: number;
      total: number;
      khqrPayload?: string | null;
      khqrCurrency?: 'USD' | 'KHR';
      khqrAmountLabel?: string | null;
    }
  | {
      type: 'SALE_COMPLETE';
      shopName: string;
      logoUrl?: string | null;
      receiptNo: string;
      total: number;
      totalKhr: number;
      changeUsd: number;
      changeKhr: number;
    }
  | { type: 'IDLE'; shopName: string; logoUrl?: string | null; exchangeRate: number };

const CHANNEL_NAME = 'vk_customer_display';

export function broadcastCustomerDisplay(payload: CustomerDisplayPayload) {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.postMessage(payload);
    ch.close();
  } catch {
    // Ignore environments where BroadcastChannel is restricted
  }
}

export function subscribeCustomerDisplay(onMessage: (payload: CustomerDisplayPayload) => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const ch = new BroadcastChannel(CHANNEL_NAME);
  ch.onmessage = (e) => {
    if (e.data && typeof e.data.type === 'string') {
      onMessage(e.data as CustomerDisplayPayload);
    }
  };
  return () => ch.close();
}

export function openCustomerDisplayWindow() {
  window.open('/customer-display', 'vk_customer_display', 'width=1024,height=768,menubar=no,toolbar=no');
}
