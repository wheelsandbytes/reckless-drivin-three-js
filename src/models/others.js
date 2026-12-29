// Two-wheelers, quad bikes, helicopters and boats, modelled from the original sprites.

import { Kit } from './kit.js';
import { pair, shade, seat, steeringWheel, kGlass, kChrome, kTrim, kBlack, kLamp } from './cars.js';

const kSkin = 0xe0a578;

// Seated rider: hips at z, leaning forward by lean.
function rider(k, { z = 0.25, y = 1.0, lean = 0.35, jacket, trousers = 0x1c1d22, helmet, arms = jacket, reach = 0.95, spread = 0.42, vest = false }) {
  const sy = y + 0.62 * Math.cos(lean);
  const sz = z - 0.62 * Math.sin(lean);
  k.bevelBox('matte', [0, y + 0.04, z], [0.46, 0.26, 0.36], 0.05, trousers);
  k.box('matte', [0, y + 0.36, z - 0.2 * Math.sin(lean) - 0.06], [0.52, 0.68, 0.3], jacket, { rx: -lean, top: 1.08 });
  if (vest) k.box('matte', [0, y + 0.4, z + 0.09], [0.3, 0.3, 0.03], 0xd9c9a0, { rx: -lean });
  pair((s) => {
    // Thigh, shin, boot
    k.box('matte', [s * 0.26, y - 0.06, z - 0.26], [0.2, 0.2, 0.62], trousers, { rx: 0.15 });
    k.box('matte', [s * 0.3, y - 0.36, z - 0.48], [0.16, 0.56, 0.18], trousers, { rx: 0.25 });
    k.box('matte', [s * 0.31, y - 0.64, z - 0.52], [0.16, 0.14, 0.36], 0x101114);
    // Arms out to the bars
    const len = Math.hypot(reach, 0.35);
    k.box('matte', [s * (0.3 + spread) * 0.62, sy - 0.17, sz - reach * 0.42], [0.14, 0.15, len * 0.86], arms, { rx: -0.32, ry: -s * 0.18 });
    k.box('matte', [s * spread, sy - 0.34, sz - reach * 0.86], [0.13, 0.13, 0.15], arms === kSkin ? kSkin : 0x15161a);
  });
  const hy = sy + 0.24;
  if (helmet) {
    k.blob('paint', [0, hy, sz - 0.05], [0.2, 0.22, 0.24], helmet, { seg: 10, rows: 6 });
    k.box('glass', [0, hy + 0.01, sz - 0.24], [0.28, 0.13, 0.1], 0x10131c);
  } else {
    k.blob('matte', [0, hy, sz - 0.04], [0.16, 0.2, 0.18], kSkin, { seg: 8, rows: 5 });
    k.blob('matte', [0, hy + 0.05, sz + 0.02], [0.18, 0.19, 0.19], 0x3a2413, { seg: 8, rows: 3, from: 0, to: 1 });
    k.box('matte', [0, hy - 0.14, sz - 0.18], [0.18, 0.16, 0.08], 0x3a2413);
    k.box('matte', [0, hy + 0.03, sz - 0.2], [0.26, 0.06, 0.05], 0x0c0c0e);
  }
}

const addRider = (k, options) => k.person(() => rider(k, options));
const addCrew = (k, ...args) => k.person(() => crew(k, ...args));

