// Cars, pickups and vans, modelled from the original top-down sprites. Sizes follow the collision
// boxes, which are wider than real cars: about 3 m wide and 5.5 m long.

import { Kit } from './kit.js';

export const kGlass = 0x16204a; // the sprites' dark blue windows
const kBlack = 0x18191c;
const kTrim = 0x2b2d31;
const kChrome = 0xd4d8de;
const kLamp = 0xfff3b0;
const kAmber = 0xff9a1f;

const shade = (hex, k) => {
  const f = (s) => Math.min(255, Math.round(((hex >> s) & 255) * k));
  return (f(16) << 16) | (f(8) << 8) | f(0);
};

// One cross-section of the lower body: half width w, from y0 up to the deck at y.
const ring = (z, w, y, y0 = 0.34, crown = 0.86) => {
  const right = [[w * 0.92, y0], [w, y0 + (y - y0) * 0.38], [w * 0.985, y - 0.13], [w * crown, y]];
  return [...right, ...right.map(([x, h]) => [-x, h]).reverse()].map(([x, h]) => [x, h, z]);
};

// A four-cornered face (as in Kit.panel) with openings from v0 to v1, at each [from, to] of holes.
function frame(k, corners, holes, v0, v1, color) {
  const strip = (u0, u1, a, b) => u1 > u0 && k.panel('paint', corners, [u0, u1, a, b], color, 0);
  if (!holes.length) return strip(0, 1, 0, 1);
  strip(0, 1, 0, v0);
  strip(0, 1, v1, 1);
  let u = 0;
  for (const [from, to] of [...holes].sort((a, b) => a[0] - b[0])) {
    strip(u, from, v0, v1);
    u = to;
  }
  strip(u, 1, v0, v1);
}

// The cabin: base and roof rectangles joined by painted pillars, with glass set into each side.
//   zf, zr: base front and rear; tf, tr: roof front and rear; y0, y1: heights; w0, w1: half widths
//   side: window divisions along the side, as [from, to] pairs in 0..1
export function cabin(k, { zf, zr, tf, tr, y0, y1, w0, w1, color, roof = color, side = [[0.05, 0.47], [0.53, 0.95]], rear = true, glass = kGlass, front = true }) {
  const b = [[w0, y0, zf], [w0, y0, zr], [-w0, y0, zr], [-w0, y0, zf]];
  const ym = y1 - 0.07;
  const t = [[w1, ym, tf], [w1, ym, tr], [-w1, ym, tr], [-w1, ym, tf]];
  const c = [[w1 * 0.9, y1, tf + 0.12], [w1 * 0.9, y1, tr - 0.12], [-w1 * 0.9, y1, tr - 0.12], [-w1 * 0.9, y1, tf + 0.12]];
  k.loft('paint', [t, c], roof);
  k.midZ = (zf + zr) / 2;
  // Each side is a frame around its windows, so that wrecks can be looked into.
  const wall = (corners, windows, v0, v1) => {
    // The openings are a little smaller than the glass, or there'd be a gap around it.
    frame(k, corners, windows.map(([a, b]) => [a + 0.015, b - 0.015]), v0 + 0.02, v1 - 0.02, color);
    for (const [u0, u1] of windows) k.panel('window', corners, [u0, u1, v0, v1], glass);
  };
  wall([b[3], b[0], t[0], t[3]], front ? [[0.06, 0.94]] : [], 0.08, 0.95);
  wall([b[2], b[1], t[1], t[2]], rear ? [[0.08, 0.92]] : [], 0.12, 0.92);
  for (const [i, j] of [[0, 1], [3, 2]]) wall([b[i], b[j], t[j], t[i]], side, 0.1, 0.92);
  k.midZ = 0;
  k.shell = { zf, zr, tf, tr, y0, y1, w0, w1 };
}

const pair = (fn) => [-1, 1].forEach(fn);

function wheels(k, W, zs, r, style, color) {
  for (const z of zs) {
    pair((s) => {
      k.cyl('matte', [s * (W - 0.02), r + 0.03, z], r + 0.1, 0.07, 'x', kBlack, { seg: 16 });
      // Wheel arch lip
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.08 + (0.84 * (i + 0.5)) / 7);
        k.box('paint', [s * (W + 0.015), r + 0.03 + Math.sin(a) * (r + 0.13), z + Math.cos(a) * (r + 0.13)], [0.1, 0.06, (r + 0.13) * 0.42], shade(color, 0.86), { rx: Math.PI / 2 - a });
      }
    });
  }
  k.axles(W - 0.09, zs, r, { w: 0.34, style });
}

function lamps(k, W, L, { y = 0.74, yr = 0.8, inset = 0.72, w = 0.42, h = 0.17, round = false, rearW = 0.46, rearH = 0.16, rz = 0, fz = 0 } = {}) {
  pair((s) => {
    if (round) {
      k.cyl('paint', [s * W * inset, y, -L - 0.01 + fz], 0.2, 0.1, 'z', kChrome, { seg: 12 });
      k.cyl('glow', [s * W * inset, y, -L - 0.06 + fz], 0.16, 0.03, 'z', kLamp, { seg: 12 });
    } else {
      k.box('paint', [s * W * inset, y, -L + 0.02 + fz], [w + 0.07, h + 0.07, 0.08], kTrim);
      k.box('glow', [s * W * inset, y, -L - 0.02 + fz], [w, h, 0.05], kLamp);
    }
    k.box('glow', [s * W * 0.93, y - 0.02, -L + 0.1 + fz], [0.1, 0.12, 0.16], kAmber);
    k.box('brake', [s * W * 0.7, yr, L - 0.01 + rz], [rearW, rearH, 0.07], 0xff0000);
    k.box('glow', [s * W * (0.7 - rearW / W / 2 - 0.05), yr, L - 0.01 + rz], [0.09, rearH * 0.9, 0.06], 0xfff0e0);
  });
}

