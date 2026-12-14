/**
 * Compact ISO/IEC 18004 QR Code encoder (Versions 1-8, ECC Level L, Byte mode).
 * Zero dependencies, runs completely offline in browser for LAN & invite QR codes.
 */

// [version, dataCodewordsTotal, ecCodewordsPerBlock, numBlocks, alignmentCenters]
const VERSIONS = [
  [1, 19, 7, 1, []],
  [2, 34, 10, 1, [6, 18]],
  [3, 55, 15, 1, [6, 22]],
  [4, 80, 20, 1, [6, 26]],
  [5, 108, 26, 1, [6, 30]],
  [6, 136, 18, 2, [6, 34]],
  [7, 156, 20, 2, [6, 22, 38]],
  [8, 194, 24, 2, [6, 24, 42]],
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
}

function gfMul(a, b) {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGenerator(ecLen) {
  let poly = [1];
  for (let i = 0; i < ecLen; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data, ecLen) {
  const gen = rsGenerator(ecLen);
  const res = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[ecLen - 1] = 0;
    for (let j = 0; j < ecLen; j++) {
      res[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return res;
}

function bchFormat(data5) {
  let d = data5 << 10;
  while (31 - Math.clz32(d) >= 10) {
    d ^= 0x537 << (31 - Math.clz32(d) - 10);
  }
  return ((data5 << 10) | d) ^ 0x5412;
}

function bchVersion(ver) {
  let d = ver << 12;
  while (31 - Math.clz32(d) >= 12) {
    d ^= 0x1f25 << (31 - Math.clz32(d) - 12);
  }
  return (ver << 12) | d;
}

function encodeCodewords(bytes, spec) {
  const [, dataTotal, ecPerBlock, numBlocks] = spec;
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  // Mode 0100 (Byte), 8-bit count
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  for (let i = 0; i < 4 && bits.length < dataTotal * 8; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(dataTotal);
  for (let i = 0; i < bits.length / 8; i++) {
    let v = 0;
    for (let b = 0; b < 8; b++) v = (v << 1) | bits[i * 8 + b];
    data[i] = v;
  }
  let padIdx = bits.length / 8;
  for (let p = 0; padIdx < dataTotal; padIdx++, p++) {
    data[padIdx] = p % 2 === 0 ? 0xec : 0x11;
  }

  const blockLen = dataTotal / numBlocks;
  const dataBlocks = [];
  const ecBlocks = [];
  for (let b = 0; b < numBlocks; b++) {
    const blk = data.subarray(b * blockLen, (b + 1) * blockLen);
    dataBlocks.push(blk);
    ecBlocks.push(rsRemainder(blk, ecPerBlock));
  }

  const out = [];
  for (let i = 0; i < blockLen; i++) {
    for (let b = 0; b < numBlocks; b++) out.push(dataBlocks[b][i]);
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (let b = 0; b < numBlocks; b++) out.push(ecBlocks[b][i]);
  }
  return out;
}

function buildMatrix(spec, codewords) {
  const [ver, , , , align] = spec;
  const size = ver * 4 + 17;
  const mod = Array.from({ length: size }, () => new Int8Array(size)); // 0/1
  const fn = Array.from({ length: size }, () => new Uint8Array(size));  // 1 if reserved

  const setFn = (r, c, v) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      mod[r][c] = v ? 1 : 0;
      fn[r][c] = 1;
    }
  };

  const drawFinder = (tr, tc) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const dark =
          dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFn(tr + dr, tc + dc, dark);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFn(6, i, i % 2 === 0);
    setFn(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  for (const r of align) {
    for (const c of align) {
      if (fn[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFn(r + dr, c + dc, dark);
        }
      }
    }
  }

  // Dark module & reserve format info strips
  setFn(size - 8, 8, 1);
  for (let i = 0; i < 9; i++) {
    if (!fn[8][i]) fn[8][i] = 1;
    if (!fn[i][8]) fn[i][8] = 1;
  }
  for (let i = 0; i < 8; i++) {
    fn[8][size - 1 - i] = 1;
    fn[size - 1 - i][8] = 1;
  }
  if (ver >= 7) {
    const vbits = bchVersion(ver);
    for (let i = 0; i < 18; i++) {
      const bit = (vbits >> i) & 1;
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      setFn(a, b, bit);
      setFn(b, a, bit);
    }
  }

  // Place data bits in upward/downward zigzag
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let d = 0; d < 2; d++) {
        const c = right - d;
        if (!fn[r][c]) {
          let dark = 0;
          if (bitIdx < totalBits) {
            dark = (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          mod[r][c] = dark;
        }
      }
    }
    upward = !upward;
  }

  const maskFn = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  const applyMaskAndFormat = (mIdx) => {
    const grid = mod.map((row) => new Int8Array(row));
    const pred = maskFn[mIdx];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!fn[r][c] && pred(r, c)) grid[r][c] ^= 1;
      }
    }
    const fmt = bchFormat((0b01 << 3) | mIdx); // Level L = 01
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >> i) & 1;
      if (i < 6) {
        grid[i][8] = bit;
        grid[8][size - 1 - i] = bit;
      } else if (i < 8) {
        grid[i + 1][8] = bit;
        grid[8][size - 1 - i] = bit;
      } else if (i === 8) {
        grid[8][7] = bit;
        grid[size - 7][8] = bit;
      } else {
        grid[8][14 - i] = bit;
        grid[size - 15 + i][8] = bit;
      }
    }
    return grid;
  };

  const penalty = (grid) => {
    let score = 0;
    for (let r = 0; r < size; r++) {
      let run = 1;
      for (let c = 1; c < size; c++) {
        if (grid[r][c] === grid[r][c - 1]) run++;
        else {
          if (run >= 5) score += run - 2;
          run = 1;
        }
      }
      if (run >= 5) score += run - 2;
    }
    for (let c = 0; c < size; c++) {
      let run = 1;
      for (let r = 1; r < size; r++) {
        if (grid[r][c] === grid[r - 1][c]) run++;
        else {
          if (run >= 5) score += run - 2;
          run = 1;
        }
      }
      if (run >= 5) score += run - 2;
    }
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const s = grid[r][c] + grid[r + 1][c] + grid[r][c + 1] + grid[r + 1][c + 1];
        if (s === 0 || s === 4) score += 3;
      }
    }
    return score;
  };

  let bestGrid = null;
  let bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    const g = applyMaskAndFormat(m);
    const s = penalty(g);
    if (s < bestScore) {
      bestScore = s;
      bestGrid = g;
    }
  }
  return bestGrid;
}

export function encodeQR(text) {
  const bytes = new TextEncoder().encode(text);
  const spec = VERSIONS.find((v) => bytes.length <= v[1] - 2);
  if (!spec) {
    throw new Error(`QR payload too long (${bytes.length} bytes)`);
  }
  const cw = encodeCodewords(bytes, spec);
  return buildMatrix(spec, cw);
}

export function renderQRToCanvas(canvas, text) {
  if (!canvas || !text) return;
  const grid = encodeQR(text);
  const n = grid.length;
  const quiet = 3;
  const cell = Math.max(3, Math.floor(canvas.width / (n + quiet * 2)));
  const total = (n + quiet * 2) * cell;
  canvas.width = total;
  canvas.height = total;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, total, total);
  ctx.fillStyle = "#0b1422";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (grid[r][c]) {
        ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
      }
    }
  }
}
