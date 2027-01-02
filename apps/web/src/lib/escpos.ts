import { khr, usd } from '@/lib/format';

const ESC = 0x1b;
const GS = 0x1d;

function encodeAscii(text: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    bytes.push(code >= 32 && code <= 126 ? code : code === 10 ? 10 : 63);
  }
  return bytes;
}

function line(left: string, right = '', width = 42): number[] {
  if (!right) return [...encodeAscii(left.slice(0, width)), 10];
  const space = Math.max(1, width - left.length - right.length);
  const text = `${left.slice(0, Math.max(1, width - right.length - 1))}${' '.repeat(space)}${right}`;
  return [...encodeAscii(text), 10];
}

export function buildEscPosReceipt(
  receipt: any,
  settings: any,
  opts: { paperWidth?: '58mm' | '80mm'; cut?: boolean; openDrawer?: boolean } = {},
): Uint8Array {
  const width = opts.paperWidth === '58mm' ? 32 : 42;
  const divider = '-'.repeat(width);
  const buf: number[] = [
    ESC, 0x40, // Initialize printer
    ESC, 0x61, 0x01, // Center align
    ESC, 0x45, 0x01, // Bold on
    ...encodeAscii((settings?.shopName || 'VK Mart').toUpperCase()), 10,
    ESC, 0x45, 0x00, // Bold off
  ];

  if (settings?.address) buf.push(...encodeAscii(settings.address), 10);
  if (settings?.phone) buf.push(...encodeAscii(`Tel: ${settings.phone}`), 10);

  buf.push(
    ESC, 0x61, 0x00, // Left align
    ...encodeAscii(divider), 10,
    ...line('Receipt:', String(receipt.receiptNo ?? ''), width),
    ...line('Date:', new Date(receipt.createdAt ?? Date.now()).toLocaleString(), width),
    ...line('Cashier:', String(receipt.cashier?.name ?? '-'), width),
    ...encodeAscii(divider), 10,
  );

  for (const it of receipt.items ?? []) {
    buf.push(...line(String(it.name ?? 'Item'), usd(it.price * it.qty), width));
    buf.push(...line(`  ${it.qty} x ${usd(it.price)}`, '', width));
  }

  const rate = parseFloat(receipt.exchangeRate ?? settings?.exchangeRate ?? '4060');
  const totalKhr = receipt.totalKhr ?? Math.round((receipt.total / 100) * rate);

  buf.push(
    ...encodeAscii(divider), 10,
    ...line('Subtotal', usd(receipt.subtotal ?? 0), width),
    ...(receipt.discount > 0 ? line('Discount', `-${usd(receipt.discount)}`, width) : []),
    ...line('VAT', usd(receipt.tax ?? 0), width),
    ESC, 0x45, 0x01,
    ...line('TOTAL', usd(receipt.total ?? 0), width),
    ESC, 0x45, 0x00,
    ...line('In Riel', khr(totalKhr), width),
    ...encodeAscii(divider), 10,
    ESC, 0x61, 0x01,
    ...encodeAscii(settings?.receiptFooter || 'Thank you for shopping with us!'), 10, 10, 10,
  );

  if (opts.openDrawer) {
    buf.push(ESC, 0x70, 0x00, 0x19, 0xfa); // Kick cash drawer pin 2
  }
  if (opts.cut !== false) {
    buf.push(GS, 0x56, 0x41, 0x03); // Partial/full cut
  }

  return new Uint8Array(buf);
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

export async function printEscPosViaSerial(bytes: Uint8Array, baudRate = 9600): Promise<void> {
  if (!isWebSerialSupported()) {
    throw new Error('WebSerial is not supported in this browser. Use Chrome or Edge, or use Browser Print.');
  }
  const serial = (navigator as unknown as { serial: { requestPort: () => Promise<any> } }).serial;
  const port = await serial.requestPort();
  await port.open({ baudRate });
  const writer = port.writable.getWriter();
  try {
    await writer.write(bytes);
  } finally {
    writer.releaseLock();
    await port.close();
  }
}