function bumpers(k, W, L, color, { y = 0.45, chrome = false, plate = true } = {}) {
  const part = chrome ? 'paint' : 'matte';
  const c = chrome ? kChrome : color;
  for (const e of [-1, 1]) {
    k.bevelBox(part, [0, y, e * (L + 0.01)], [W * 1.9, 0.22, 0.2], 0.05, c);
    pair((s) => k.box(part, [s * W * 0.96, y, e * (L - 0.2)], [0.13, 0.2, 0.36], c));
    if (plate) k.box('matte', [0, y + 0.02, e * (L + 0.125)], [0.56, 0.15, 0.02], e < 0 ? 0xf4f4ee : 0xf6d94a);
  }
}

function grille(k, L, { w = 1, y = 0.72, h = 0.2, bars = 3, chrome = true, z = 0 } = {}) {
  k.box('matte', [0, y, -L - 0.005 + z], [w, h, 0.05], 0x0d0e10);
  for (let i = 0; i < bars; i++) k.box('paint', [0, y - h / 2 + (h * (i + 0.5)) / bars, -L - 0.035 + z], [w * 0.97, 0.022, 0.02], chrome ? kChrome : 0x4a4d52);
}

// Door seams, handles, mirrors and sills. doors: z positions of the seams.
function sides(k, W, { doors, y0 = 0.42, y1 = 0.92, handles = [], mirrorZ, mirrorY = 1.08, color, mirrorX = W * 0.98, sill = true, moulding }) {
  if (doors.length > 1) k.doors = { z0: doors[0], z1: doors[1], y0, y1, w: W };
  pair((s) => {
    for (const z of doors) k.box('matte', [s * (W - 0.005), (y0 + y1) / 2, z], [0.03, y1 - y0, 0.022], 0x101114);
    for (const z of handles) k.box('paint', [s * (W + 0.01), y1 - 0.1, z], [0.05, 0.045, 0.2], kChrome);
    if (mirrorZ !== undefined) {
      k.box('paint', [s * (mirrorX + 0.12), mirrorY, mirrorZ], [0.24, 0.17, 0.12], color);
      k.box('glass', [s * (mirrorX + 0.12), mirrorY, mirrorZ + 0.065], [0.19, 0.12, 0.01], 0x9fb4c8);
    }
    if (sill) k.box('matte', [s * W * 0.95, 0.33, 0], [0.12, 0.1, Math.abs(doors.at(-1) - doors[0]) + 0.5], kTrim);
    if (moulding) k.box('paint', [s * (W + 0.005), 0.66, (doors[0] + doors.at(-1)) / 2], [0.035, 0.05, Math.abs(doors.at(-1) - doors[0]) + 0.6], moulding);
  });
}

const hoodLines = (k, x0, x1, z0, z1, y0, y1, color) => pair((s) => {
  const len = Math.hypot(z1 - z0, x1 - x0, y1 - y0);
  k.box('paint', [s * (x0 + x1) / 2, (y0 + y1) / 2 + 0.012, (z0 + z1) / 2], [0.05, 0.03, len], shade(color, 0.82), { ry: -s * Math.atan2(x1 - x0, z1 - z0), rx: -Math.atan2(y1 - y0, z1 - z0) });
});

const wipers = (k, z, y, w) => pair((s) => k.box('matte', [s * w * 0.3 - 0.1, y, z], [w * 0.55, 0.02, 0.025], 0x0d0d0f, { rz: 0.06 }));
const exhaust = (k, x, L) => k.cyl('paint', [x, 0.3, L + 0.05], 0.055, 0.2, 'z', 0x9a9da3, { seg: 8 });
const underbody = (k, W, L) => k.box('matte', [0, 0.36, 0], [W * 1.7, 0.14, L * 1.86], 0x0e0f11);

function seat(k, x, y, z, color, w = 0.62) {
  k.bevelBox('matte', [x, y, z], [w, 0.2, 0.6], 0.05, color);
  k.box('matte', [x, y + 0.32, z + 0.32], [w, 0.62, 0.16], color, { rx: 0.2 });
  k.box('matte', [x, y + 0.7, z + 0.4], [w * 0.5, 0.18, 0.12], color, { rx: 0.2 });
}

const steeringWheel = (k, x, y, z) => {
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    k.box('matte', [x + Math.cos(a) * 0.19, y + Math.sin(a) * 0.18, z - Math.sin(a) * 0.08], [0.05, 0.13, 0.05], 0x111214, { rz: a });
  }
};

// ---------------------------------------------------------------------------------------------