export function motorbike({ c, jacket, helmet, police = false, trail = false }) {
  const k = new Kit();
  const r = 0.4;
  k.wheel(0, -0.98, r, { w: 0.17, style: 'black', steer: true });
  k.wheel(0, 0.86, r, { w: 0.21, style: 'black' });
  pair((s) => {
    k.box('paint', [s * 0.12, 0.78, -0.86], [0.05, 0.95, 0.07], kChrome, { rx: 0.42 });
    k.box('matte', [s * 0.13, 0.42, 0.52], [0.06, 0.09, 0.8], 0x3a3c41);
    k.box('matte', [s * 0.3, 1.17, -0.6], [0.36, 0.05, 0.05], kBlack);
    k.cyl('paint', [s * 0.24, 0.38, 0.55], 0.075, 1.0, 'z', kChrome, { seg: 8 });
    k.box('paint', [s * 0.46, 1.36, -0.58], [0.16, 0.1, 0.04], kChrome);
  });
  k.bevelBox('matte', [0, 0.52, -0.06], [0.36, 0.44, 0.62], 0.06, 0x4a4d54); // engine
  k.bevelBox('paint', [0, 0.95, -0.18], [0.4, 0.32, 0.74], 0.1, c, { endTaper: 0.2 }); // tank
  k.box('matte', [0, 0.95, 0.5], [0.34, 0.12, 0.74], kBlack);
  k.bevelBox('paint', [0, 0.98, 0.96], [0.3, 0.2, 0.42], 0.05, c, { endTaper: 0.2 });
  k.box('brake', [0, 0.99, 1.19], [0.2, 0.1, 0.05], 0xff0000);
  k.box('matte', [0, 0.7, 1.24], [0.2, 0.16, 0.02], 0xf4f4ee);
  k.box('paint', [0, 0.84, -1.02], [0.2, 0.05, 0.56], c); // front mudguard
  if (trail) {
    k.box('paint', [0, 1.02, -0.92], [0.28, 0.26, 0.1], c);
    k.box('glow', [0, 1.02, -0.98], [0.18, 0.14, 0.03], kLamp);
  } else {
    k.bevelBox('paint', [0, 1.06, -0.82], [police ? 0.74 : 0.5, 0.44, 0.4], 0.09, c, { endTaper: 0.2 }); // fairing
    k.quad('glass', [-0.24, 1.26, -0.86], [0.24, 1.26, -0.86], [0.18, 1.56, -0.66], [-0.18, 1.56, -0.66], 0x8fb0d0);
    k.box('glow', [0, 1.06, -1.04], [0.24, 0.16, 0.04], kLamp);
  }
  if (police) {
    pair((s) => {
      k.bevelBox('paint', [s * 0.42, 0.78, 0.82], [0.3, 0.4, 0.62], 0.05, 0xf4f5f8);
      k.box('matte', [s * 0.575, 0.8, 0.82], [0.01, 0.12, 0.56], 0x1f3f9a);
    });
    k.box('matte', [0, 1.34, 1.05], [0.05, 0.6, 0.05], kBlack);
    k.box('sirenA', [0.09, 1.7, 1.05], [0.17, 0.16, 0.18], 0xff2020);
    k.box('sirenB', [-0.09, 1.7, 1.05], [0.17, 0.16, 0.18], 0x2a50ff);
  }
  addRider(k, { jacket, helmet, z: 0.42, y: 1.04, lean: trail ? 0.2 : 0.42, reach: 0.72 });
  return k;
}

