// Loads data/resources.dat and turns the original 16-bit artwork into three.js textures.

import * as THREE from 'three';
import { ResourceFile } from '../sim/resources.js';
import { Packs } from '../sim/packs.js';
import { GameData } from '../sim/data.js';

export async function loadGameData() {
  const url = new URL('../../data/resources.dat', import.meta.url);
  const r = await fetch(url);
  if (!r.ok) throw new Error(`could not load data/resources.dat (${r.status})`);
  const resources = new ResourceFile(await r.arrayBuffer());
  return { resources, data: new GameData(resources, new Packs(resources)) };
}

const to8 = (v) => (v << 3) | (v >> 2);

// RGB555 to RGBA. With mask, that colour is transparent, and takes its neighbours' average colour so
// that filtering doesn't draw a fringe.
export function toRGBA(data, width, height, mask) {
  const out = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const c = data[i];
    out[i * 4] = to8((c >> 10) & 31);
    out[i * 4 + 1] = to8((c >> 5) & 31);
    out[i * 4 + 2] = to8(c & 31);
    out[i * 4 + 3] = c === mask ? 0 : 255;
  }
  if (mask === undefined) return out;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    if (out[i + 3]) continue;
    let n = 0;
    const s = [0, 0, 0];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx;
      const Y = y + dy;
      if (X < 0 || Y < 0 || X >= width || Y >= height) continue;
      const j = (Y * width + X) * 4;
      if (!out[j + 3]) continue;
      n++;
      for (let k = 0; k < 3; k++) s[k] += out[j + k];
    }
    if (n) for (let k = 0; k < 3; k++) out[i + k] = s[k] / n;
  }
  return out;
}

export function makeTexture(rgba, width, height, { repeat = false, smooth = true, anisotropy = 8 } = {}) {
  const t = new THREE.DataTexture(rgba, width, height, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

const spriteTextures = new Map();

// A sprite as { texture, width, height }: width and height in metres at its drawn size.
export function spriteTexture(data, frame) {
  if (spriteTextures.has(frame)) return spriteTextures.get(frame);
  const s = data.sprites[frame - 128];
  let r = null;
  if (s && s.xSize) {
    const k = s.drawMode & 4 ? 0.5 : 1; // double-size sprites
    r = {
      texture: makeTexture(toRGBA(s.data, s.xSize, s.ySize, s.data[0]), s.xSize, s.ySize),
      width: (s.xSize * k) / 9,
      height: (s.ySize * k) / 9,
      translucent: !!(s.drawMode & 1),
    };
  }
  spriteTextures.set(frame, r);
  return r;
}
