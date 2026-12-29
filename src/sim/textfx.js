// Text effects (textfx.c): the simulation adds them here and the HUD shows them.
// Strings use the font's own encoding: 'A'-'Z' letters, '['-'d' digits, 'e' '!', 'f' '.', 'g' ',', 'h' space.

import { G } from './state.js';

export const kEffectExplode = 1 << 0;
export const kEffectSinLines = 1 << 2;
export const kEffectMoveUp = 1 << 3;
export const kEffectMoveDown = 1 << 4;
export const kEffectMoveLeft = 1 << 5;
export const kEffectMoveRight = 1 << 6;
export const kEffectTiny = 1 << 7;
export const kEffectAbsPos = 1 << 8;

let textFX = [];
let nextId = 1;

export function NewTextEffect(x, y, effectFlags, text) {
  textFX.push({ id: nextId++, x: Math.trunc(x), y: Math.trunc(y), effectFlags, fxStartFrame: G.frameCount, text });
}

export function ClearTextFX() {
  textFX = [];
}

// Returns the effects added since the last call.
export function takeTextFX() {
  const t = textFX;
  textFX = [];
  return t;
}

export function MakeFXStringFromNumStr(numStr) {
  let s = '';
  for (const ch of String(numStr)) s += String.fromCharCode(ch.charCodeAt(0) + 0x2b);
  return s;
}

// The font's encoding as normal text.
export function fxToText(fx) {
  return [...fx].map((ch) => {
    if (ch >= '[' && ch <= 'd') return String.fromCharCode(ch.charCodeAt(0) - 0x2b);
    return { e: '!', f: '.', g: ',', h: ' ' }[ch] ?? ch;
  }).join('');
}