export function chopper() {
  const k = new Kit();
  k.wheel(0, -1.5, 0.44, { w: 0.15, style: 'chrome', steer: true });
  k.wheel(0, 0.95, 0.42, { w: 0.32, style: 'chrome' });
  const c = 0xb35a14;
  pair((s) => {
    k.box('paint', [s * 0.12, 0.88, -1.08], [0.05, 1.3, 0.06], kChrome, { rx: 0.86 }); // raked forks
    k.box('paint', [s * 0.24, 1.42, -0.56], [0.05, 0.62, 0.05], kChrome, { rz: -s * 0.25 });
    k.box('matte', [s * 0.46, 1.7, -0.5], [0.3, 0.06, 0.06], kBlack);
    k.cyl('paint', [s * 0.27, 0.4, 0.5], 0.08, 1.5, 'z', kChrome, { seg: 8 });
    k.cyl('paint', [s * 0.14, 0.68, -0.1 + s * 0.02], 0.13, 0.42, 'y', kChrome, { seg: 8 });
    k.box('matte', [s * 0.36, 0.78, 0.98], [0.18, 0.34, 0.5], 0x4a2c14); // saddlebags
  });
  k.bevelBox('matte', [0, 0.5, 0.05], [0.34, 0.36, 0.7], 0.05, 0x4a4d54);
  k.bevelBox('paint', [0, 1.02, -0.2], [0.42, 0.26, 0.7], 0.1, c, { endTaper: 0.25 });
  k.box('matte', [0, 0.86, 0.45], [0.44, 0.12, 0.66], 0x2a1a10);
  k.box('matte', [0, 1.1, 0.86], [0.34, 0.5, 0.1], 0x2a1a10, { rx: 0.2 });
  k.box('paint', [0, 0.9, 1.05], [0.34, 0.06, 0.8], c, { rx: 0.25 });
  k.cyl('paint', [0, 1.12, -1.0], 0.14, 0.16, 'z', kChrome, { seg: 10 });
  k.cyl('glow', [0, 1.12, -1.09], 0.11, 0.03, 'z', kLamp, { seg: 10 });
  k.box('brake', [0, 0.86, 1.46], [0.18, 0.12, 0.05], 0xff0000);
  addRider(k, { jacket: 0x6a3b16, arms: kSkin, helmet: null, z: 0.42, y: 0.98, lean: 0.02, reach: 0.82, spread: 0.46, trousers: 0x2a3f66, vest: true });
  return k;
}

export function quadBike(c, jacket) {
  const k = new Kit();
  pair((s) => {
    k.wheel(s * 0.82, -0.86, 0.42, { w: 0.42, style: 'black', steer: true });
    k.wheel(s * 0.82, 0.86, 0.46, { w: 0.5, style: 'black' });
    k.bevelBox('paint', [s * 0.72, 0.98, -0.86], [0.62, 0.1, 0.86], 0.03, c);
    k.bevelBox('paint', [s * 0.74, 1.02, 0.86], [0.66, 0.1, 0.94], 0.03, c);
    k.box('glow', [s * 0.34, 1.02, -1.3], [0.26, 0.18, 0.06], 0xfff27a);
    k.box('matte', [s * 0.32, 1.42, -0.5], [0.5, 0.06, 0.06], kBlack);
    k.box('matte', [s * 0.5, 0.4, 0], [0.3, 0.05, 0.8], kTrim);
    k.box('brake', [s * 0.4, 0.98, 1.34], [0.18, 0.12, 0.05], 0xff0000);
  });
  k.bevelBox('matte', [0, 0.6, 0], [0.5, 0.4, 1.9], 0.08, 0x3c3e44);
  k.bevelBox('paint', [0, 1.0, -0.9], [0.7, 0.24, 0.84], 0.08, c, { endTaper: 0.15 });
  k.bevelBox('paint', [0, 1.02, -0.25], [0.42, 0.3, 0.7], 0.1, c);
  k.box('matte', [0, 1.02, 0.5], [0.4, 0.16, 0.9], kBlack);
  for (const z of [-1.2, 1.15]) for (let i = 0; i < 3; i++) k.box('matte', [0, 1.14, z + (i - 1) * 0.16], [1.2, 0.04, 0.04], 0x55585e);
  k.cyl('matte', [0, 0.62, -1.42], 0.05, 1.0, 'x', 0x55585e, { seg: 8 });
  addRider(k, { jacket, helmet: jacket, z: 0.45, y: 1.14, lean: 0.25, reach: 0.72 });
  return k;
}

