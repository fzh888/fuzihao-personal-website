import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const input = process.argv[2];
const output = process.argv[3];
if (!input || !output) {
  throw new Error('Usage: node scripts/generate-banana-logo-icon.mjs <input> <output>');
}

const CANVAS = 512;
const LOGO_SIZE = 440;
const LOGO_OFFSET_X = (CANVAS - LOGO_SIZE) / 2;
const LOGO_OFFSET_Y = (CANVAS - LOGO_SIZE) / 2 - 20;

const { data: gray } = await sharp(input)
  .extract({ left: 0, top: 0, width: 1024, height: 900 })
  .resize(LOGO_SIZE, LOGO_SIZE, {
    fit: 'contain',
    background: '#000000',
  })
  .flatten({ background: '#000000' })
  .grayscale()
  .blur(0.3)
  .raw()
  .toBuffer({ resolveWithObject: true });

const logoPixels = Buffer.alloc(LOGO_SIZE * LOGO_SIZE * 4);
const glowPixels = Buffer.alloc(LOGO_SIZE * LOGO_SIZE * 4);

for (let y = 0; y < LOGO_SIZE; y += 1) {
  for (let x = 0; x < LOGO_SIZE; x += 1) {
    const i = y * LOGO_SIZE + x;
    const o = i * 4;
    const alpha =
      y < 75 ? 0 : Math.max(0, Math.min(1, (gray[i] - 38) / 90));
    const t = (x / (LOGO_SIZE - 1)) * 0.42 + (y / (LOGO_SIZE - 1)) * 0.58;

    const r = Math.round(0 * (1 - t) + 0 * t);
    const g = Math.round(255 * (1 - t) + 212 * t);
    const b = Math.round(136 * (1 - t) + 255 * t);

    logoPixels[o] = r;
    logoPixels[o + 1] = g;
    logoPixels[o + 2] = b;
    logoPixels[o + 3] = Math.round(alpha * 255);

    glowPixels[o] = r;
    glowPixels[o + 1] = g;
    glowPixels[o + 2] = b;
    glowPixels[o + 3] = Math.round(alpha * 72);
  }
}

const basePixels = Buffer.alloc(CANVAS * CANVAS * 4);
const center = (CANVAS - 1) / 2;
for (let y = 0; y < CANVAS; y += 1) {
  for (let x = 0; x < CANVAS; x += 1) {
    const o = (y * CANVAS + x) * 4;
    const distance = Math.hypot(x - center, y - center);
    if (distance > 244) continue;

    const vignette = Math.max(0, Math.min(1, 1 - distance / 520));
    basePixels[o] = 6;
    basePixels[o + 1] = 8 + Math.round(vignette * 7);
    basePixels[o + 2] = 15 + Math.round(vignette * 12);
    basePixels[o + 3] = 255;

    if (distance > 238 && distance <= 244) {
      basePixels[o] = 0;
      basePixels[o + 1] = 212;
      basePixels[o + 2] = 255;
      basePixels[o + 3] = 92;
    }
  }
}

const logoBuffer = await sharp(logoPixels, {
  raw: { width: LOGO_SIZE, height: LOGO_SIZE, channels: 4 },
})
  .png()
  .toBuffer();
const glowBuffer = await sharp(glowPixels, {
  raw: { width: LOGO_SIZE, height: LOGO_SIZE, channels: 4 },
})
  .blur(9)
  .png()
  .toBuffer();

const { data: composed, info } = await sharp(basePixels, {
  raw: { width: CANVAS, height: CANVAS, channels: 4 },
})
  .composite([
    { input: glowBuffer, left: LOGO_OFFSET_X, top: LOGO_OFFSET_Y },
    { input: logoBuffer, left: LOGO_OFFSET_X, top: LOGO_OFFSET_Y },
  ])
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

for (let y = 0; y < CANVAS; y += 1) {
  for (let x = 0; x < CANVAS; x += 1) {
    const distance = Math.hypot(x - center, y - center);
    if (distance > 245) {
      composed[(y * CANVAS + x) * 4 + 3] = 0;
    }
  }
}

await mkdir(path.dirname(output), { recursive: true });
await sharp(composed, {
  raw: { width: info.width, height: info.height, channels: info.channels },
})
  .png({ compressionLevel: 9 })
  .toFile(output);

console.log(output);