export function sedan(c, { W = 1.5, L = 2.75, compact = false } = {}) {
  const k = new Kit();
  const y = compact ? 1.04 : 1.08;
  underbody(k, W, L);
  k.loft('paint', [ring(-L, W * 0.88, 0.8), ring(-L + 0.22, W * 0.97, 0.92), ring(-1.05, W, y), ring(1.35, W, y + 0.02), ring(L - 0.18, W * 0.97, y - 0.03), ring(L, W * 0.9, 0.96)], c);
  cabin(k, { zf: -1.2, zr: 1.55, tf: -0.42, tr: 0.92, y0: y - 0.02, y1: 1.88, w0: W * 0.85, w1: W * 0.7, color: c });
  hoodLines(k, W * 0.42, W * 0.52, -L + 0.3, -1.3, 0.93, y, c);
  wheels(k, W, [-L * 0.6, L * 0.58], 0.44, compact ? 'steel' : 'alloy', c);
  lamps(k, W, L);
  grille(k, L, { w: W * 0.8 });
  bumpers(k, W, L, kTrim, { chrome: !compact });
  sides(k, W, { doors: [-1.0, 0.18, 1.12], handles: [-0.02, 0.95], mirrorZ: -0.98, color: c, moulding: compact ? undefined : kChrome });
  wipers(k, -1.17, y + 0.05, W);
  exhaust(k, -W * 0.55, L);
  if (!compact) k.box('matte', [W * 0.45, 2.02, 0.75], [0.02, 0.32, 0.02], kBlack, { rx: 0.3 });
  return k;
}

// The player's car: a white wedge with pop-out haunches and an engine cover behind the cabin.
export function playerCar(c = 0xf4f5f8) {
  const k = new Kit();
  const W = 1.6;
  const L = 2.55;
  underbody(k, W, L);
  k.loft('paint', [ring(-L, W * 0.78, 0.6), ring(-L + 0.25, W * 0.88, 0.74), ring(-1.55, W * 0.9, 0.9), ring(-0.9, W * 0.86, 1.0), ring(0.5, W * 0.9, 1.04), ring(1.25, W, 1.12), ring(L - 0.25, W * 1.0, 1.1), ring(L, W * 0.93, 0.98)], c);
  // Raised V on the bonnet
  k.loft('paint', [[[-0.34, 0.66, -L + 0.1], [0.34, 0.66, -L + 0.1], [0.34, 0.76, -L + 0.16], [-0.34, 0.76, -L + 0.16]], [[-0.98, 0.98, -1.0], [0.98, 0.98, -1.0], [0.92, 1.08, -0.98], [-0.92, 1.08, -0.98]]], shade(c, 0.97));
  hoodLines(k, 0.36, 0.95, -L + 0.2, -1.05, 0.78, 1.08, shade(c, 0.85));
  cabin(k, { zf: -1.05, zr: 1.35, tf: -0.12, tr: 0.62, y0: 1.0, y1: 1.72, w0: W * 0.8, w1: W * 0.6, color: c, side: [[0.06, 0.5], [0.57, 0.92]] });
  // Engine cover slats
  for (let i = 0; i < 5; i++) k.box('matte', [0, 1.145 - i * 0.006, 1.5 + i * 0.16], [1.5, 0.035, 0.07], 0x3a3d44, { rx: 0.25 });
  // Front fenders and side intakes
  pair((s) => {
    k.loft('paint', [ring(-L + 0.12, 0.2, 0.74, 0.5), ring(-1.75, 0.27, 0.98, 0.5), ring(-0.95, 0.2, 1.03, 0.5)].map((r) => r.map(([x, y, z]) => [x + s * W * 0.74, y, z])), c);
    k.box('matte', [s * W * 0.95, 0.82, 0.72], [0.12, 0.3, 0.5], 0x101114, { ry: s * 0.18 });
    k.box('paint', [s * W * 0.97, 0.82, 0.72], [0.1, 0.04, 0.52], c, { ry: s * 0.18 });
    // Headlights, round as on the sprite
    k.cyl('paint', [s * W * 0.68, 0.76, -L + 0.12], 0.21, 0.14, 'z', kTrim, { seg: 14 });
    k.cyl('glow', [s * W * 0.68, 0.76, -L + 0.04], 0.17, 0.04, 'z', 0xfff27a, { seg: 14 });
    k.box('brake', [s * 0.98, 0.86, L - 0.02], [0.62, 0.15, 0.08], 0xff0000);
    k.box('glow', [s * 1.38, 0.86, L - 0.06], [0.16, 0.15, 0.08], kAmber);
    k.box('paint', [s * 1.2, 1.24, L - 0.32], [0.07, 0.26, 0.24], c);
    k.box('paint', [s * 1.38, 1.36, L - 0.3], [0.05, 0.16, 0.44], c);
    exhaust(k, s * 0.55, L);
  });
  k.bevelBox('paint', [0, 1.37, L - 0.3], [2.76, 0.07, 0.4], 0.02, c);
  k.box('matte', [0, 0.86, L - 0.02], [1.2, 0.17, 0.05], 0x202226);
  k.box('matte', [0, 0.52, -L - 0.01], [1.5, 0.16, 0.08], 0x0d0e10);
  k.box('matte', [0, 0.36, -L + 0.02], [2.4, 0.06, 0.4], kTrim);
  k.box('matte', [0, 0.42, L], [2.3, 0.24, 0.16], kTrim);
  k.box('matte', [0, 0.62, L + 0.02], [0.56, 0.15, 0.02], 0xf6d94a);
  sides(k, W * 0.89, { doors: [-0.75, 0.42], y1: 0.94, handles: [0.24], mirrorZ: -0.72, mirrorY: 1.14, color: c });
  for (const [z, r, x] of [[-L * 0.63, 0.42, 1.34], [L * 0.6, 0.46, 1.48]]) {
    pair((s) => k.cyl('matte', [s * (x - 0.02), r, z], r + 0.05, 0.1, 'x', kBlack, { seg: 18 }));
    // Body-coloured flares over the wheels
    pair((s) => {
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (0.06 + (0.88 * (i + 0.5)) / 9);
        k.box('paint', [s * (x - 0.02), r + Math.sin(a) * (r + 0.11), z + Math.cos(a) * (r + 0.11)], [0.42, 0.09, (r + 0.11) * 0.38], c, { rx: Math.PI / 2 - a });
      }
    });
    k.axles(x, [z], r, { w: 0.4, style: 'alloy', steer: z < 0 });
  }
  wipers(k, -1.03, 1.1, W * 0.9);
  return k;
}

