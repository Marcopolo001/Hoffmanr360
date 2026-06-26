// Generates the PWA / iOS home-screen icons as real PNGs — no image libraries,
// just a tiny hand-rolled RGBA→PNG encoder (Node's zlib). On-theme construction
// mark: a white house/roof on a deep navy background.
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, 'public');

const NAVY = [15, 41, 66, 255]; // #0f2942
const WHITE = [255, 255, 255, 255];
const AMBER = [232, 168, 56, 255]; // accent

function render(size) {
  const px = Buffer.alloc(size * size * 4);
  const set = (x, y, c) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    px[i] = c[0];
    px[i + 1] = c[1];
    px[i + 2] = c[2];
    px[i + 3] = c[3];
  };
  // background
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) set(x, y, NAVY);

  const cx = size / 2;
  const bodyW = size * 0.46;
  const bodyTop = size * 0.45;
  const bodyBot = size * 0.74;
  const left = cx - bodyW / 2;
  const right = cx + bodyW / 2;

  // roof (triangle), apex above the body
  const apexY = size * 0.26;
  const roofLeft = cx - bodyW * 0.62;
  const roofRight = cx + bodyW * 0.62;
  for (let y = Math.floor(apexY); y < Math.floor(bodyTop); y++) {
    const t = (y - apexY) / (bodyTop - apexY);
    const xl = cx + (roofLeft - cx) * t;
    const xr = cx + (roofRight - cx) * t;
    for (let x = Math.floor(xl); x <= Math.ceil(xr); x++) set(x, y, WHITE);
  }
  // body (square)
  for (let y = Math.floor(bodyTop); y < Math.floor(bodyBot); y++)
    for (let x = Math.floor(left); x < Math.floor(right); x++) set(x, y, WHITE);
  // door (amber)
  const dW = bodyW * 0.26;
  const dL = cx - dW / 2;
  for (let y = Math.floor(size * 0.56); y < Math.floor(bodyBot); y++)
    for (let x = Math.floor(dL); x < Math.floor(dL + dW); x++) set(x, y, AMBER);

  return px;
}

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePNG(size, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type RGBA
  // rows prefixed with filter byte 0
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

fs.mkdirSync(OUT, { recursive: true });
for (const size of [192, 512]) {
  fs.writeFileSync(path.join(OUT, `icon-${size}.png`), encodePNG(size, render(size)));
  console.log(`✓ icon-${size}.png`);
}
// apple-touch-icon (iOS uses 180px; 192 works fine)
fs.copyFileSync(path.join(OUT, 'icon-192.png'), path.join(OUT, 'apple-touch-icon.png'));
console.log('✓ apple-touch-icon.png');