// Helicopter; the origin is under the rotor mast. The game flies it at a height of 12.
export function helicopter({ c, accent, army = false }) {
  const k = new Kit();
  const sec = (z, w, y0, y1) => {
    const h = (y1 - y0) / 2;
    const y = (y0 + y1) / 2;
    return Array.from({ length: 12 }, (_, i) => {
      const a = ((i + 0.5) / 12) * Math.PI * 2;
      const p = 0.72;
      const f = (v) => Math.sign(v) * Math.abs(v) ** p;
      return [f(Math.cos(a)) * w, y + f(Math.sin(a)) * h, z];
    });
  };
  k.loft('paint', [sec(-2.75, 0.3, 0.75, 1.15), sec(-2.3, 0.82, 0.55, 1.75), sec(-1.4, 1.12, 0.5, 2.3), sec(0.4, 1.15, 0.5, 2.4), sec(1.5, 0.8, 0.85, 2.3), sec(2.3, 0.3, 1.45, 2.1)], c);
  k.loft('glass', [sec(-2.42, 0.72, 1.0, 1.66), sec(-2.0, 0.98, 1.05, 2.02), sec(-1.35, 1.15, 1.2, 2.33)], kGlass, { caps: false });
  pair((s) => {
    for (const z of [-0.75, 0.15]) k.box('glass', [s * 1.14, 1.72, z], [0.05, 0.56, 0.66], kGlass);
    k.box('matte', [s * 1.17, 1.3, -0.3], [0.03, 1.4, 0.03], kBlack);
    // Skids
    k.cyl('matte', [s * 1.05, 0.08, -0.4], 0.07, 3.6, 'z', kBlack, { seg: 8 });
    for (const z of [-1.4, 0.6]) k.box('matte', [s * 0.86, 0.34, z], [0.07, 0.62, 0.07], kBlack, { rz: s * 0.55 });
    k.box('matte', [s * 1.16, 0.98, -0.2], [0.03, 0.16, 2.2], accent);
    if (army) {
      k.box('matte', [s * 1.45, 1.05, 0], [0.8, 0.08, 0.4], shade(c, 0.8));
      k.cyl('matte', [s * 1.75, 0.92, -0.1], 0.22, 1.2, 'z', 0x3a4030, { seg: 10 });
    }
  });
  k.cyl('paint', [0, 1.85, 4.2], 0.3, 4.6, 'z', c, { seg: 10, r2: 0.13 });
  k.box('paint', [0, 2.5, 6.4], [0.1, 1.5, 0.7], c, { rx: -0.35 });
  k.box('paint', [0, 1.95, 5.6], [1.6, 0.07, 0.42], c);
  k.box('matte', [0, 3.1, 6.68], [0.12, 0.36, 0.5], 0xd01818);
  k.box('glow', [0, 1.8, 6.6], [0.14, 0.14, 0.14], 0xff2020);
  k.bevelBox('matte', [0, 2.55, 0.35], [0.9, 0.42, 1.7], 0.1, army ? shade(c, 0.75) : 0x55585e);
  k.cyl('matte', [0, 2.95, 0], 0.1, 0.6, 'y', 0x3a3c41, { seg: 8 });
  k.box('glow', [0, 0.62, -2.1], [0.3, 0.14, 0.2], kLamp);
  k.rotors.push({ x: 0, y: 3.25, z: 0, r: 4.6, blades: 4, axis: 'y' });
  k.rotors.push({ x: 0.2, y: 2.5, z: 6.5, r: 0.8, blades: 3, axis: 'x' });
  return k;
}

// --- boats: the waterline is at y = 0 ---

// Hull of rings from bow to stern: [z, half width, deck height].
function hull(k, stations, color, { draft = 0.4, flare = 0.72, deck, stripe } = {}) {
  const sec = ([z, w, y]) => [[w * flare * 0.5, -draft, z], [w * flare, -draft * 0.4, z], [w * 0.97, y * 0.72, z], [w, y, z], [-w, y, z], [-w * 0.97, y * 0.72, z], [-w * flare, -draft * 0.4, z], [-w * flare * 0.5, -draft, z]];
  k.loft('paint', stations.map(sec), (i, j) => (j === 3 ? (deck ?? color) : stripe && (j === 2 || j === 4) ? stripe : color));
}

function crew(k, x, y, z, shirt) {
  k.box('matte', [x, y + 0.3, z], [0.44, 0.6, 0.26], shirt);
  k.blob('matte', [x, y + 0.76, z], [0.15, 0.18, 0.16], kSkin, { seg: 8, rows: 4 });
  k.blob('matte', [x, y + 0.8, z + 0.02], [0.165, 0.17, 0.17], 0x3a2413, { seg: 8, rows: 3, from: 0.1, to: 1 });
}