// Low black coupe with pop-up headlights and a full-width tail lamp.
export function coupe(c) {
  const k = new Kit();
  const W = 1.5;
  const L = 2.7;
  underbody(k, W, L);
  k.loft('paint', [ring(-L, W * 0.86, 0.62), ring(-L + 0.3, W * 0.96, 0.78), ring(-1.0, W, 1.0), ring(1.5, W, 1.04), ring(L - 0.1, W * 0.97, 1.04), ring(L, W * 0.92, 0.94)], c);
  cabin(k, { zf: -1.05, zr: 1.95, tf: -0.02, tr: 0.75, y0: 0.98, y1: 1.66, w0: W * 0.84, w1: W * 0.64, color: c, side: [[0.08, 0.5], [0.56, 0.84]] });
  hoodLines(k, 0.28, 0.42, -L + 0.45, -1.15, 0.82, 1.0, 0x55585e);
  pair((s) => {
    k.box('paint', [s * W * 0.68, 0.92, -L + 0.55], [0.46, 0.2, 0.34], c);
    k.box('glow', [s * W * 0.68, 0.93, -L + 0.37], [0.38, 0.13, 0.02], kLamp);
    k.box('glow', [s * W * 0.8, 0.56, -L - 0.0], [0.34, 0.08, 0.06], kAmber);
  });
  k.box('brake', [0, 0.84, L - 0.0], [W * 1.76, 0.14, 0.07], 0xff0000);
  k.box('matte', [0, 0.84, L + 0.03], [0.5, 0.1, 0.03], kBlack);
  k.bevelBox('paint', [0, 1.13, L - 0.18], [W * 1.74, 0.06, 0.34], 0.02, c);
  pair((s) => k.box('paint', [s * W * 0.8, 1.08, L - 0.18], [0.07, 0.1, 0.2], c));
  bumpers(k, W, L, 0x222328, { y: 0.42 });
  sides(k, W, { doors: [-0.92, 0.55], y1: 0.88, handles: [0.36], mirrorZ: -0.85, mirrorY: 1.06, color: c });
  wheels(k, W, [-L * 0.61, L * 0.6], 0.44, 'alloy', c);
  pair((s) => exhaust(k, s * 0.7, L));
  return k;
}

export function hatchback(c) {
  const k = new Kit();
  const W = 1.42;
  const L = 2.12;
  underbody(k, W, L);
  k.loft('paint', [ring(-L, W * 0.9, 0.84), ring(-L + 0.18, W * 0.98, 0.96), ring(-1.0, W, 1.1), ring(L - 0.12, W, 1.12), ring(L, W * 0.95, 1.02)], c);
  cabin(k, { zf: -1.12, zr: L - 0.08, tf: -0.42, tr: L - 0.5, y0: 1.08, y1: 1.94, w0: W * 0.88, w1: W * 0.74, color: c, side: [[0.05, 0.5], [0.56, 0.93]] });
  k.box('paint', [0, 1.92, L - 0.44], [W * 1.4, 0.05, 0.3], shade(c, 0.9));
  lamps(k, W, L, { yr: 0.95, rearW: 0.3, rearH: 0.26, inset: 0.7 });
  grille(k, L, { w: W * 0.7, bars: 2, chrome: false });
  bumpers(k, W, L, kTrim);
  sides(k, W, { doors: [-0.85, 0.5], handles: [0.3], mirrorZ: -0.86, mirrorY: 1.14, color: c });
  wheels(k, W, [-L * 0.62, L * 0.62], 0.42, 'steel', c);
  wipers(k, -1.1, 1.15, W);
  exhaust(k, W * 0.5, L);
  return k;
}

