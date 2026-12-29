// Sprite damage (sprites.c). Copied from the 2D game without its rasterizer. The dents themselves
// aren't drawn in 3D yet (the view uses each object's damageFlags), but making them draws random numbers that the
// rest of the simulation depends on, so they're still made exactly as before.

import { G } from './state.js';
import { RanFl } from './random.js';

const kNumSprites = 300;
const kNumSpecialSprites = 100;
const kDrawModeDoubleSize = 1 << 2;
const kLightValues = 16;

// C float->int conversion as on PowerPC (saturating, NaN -> INT_MIN).
export function toInt(v) {
  if (v !== v) return -2147483648;
  if (v >= 2147483647) return 2147483647;
  if (v <= -2147483648) return -2147483648;
  return v | 0;
}

function ShadeRGB16(shade, a) {
  return (
    (((a & 0x001e) * shade) / kLightValues | 0) +
    ((((a & 0x03c0) * shade) / kLightValues) & 0x03c0) +
    ((((a & 0x7800) * shade) / kLightValues) & 0x7800)
  );
}

function getUniqueSpriteNum() {
  for (let i = kNumSprites; i < kNumSprites + kNumSpecialSprites; i++) if (!G.data.sprites[i]) return i;
  return 0;
}

// Returns [sprite, id] for a private, modifiable copy of sprite id.
function uniqueSprite(id) {
  const sprites = G.data.sprites;
  if (id - 128 < kNumSprites) {
    const src = sprites[id - 128];
    if (!src) return null;
    const newID = getUniqueSpriteNum();
    if (!newID) return null;
    sprites[newID] = { ...src, data: src.data.slice() };
    return [sprites[newID], newID + 128];
  }
  const s = sprites[id - 128];
  return s ? [s, id] : null;
}

function shadePixel(data, idx, srcIdx, mask, shade) {
  const pv = data[srcIdx];
  if (pv !== mask && pv !== undefined && idx >= 0 && idx < data.length) data[idx] = ShadeRGB16(shade, pv);
}

function setPixel(data, idx, value) {
  if (idx >= 0 && idx < data.length) data[idx] = value;
}

// Generic crunch along one axis. step is the pixel stride along the crunched axis,
// lineStep the stride between successive lines.
function distort(sprite, start, lines, length, step, lineStep, dir, damage) {
  const data = sprite.data;
  const mask = data[0];
  let lineStart = start;
  if (damage > 2) damage = 2;
  for (let line = 0; line < lines; line++) {
    const c = line / lines;
    const crunch = (-c * c + c) * (1 + RanFl(-0.5, 0.5)) * length * damage;
    if (crunch) {
      const crunchFactor = length / (length - crunch);
      const invCrunchFac = 1 / crunchFactor;
      const maxShade = (kLightValues - 1) * (1 - invCrunchFac);
      const crunchLength = length - crunch;
      const icrunch = Math.trunc(crunch);
      if (!dir) {
        for (let i = length; i > icrunch; i--) {
          const shade = toInt(kLightValues - 1 - maxShade * ((length - i) / crunchLength));
          shadePixel(data, lineStart + i * step, lineStart + toInt(length - (length - i) * crunchFactor) * step, mask, shade);
        }
        for (let i = 0; i <= icrunch; i++) setPixel(data, lineStart + i * step, mask);
      } else {
        for (let i = 0; i < length - icrunch; i++) {
          const shade = toInt(kLightValues - 1 - maxShade * (i / crunchLength));
          shadePixel(data, lineStart + i * step, lineStart + toInt(i * crunchFactor) * step, mask, shade);
        }
        for (let i = length; i >= length - icrunch; i--) setPixel(data, lineStart + i * step, mask);
      }
    }
    lineStart += lineStep;
  }
}

function clipDistortRect(sprite, startA, endA, startB, endB, sizeA, sizeB) {
  if (sprite.drawMode & kDrawModeDoubleSize) {
    startA *= 2;
    endA *= 2;
    startB *= 2;
    endB *= 2;
  }
  endA -= startA;
  endB -= startB;
  startB += (sizeB / 2) | 0;
  startA += (sizeA / 2) | 0;
  if (startB < 0) {
    endB += startB;
    startB = 0;
  }
  if (startA < 0) {
    endA += startA;
    startA = 0;
  }
  if (startB + endB >= sizeB) endB -= startB + endB + 1 - sizeB;
  if (startA + endA >= sizeA) endA -= startA + endA + 1 - sizeA;
  return [startA, endA, startB, endB];
}

// Crunches pixels horizontally (x) over a range of rows (y).
export function XDistortSprite(id, startY, endY, startX, endX, dir, damage) {
  const u = uniqueSprite(id);
  if (!u) return id;
  const [sprite, newId] = u;
  const [sy, ey, sx, ex] = clipDistortRect(sprite, Math.trunc(startY), Math.trunc(endY), Math.trunc(startX), Math.trunc(endX), sprite.ySize, sprite.xSize);
  distort(sprite, sprite.xSize * sy + sx, ey, ex, 1, sprite.xSize, dir, damage);
  return newId;
}

// Crunches pixels vertically (y) over a range of columns (x).
export function YDistortSprite(id, startX, endX, startY, endY, dir, damage) {
  const u = uniqueSprite(id);
  if (!u) return id;
  const [sprite, newId] = u;
  const [sx, ex, sy, ey] = clipDistortRect(sprite, Math.trunc(startX), Math.trunc(endX), Math.trunc(startY), Math.trunc(endY), sprite.xSize, sprite.ySize);
  distort(sprite, sprite.xSize * sy + sx, ex, ey, sprite.xSize, 1, dir, damage);
  return newId;
}

export function SpriteUnused(id) {
  if (id - 128 >= kNumSprites && G.data.sprites[id - 128]) G.data.sprites[id - 128] = null;
}