function outboard(k, x, z, y = 0.7) {
  k.bevelBox('matte', [x, y + 0.2, z + 0.2], [0.34, 0.5, 0.4], 0.06, 0x1b1c20);
  k.box('matte', [x, y - 0.5, z + 0.22], [0.12, 1.0, 0.18], 0x2b2d31);
}

export function speedboat({ c = 0x9a1fc4, c2 = 0x3420a8, scoop = true, L = 3.1, W = 1.55, seats = 0xb08a5a, twin = true } = {}) {
  const k = new Kit();
  const st = [[-L, 0.05, 1.0], [-L + 0.45, W * 0.34, 0.98], [-L * 0.55, W * 0.68, 0.94], [-L * 0.1, W * 0.94, 0.9], [L * 0.45, W, 0.86], [L, W * 0.88, 0.82]];
  hull(k, st, c2, { deck: c, stripe: c });
  k.box('paint', [0, 0.97, -L * 0.52], [0.12, 0.05, L * 0.8], shade(c, 1.25), { rx: -0.03 });
  if (scoop) {
    k.bevelBox('paint', [0, 1.06, -L * 0.18], [0.72, 0.32, 0.95], 0.08, 0xaab0b8);
    for (let i = 0; i < 4; i++) k.box('matte', [0, 1.23, -L * 0.18 - 0.3 + i * 0.2], [0.56, 0.03, 0.09], 0x2b2d31);
  }
  k.box('matte', [0, 0.92, L * 0.42], [W * 1.5, 0.08, 1.35], 0x2a2220);
  const zs = L * 0.4;
  pair((s) => seat(k, s * 0.5, 0.94, zs, seats, 0.72));
  addCrew(k, -0.5, 1.02, zs + 0.02, 0xe8e8ea);
  steeringWheel(k, -0.5, 1.28, zs - 0.52);
  k.box('matte', [0, 1.02, zs - 0.75], [W * 1.45, 0.26, 0.2], 0x2b2d31);
  const z = zs - 0.95;
  k.quad('glass', [-W * 0.8, 0.94, z], [W * 0.8, 0.94, z], [W * 0.68, 1.46, z + 0.42], [-W * 0.68, 1.46, z + 0.42], 0x3aa2ee);
  pair((s) => k.quad('glass', [s * W * 0.8, 0.94, z], [s * W * 0.9, 0.92, z + 0.75], [s * W * 0.78, 1.36, z + 0.8], [s * W * 0.68, 1.46, z + 0.42], 0x3aa2ee));
  if (scoop) k.bevelBox('paint', [0, 1.0, L - 0.62], [W * 1.46, 0.24, 0.8], 0.06, shade(c2, 0.8));
  if (twin) pair((s) => outboard(k, s * 0.42, L, 0.72));
  else outboard(k, 0, L, 0.72);
  return k;
}