// Rounded two-door with separate fenders and running boards.
export function beetle(c) {
  const k = new Kit();
  const W = 1.66;
  const L = 2.4;
  const w = 1.16;
  k.box('matte', [0, 0.36, 0], [2.3, 0.14, 4.2], 0x0e0f11);
  const body = (z, hw, y) => {
    const right = [[hw * 0.9, 0.36], [hw, 0.62], [hw * 0.92, 0.36 + (y - 0.36) * 0.72], [hw * 0.55, y]];
    return [...right, ...right.map(([x, h]) => [-x, h]).reverse()].map(([x, h]) => [x, h, z]);
  };
  k.loft('paint', [body(-L + 0.02, w * 0.46, 0.7), body(-L + 0.3, w * 0.7, 0.94), body(-1.65, w * 0.88, 1.1), body(-1.0, w, 1.18), body(0.9, w, 1.2), body(1.6, w * 0.86, 1.1), body(L - 0.25, w * 0.66, 0.86), body(L, w * 0.42, 0.62)], c);
  cabin(k, { zf: -1.02, zr: 1.5, tf: -0.5, tr: 0.72, y0: 1.1, y1: 1.98, w0: w * 0.97, w1: w * 0.76, color: c, side: [[0.07, 0.5], [0.57, 0.88]] });
  k.box('paint', [0, 1.1, -1.75], [0.05, 0.05, 1.1], kChrome, { rx: -0.2 });
  for (let i = 0; i < 4; i++) k.box('matte', [0, 1.19 - i * 0.05, 1.42 + i * 0.1], [0.8, 0.025, 0.05], 0x141518);
  pair((s) => {
    for (const [z, r] of [[-1.5, 0.74], [1.45, 0.78]]) {
      k.blob('paint', [s * 1.28, 0.5, z], [0.42, 0.66, r], c, { seg: 14, rows: 5, from: -0.25, to: 1 });
      k.cyl('matte', [s * (W - 0.0), 0.46, z], 0.5, 0.04, 'x', kBlack, { seg: 16 });
    }
    k.box('matte', [s * 1.34, 0.4, 0], [0.36, 0.09, 1.7], kTrim);
    k.box('paint', [s * 1.52, 0.42, 0], [0.04, 0.06, 1.7], kChrome);
    k.cyl('paint', [s * 1.2, 0.84, -2.08], 0.2, 0.12, 'z', kChrome, { seg: 12 });
    k.cyl('glow', [s * 1.2, 0.84, -2.15], 0.16, 0.03, 'z', kLamp, { seg: 12 });
    k.cyl('brake', [s * 1.28, 0.82, 2.14], 0.13, 0.1, 'z', 0xff0000, { seg: 10 });
    k.box('paint', [s * 1.24, 1.26, -0.86], [0.26, 0.15, 0.1], kChrome);
    k.box('matte', [s * 1.155, 0.8, -0.72], [0.03, 0.7, 0.02], 0x101114);
    k.box('matte', [s * 1.155, 0.8, 0.45], [0.03, 0.7, 0.02], 0x101114);
    k.box('paint', [s * 1.17, 1.0, 0.28], [0.05, 0.045, 0.18], kChrome);
    exhaust(k, s * 0.4, L - 0.05);
  });
  for (const e of [-1, 1]) {
    k.bevelBox('paint', [0, 0.46, e * (L + 0.08)], [2.9, 0.12, 0.12], 0.03, kChrome);
    pair((s) => k.box('paint', [s * 0.6, 0.5, e * (L + 0.14)], [0.08, 0.26, 0.08], kChrome));
  }
  k.box('matte', [0, 0.62, L + 0.03], [0.5, 0.15, 0.02], 0xf6d94a);
  k.axles(1.6, [-1.5, 1.45], 0.44, { w: 0.28, style: 'white' });
  k.doors = { z0: -0.72, z1: 0.45, y0: 0.45, y1: 1.08, w };
  return k;
}

// Open two-seater.
export function roadster(c, seats = 0xb9bcc2) {
  const k = new Kit();
  const W = 1.55;
  const L = 2.7;
  underbody(k, W, L);
  k.loft('paint', [ring(-L, W * 0.8, 0.64), ring(-L + 0.3, W * 0.93, 0.82), ring(-1.6, W * 0.96, 0.98), ring(-0.5, W * 0.93, 1.06), ring(1.3, W * 0.98, 1.1), ring(L - 0.25, W, 1.08), ring(L, W * 0.92, 0.94)], c);
  hoodLines(k, 0.3, 0.8, -L + 0.4, -0.6, 0.86, 1.06, c);
  k.box('matte', [0, 1.085, 0.36], [W * 1.56, 0.07, 1.66], 0x1b1c1f);
  pair((s) => seat(k, s * 0.56, 1.02, 0.42, seats, 0.78));
  k.box('matte', [0, 1.16, -0.36], [W * 1.5, 0.16, 0.26], 0x2a2b2f);
  steeringWheel(k, -0.56, 1.24, -0.14);
  // Windscreen
  const a = [[-1.24, 1.08, -0.58], [1.24, 1.08, -0.58], [1.08, 1.56, -0.18], [-1.08, 1.56, -0.18]];
  k.shell = { open: true, zf: -0.62, zr: 1.2, y0: 1.08, y1: 1.56, w0: 1.24, w1: 1.08 };
  k.quad('window', ...a, 0x6fb7e6);
  k.box('paint', [0, 1.57, -0.17], [2.2, 0.05, 0.06], kChrome);
  pair((s) => k.box('paint', [s * 1.16, 1.32, -0.38], [0.05, 0.64, 0.06], kChrome, { rx: 0.68, rz: s * 0.24 }));
  pair((s) => k.cyl('paint', [s * 0.56, 1.42, 1.08], 0.05, 0.5, 'x', kChrome, { seg: 8 }));
  k.box('paint', [0, 1.13, 1.28], [W * 1.5, 0.08, 0.2], shade(c, 0.86));
  lamps(k, W, L, { yr: 0.84, rearW: 0.7, rearH: 0.13, inset: 0.66, round: true, y: 0.68, fz: 0.06 });
  k.box('matte', [0, 0.52, -L], [1.3, 0.16, 0.08], 0x0d0e10);
  bumpers(k, W, L - 0.02, c, { y: 0.4 });
  sides(k, W * 0.95, { doors: [-0.55, 0.72], y1: 0.94, handles: [0.52], mirrorZ: -0.5, mirrorY: 1.16, color: c });
  wheels(k, W * 0.97, [-L * 0.62, L * 0.6], 0.44, 'alloy', c);
  pair((s) => exhaust(k, s * 0.6, L));
  return k;
}

