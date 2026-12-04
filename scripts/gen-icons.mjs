// 產生 PWA 圖示（暫代素材）：用 16×16 像素圖放大輸出 PNG 與 SVG。
// 執行：node scripts/gen-icons.mjs
// 只用 Node 內建模組，不需要額外套件。
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

// . 背景  C 機身（青）  A 引擎火焰（橘）  N 機翼邊（粉）
const PIXELS = [
  '................',
  '.......CC.......',
  '.......CC.......',
  '......CCCC......',
  '......CCCC......',
  '.....CCCCCC.....',
  '....NCCCCCCN....',
  '...NNCCCCCCNN...',
  '..NNNCCCCCCNNN..',
  '.NNN.CCCCCC.NNN.',
  '.NN...CCCC...NN.',
  '......CCCC......',
  '.....NCCCCN.....',
  '....NN.AA.NN....',
  '.......AA.......',
  '................',
];
const PALETTE = {
  '.': [0x0b, 0x0d, 0x1a],
  C: [0x3c, 0xe0, 0xff],
  A: [0xff, 0xb0, 0x00],
  N: [0xff, 0x3c, 0x8e],
};
const GRID = PIXELS.length;

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(size) {
  // 圖案佔 75%，四周留邊（讓 maskable 圖示被裁切時也完整）
  const cell = Math.floor((size * 0.75) / GRID);
  const offset = Math.floor((size - cell * GRID) / 2);
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    const row = y * (size * 3 + 1);
    raw[row] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const gx = Math.floor((x - offset) / cell);
      const gy = Math.floor((y - offset) / cell);
      const ch = PIXELS[gy]?.[gx] ?? '.';
      const [r, g, b] = PALETTE[ch];
      const i = row + 1 + x * 3;
      raw[i] = r;
      raw[i + 1] = g;
      raw[i + 2] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function svg() {
  const hex = ([r, g, b]) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  let rects = '';
  PIXELS.forEach((line, y) =>
    [...line].forEach((ch, x) => {
      if (ch !== '.') rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${hex(PALETTE[ch])}"/>`;
    }),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GRID} ${GRID}" shape-rendering="crispEdges"><rect width="${GRID}" height="${GRID}" fill="${hex(PALETTE['.'])}"/>${rects}</svg>\n`;
}

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'icon-192.png'), png(192));
writeFileSync(join(OUT, 'icon-512.png'), png(512));
writeFileSync(join(OUT, 'icon.svg'), svg());
console.log('圖示已輸出到 public/');