export function policeBoat() {
  const k = new Kit();
  const L = 2.9;
  const W = 1.4;
  hull(k, [[-L, 0.05, 1.05], [-L + 0.4, W * 0.4, 1.02], [-L * 0.45, W * 0.8, 0.98], [0, W, 0.94], [L, W * 0.94, 0.88]], 0x16171c, { deck: 0xf6f7fa, stripe: 0xf6f7fa });
  k.box('matte', [0, 1.04, -L * 0.5], [0.22, 0.04, L * 0.86], 0x16171c, { rx: -0.03 });
  k.bevelBox('matte', [0, 1.1, -0.35], [0.5, 0.2, 0.7], 0.05, 0x5a6a5a);
  k.box('paint', [0, 1.1, 1.0], [W * 1.6, 0.4, 1.7], 0xf6f7fa);
  k.midZ = 0.95;
  const b = [[1.1, 1.28, 0.2], [1.1, 1.28, 1.8], [-1.1, 1.28, 1.8], [-1.1, 1.28, 0.2]];
  const t = [[0.96, 1.98, 0.55], [0.96, 1.98, 1.7], [-0.96, 1.98, 1.7], [-0.96, 1.98, 0.55]];
  k.loft('paint', [b, t], 0xf6f7fa);
  k.panel('glass', [b[3], b[0], t[0], t[3]], [0.05, 0.95, 0.1, 0.92], 0x2f74b8);
  k.panel('glass', [b[0], b[1], t[1], t[0]], [0.08, 0.7, 0.15, 0.9], 0x2f74b8);
  k.panel('glass', [b[3], b[2], t[2], t[3]], [0.08, 0.7, 0.15, 0.9], 0x2f74b8);
  k.midZ = 0;
  k.cyl('sirenA', [-0.5, 2.1, 1.15], 0.17, 0.22, 'y', 0xff2020, { seg: 10 });
  k.cyl('sirenB', [0.5, 2.1, 1.15], 0.17, 0.22, 'y', 0x2a50ff, { seg: 10 });
  k.box('matte', [0, 2.4, 1.5], [0.04, 0.9, 0.04], kBlack);
  pair((s) => {
    k.box('matte', [s * W * 0.99, 0.74, 0.5], [0.04, 0.14, 3.2], 0x1f3f9a);
    outboard(k, s * 0.45, L, 0.74);
  });
  return k;
}

// Varnished motor cruiser.
export function woodenBoat() {
  const k = new Kit();
  const L = 2.65;
  const W = 1.15;
  const wood = 0xb8791c;
  hull(k, [[-L, 0.05, 0.98], [-L + 0.4, W * 0.44, 0.94], [-L * 0.4, W * 0.86, 0.88], [0.2, W, 0.84], [L, W * 0.78, 0.86]], 0xe9e4d2, { deck: wood, stripe: 0x8a5410 });
  for (let i = -3; i <= 3; i++) k.box('matte', [i * 0.19, 0.93, -0.9], [0.02, 0.02, 1.9], 0x7a4a10);
  k.box('matte', [0, 0.9, 0.9], [1.6, 0.06, 1.9], 0x5a3410);
  for (const z of [0.75, 1.7]) k.bevelBox('matte', [0, 1.02, z], [1.5, 0.22, 0.44], 0.05, 0xd9a24a);
  k.quad('glass', [-0.95, 0.9, -0.12], [0.95, 0.9, -0.12], [0.8, 1.36, 0.2], [-0.8, 1.36, 0.2], 0x2c8a86);
  k.blob('matte', [0.12, 1.02, -0.85], [0.26, 0.2, 0.95], 0xf2efe6, { seg: 8, rows: 4, from: -0.4 }); // rolled sail
  addCrew(k, -0.4, 1.08, 0.75, 0xc23a2a);
  addCrew(k, 0.4, 1.08, 0.75, 0x2a5ac2);
  steeringWheel(k, -0.4, 1.22, 0.3);
  k.box('matte', [0, 1.4, L - 0.15], [0.03, 0.9, 0.03], 0x7a4a10);
  k.box('matte', [0.2, 1.68, L - 0.12], [0.4, 0.26, 0.02], 0xd02020);
  return k;
}

