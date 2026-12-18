// Pure TypeScript ISO/IEC 18004 QR Code matrix generator (Versions 1-6, Level L, Byte Mode)
// Zero external dependencies; works synchronously in SSR and browser.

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
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255] ?? 0;
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[(GF_LOG[a] ?? 0) + (GF_LOG[b] ?? 0)] ?? 0;
}

function rsGeneratorPoly(ecCount: number): Uint8Array {
  let poly: number[] = [1];
  for (let i = 0; i < ecCount; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const factor = GF_EXP[i] ?? 1;
    for (let j = 0; j < poly.length; j++) {
      next[j] = (next[j] ?? 0) ^ (poly[j] ?? 0);
      next[j + 1] = (next[j + 1] ?? 0) ^ gfMul(poly[j] ?? 0, factor);
    }
    poly = next;
  }
  return Uint8Array.from(poly);
}

function rsEncode(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i] ?? 0;
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] = (res[i + j] ?? 0) ^ gfMul(gen[j] ?? 0, coef);
      }
    }
  }
  return res.slice(data.length);
}

interface QrVersionSpec {
  version: number;
  size: number;
  dataCodewords: number;
  ecPerBlock: number;
  blocks: number;
  alignment: number[];
  remainderBits: number;
}

const VERSIONS: QrVersionSpec[] = [
  {
    version: 1,
    size: 21,
    dataCodewords: 19,
    ecPerBlock: 7,
    blocks: 1,
    alignment: [],
    remainderBits: 0,
  },
  {
    version: 2,
    size: 25,
    dataCodewords: 34,
    ecPerBlock: 10,
    blocks: 1,
    alignment: [6, 18],
    remainderBits: 7,
  },
  {
    version: 3,
    size: 29,
    dataCodewords: 55,
    ecPerBlock: 15,
    blocks: 1,
    alignment: [6, 22],
    remainderBits: 7,
  },
  {
    version: 4,
    size: 33,
    dataCodewords: 80,
    ecPerBlock: 20,
    blocks: 1,
    alignment: [6, 26],
    remainderBits: 7,
  },
  {
    version: 5,
    size: 37,
    dataCodewords: 108,
    ecPerBlock: 26,
    blocks: 1,
    alignment: [6, 30],
    remainderBits: 7,
  },
  {
    version: 6,
    size: 41,
    dataCodewords: 136,
    ecPerBlock: 18,
    blocks: 2,
    alignment: [6, 34],
    remainderBits: 7,
  },
];

function formatInfoBits(mask: number): number {
  // Error correction Level L = 01 (binary) -> 5-bit data = (01 << 3) | mask = 8 + mask
  const data = (1 << 3) | (mask & 7);
  let rem = data << 10;
  const poly = 0x537;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) {
      rem ^= poly << (i - 10);
    }
  }
  const bits = ((data << 10) | rem) ^ 0x5412;
  return bits;
}

function encodeBytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = encodeBytes(text);
  const spec =
    VERSIONS.find((v) => bytes.length + 2 <= v.dataCodewords) ?? VERSIONS[VERSIONS.length - 1]!;

  const maxPayload = spec.dataCodewords - 2;
  const payload = bytes.slice(0, maxPayload);

  // Build bit stream: 0100 (Byte mode, 4 bits) + length (8 bits) + data + terminator + padding
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  pushBits(0b0100, 4);
  pushBits(payload.length, 8);
  for (const b of payload) {
    pushBits(b, 8);
  }
  const totalDataBits = spec.dataCodewords * 8;
  const termLen = Math.min(4, totalDataBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = new Uint8Array(spec.dataCodewords);
  for (let i = 0; i < bits.length / 8; i++) {
    let byte = 0;
    for (let b = 0; b < 8; b++) {
      byte = (byte << 1) | (bits[i * 8 + b] ?? 0);
    }
    dataBytes[i] = byte;
  }
  const padBytes = [0xec, 0x11];
  for (let i = bits.length / 8, p = 0; i < spec.dataCodewords; i++, p++) {
    dataBytes[i] = padBytes[p % 2] ?? 0xec;
  }

  // Split into blocks & compute Reed-Solomon EC
  const blockDataLen = Math.floor(spec.dataCodewords / spec.blocks);
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  for (let b = 0; b < spec.blocks; b++) {
    const start = b * blockDataLen;
    const block = dataBytes.slice(start, start + blockDataLen);
    dataBlocks.push(block);
    ecBlocks.push(rsEncode(block, spec.ecPerBlock));
  }

  // Interleave codewords
  const finalCodewords: number[] = [];
  for (let i = 0; i < blockDataLen; i++) {
    for (let b = 0; b < spec.blocks; b++) {
      finalCodewords.push(dataBlocks[b]?.[i] ?? 0);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) {
      finalCodewords.push(ecBlocks[b]?.[i] ?? 0);
    }
  }

  const finalBits: number[] = [];
  for (const cw of finalCodewords) {
    for (let i = 7; i >= 0; i--) finalBits.push((cw >> i) & 1);
  }
  for (let i = 0; i < spec.remainderBits; i++) finalBits.push(0);

  // Initialize matrix
  const size = spec.size;
  const grid: number[][] = Array.from({ length: size }, () => Array<number>(size).fill(-1));
  const reserved: boolean[][] = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false),
  );

  const setModule = (r: number, c: number, dark: boolean, isReserved = true) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    grid[r]![c] = dark ? 1 : 0;
    if (isReserved) reserved[r]![c] = true;
  };

  // Finder patterns + separators
  const drawFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
        const inBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        const isSep = r === -1 || r === 7 || c === -1 || c === 7;
        setModule(rr, cc, !isSep && (inBorder || inCenter));
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment patterns
  const align = spec.alignment;
  for (const ar of align) {
    for (const ac of align) {
      if (
        (ar === 6 && ac === 6) ||
        (ar === 6 && ac === size - 7) ||
        (ar === size - 7 && ac === 6)
      ) {
        continue;
      }
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          const dark = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
          setModule(ar + r, ac + c, dark);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    if (!reserved[6]?.[i]) setModule(6, i, i % 2 === 0);
    if (!reserved[i]?.[6]) setModule(i, 6, i % 2 === 0);
  }

  // Dark module
  setModule(size - 8, 8, true);

  // Reserve format info strips
  for (let i = 0; i < 9; i++) {
    if (!reserved[8]?.[i]) reserved[8]![i] = true;
    if (!reserved[i]?.[8]) reserved[i]![8] = true;
  }
  for (let i = 0; i < 8; i++) {
    reserved[8]![size - 1 - i] = true;
    if (i < 7) reserved[size - 1 - i]![8] = true;
  }

  // Place data bits in zigzag
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const row = upward ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (!reserved[row]?.[c]) {
          const bit = finalBits[bitIdx] ?? 0;
          bitIdx++;
          grid[row]![c] = bit;
        }
      }
    }
    upward = !upward;
  }

  // Evaluate all 8 masks and pick lowest penalty
  const applyMask = (mask: number): number[][] => {
    const mGrid = grid.map((row, r) =>
      row.map((val, c) => {
        if (reserved[r]?.[c]) return val;
        let invert = false;
        switch (mask) {
          case 0:
            invert = (r + c) % 2 === 0;
            break;
          case 1:
            invert = r % 2 === 0;
            break;
          case 2:
            invert = c % 3 === 0;
            break;
          case 3:
            invert = (r + c) % 3 === 0;
            break;
          case 4:
            invert = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
            break;
          case 5:
            invert = ((r * c) % 2) + ((r * c) % 3) === 0;
            break;
          case 6:
            invert = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
            break;
          case 7:
            invert = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
            break;
        }
        return invert ? val ^ 1 : val;
      }),
    );

    const fmt = formatInfoBits(mask);
    for (let i = 0; i <= 5; i++) {
      const bit = (fmt >> (14 - i)) & 1;
      mGrid[8]![i] = bit;
      mGrid[size - 1 - i]![8] = (fmt >> i) & 1;
    }
    mGrid[8]![7] = (fmt >> 8) & 1;
    mGrid[8]![8] = (fmt >> 7) & 1;
    mGrid[7]![8] = (fmt >> 6) & 1;

    for (let i = 0; i <= 6; i++) {
      const bit = (fmt >> (14 - i)) & 1;
      if (i === 6) {
        mGrid[size - 7]![8] = bit;
      } else {
        mGrid[size - 1 - i]![8] = (fmt >> i) & 1;
      }
    }
    // Re-write exact standard format info placements cleanly
    const getBit = (idx: number) => (fmt >> idx) & 1;
    // Horizontal top-left (MSB 14 -> bit 8) and top-right (bit 7 -> 0)
    const tlH = [0, 1, 2, 3, 4, 5, 7, 8];
    tlH.forEach((c, idx) => {
      mGrid[8]![c] = getBit(14 - idx);
    });
    for (let i = 0; i < 8; i++) {
      mGrid[8]![size - 8 + i] = getBit(7 - i);
    }
    // Vertical bottom-left (14 -> 8) and top-left (7 -> 0)
    for (let i = 0; i < 7; i++) {
      mGrid[size - 1 - i]![8] = getBit(14 - i);
    }
    const tlV = [8, 7, 5, 4, 3, 2, 1, 0];
    tlV.forEach((r, idx) => {
      mGrid[r]![8] = getBit(7 - idx);
    });

    return mGrid;
  };

  const scoreMask = (m: number[][]): number => {
    let penalty = 0;
    // Run lengths in rows and columns
    for (let r = 0; r < size; r++) {
      let runColor = m[r]?.[0] ?? 0;
      let runLen = 1;
      let colColor = m[0]?.[r] ?? 0;
      let colLen = 1;
      for (let c = 1; c < size; c++) {
        if ((m[r]?.[c] ?? 0) === runColor) {
          runLen++;
          if (runLen === 5) penalty += 3;
          else if (runLen > 5) penalty += 1;
        } else {
          runColor = m[r]?.[c] ?? 0;
          runLen = 1;
        }
        if ((m[c]?.[r] ?? 0) === colColor) {
          colLen++;
          if (colLen === 5) penalty += 3;
          else if (colLen > 5) penalty += 1;
        } else {
          colColor = m[c]?.[r] ?? 0;
          colLen = 1;
        }
      }
    }
    // 2x2 blocks
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = m[r]?.[c] ?? 0;
        if (
          v === (m[r]?.[c + 1] ?? 0) &&
          v === (m[r + 1]?.[c] ?? 0) &&
          v === (m[r + 1]?.[c + 1] ?? 0)
        ) {
          penalty += 3;
        }
      }
    }
    return penalty;
  };

  let bestGrid = applyMask(0);
  let bestScore = scoreMask(bestGrid);
  for (let mask = 1; mask < 8; mask++) {
    const candidate = applyMask(mask);
    const s = scoreMask(candidate);
    if (s < bestScore) {
      bestScore = s;
      bestGrid = candidate;
    }
  }

  return bestGrid.map((row) => row.map((v) => v === 1));
}

export function downloadSvgElement(svgElement: SVGSVGElement | null, filename: string) {
  if (!svgElement) return;
  const serializer = new XMLSerializer();
  const source = serializer.serializeToString(svgElement);
  const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
