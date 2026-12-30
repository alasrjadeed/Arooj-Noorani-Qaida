import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// Pure JS CRC32 for PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const crcVal = crc32(Buffer.concat([typeBuf, data]));
  crcBuf.writeUInt32BE(crcVal, 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter none
    rgba.copy(raw, rowStart + 1, y * stride, y * stride + stride);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function encodeICO(pngEntries) {
  // Each entry: { size, buffer }
  const count = pngEntries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // icon type
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;
  for (const e of pngEntries) {
    const d = Buffer.alloc(16);
    d[0] = e.size >= 256 ? 0 : e.size;
    d[1] = e.size >= 256 ? 0 : e.size;
    d[2] = 0;
    d[3] = 0;
    d.writeUInt16LE(1, 4); // planes
    d.writeUInt16LE(32, 6); // bpp
    d.writeUInt32LE(e.buffer.length, 8);
    d.writeUInt32LE(offset, 12);
    dirEntries.push(d);
    offset += e.buffer.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngEntries.map((e) => e.buffer)]);
}

function hexToRGB(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function sdRoundedBox(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdBox(px, py, hw, hh) {
  const qx = Math.abs(px) - hw;
  const qy = Math.abs(py) - hh;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
}

// Pointed Islamic sanctuary arch SDF (straight pillars below springY, pointed circular arch above)
function sdSanctuaryArch(x, y, halfW, baseY, springY, apexOffset) {
  const dx = Math.abs(x);
  const cx = (apexOffset * apexOffset - halfW * halfW) / (2 * halfW);
  const R = halfW + cx;

  if (y > baseY) {
    return dx <= halfW ? y - baseY : Math.hypot(dx - halfW, y - baseY);
  }
  if (y >= springY) {
    // Inside or beside the straight vertical pillars: closest boundary is side wall or bottom base
    const dSide = dx - halfW;
    const dBottom = y - baseY;
    return Math.max(dSide, dBottom);
  }
  // Upper pointed arch region
  const dArc = Math.hypot(dx + cx, y - springY) - R;
  // Also prevent distance from becoming negative across the bottom if somehow closer
  return dArc;
}

function blend(dst, src, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    dst[0] * (1 - a) + src[0] * a,
    dst[1] * (1 - a) + src[1] * a,
    dst[2] * (1 - a) + src[2] * a,
    Math.min(1, dst[3] + a * (1 - dst[3])),
  ];
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function sampleIcon(u, v, opts) {
  // u, v in [0, 512]
  const bg = hexToRGB(opts.bg);
  const archFill = hexToRGB(opts.archFill);
  const gold = hexToRGB(opts.gold);
  const emblem = hexToRGB(opts.emblem);

  const scale = opts.scale ?? 1;
  const cx = 256;
  const cy = 256;
  const x = (u - cx) / scale + cx;
  const y = (v - cy) / scale + cy;

  const aa = opts.aa ?? 1.4;
  let col = opts.transparentOutside ? [0, 0, 0, 0] : [bg[0], bg[1], bg[2], 1];

  // Outer rounded icon shape
  if (opts.rounded) {
    const dOuter = sdRoundedBox(u, v, 256, 256, 256, 256, opts.cornerRadius ?? 108);
    const aOuter = clamp01(0.5 - dOuter / aa);
    if (aOuter <= 0) return [0, 0, 0, 0];
    col = [bg[0], bg[1], bg[2], aOuter];
  } else {
    col = [bg[0], bg[1], bg[2], 1];
  }

  // Subtle gold frame inside non-maskable icons
  if (!opts.maskable && opts.showFrame !== false) {
    const dFrame = Math.abs(sdRoundedBox(u, v, 256, 256, 228, 228, 86)) - 3;
    const aFrame = clamp01(0.5 - dFrame / aa) * 0.42;
    if (aFrame > 0) col = blend(col, gold, aFrame);
  }

  // Sanctuary arch silhouette (shifted to x - 256)
  const ax = x - 256;
  const dArch = sdSanctuaryArch(ax, y, 130, 424, 266, 190);
  const aArch = clamp01(0.5 - dArch / aa);
  if (aArch > 0) col = blend(col, archFill, aArch);

  // Inner gold hairline arch border
  const dInnerArch = Math.abs(sdSanctuaryArch(ax, y, 108, 402, 266, 160)) - 2.6;
  const aInnerArch = clamp01(0.5 - dInnerArch / aa) * 0.85;
  if (aInnerArch > 0) col = blend(col, gold, aInnerArch);

  // Pedestal base line
  const dBase = sdBox(ax, y - 427, 148, 3.5);
  const aBase = clamp01(0.5 - dBase / aa);
  if (aBase > 0) col = blend(col, gold, aBase);

  // Crescent Moon (outer minus offset inner circle)
  const dMoonOuter = Math.hypot(x - 246, y - 284) - 78;
  const dMoonInner = Math.hypot(x - 282, y - 264) - 66;
  const dCrescent = Math.max(dMoonOuter, -dMoonInner);
  const aCrescent = clamp01(0.5 - dCrescent / aa);
  if (aCrescent > 0) col = blend(col, emblem, aCrescent);

  // Eight-point star (Rub el Hizb) nested inside crescent opening
  const sx = x - 298;
  const sy = y - 224;
  const sq1 = sdBox(sx, sy, 21, 21);
  const r45 = Math.SQRT1_2;
  const rx = sx * r45 - sy * r45;
  const ry = sx * r45 + sy * r45;
  const sq2 = sdBox(rx, ry, 21, 21);
  const dStar = Math.min(sq1, sq2);
  const aStar = clamp01(0.5 - dStar / aa);
  if (aStar > 0) col = blend(col, gold, aStar);

  // Inner pinpoint cutout in star
  const dDot = Math.hypot(sx, sy) - 6.8;
  const aDot = clamp01(0.5 - dDot / aa);
  if (aDot > 0) col = blend(col, emblem, aDot);

  return col;
}

function renderIcon(size, opts) {
  const rgba = Buffer.alloc(size * size * 4);
  const ss = size <= 64 ? 3 : 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = ((x + (sx + 0.5) / ss) / size) * 512;
          const v = ((y + (sy + 0.5) / ss) / size) * 512;
          const c = sampleIcon(u, v, { ...opts, aa: 512 / size });
          r += c[0] * c[3];
          g += c[1] * c[3];
          b += c[2] * c[3];
          a += c[3];
        }
      }
      const n = ss * ss;
      const outA = a / n;
      const idx = (y * size + x) * 4;
      if (outA > 0) {
        rgba[idx] = Math.round(r / a);
        rgba[idx + 1] = Math.round(g / a);
        rgba[idx + 2] = Math.round(b / a);
        rgba[idx + 3] = Math.round(outA * 255);
      }
    }
  }
  return encodePNG(size, size, rgba);
}

const outDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outDir, { recursive: true });

const parchmentTheme = {
  bg: '#F5EFE2',
  archFill: '#1C1A17',
  gold: '#C99D4A',
  emblem: '#F5EFE2',
};

const charcoalTheme = {
  bg: '#1C1A17',
  archFill: '#F5EFE2',
  gold: '#B68B3A',
  emblem: '#1C1A17',
};

// Favicons (rounded parchment with dark sanctuary arch)
const f16 = renderIcon(16, { ...parchmentTheme, rounded: true, cornerRadius: 108, transparentOutside: true, showFrame: false, scale: 1.08 });
const f32 = renderIcon(32, { ...parchmentTheme, rounded: true, cornerRadius: 108, transparentOutside: true, showFrame: false, scale: 1.05 });

fs.writeFileSync(path.join(outDir, 'favicon-16x16.png'), f16);
fs.writeFileSync(path.join(outDir, 'favicon-32x32.png'), f32);
fs.writeFileSync(path.join(outDir, 'favicon.ico'), encodeICO([{ size: 16, buffer: f16 }, { size: 32, buffer: f32 }]));

// Apple Touch Icon (180x180, solid parchment full bleed — required by iOS)
fs.writeFileSync(
  path.join(outDir, 'apple-touch-icon.png'),
  renderIcon(180, { ...parchmentTheme, rounded: false, showFrame: true, scale: 0.96 })
);

// Standard PWA icons (purpose: any)
fs.writeFileSync(
  path.join(outDir, 'pwa-192x192.png'),
  renderIcon(192, { ...parchmentTheme, rounded: true, cornerRadius: 100, transparentOutside: true, showFrame: true, scale: 1 })
);
fs.writeFileSync(
  path.join(outDir, 'pwa-512x512.png'),
  renderIcon(512, { ...parchmentTheme, rounded: true, cornerRadius: 108, transparentOutside: true, showFrame: true, scale: 1 })
);

// Maskable icon (512x512, full-bleed deep charcoal with generous safe zone padding ~15% on each side)
fs.writeFileSync(
  path.join(outDir, 'pwa-maskable-512x512.png'),
  renderIcon(512, { ...charcoalTheme, rounded: false, maskable: true, showFrame: false, scale: 0.72 })
);

// Android TV Icon (512x512 full-bleed deep charcoal with parchment sanctuary arch)
fs.writeFileSync(
  path.join(outDir, 'tv-icon-512x512.png'),
  renderIcon(512, { ...charcoalTheme, rounded: false, showFrame: true, scale: 0.94 })
);

console.log('Generated all Arooj Noorani Qaida PNG and ICO assets in public/.');