export function motorYacht() {
  const k = new Kit();
  const L = 5.6;
  const W = 1.95;
  hull(k, [[-L, 0.06, 1.7], [-L + 0.6, W * 0.45, 1.62], [-L * 0.62, W * 0.84, 1.5], [-L * 0.3, W, 1.4], [L * 0.8, W, 1.3], [L, W * 0.82, 1.28]], 0xf4f5f8, { draft: 0.6, deck: 0xb9bec6, stripe: 0x2f62b0 });
  k.loft('paint', [
    [[1.6, 1.38, -2.3], [1.6, 1.38, 4.7], [-1.6, 1.38, 4.7], [-1.6, 1.38, -2.3]],
    [[1.45, 2.55, -1.45], [1.45, 2.55, 4.5], [-1.45, 2.55, 4.5], [-1.45, 2.55, -1.45]],
  ], 0xf6f7fa);
  pair((s) => {
    for (let i = 0; i < 8; i++) k.box('glass', [s * 1.54, 2.0, -1.2 + i * 0.72], [0.06, 0.6, 0.54], 0x1c3f8a, { rz: s * 0.12 });
    for (const z of [-0.4, 3.2]) k.box('glass', [s * 0.72, 2.57, z], [0.86, 0.05, 1.2], 0x1b2e66);
    k.box('matte', [s * 1.86, 1.72, 0.3], [0.03, 0.03, 8.0], kChrome);
    for (let i = 0; i < 8; i++) k.box('matte', [s * 1.86, 1.56, -3.6 + i * 1.12], [0.03, 0.34, 0.03], kChrome);
  });
  k.quad('glass', [-1.45, 1.55, -2.22], [1.45, 1.55, -2.22], [1.32, 2.46, -1.56], [-1.32, 2.46, -1.56], 0x1c3f8a);
  k.box('matte', [0, 2.6, 1.5], [0.24, 0.06, 5.8], 0x9aa0a8);
  k.box('matte', [0, 3.2, 1.2], [0.06, 1.3, 0.06], kChrome);
  k.box('matte', [0, 3.6, 1.2], [1.1, 0.08, 0.12], 0xe8eaee);
  k.box('glow', [0, 3.9, 1.2], [0.1, 0.1, 0.1], 0xffffff);
  return k;
}

export function trawler() {
  const k = new Kit();
  const L = 5.7;
  const W = 2.05;
  hull(k, [[-L, 0.06, 2.1], [-L + 0.7, W * 0.55, 1.95], [-L * 0.6, W * 0.92, 1.7], [-L * 0.2, W, 1.5], [L * 0.8, W, 1.5], [L, W * 0.72, 1.6]], 0x6a655c, { draft: 0.6, deck: 0x8f8674, stripe: 0x8a4a26 });
  k.box('paint', [0, 2.3, -2.4], [2.9, 1.6, 1.5], 0xb4ac98);
  k.box('glass', [0, 2.65, -3.16], [2.6, 0.56, 0.03], 0x2a3340);
  pair((s) => {
    k.box('glass', [s * 1.46, 2.65, -2.4], [0.03, 0.5, 1.1], 0x2a3340);
    k.box('glow', [s * 1.35, 3.2, -2.9], [0.16, 0.16, 0.16], s < 0 ? 0xff2020 : 0x20e040);
    k.box('matte', [s * 2.0, 1.75, 1.0], [0.1, 0.4, 6.6], 0x5a554c);
    k.cyl('matte', [s * 1.55, 1.8, -4.0 + (s + 1) * 3.6], 0.3, 0.4, 'y', 0x26272b, { seg: 12 });
  });
  k.box('paint', [0, 3.14, -2.4], [3.1, 0.1, 1.8], 0x7a7466);
  k.bevelBox('matte', [0, 1.78, 0.6], [2.4, 0.6, 3.4], 0.08, 0x7c6a4c); // cargo hatch
  for (let i = 0; i < 9; i++) k.box('matte', [0, 2.1, -0.95 + i * 0.38], [2.3, 0.04, 0.12], 0x55483a);
  k.cyl('matte', [0, 3.6, -1.5], 0.1, 3.2, 'y', 0xd0a030, { seg: 8 });
  k.box('matte', [0, 3.4, 1.4], [0.16, 0.16, 6.0], 0xd0a030, { rx: -0.12 }); // boom
  pair((s) => k.box('matte', [s * 0.34, 2.2, 4.4], [0.12, 0.12, 3.2], 0xd0a030));
  k.cyl('matte', [0.8, 3.6, -2.0], 0.2, 0.9, 'y', 0x26272b, { seg: 10 });
  return k;
}

