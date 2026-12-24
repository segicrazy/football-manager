// Генерує PNG-іконки PWA без сторонніх бібліотек: `npm run icons`.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [11, 17, 32];
const GREEN = [16, 185, 129];
const WHITE = [248, 250, 252];

const polygon = (cx, cy, r, rot) =>
  Array.from({ length: 5 }, (_, i) => {
    const a = rot + (i * 2 * Math.PI) / 5;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });

const inside = (x, y, pts) => {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};

// М'яч на зеленому колі; координати в межах -1..1.
const patches = [
  polygon(0, 0, 0.17, -Math.PI / 2),
  ...polygon(0, 0, 0.47, -Math.PI / 2).map(([x, y]) => polygon(x, y, 0.12, Math.atan2(y, x) + Math.PI)),
];

function color(x, y, scale) {
  const d = Math.hypot(x, y) / scale;
  if (d > 0.78) return BG;
  if (d > 0.56) return GREEN;
  return patches.some((p) => inside(x / scale, y / scale, p)) ? BG : WHITE;
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc(body), body.length + 4);
  return out;
};

function png(size, scale) {
  const SS = 3; // згладжування
  const rows = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = color(((x + (sx + 0.5) / SS) / size) * 2 - 1, ((y + (sy + 0.5) / SS) / size) * 2 - 1, scale);
          for (let i = 0; i < 3; i++) sum[i] += c[i];
        }
      }
      const off = y * (size * 3 + 1) + 1 + x * 3;
      for (let i = 0; i < 3; i++) rows[off + i] = Math.round(sum[i] / (SS * SS));
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const dir = new URL('../public/icons/', import.meta.url);
mkdirSync(dir, { recursive: true });
for (const [name, size, scale] of [
  ['icon-192.png', 192, 1.15],
  ['icon-512.png', 512, 1.15],
  ['maskable-512.png', 512, 0.95],
  ['apple-touch-icon.png', 180, 1.05],
]) {
  writeFileSync(new URL(name, dir), png(size, scale));
  console.log('ok', name);
}
