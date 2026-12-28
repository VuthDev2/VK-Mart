import * as fs from 'node:fs';
import * as path from 'node:path';

/** Root folder for uploaded product images. Served at /api/uploads/. */
export const UPLOAD_ROOT = process.env.UPLOAD_ROOT ?? path.resolve(process.cwd(), 'uploads');
export const PRODUCT_IMAGE_DIR = path.join(UPLOAD_ROOT, 'products');
export const PRODUCT_IMAGE_URL_PREFIX = '/api/uploads/products/';

export function ensureProductImageDir() {
  fs.mkdirSync(PRODUCT_IMAGE_DIR, { recursive: true });
}
