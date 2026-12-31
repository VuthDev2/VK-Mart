import api from '@/services/api';

const DB_NAME = 'vk_mart_offline_db';
const DB_VERSION = 1;
const STORE_CACHE = 'catalog';
const STORE_QUEUE = 'pending_sales';

export type OfflineQueuedSale = {
  idempotencyKey: string;
  offlineReceiptNo: string;
  createdAt: string;
  payload: any;
  summary: {
    totalUsdCents: number;
    totalKhr: number;
    itemCount: number;
  };
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_CACHE)) db.createObjectStore(STORE_CACHE);
      if (!db.objectStoreNames.contains(STORE_QUEUE)) db.createObjectStore(STORE_QUEUE, { keyPath: 'idempotencyKey' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveCatalogCache(key: string, value: any): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CACHE, 'readwrite');
      tx.objectStore(STORE_CACHE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IndexedDB errors in private browsing
  }
}

export async function loadCatalogCache<T = any>(key: string): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_CACHE, 'readonly');
      const req = tx.objectStore(STORE_CACHE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function enqueueOfflineSale(item: OfflineQueuedSale): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listOfflineSales(): Promise<OfflineQueuedSale[]> {
  try {
    const db = await openDb();
    return await new Promise<OfflineQueuedSale[]>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readonly');
      const req = tx.objectStore(STORE_QUEUE).getAll();
      req.onsuccess = () => resolve((req.result as OfflineQueuedSale[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function removeOfflineSale(idempotencyKey: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).delete(idempotencyKey);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function syncPendingSales(): Promise<{ synced: number; failed: number }> {
  const queue = await listOfflineSales();
  let synced = 0;
  let failed = 0;
  for (const item of queue) {
    try {
      await api.post('/sales', item.payload);
      await removeOfflineSale(item.idempotencyKey);
      synced++;
    } catch (err: any) {
      // If it's a 4xx business error (except 408/429), keep it or surface; if network error, stop loop
      if (!err?.response) {
        failed += queue.length - synced - failed;
        break;
      }
      failed++;
    }
  }
  return { synced, failed };
}