// Fifties convertible with tail fins, whitewalls and lots of chrome.
export function finned(c, seats = 0xb01622) {
  const k = new Kit();
  const W = 1.5;
  const L = 3.35;
  underbody(k, W, L);
  k.loft('paint', [ring(-L, W * 0.92, 0.94, 0.4), ring(-L + 0.2, W * 0.98, 1.04, 0.4), ring(-1.2, W, 1.12, 0.4), ring(1.2, W, 1.14, 0.4), ring(L, W * 0.88, 1.0, 0.4)], c);
  pair((s) => {
    // Fins and bullet lamps
    k.loft('paint', [
      [[0, 1.05, 0.9], [0.14, 1.05, 0.9], [0.1, 1.12, 0.9], [0.04, 1.12, 0.9]],
      [[0, 0.95, L - 0.1], [0.2, 0.95, L - 0.1], [0.13, 1.62, L + 0.02], [0.07, 1.62, L + 0.02]],
      [[0.02, 0.9, L + 0.18], [0.18, 0.9, L + 0.18], [0.12, 1.5, L + 0.22], [0.08, 1.5, L + 0.22]],
    ].map((r) => r.map(([x, y, z]) => [s * (W - 0.2 + x), y, z])), c);
    k.cyl('brake', [s * (W - 0.1), 1.22, L + 0.26], 0.09, 0.2, 'z', 0xff0000, { seg: 8, r2: 0.02 });
    k.box('paint', [s * (W + 0.01), 0.84, 0], [0.04, 0.09, L * 1.8], kChrome);
    k.box('paint', [s * (W + 0.012), 0.62, 1.7], [0.03, 0.3, 1.5], 0xf3eef2);
    for (const dx of [0.62, 0.86]) {
      k.cyl('paint', [s * W * dx, 0.84, -L - 0.02], 0.17, 0.1, 'z', kChrome, { seg: 12 });
      k.cyl('glow', [s * W * dx, 0.84, -L - 0.08], 0.13, 0.03, 'z', kLamp, { seg: 12 });
    }
  });
  k.box('matte', [0, 1.13, 0.42], [W * 1.68, 0.06, 2.3], 0x4a0a10);
  for (const z of [0.12, 1.12]) pair((s) => seat(k, s * 0.6, 1.06, z - 0.05, seats, 1.05));
  k.bevelBox('matte', [0, 1.2, 1.78], [W * 1.62, 0.16, 0.42], 0.05, 0x26272b); // folded roof
  k.box('matte', [0, 1.2, -0.6], [W * 1.62, 0.14, 0.24], seats);
  steeringWheel(k, -0.6, 1.3, -0.36);
  k.shell = { open: true, zf: -0.9, zr: 1.55, y0: 1.12, y1: 1.66, w0: 1.3, w1: 1.14 };
  k.quad('window', [-1.3, 1.12, -0.86], [1.3, 1.12, -0.86], [1.14, 1.66, -0.5], [-1.14, 1.66, -0.5], 0xa4d2f6);
  k.box('paint', [0, 1.67, -0.49], [2.32, 0.05, 0.06], kChrome);
  pair((s) => k.box('paint', [s * 1.22, 1.39, -0.68], [0.06, 0.66, 0.06], kChrome, { rx: 0.58, rz: s * 0.27 }));
  k.box('paint', [0, 1.16, -2.0], [0.07, 0.06, 1.8], kChrome);
  grille(k, L, { w: W * 0.95, y: 0.72, h: 0.26, bars: 4 });
  bumpers(k, W, L + 0.08, kChrome, { chrome: true, y: 0.5 });
  pair((s) => k.cyl('paint', [s * 0.7, 0.56, -L - 0.2], 0.13, 0.22, 'z', kChrome, { seg: 10, r2: 0.13 }));
  sides(k, W, { doors: [-0.75, 0.62], y1: 0.98, handles: [0.42], mirrorZ: -0.8, mirrorY: 1.22, color: kChrome, sill: false });
  wheels(k, W, [-L * 0.6, L * 0.52], 0.45, 'white', c);
  return k;
}

export function pickup(c, { bed = shade(c, 0.62), army = false } = {}) {
  const k = new Kit();
  const W = 1.55;
  const L = 2.65;
  underbody(k, W, L);
  k.loft('paint', [ring(-L, W * 0.86, 0.96, 0.42), ring(-L + 0.2, W * 0.92, 1.1, 0.42), ring(-1.1, W * 0.93, 1.22, 0.42), ring(0.3, W * 0.93, 1.22, 0.42)], c);
  cabin(k, { zf: -1.2, zr: 0.26, tf: -0.72, tr: 0.12, y0: 1.2, y1: 2.12, w0: W * 0.86, w1: W * 0.74, color: c, side: [[0.1, 0.92]] });
  hoodLines(k, 0.45, 0.6, -L + 0.3, -1.3, 1.12, 1.22, c);
  // Bed
  k.box('paint', [0, 0.72, 1.48], [W * 1.96, 0.5, 2.36], c);
  k.box('matte', [0, 0.99, 1.5], [W * 1.76, 0.04, 2.2], bed);
  pair((s) => k.box('paint', [s * W * 0.94, 1.14, 1.48], [0.16, 0.42, 2.36], c));
  k.box('paint', [0, 1.14, L - 0.04], [W * 1.9, 0.42, 0.13], c);
  k.box('paint', [0, 1.14, 0.38], [W * 1.9, 0.42, 0.13], c);
  if (!army) for (let i = -4; i <= 4; i++) k.box('matte', [i * 0.29, 1.025, 1.5], [0.05, 0.05, 2.18], shade(bed, 0.7));
  lamps(k, W, L, { y: 0.9, yr: 0.84, rearW: 0.2, rearH: 0.3, inset: 0.68, round: true, fz: 0.02 });
  grille(k, L, { w: W * 0.82, y: 0.86, h: 0.3, bars: 4, chrome: !army });
  bumpers(k, W, L + 0.03, army ? 0x2c331f : kTrim, { chrome: !army, y: 0.52 });
  sides(k, W * 0.93, { doors: [-0.95, 0.16], y0: 0.5, y1: 1.08, handles: [-0.05], mirrorZ: -0.98, mirrorY: 1.36, color: army ? c : kChrome });
  wheels(k, W * 0.97, [-L * 0.6, L * 0.58], 0.5, army ? 'army' : 'steel', c);
  exhaust(k, W * 0.55, L);
  return k;
}

