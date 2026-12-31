/**
 * Cambodia Bakong / EMVCo KHQR payload builder + Scale Barcode parser.
 */

function tlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${tag}${len}${value}`;
}

/** CRC16-CCITT (0xFFFF, poly 0x1021) required by EMVCo Tag 63. */
function crc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function buildKhqrPayload(params: {
  accountId?: string;
  merchantName?: string;
  city?: string;
  currency: 'USD' | 'KHR';
  /** Amount in major units: e.g. 12.50 for USD, 50000 for KHR */
  amount: number;
  billNumber?: string;
}): string {
  const accountId = (params.accountId || 'vkmart@acleda').slice(0, 32);
  const merchantName = (params.merchantName || 'VK MART').replace(/[^A-Za-z0-9 ._-]/g, '').slice(0, 25) || 'VK MART';
  const city = (params.city || 'Phnom Penh').replace(/[^A-Za-z0-9 ._-]/g, '').slice(0, 15) || 'Phnom Penh';
  const currencyCode = params.currency === 'KHR' ? '116' : '840';
  const amountStr = params.currency === 'KHR'
    ? String(Math.round(params.amount))
    : params.amount.toFixed(2);

  // Tag 29: Bakong Merchant Account Information (Individual/Merchant)
  const tag29 = tlv('29', tlv('00', accountId));
  // Tag 62: Additional Data (Bill Number)
  const tag62 = params.billNumber ? tlv('62', tlv('01', params.billNumber.slice(0, 25))) : '';

  const body =
    tlv('00', '01') +
    tlv('01', '12') + // 12 = Dynamic QR
    tag29 +
    tlv('52', '5999') +
    tlv('53', currencyCode) +
    (params.amount > 0 ? tlv('54', amountStr) : '') +
    tlv('58', 'KH') +
    tlv('59', merchantName) +
    tlv('60', city) +
    tag62 +
    '6304';

  return body + crc16Ccitt(body);
}

/**
 * Parse embedded weight/price scale barcodes (EAN-13 starting with 20 or 21):
 * Format: 20 + 5-digit PLU/barcode + 5-digit value (grams or cents) + 1 check digit.
 */
export function parseScaleBarcode(raw: string): { plu: string; value: number; isPrice: boolean } | null {
  const s = raw.trim();
  if (!/^(20|21)\d{11}$/.test(s)) return null;
  const plu = s.slice(2, 7);
  const value = parseInt(s.slice(7, 12), 10);
  return { plu, value, isPrice: s.startsWith('21') };
}
