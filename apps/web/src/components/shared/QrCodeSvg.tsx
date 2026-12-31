import React, { useMemo } from 'react';

/**
 * Lightweight zero-dependency QR Code SVG renderer (Byte mode, Error Correction L, Versions 1..10).
 * Supports payloads up to ~271 bytes (sufficient for dynamic EMVCo KHQR strings).
 */

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

function gfMul(a: number, b: number) {
  return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
}

function rsGenerator(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: Uint8Array, ecLen: number): Uint8Array {
  const gen = rsGenerator(ecLen);
  const res = new Uint8Array(data.length + ecLen);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// Version 1..10 (EC Level L): [totalDataCodewords, ecCodewordsPerBlock, numBlocks, alignmentPositions]
const VERSION_TABLE: Record<number, { dataBytes: number; ecPerBlock: number; blocks: number; align: number[] }> = {
  1: { dataBytes: 19, ecPerBlock: 7, blocks: 1, align: [] },
  2: { dataBytes: 34, ecPerBlock: 10, blocks: 1, align: [6, 18] },
  3: { dataBytes: 55, ecPerBlock: 15, blocks: 1, align: [6, 22] },
  4: { dataBytes: 80, ecPerBlock: 20, blocks: 1, align: [6, 26] },
  5: { dataBytes: 108, ecPerBlock: 26, blocks: 1, align: [6, 30] },
  6: { dataBytes: 136, ecPerBlock: 18, blocks: 2, align: [6, 34] },
  7: { dataBytes: 156, ecPerBlock: 20, blocks: 2, align: [6, 22, 38] },
  8: { dataBytes: 194, ecPerBlock: 24, blocks: 2, align: [6, 24, 42] },
  9: { dataBytes: 232, ecPerBlock: 30, blocks: 2, align: [6, 26, 46] },
  10: { dataBytes: 274, ecPerBlock: 18, blocks: 4, align: [6, 28, 50] },
};

function encodeQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  let ver = 1;
  for (let v = 1; v <= 10; v++) {
    const headerBytes = v <= 9 ? 2 : 3;
    if (bytes.length + headerBytes <= VERSION_TABLE[v].dataBytes) {
      ver = v;
      break;
    }
    if (v === 10) ver = 10;
  }

  const spec = VERSION_TABLE[ver];
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(Math.min(bytes.length, spec.dataBytes - 3), ver <= 9 ? 8 : 16);
  for (let i = 0; i < bytes.length && bits.length + 8 <= spec.dataBytes * 8; i++) {
    pushBits(bytes[i], 8);
  }
  const maxBits = spec.dataBytes * 8;
  pushBits(0, Math.min(4, maxBits - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  let padToggle = 0;
  while (bits.length < maxBits) {
    pushBits(padToggle % 2 === 0 ? 0xec : 0x11, 8);
    padToggle++;
  }

  const data = new Uint8Array(spec.dataBytes);
  for (let i = 0; i < spec.dataBytes; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | (bits[i * 8 + j] ?? 0);
    data[i] = b;
  }

  // Split into blocks & compute RS
  const blockSize = Math.floor(spec.dataBytes / spec.blocks);
  const extra = spec.dataBytes % spec.blocks;
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  for (let b = 0; b < spec.blocks; b++) {
    const len = blockSize + (b >= spec.blocks - extra ? 1 : 0);
    const slice = data.slice(offset, offset + len);
    offset += len;
    dataBlocks.push(slice);
    ecBlocks.push(rsRemainder(slice, spec.ecPerBlock));
  }

  const interleaved: number[] = [];
  const maxDataLen = blockSize + (extra > 0 ? 1 : 0);
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) if (i < blk.length) interleaved.push(blk[i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const blk of ecBlocks) if (i < blk.length) interleaved.push(blk[i]);
  }

  const size = ver * 4 + 17;
  const modules: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const setFinder = (r: number, c: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const isBorder = dr === -1 || dr === 7 || dc === -1 || dc === 7;
        const isOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const isInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        modules[rr][cc] = !isBorder && (isOuter || isInner);
        reserved[rr][cc] = true;
      }
    }
  };
  setFinder(0, 0);
  setFinder(0, size - 7);
  setFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    modules[6][i] = i % 2 === 0;
    reserved[6][i] = true;
    modules[i][6] = i % 2 === 0;
    reserved[i][6] = true;
  }

  // Alignment patterns
  for (const r of spec.align) {
    for (const c of spec.align) {
      if (reserved[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          modules[r + dr][c + dc] = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          reserved[r + dr][c + dc] = true;
        }
      }
    }
  }

  // Reserve format info + dark module
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = size - 8; i < size; i++) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }
  modules[size - 8][8] = true;
  reserved[size - 8][8] = true;

  // Version info for >= 7
  if (ver >= 7) {
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 3; j++) {
        reserved[i][size - 11 + j] = true;
        reserved[size - 11 + j][i] = true;
      }
    }
  }

  // Place data bits (mask 0: (r + c) % 2 === 0)
  const bitStream: number[] = [];
  for (const byte of interleaved) {
    for (let i = 7; i >= 0; i--) bitStream.push((byte >> i) & 1);
  }
  let bitIdx = 0;
  let dirUp = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = dirUp ? size - 1 - step : step;
      for (const c of [col, col - 1]) {
        if (!reserved[r][c]) {
          const bit = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
          modules[r][c] = (bit ^ ((r + c) % 2 === 0 ? 1 : 0)) === 1;
        }
      }
    }
    dirUp = !dirUp;
  }

  // Format info for EC Level L (01) + Mask 0 (000) -> precomputed 15-bit BCH: 111011111000100
  const fmt = 0b111011111000100;
  for (let i = 0; i < 6; i++) modules[8][i] = ((fmt >> (14 - i)) & 1) === 1;
  modules[8][7] = ((fmt >> 8) & 1) === 1;
  modules[8][8] = ((fmt >> 7) & 1) === 1;
  modules[7][8] = ((fmt >> 6) & 1) === 1;
  for (let i = 0; i < 6; i++) modules[5 - i][8] = ((fmt >> (5 - i)) & 1) === 1;

  for (let i = 0; i < 7; i++) modules[size - 1 - i][8] = ((fmt >> (14 - i)) & 1) === 1;
  for (let i = 0; i < 8; i++) modules[8][size - 8 + i] = ((fmt >> (7 - i)) & 1) === 1;

  return modules;
}

export const QrCodeSvg: React.FC<{ value: string; size?: number; className?: string }> = ({
  value,
  size = 180,
  className = '',
}) => {
  const matrix = useMemo(() => encodeQrMatrix(value), [value]);
  const dim = matrix.length;
  const quiet = 2;
  const viewBox = dim + quiet * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${viewBox} ${viewBox}`}
      className={`rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200 ${className}`}
      role="img"
      aria-label="KHQR Payment Code"
    >
      <rect width={viewBox} height={viewBox} fill="#ffffff" />
      {matrix.map((row, r) =>
        row.map((cell, c) =>
          cell ? <rect key={`${r}-${c}`} x={c + quiet} y={r + quiet} width={1} height={1} fill="#0f172a" /> : null,
        ),
      )}
    </svg>
  );
};