// Boxier cars with windows to the back: wagon, minivan, off-roader.
export function wagon(c, { lower = c, roof = c, W = 1.5, L = 2.75, y1 = 1.96, sunroof, rails = false, spare = false, wood = false, side = [[0.04, 0.32], [0.36, 0.63], [0.67, 0.95]], snub = false, lift = 0, style = 'alloy' } = {}) {
  const k = new Kit();
  const y = 1.1 + lift;
  const zf = snub ? -1.75 : -1.2;
  const y0 = 0.34 + lift * 0.8;
  underbody(k, W, L);
  k.loft('paint', [ring(-L, W * 0.9, y - 0.24, y0), ring(-L + 0.2, W * 0.97, y - 0.1, y0), ring(zf + 0.1, W, y, y0), ring(L - 0.1, W, y + 0.02, y0), ring(L, W * 0.95, y - 0.05, y0)], (i, j) => (j === 3 || i === 0 ? c : lower));
  cabin(k, { zf, zr: L - 0.06, tf: zf + (snub ? 0.85 : 0.72), tr: L - 0.32, y0: y - 0.02, y1: y1 + lift, w0: W * 0.88, w1: W * 0.76, color: c, roof, side });
  hoodLines(k, 0.36, 0.5, -L + 0.3, zf - 0.05, y - 0.08, y + 0.01, c);
  const top = y1 + lift;
  if (sunroof) {
    k.box('matte', [0, top + 0.005, sunroof[0]], [1.1, 0.03, sunroof[1] + 0.1], kTrim);
    k.box('glass', [0, top + 0.02, sunroof[0]], [1.0, 0.03, sunroof[1]], kGlass);
  }
  if (rails) pair((s) => {
    k.box('paint', [s * W * 0.6, top + 0.09, 0.75], [0.06, 0.05, L * 1.05], kChrome);
    for (const z of [-0.45, 0.75, 1.95]) k.box('matte', [s * W * 0.6, top + 0.04, z], [0.06, 0.1, 0.1], kTrim);
  });
  if (wood) pair((s) => {
    k.box('matte', [s * (W + 0.0), 0.78, 0.75], [0.035, 0.36, L * 1.32], 0x7a4a22);
    for (const h of [0.6, 0.96]) k.box('matte', [s * (W + 0.01), h, 0.75], [0.045, 0.05, L * 1.34], 0xc79a5c);
  });
  if (spare) {
    k.cyl('matte', [0, 1.12 + lift, L + 0.14], 0.44, 0.22, 'z', 0x17171a, { seg: 16 });
    k.cyl('paint', [0, 1.12 + lift, L + 0.26], 0.3, 0.03, 'z', c, { seg: 14 });
  }
  lamps(k, W, L, { y: y - 0.36, yr: y - 0.06, rearW: 0.2, rearH: 0.38 });
  grille(k, L, { w: W * 0.8, y: y - 0.36, h: 0.22 });
  bumpers(k, W, L, kTrim, { y: 0.46 + lift * 0.7, chrome: wood });
  sides(k, W, { doors: [zf + 0.25, 0.05, 1.0], y0: 0.44 + lift * 0.8, y1: y - 0.14, handles: [-0.16, 0.8], mirrorZ: zf + 0.3, mirrorY: y + 0.08, color: c });
  wheels(k, W, [-L * 0.61, L * 0.6], 0.44 + lift * 0.4, style, lower);
  wipers(k, zf + 0.02, y + 0.05, W);
  exhaust(k, -W * 0.5, L);
  return k;
}

// Light bar: red and blue halves on a chrome mount.
export function lightBar(k, y, z, w = 1.5) {
  k.box('matte', [0, y, z], [w + 0.08, 0.05, 0.3], 0x202226);
  k.bevelBox('sirenA', [w * 0.27, y + 0.11, z], [w * 0.42, 0.17, 0.26], 0.04, 0xff2020);
  k.bevelBox('sirenB', [-w * 0.27, y + 0.11, z], [w * 0.42, 0.17, 0.26], 0.04, 0x2a50ff);
  k.box('paint', [0, y + 0.1, z], [w * 0.1, 0.15, 0.24], kChrome);
}

