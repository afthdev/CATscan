import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '..', 'public');

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const v0x = cx - ax;
  const v0y = cy - ay;
  const v1x = bx - ax;
  const v1y = by - ay;
  const v2x = px - ax;
  const v2y = py - ay;

  const dot00 = v0x * v0x + v0y * v0y;
  const dot01 = v0x * v1x + v0y * v1y;
  const dot02 = v0x * v2x + v0y * v2y;
  const dot11 = v1x * v1x + v1y * v1y;
  const dot12 = v1x * v2x + v1y * v2y;

  const invDenom = 1 / (dot00 * dot11 - dot01 * dot01);
  const u = (dot11 * dot02 - dot01 * dot12) * invDenom;
  const v = (dot00 * dot12 - dot01 * dot02) * invDenom;
  return u >= 0 && v >= 0 && u + v <= 1;
}

function generateCatIconPng(size) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);

  for (let y = 0; y < size; y++) {
    const rowOffset = y * stride;
    raw[rowOffset] = 0; // filter type 0
    const ny = y / size;

    for (let x = 0; x < size; x++) {
      const nx = x / size;
      // Warm peach-cream background
      let r = 253;
      let g = 232;
      let b = 225;

      // Soft inner cream circle
      const dxC = nx - 0.5;
      const dyC = ny - 0.53;
      if (dxC * dxC + dyC * dyC < 0.36 * 0.36) {
        r = 255;
        g = 251;
        b = 247;
      }

      // Cute espresso cat head ellipse + ears
      const headDx = (nx - 0.5) / 0.25;
      const headDy = (ny - 0.58) / 0.21;
      const inHead = headDx * headDx + headDy * headDy <= 1.0;
      const inLeftEar = pointInTriangle(nx, ny, 0.29, 0.51, 0.33, 0.28, 0.46, 0.41);
      const inRightEar = pointInTriangle(nx, ny, 0.71, 0.51, 0.67, 0.28, 0.54, 0.41);

      if (inHead || inLeftEar || inRightEar) {
        r = 44;
        g = 34;
        b = 30;
      }

      // Inner pink ears
      if (
        pointInTriangle(nx, ny, 0.33, 0.46, 0.35, 0.33, 0.43, 0.41) ||
        pointInTriangle(nx, ny, 0.67, 0.46, 0.65, 0.33, 0.57, 0.41)
      ) {
        r = 244;
        g = 163;
        b = 142;
      }

      // Cute bright eyes
      const eyeL = (nx - 0.41) ** 2 + (ny - 0.56) ** 2 <= 0.028 ** 2;
      const eyeR = (nx - 0.59) ** 2 + (ny - 0.56) ** 2 <= 0.028 ** 2;
      if (eyeL || eyeR) {
        r = 255;
        g = 251;
        b = 247;
      }

      // Tiny terracotta nose
      const noseDx = (nx - 0.5) / 0.036;
      const noseDy = (ny - 0.62) / 0.025;
      if (noseDx * noseDx + noseDy * noseDy <= 1.0) {
        r = 232;
        g = 122;
        b = 93;
      }

      const px = rowOffset + 1 + x * 4;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = 255;
    }
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 8-bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

fs.mkdirSync(publicDir, { recursive: true });
fs.writeFileSync(path.join(publicDir, 'icon-192.png'), generateCatIconPng(192));
fs.writeFileSync(path.join(publicDir, 'icon-512.png'), generateCatIconPng(512));
