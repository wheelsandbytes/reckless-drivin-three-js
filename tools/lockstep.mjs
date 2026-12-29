// Runs a game in Node with a fixed random seed, clock and scripted keys, and returns a hash of the
// whole simulation state at intervals. Used on the 2D game (tools/record-reference.mjs) and on this
// one (test/reference.test.js), which must agree.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const kTicks = 4200;
const kEvery = 100;

// Tick -> what the player does. Different on odd and even levels, so there's more variety.
const scripts = [
  { 2: 'lives', 5: '+ArrowUp', 200: '+ArrowLeft', 212: '-ArrowLeft', 300: '+Space', 330: '-Space', 420: '+ArrowRight', 440: '-ArrowRight', 600: '+ShiftLeft', 900: '-ShiftLeft', 1000: 'weapons', 1010: '+KeyZ', 1020: '-KeyZ', 1050: '+KeyX', 1060: '-KeyX', 1200: '-ArrowUp', 1210: '+ArrowDown', 1500: '-ArrowDown', 1510: '+ArrowUp', 1700: 'addons', 2000: 'finish' },
  { 2: 'lives', 5: '+ArrowUp', 6: '+ShiftLeft', 150: '+ArrowRight', 190: '-ArrowRight', 260: '+ArrowLeft', 330: '-ArrowLeft', 500: 'weapons', 510: '+KeyX', 520: '-KeyX', 560: '+KeyX', 570: '-KeyX', 700: 'addons', 1100: '+KeyZ', 1110: '-KeyZ', 1300: '+ArrowRight', 1500: '-ArrowRight', 1800: 'finish' },
];

const listeners = {};

// Just enough of a browser for either game. advance() is called by every animation frame.
export function fakeBrowser(advance = () => {}) {
  let seed = 12345;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const store = new Map();
  const canvas = () => {
    const c = { width: 640, height: 480, style: {}, after() {}, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 480 }) };
    const image = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
    // Every other drawing call does nothing.
    c.getContext = () => new Proxy({ createImageData: image }, { get: (t, k) => t[k] ?? (() => ({ width: 0 })), set: () => true });
    return c;
  };
  Object.assign(globalThis, {
    window: globalThis,
    ImageData: class {},
    addEventListener: (type, fn) => (listeners[type] ??= []).push(fn),
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
    document: { querySelector: () => null, querySelectorAll: () => [], activeElement: null, documentElement: { style: { setProperty() {} } }, createElement: canvas },
    requestAnimationFrame: (cb) => setImmediate(() => { advance(); cb(performance.now()); }),
  });
  Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
  return canvas();
}

const key = (type, code) => listeners[type].forEach((fn) => fn({ type, code, key: code, preventDefault() {} }));

export function act(G, level) {
  const a = scripts[level % 2][G.frameCount];
  if (!a) return;
  if (a[0] === '+') key('keydown', a.slice(1));
  else if (a[0] === '-') key('keyup', a.slice(1));
  else if (a === 'lives') G.playerLives = 50;
  else if (a === 'weapons') G.numMines = G.numMissiles = 5;
  else if (a === 'addons') G.playerAddOns |= (1 << 5) | (1 << 6);
  else if (a === 'finish') G.playerObj.pos.y = G.levelData.levelEnd - 100;
}

export function recorder() {
  const hash = createHash('sha256');
  const marks = [];
  return {
    marks,
    tick(G) {
      for (let o = G.firstObj.next; o !== G.firstObj; o = o.next)
        hash.update(`${o.type.id},${o.pos.x},${o.pos.y},${o.dir},${o.jumpHeight},${o.frame},${o.damage};`);
      hash.update(`|${G.playerScore},${G.playerLives},${G.gameTime},${G.levelID},${G.playerAddOns},${G.trackCount}`);
      if (G.frameCount % kEvery === 0)
        marks.push({ tick: G.frameCount, hash: hash.copy().digest('hex').slice(0, 16), level: G.levelID + 1, score: G.playerScore, lives: G.playerLives });
    },
  };
}

export function readResources(dir) {
  const b = readFileSync(`${dir}/data/resources.dat`);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
}