// Black and white patrol car.
export function policeCar() {
  const k = new Kit();
  const W = 1.55;
  const L = 2.75;
  const c = 0xf6f7fa;
  const dark = 0x14151a;
  underbody(k, W, L);
  k.loft('paint', [ring(-L, W * 0.88, 0.82), ring(-L + 0.22, W * 0.97, 0.94), ring(-1.05, W, 1.08), ring(1.35, W, 1.1), ring(L - 0.18, W * 0.97, 1.07), ring(L, W * 0.9, 0.98)], (i, j) => ((i === 1 || i === 3) && j !== 3 ? dark : c));
  cabin(k, { zf: -1.2, zr: 1.55, tf: -0.42, tr: 0.92, y0: 1.06, y1: 1.88, w0: W * 0.85, w1: W * 0.7, color: c });
  hoodLines(k, 0.3, 0.62, -L + 0.3, -1.3, 0.95, 1.08, 0x70747c);
  pair((s) => {
    k.box('matte', [s * (W + 0.004), 0.74, 0.1], [0.03, 0.09, 1.9], 0x1f3f9a);
    // Star on the door
    for (let i = 0; i < 3; i++) k.box('paint', [s * (W + 0.012), 0.8, -0.4], [0.03, 0.12, 0.34], 0xd9b13b, { rx: (i * Math.PI) / 3 });
    k.box('matte', [s * 0.45, 0.72, -L - 0.2], [0.09, 0.62, 0.08], kBlack);
  });
  k.box('matte', [0, 0.88, -L - 0.2], [1.3, 0.08, 0.08], kBlack);
  k.box('matte', [0, 0.62, -L - 0.2], [1.3, 0.08, 0.08], kBlack);
  lightBar(k, 1.9, 0.22);
  lamps(k, W, L);
  grille(k, L, { w: W * 0.8 });
  bumpers(k, W, L, kTrim);
  sides(k, W, { doors: [-1.0, 0.18, 1.12], handles: [-0.02, 0.95], mirrorZ: -0.98, color: dark });
  wheels(k, W, [-L * 0.6, L * 0.58], 0.46, 'steel', dark);
  k.box('matte', [0.5, 2.0, 1.75], [0.02, 0.9, 0.02], kBlack, { rx: 0.25 });
  k.cyl('paint', [-W * 0.86, 1.3, -0.98], 0.09, 0.14, 'z', kChrome, { seg: 8 });
  exhaust(k, -W * 0.55, L);
  return k;
}

export function ambulance() {
  const k = new Kit();
  const W = 1.58;
  const L = 2.75;
  const c = 0xf7f7f7;
  underbody(k, W, L);
  k.loft('paint', [ring(-L, W * 0.86, 1.0, 0.4), ring(-L + 0.2, W * 0.92, 1.12, 0.4), ring(-1.75, W * 0.93, 1.24, 0.4), ring(-0.7, W * 0.93, 1.24, 0.4)], c);
  cabin(k, { zf: -2.0, zr: -0.72, tf: -1.35, tr: -0.72, y0: 1.22, y1: 2.12, w0: W * 0.87, w1: W * 0.76, color: c, side: [[0.12, 0.8]], rear: false });
  k.bevelBox('paint', [0, 1.52, 1.02], [W * 2, 2.1, 3.42], 0.12, c);
  const red = 0xe01818;
  pair((s) => {
    k.box('matte', [s * (W + 0.006), 1.0, 1.02], [0.02, 0.2, 3.38], red);
    k.box('matte', [s * (W + 0.01), 1.8, 1.0], [0.02, 0.62, 0.2], red);
    k.box('matte', [s * (W + 0.01), 1.8, 1.0], [0.02, 0.2, 0.62], red);
    k.box('glass', [s * 0.42, 1.95, L + 0.0], [0.6, 0.5, 0.02], kGlass);
    k.box('brake', [s * W * 0.84, 1.05, L], [0.22, 0.34, 0.06], 0xff0000);
    k.box('glow', [s * W * 0.7, 0.9, -L - 0.02], [0.4, 0.2, 0.05], kLamp);
    k.box('paint', [s * W * 1.1, 1.45, -1.62], [0.2, 0.34, 0.1], kChrome);
  });
  k.box('matte', [0, 2.58, 1.0], [0.92, 0.02, 0.28], red);
  k.box('matte', [0, 2.58, 1.0], [0.28, 0.02, 0.92], red);
  k.box('matte', [0, 1.5, L + 0.01], [0.03, 1.8, 0.02], 0x303338);
  k.box('matte', [0, 2.6, 2.2], [0.6, 0.1, 0.4], 0xc8ccd2);
  k.box('sirenA', [0.62, 2.62, -0.5], [0.34, 0.18, 0.26], 0xff2020);
  k.box('sirenB', [-0.62, 2.62, -0.5], [0.34, 0.18, 0.26], 0x2a50ff);
  k.box('paint', [0, 2.58, -0.5], [0.8, 0.08, 0.2], 0x8a8f98);
  grille(k, L, { w: W * 0.8, y: 0.88, h: 0.26 });
  bumpers(k, W, L, kTrim, { y: 0.52 });
  sides(k, W * 0.93, { doors: [-1.7, -0.8], y0: 0.5, y1: 1.1, handles: [-1.0], color: c });
  wheels(k, W * 0.97, [-L * 0.62, L * 0.55], 0.48, 'steel', c);
  return k;
}

export { ring, lamps, bumpers, grille, sides, wheels, exhaust, underbody, pair, shade, seat, steeringWheel, kChrome, kTrim, kBlack, kLamp, kAmber };
