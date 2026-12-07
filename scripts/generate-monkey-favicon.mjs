import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const input = process.argv[2];
const output = process.argv[3];
if (!input || !output) {
  throw new Error('Usage: node scripts/generate-monkey-favicon.mjs <input> <output>');
}

const SIZE = 512;
const CROP = { left: 238, top: 18, width: 480, height: 480 };

const { data: gray, info } = await sharp(input)
  .extract(CROP)
  .resize(SIZE, SIZE, { fit: 'cover', position: 'centre' })
  .flatten({ background: '#ffffff' })
  .grayscale()
  .blur(0.55)
  .raw()
  .toBuffer({ resolveWithObject: true });

if (info.width !== SIZE || info.height !== SIZE) {
  throw new Error(`Unexpected image size ${info.width}x${info.height}`);
}

const edgeMask = new Uint8Array(SIZE * SIZE);
for (let y = 1; y < SIZE - 1; y += 1) {
  for (let x = 1; x < SIZE - 1; x += 1) {
    const i = y * SIZE + x;
    const gx =
      -gray[i - SIZE - 1] -
      2 * gray[i - 1] -
      gray[i + SIZE - 1] +
      gray[i - SIZE + 1] +
      2 * gray[i + 1] +
      gray[i + SIZE + 1];
    const gy =
      -gray[i - SIZE - 1] -
      2 * gray[i - SIZE] -
      gray[i - SIZE + 1] +
      gray[i + SIZE - 1] +
      2 * gray[i + SIZE] +
      gray[i + SIZE + 1];
    const magnitude = Math.hypot(gx, gy);
    edgeMask[i] = magnitude > 122 ? 1 : 0;
  }
}

const radius = 2;
const lineMask = new Uint8Array(SIZE * SIZE);
for (let y = radius; y < SIZE - radius; y += 1) {
  for (let x = radius; x < SIZE - radius; x += 1) {
    if (!edgeMask[y * SIZE + x]) continue;
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (dx * dx + dy * dy <= radius * radius) {
          lineMask[(y + dy) * SIZE + (x + dx)] = 1;
        }
      }
    }
  }
}

const pixels = Buffer.alloc(SIZE * SIZE * 4);
const center = (SIZE - 1) / 2;
const outerRadius = 242;
const borderInner = 235;

for (let y = 0; y < SIZE; y += 1) {
  for (let x = 0; x < SIZE; x += 1) {
    const i = y * SIZE + x;
    const o = i * 4;
    const distance = Math.hypot(x - center, y - center);

    if (distance > outerRadius) {
      pixels[o + 3] = 0;
      continue;
    }

    pixels[o] = 6;
    pixels[o + 1] = 8;
    pixels[o + 2] = 15;
    pixels[o + 3] = 255;

    if (distance > borderInner) {
      pixels[o] = 0;
      pixels[o + 1] = 212;
      pixels[o + 2] = 255;
      pixels[o + 3] = 72;
    }

    if (lineMask[i]) {
      const t = y / (SIZE - 1);
      pixels[o] = Math.round(0 * (1 - t) + 0 * t);
      pixels[o + 1] = Math.round(255 * (1 - t) + 212 * t);
      pixels[o + 2] = Math.round(136 * (1 - t) + 255 * t);
      pixels[o + 3] = 255;
    }
  }
}

await mkdir(path.dirname(output), { recursive: true });
await sharp(pixels, {
  raw: { width: SIZE, height: SIZE, channels: 4 },
})
  .png({ compressionLevel: 9 })
  .toFile(output);

console.log(output);
