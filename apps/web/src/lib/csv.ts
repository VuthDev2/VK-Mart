/**
 * Minimal CSV reader for product import. Handles commas inside quotes,
 * escaped quotes (""), CRLF line endings and a UTF-8 BOM.
 */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') { inQuotes = true; continue; }
    if (ch === ',') { row.push(field); field = ''; continue; }
    if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      continue;
    }
    field += ch;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
  }
  return rows;
}

const ALIASES: Record<string, string> = {
  name: 'name',
  product: 'name',
  productname: 'name',
  barcode: 'barcode',
  category: 'category',
  categoryname: 'category',
  price: 'price',
  sellingprice: 'price',
  cost: 'cost',
  costprice: 'cost',
  stock: 'stock',
  stockqty: 'stock',
  quantity: 'stock',
  minstock: 'minStock',
  minimumstock: 'minStock',
  lowstock: 'minStock',
};

/**
 * Converts CSV text into product rows for POST /products/import.
 * The first line must be a header with at least "name" and "price".
 */
export function csvToProductRows(text: string): Record<string, string>[] {
  const table = parseCsv(text);
  if (table.length === 0) throw new Error('The CSV file is empty.');
  const headers = table[0].map((h) => h.trim().toLowerCase().replace(/[\s_-]+/g, ''));
  const mapped = headers.map((h) => ALIASES[h] ?? '');
  if (!mapped.includes('name') || !mapped.includes('price')) {
    throw new Error('The first row must be a header with at least "name" and "price" columns.');
  }
  const rows = table.slice(1).map((cells) => {
    const out: Record<string, string> = {};
    mapped.forEach((key, idx) => {
      if (key) out[key] = (cells[idx] ?? '').trim();
    });
    return out;
  });
  if (rows.length === 0) throw new Error('The CSV file has a header but no product rows.');
  return rows;
}
