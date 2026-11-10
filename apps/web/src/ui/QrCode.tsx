import type { SVGProps } from 'react';

/**
 * ISO/IEC 18004 QR Code Encoder (Byte Mode, ECC Level L, Versions 1–10, up to 271 bytes).
 * Zero external dependencies — deterministic matrix and accessible SVG renderer.
 */

interface VersionSpec {
  version: number;
  totalCodewords: number;
  ecCodewordsPerBlock: number;
  blocks: Array<{ count: number; dataCodewords: number }>;
  alignment: number[];
}

const VERSION_SPECS_L: VersionSpec[] = [
  { version: 1, totalCodewords: 26, ecCodewordsPerBlock: 7, blocks: [{ count: 1, dataCodewords: 19 }], alignment: [] },
  { version: 2, totalCodewords: 44, ecCodewordsPerBlock: 10, blocks: [{ count: 1, dataCodewords: 34 }], alignment: [6, 18] },
  { version: 3, totalCodewords: 70, ecCodewordsPerBlock: 15, blocks: [{ count: 1, dataCodewords: 55 }], alignment: [6, 22] },
  { version: 4, totalCodewords: 100, ecCodewordsPerBlock: 20, blocks: [{ count: 1, dataCodewords: 80 }], alignment: [6, 26] },
  { version: 5, totalCodewords: 134, ecCodewordsPerBlock: 26, blocks: [{ count: 1, dataCodewords: 108 }], alignment: [6, 30] },
  { version: 6, totalCodewords: 172, ecCodewordsPerBlock: 18, blocks: [{ count: 2, dataCodewords: 68 }], alignment: [6, 34] },
  { version: 7, totalCodewords: 196, ecCodewordsPerBlock: 20, blocks: [{ count: 2, dataCodewords: 78 }], alignment: [6, 22, 38] },
  { version: 8, totalCodewords: 242, ecCodewordsPerBlock: 24, blocks: [{ count: 2, dataCodewords: 97 }], alignment: [6, 24, 42] },
  { version: 9, totalCodewords: 292, ecCodewordsPerBlock: 30, blocks: [{ count: 2, dataCodewords: 116 }], alignment: [6, 26, 46] },
  {
    version: 10,
    totalCodewords: 346,
    ecCodewordsPerBlock: 18,
    blocks: [
      { count: 2, dataCodewords: 68 },
      { count: 2, dataCodewords: 69 }
    ],
    alignment: [6, 28, 50]
  }
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function reedSolomonGenerator(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function reedSolomonRemainder(data: Uint8Array, degree: number): Uint8Array {
  const gen = reedSolomonGenerator(degree);
  const rem = new Uint8Array(degree);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[degree - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < degree; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

export function encodeQrMatrix(value: string): boolean[][] {
  const bytes = new TextEncoder().encode(value);
  const spec = VERSION_SPECS_L.find(s => {
    const totalData = s.blocks.reduce((acc, b) => acc + b.count * b.dataCodewords, 0);
    const headerBits = s.version <= 9 ? 12 : 20;
    return bytes.length * 8 + headerBits <= totalData * 8;
  });
  if (!spec) throw new Error(`QR payload exceeds Version 10 capacity (${bytes.length} bytes)`);

  const totalDataCodewords = spec.blocks.reduce((acc, b) => acc + b.count * b.dataCodewords, 0);
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  // Mode indicator: Byte mode (0100)
  pushBits(0b0100, 4);
  pushBits(bytes.length, spec.version <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = totalDataCodewords * 8;
  pushBits(0, Math.min(4, maxBits - bits.length));
  while (bits.length & 7) bits.push(0);

  const dataCodewords = new Uint8Array(totalDataCodewords);
  for (let i = 0; i < bits.length >>> 3; i++) {
    let byte = 0;
    for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i * 8 + b];
    dataCodewords[i] = byte;
  }
  const pads = [0xec, 0x11];
  for (let i = bits.length >>> 3, p = 0; i < totalDataCodewords; i++, p ^= 1) {
    dataCodewords[i] = pads[p];
  }

  // Split into blocks & compute Reed-Solomon EC
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  for (const group of spec.blocks) {
    for (let i = 0; i < group.count; i++) {
      const block = dataCodewords.slice(offset, offset + group.dataCodewords);
      offset += group.dataCodewords;
      dataBlocks.push(block);
      ecBlocks.push(reedSolomonRemainder(block, spec.ecCodewordsPerBlock));
    }
  }

  // Interleave data & EC codewords
  const interleaved: number[] = [];
  const maxDataLen = Math.max(...dataBlocks.map(b => b.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) if (i < block.length) interleaved.push(block[i]);
  }
  for (let i = 0; i < spec.ecCodewordsPerBlock; i++) {
    for (const block of ecBlocks) interleaved.push(block[i]);
  }

  const size = spec.version * 4 + 17;
  const modules: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const isFunc: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const setFunctionModule = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      modules[r][c] = dark;
      isFunc[r][c] = true;
    }
  };

  // Finder patterns + separators
  const drawFinder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 && (dr === 0 || dr === 6 || dc === 0 || dc === 6);
        const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunctionModule(r, c, inOuter || inInner);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFunctionModule(6, i, i % 2 === 0);
    setFunctionModule(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  const align = spec.alignment;
  for (let i = 0; i < align.length; i++) {
    for (let j = 0; j < align.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === align.length - 1) || (i === align.length - 1 && j === 0)) continue;
      const cr = align[i];
      const cc = align[j];
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          setFunctionModule(cr + dr, cc + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
        }
      }
    }
  }

  // Reserve format info & dark module
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      setFunctionModule(8, i, false);
      setFunctionModule(i, 8, false);
    }
  }
  for (let i = 0; i < 8; i++) {
    setFunctionModule(8, size - 1 - i, false);
    setFunctionModule(size - 1 - i, 8, false);
  }
  setFunctionModule(size - 8, 8, true);

  // Version info for Version >= 7
  if (spec.version >= 7) {
    let rem = spec.version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const vBits = (spec.version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = ((vBits >>> i) & 1) !== 0;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunctionModule(a, b, bit);
      setFunctionModule(b, a, bit);
    }
  }

  // Place data bits in upward/downward 2-column zig-zag
  let bitIdx = 0;
  const totalBits = interleaved.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        const upward = ((right + 1) & 2) === 0;
        const r = upward ? size - 1 - vert : vert;
        if (!isFunc[r][c] && bitIdx < totalBits) {
          const byte = interleaved[bitIdx >>> 3];
          const bit = ((byte >>> (7 - (bitIdx & 7))) & 1) !== 0;
          modules[r][c] = bit;
          bitIdx++;
        }
      }
    }
  }

  // Apply Mask 0 ((r + c) % 2 === 0) and write Format Information for ECC Level L (01) + Mask 0 (000)
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!isFunc[r][c] && (r + c) % 2 === 0) {
        modules[r][c] = !modules[r][c];
      }
    }
  }

  // Format bits for Level L (01), Mask 0 (000): data = 0b01000
  const formatData = (0b01 << 3) | 0;
  let fRem = formatData;
  for (let i = 0; i < 10; i++) fRem = (fRem << 1) ^ ((fRem >>> 9) * 0x537);
  const formatBits = ((formatData << 10) | fRem) ^ 0x5412;
  const fBit = (i: number) => ((formatBits >>> i) & 1) !== 0;

  for (let i = 0; i <= 5; i++) modules[8][i] = fBit(i);
  modules[8][7] = fBit(6);
  modules[8][8] = fBit(7);
  modules[7][8] = fBit(8);
  for (let i = 9; i < 15; i++) modules[14 - i][8] = fBit(i);

  for (let i = 0; i < 8; i++) modules[size - 1 - i][8] = fBit(i);
  for (let i = 8; i < 15; i++) modules[8][size - 15 + i] = fBit(i);
  modules[size - 8][8] = true;

  return modules;
}

export interface QrCodeSvgProps extends SVGProps<SVGSVGElement> {
  value: string;
  size?: number;
  label?: string;
}

export function QrCodeSvg({ value, size = 180, label = 'Desktop pairing QR code', ...rest }: QrCodeSvgProps) {
  const matrix = encodeQrMatrix(value);
  const quietZone = 2;
  const total = matrix.length + quietZone * 2;
  const pathParts: string[] = [];
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix.length; c++) {
      if (matrix[r][c]) {
        pathParts.push(`M${c + quietZone},${r + quietZone}h1v1h-1z`);
      }
    }
  }

  return (
    <svg
      role="img"
      aria-label={label}
      data-qr-payload={value}
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      shapeRendering="crispEdges"
      style={{ background: '#ffffff', borderRadius: 8, padding: 6, display: 'block' }}
      {...rest}
    >
      <rect width={total} height={total} fill="#ffffff" />
      <path d={pathParts.join('')} fill="#090d16" />
    </svg>
  );
}