export function barge({ coal = true } = {}) {
  const k = new Kit();
  const L = 8.7;
  const W = 1.92;
  const c = coal ? 0x3f7288 : 0x4a7a58;
  hull(k, [[-L, 0.1, 1.7], [-L + 0.9, W * 0.55, 1.6], [-L + 1.9, W, 1.45], [L - 0.8, W, 1.35], [L, W * 0.66, 1.35]], c, { draft: 0.6, deck: shade(c, 0.9), stripe: shade(c, 0.6) });
  const z0 = -L + 2.2;
  const z1 = L - 4.2;
  const mid = (z0 + z1) / 2;
  pair((s) => k.box('paint', [s * 1.62, 1.75, mid], [0.12, 0.7, z1 - z0], shade(c, 0.8)));
  for (const z of [z0, z1]) k.box('paint', [0, 1.75, z], [3.3, 0.7, 0.12], shade(c, 0.8));
  if (coal) {
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    k.box('matte', [0, 1.7, mid], [3.1, 0.5, z1 - z0 - 0.1], 0x202124);
    for (let i = 0; i < 110; i++) {
      const x = (rnd() - 0.5) * 2.8;
      k.box('matte', [x, 1.95 + rnd() * 0.15 + (1.4 - Math.abs(x)) * 0.25, z0 + 0.3 + rnd() * (z1 - z0 - 0.6)], [0.3 + rnd() * 0.35, 0.3, 0.3 + rnd() * 0.35], [0x17181a, 0x26282c, 0x383b40][i % 3], { rx: rnd() * 3, ry: rnd() * 3 });
    }
  } else {
    for (let i = 0; i < 2; i++) {
      const len = (z1 - z0) / 2 - 0.25;
      const zc = z0 + (z1 - z0) * (0.25 + 0.5 * i);
      k.loft('matte', [-len / 2, len / 2].map((dz) => [[1.55, 2.05], [1.4, 2.25], [0, 2.4], [-1.4, 2.25], [-1.55, 2.05]].map(([x, y]) => [x, y, zc + dz])), 0x9aa09c);
      for (let j = 0; j < 13; j++) k.box('matte', [0, 2.36, zc - len / 2 + (len * (j + 0.5)) / 13], [2.7, 0.06, 0.07], 0x757b77);
    }
  }
  // Wheelhouse, funnel and deck gear
  k.box('paint', [0, 1.95, L - 3.0], [3.1, 1.2, 1.7], 0xf2f3f5);
  k.box('paint', [0, 2.95, L - 3.0], [2.2, 0.9, 1.3], 0xf2f3f5);
  k.box('glass', [0, 3.0, L - 3.66], [2.0, 0.5, 0.03], kGlass);
  pair((s) => {
    k.box('glass', [s * 1.11, 3.0, L - 3.0], [0.03, 0.46, 1.0], kGlass);
    for (const z of [-3.4, -2.7]) k.box('glass', [s * 1.56, 2.05, L + z], [0.03, 0.4, 0.4], kGlass);
    k.box('glow', [s * 1.3, 3.0, L - 3.6], [0.16, 0.16, 0.16], s < 0 ? 0xff2020 : 0x20e040);
    k.box('matte', [s * 0.36, 1.7, -L + 1.3], [0.2, 0.3, 0.5], 0x2b2d31);
  });
  k.box('paint', [0, 3.44, L - 3.0], [2.4, 0.08, 1.5], 0xd8dade);
  k.cyl('matte', [0, 2.6, L - 1.7], 0.36, 1.7, 'y', 0x202226, { seg: 12 });
  k.cyl('matte', [0, 3.0, L - 1.7], 0.38, 0.3, 'y', 0xc83a20, { seg: 12 });
  k.box('matte', [0, 3.9, L - 3.2], [0.05, 1.0, 0.05], 0x55585e);
  k.box('glow', [0, 2.1, -L + 1.8], [0.14, 0.14, 0.14], 0xffd23c);
  return k;
}
