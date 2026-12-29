// Particle bursts for dust and sparks (particlefx.c). Only their creation; view/effects.js draws them.

import { G, kFrameDuration } from './state.js';
import { RanFl } from './random.js';

const kMaxParticles = 64;
const kMaxPFX = 64;
export const kParticleDuration = 0.5;

// Each burst keeps 4*kMaxParticles slots; only the first kMaxParticles are refreshed per burst,
// and drawing may read stale slots beyond that, as in the original.
export const particleFX = Array.from({ length: kMaxPFX }, () => ({
  active: false,
  numParticles: 0,
  layer: 0,
  fxStartFrame: 0,
  color16: 0,
  pos: { x: 0, y: 0 },
  px: new Float32Array(kMaxParticles * 4),
  py: new Float32Array(kMaxParticles * 4),
}));

export function NewParticleFX(pos, velo, num, color, layer, spread) {
  let numFX = 0;
  while (numFX < kMaxPFX && particleFX[numFX].active) numFX++;
  if (numFX >= kMaxPFX) return;
  const fx = particleFX[numFX];
  num = Math.trunc(num);
  fx.numParticles = num;
  fx.active = true;
  fx.layer = layer;
  fx.fxStartFrame = G.frameCount;
  fx.pos = { x: pos.x, y: pos.y };
  fx.color16 = G.data.clut16[color & 0xff];
  num *= 4;
  if (num > kMaxParticles) num = kMaxParticles;
  for (let i = 0; i < num; i++) {
    fx.px[i] = velo.x + RanFl(-spread, spread);
    fx.py[i] = velo.y + RanFl(-spread, spread);
  }
}

// Ends bursts that have run their time. The 2D game did this while drawing.
export function ExpireParticleFX() {
  for (const fx of particleFX)
    if (fx.active && (G.frameCount - fx.fxStartFrame) * kFrameDuration >= kParticleDuration) fx.active = false;
}
