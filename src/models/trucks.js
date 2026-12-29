// Lorries, the school bus, construction and army vehicles, modelled from the original sprites.

import { Kit } from './kit.js';
import { cabin, pair, shade, grille, wheels, pickup, wagon, kGlass, kChrome, kTrim, kBlack, kLamp, kAmber } from './cars.js';

const kCamo = 0x3f7a2c;
const kArmy = 0x3c6b28;

function truckWheels(k, W, zs, r, { double = [], style = 'truck' } = {}) {
  zs.forEach((z, i) => {
    k.axles(W - 0.18, [z], r, { w: 0.36, style, steer: i === 0 });
    if (double.includes(i)) k.axles(W - 0.58, [z], r, { w: 0.32, style, steer: false });
  });
}

function tailLamps(k, W, L, y = 0.85) {
  pair((s) => {
    k.box('brake', [s * (W - 0.3), y, L + 0.01], [0.42, 0.18, 0.07], 0xff0000);
    k.box('glow', [s * (W - 0.62), y, L + 0.01], [0.14, 0.16, 0.06], kAmber);
    k.box('matte', [s * (W - 0.35), y - 0.42, L - 0.04], [0.5, 0.5, 0.04], kBlack);
  });
  k.box('matte', [0, y - 0.05, L], [W * 1.7, 0.12, 0.08], kTrim);
}

const roofLamps = (k, w, y, z, n = 3) => {
  for (let i = 0; i < n; i++) k.box('glow', [((i / (n - 1)) * 2 - 1) * w, y, z], [0.16, 0.08, 0.1], 0xffd23c);
};

function mirrors(k, x, y, z) {
  pair((s) => {
    k.box('matte', [s * (x + 0.14), y + 0.25, z], [0.28, 0.04, 0.05], kBlack);
    k.box('paint', [s * (x + 0.28), y, z], [0.12, 0.52, 0.16], kChrome);
  });
}

// American long-nosed tractor. front: z of the bumper. Returns the z of the back of the cab.
function tractor(k, c, W, front) {
  const nose = front + 0.2;
  const cab = front + 1.75;
  const back = cab + 1.5;
  // Bonnet, narrower than the fenders
  k.bevelBox('paint', [0, 1.3, (nose + cab) / 2], [W * 1.12, 1.0, cab - nose], 0.12, c);
  k.box('paint', [0, 1.82, (nose + cab) / 2], [0.1, 0.05, cab - nose - 0.1], kChrome);
  pair((s) => {
    k.bevelBox('paint', [s * W * 0.76, 0.98, nose + 0.72], [W * 0.46, 0.46, 1.5], 0.12, shade(c, 0.92), { endTaper: 0.12 });
    k.cyl('paint', [s * W * 0.72, 1.2, nose + 0.0], 0.2, 0.16, 'z', kChrome, { seg: 12 });
    k.cyl('glow', [s * W * 0.72, 1.2, nose - 0.09], 0.16, 0.03, 'z', kLamp, { seg: 12 });
    // Exhaust stacks, fuel tanks, steps
    k.cyl('paint', [s * W * 0.92, 2.2, back + 0.12], 0.09, 2.6, 'y', kChrome, { seg: 10 });
    k.cyl('matte', [s * W * 0.92, 1.9, back + 0.12], 0.13, 1.1, 'y', 0x8b9097, { seg: 10 });
    k.cyl('paint', [s * W * 0.8, 0.72, cab + 0.75], 0.32, 1.3, 'z', kChrome, { seg: 14 });
    k.box('matte', [s * W * 0.9, 0.98, cab + 0.4], [0.3, 0.05, 0.7], kTrim);
  });
  // Cab and sleeper
  k.bevelBox('paint', [0, 1.45, (cab + back) / 2], [W * 1.62, 0.95, back - cab], 0.08, c);
  cabin(k, { zf: cab, zr: back - 0.42, tf: cab + 0.28, tr: back - 0.42, y0: 1.9, y1: 2.88, w0: W * 0.8, w1: W * 0.74, color: c, side: [[0.1, 0.86]], rear: false });
  k.bevelBox('paint', [0, 2.1, back - 0.2], [W * 1.74, 1.9, 0.5], 0.1, shade(c, 0.78));
  k.box('paint', [0, 3.02, back - 0.42], [W * 1.4, 0.44, 0.7], c, { rx: -0.35 });
  roofLamps(k, W * 0.6, 2.95, cab + 0.45, 5);
  mirrors(k, W * 0.82, 2.25, cab + 0.2);
  grille(k, -nose, { w: W * 0.94, y: 1.28, h: 0.78, bars: 7, z: 0 });
  k.bevelBox('paint', [0, 0.62, front + 0.08], [W * 1.96, 0.36, 0.24], 0.07, kChrome);
  k.box('matte', [0, 0.66, front - 0.05], [0.56, 0.15, 0.02], 0xf4f4ee);
  return back;
}

const chassis = (k, W, z0, z1) => {
  pair((s) => k.box('matte', [s * 0.42, 0.78, (z0 + z1) / 2], [0.16, 0.26, z1 - z0], 0x2a2c30));
  for (let z = z0 + 0.4; z < z1; z += 0.9) k.box('matte', [0, 0.78, z], [0.8, 0.14, 0.12], 0x2a2c30);
};

export function semi(c = 0x2f74dc, box = 0x2b2fb4) {
  const k = new Kit();
  const W = 2.0;
  const L = 6.75;
  const back = tractor(k, c, W, -L);
  chassis(k, W, back - 0.5, L - 0.1);
  const z0 = back + 0.42;
  k.bevelBox('paint', [0, 2.3, (z0 + L) / 2], [W * 1.98, 2.55, L - z0], 0.07, box);
  // Ribs, corner posts and a stripe
  for (let i = 1; i < 14; i++) pair((s) => k.box('paint', [s * W * 0.995, 2.3, z0 + ((L - z0) * i) / 14], [0.03, 2.3, 0.06], shade(box, 0.8)));
  for (let i = 1; i < 4; i++) k.box('paint', [0, 3.59, z0 + ((L - z0) * i) / 4], [W * 1.9, 0.03, 0.06], shade(box, 0.72));
  pair((s) => {
    k.box('paint', [s * W * 1.0, 1.35, (z0 + L) / 2], [0.03, 0.14, L - z0 - 0.1], 0xdfe4f2);
    k.box('paint', [s * 0.5, 2.3, L + 0.015], [0.05, 2.3, 0.05], kChrome);
    k.box('paint', [s * 0.2, 1.6, L + 0.03], [0.3, 0.06, 0.05], kChrome);
    k.box('glow', [s * W * 0.9, 3.5, z0 - 0.02], [0.14, 0.09, 0.05], 0xffd23c);
    k.box('matte', [s * W * 0.72, 0.6, z0 + 1.3], [0.1, 0.95, 0.12], kTrim);
  });
  k.box('matte', [0, 2.3, L + 0.012], [0.04, 2.35, 0.03], kBlack);
  tailLamps(k, W, L);
  truckWheels(k, W, [-L + 0.98, back - 0.35, back + 0.72, L - 2.1, L - 1.0], 0.54, { double: [1, 2, 3, 4] });
  return k;
}

export function bobtail(c) {
  const k = new Kit();
  const W = 1.72;
  const L = 4.15;
  const back = tractor(k, c, W, -L);
  chassis(k, W, back - 0.3, L);
  // Fifth wheel, tanks and mudflaps
  k.cyl('matte', [0, 1.06, 2.1], 0.58, 0.12, 'y', 0x3a3c41, { seg: 16 });
  k.box('matte', [0, 1.13, 2.45], [0.26, 0.02, 0.6], kBlack);
  k.box('matte', [0, 1.0, back + 0.45], [1.1, 0.5, 0.4], 0x4a4d53);
  pair((s) => {
    k.cyl('matte', [s * 0.75, 1.0, back + 0.5], 0.2, 0.5, 'x', 0x8f949c, { seg: 10 });
    for (const z of [1.65, 2.95]) k.bevelBox('paint', [s * (W - 0.42), 1.2, z], [0.72, 0.05, 0.9], 0.02, kChrome);
  });
  tailLamps(k, W, L, 0.9);
  truckWheels(k, W, [-L + 0.98, 1.65, 2.95], 0.54, { double: [1, 2] });
  return k;
}

// Flat-fronted cab, used by the box truck, the tanker and the army lorries.
function cabOver(k, c, W, front, { army = false } = {}) {
  const back = front + 2.1;
  k.bevelBox('paint', [0, 1.12, front + 1.1], [W * 1.8, 0.9, 1.9], 0.1, c);
  cabin(k, { zf: front + 0.16, zr: back, tf: front + 0.42, tr: back - 0.1, y0: 1.52, y1: 2.72, w0: W * 0.89, w1: W * 0.82, color: c, side: [[0.08, 0.6]], rear: false });
  roofLamps(k, W * 0.55, 2.76, front + 0.62, army ? 2 : 3);
  pair((s) => {
    k.box('paint', [s * W * 0.66, 0.98, front + 0.13], [0.56, 0.28, 0.08], kTrim);
    k.box('glow', [s * W * 0.66, 0.98, front + 0.09], [0.46, 0.2, 0.05], kLamp);
    k.box('glow', [s * W * 0.86, 1.32, front + 0.17], [0.14, 0.12, 0.1], kAmber);
    k.box('matte', [s * W * 0.905, 1.4, front + 1.45], [0.03, 1.3, 0.025], kBlack);
    k.box('paint', [s * W * 0.91, 1.42, front + 1.2], [0.05, 0.05, 0.2], army ? kBlack : kChrome);
    k.box('matte', [s * W * 0.86, 0.6, front + 1.75], [0.3, 0.06, 0.5], kTrim);
    k.box('matte', [s * 0.4, 1.58, front + 0.16], [0.7, 0.025, 0.03], kBlack, { rz: 0.1 });
  });
  k.box('matte', [0, 1.2, front + 0.12], [W * 0.9, 0.3, 0.06], 0x15161a);
  for (let i = 0; i < 3; i++) k.box('paint', [0, 1.1 + i * 0.1, front + 0.08], [W * 0.86, 0.03, 0.03], army ? shade(c, 0.7) : kChrome);
  k.bevelBox(army ? 'matte' : 'paint', [0, 0.62, front + 0.1], [W * 1.9, 0.34, 0.24], 0.06, army ? 0x26301c : kTrim);
  k.box('matte', [0, 0.64, front - 0.03], [0.56, 0.15, 0.02], 0xf4f4ee);
  mirrors(k, W * 0.88, 2.05, front + 0.4);
  if (army) star(k, [0, 2.735, front + 1.35], 0.34);
  return back;
}

// White star lying flat.
function star(k, [x, y, z], r) {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const p = (ang, rad) => [x + Math.sin(ang) * rad, y, z - Math.cos(ang) * rad];
    k.quad('matte', [x, y, z], p(a - Math.PI / 5, r * 0.4), p(a, r), p(a + Math.PI / 5, r * 0.4), 0xf0f0ea);
  }
}

export function boxTruck(c = 0xf2f3f5) {
  const k = new Kit();
  const W = 2.0;
  const L = 5.2;
  const back = cabOver(k, c, W, -L);
  chassis(k, W, back - 0.4, L - 0.1);
  const z0 = back + 0.25;
  k.bevelBox('paint', [0, 2.32, (z0 + L) / 2], [W * 1.98, 2.6, L - z0], 0.08, c);
  for (let i = 1; i < 4; i++) k.box('paint', [0, 3.625, z0 + ((L - z0) * i) / 4], [W * 1.9, 0.02, 0.05], 0xb9bcc2);
  pair((s) => {
    k.box('matte', [s * W * 0.995, 1.2, (z0 + L) / 2], [0.03, 0.12, L - z0 - 0.1], 0xd02828);
    k.box('matte', [s * W * 0.995, 0.78, (z0 + L) / 2 - 0.5], [0.05, 0.3, 3], 0xa9adb4);
    k.box('glow', [s * W * 0.9, 3.5, z0 - 0.01], [0.16, 0.1, 0.05], 0xffd23c);
  });
  for (let i = 0; i < 9; i++) k.box('paint', [0, 1.25 + i * 0.25, L + 0.015], [W * 1.7, 0.025, 0.03], 0xb4b8bf); // roller door
  k.box('paint', [0, 1.2, L + 0.04], [0.4, 0.06, 0.06], kChrome);
  k.box('matte', [0, 2.95, z0 - 0.12], [1.5, 0.7, 0.3], 0xd4d7db); // cooler
  tailLamps(k, W, L);
  truckWheels(k, W, [-L + 1.15, L - 1.75], 0.54, { double: [1] });
  return k;
}

export function schoolBus(c = 0xffb400) {
  const k = new Kit();
  const W = 1.98;
  const L = 4.5;
  const cab = -L + 1.55;
  k.box('matte', [0, 0.62, 0], [W * 1.8, 0.2, L * 1.94], 0x141518);
  // Bonnet and fenders
  k.bevelBox('paint', [0, 1.28, -L + 0.85], [W * 1.24, 0.8, 1.55], 0.16, c);
  pair((s) => {
    k.bevelBox('paint', [s * W * 0.76, 1.08, -L + 0.85], [W * 0.46, 0.56, 1.55], 0.14, c, { endTaper: 0.1 });
    k.cyl('paint', [s * W * 0.76, 1.12, -L + 0.06], 0.2, 0.1, 'z', kChrome, { seg: 12 });
    k.cyl('glow', [s * W * 0.76, 1.12, -L + 0.0], 0.16, 0.03, 'z', kLamp, { seg: 12 });
  });
  grille(k, L - 0.08, { w: 1.5, y: 1.2, h: 0.5, bars: 5 });
  k.bevelBox('matte', [0, 0.66, -L + 0.04], [W * 1.96, 0.3, 0.2], 0.05, kBlack);
  // Body with a rounded roof
  const sec = (z) => [[W, 0.72], [W, 2.55], [W * 0.88, 2.9], [W * 0.5, 3.06], [-W * 0.5, 3.06], [-W * 0.88, 2.9], [-W, 2.55], [-W, 0.72]].map(([x, y]) => [x, y, z]);
  k.loft('paint', [sec(cab), sec(L)], (i, j) => (j === 3 ? 0xffd05a : c));
  k.box('glass', [0, 2.16, cab - 0.012], [W * 1.76, 0.78, 0.02], kGlass);
  k.box('matte', [0, 2.16, cab - 0.02], [0.05, 0.8, 0.03], kBlack);
  pair((s) => {
    for (let i = 0; i < 7; i++) k.box('glass', [s * (W + 0.004), 2.1, cab + 0.55 + i * 0.8], [0.02, 0.66, 0.62], kGlass);
    for (const y of [0.98, 1.36, 1.68]) k.box('matte', [s * (W + 0.01), y, (cab + L) / 2], [0.03, 0.06, L - cab - 0.06], kBlack);
    k.box('glass', [s * 0.86, 2.1, L + 0.01], [0.7, 0.66, 0.02], kGlass);
    k.box('glow', [s * W * 0.72, 2.82, cab - 0.03], [0.26, 0.18, 0.06], 0xffa21c);
    k.box('glow', [s * W * 0.48, 2.9, cab - 0.03], [0.2, 0.16, 0.06], 0xff3020);
    k.box('brake', [s * W * 0.78, 1.24, L + 0.02], [0.36, 0.24, 0.06], 0xff0000);
    k.box('glow', [s * W * 0.78, 1.52, L + 0.02], [0.36, 0.14, 0.06], kAmber);
  });
  k.box('glass', [0, 1.9, L + 0.01], [0.74, 1.1, 0.02], kGlass); // emergency door
  k.box('matte', [0, 1.6, L + 0.0], [0.9, 1.8, 0.02], shade(c, 0.85));
  k.bevelBox('matte', [0, 0.7, L + 0.05], [W * 1.96, 0.3, 0.16], 0.05, kBlack);
  for (const z of [-1.2, 2.2]) k.box('paint', [0, 3.09, z], [0.66, 0.09, 0.66], shade(c, 0.86)); // roof hatches
  // Stop sign on the left
  k.cyl('matte', [-W - 0.06, 1.75, cab + 0.35], 0.26, 0.03, 'x', 0xd81e1e, { seg: 8 });
  k.box('matte', [W + 0.01, 1.62, cab + 0.36], [0.02, 1.6, 0.56], 0x191a1d); // folding door
  mirrors(k, W * 0.96, 2.05, cab - 0.1);
  truckWheels(k, W, [-L + 0.92, L - 1.7], 0.54, { double: [1] });
  return k;
}

function tank(k, W, z0, z1, { y = 1.95, r = 1.22, color = 0x9da1a8 } = {}) {
  const mid = (z0 + z1) / 2;
  const len = z1 - z0;
  const sx = (W * 0.97) / r;
  const ringAt = (z, s) => Array.from({ length: 18 }, (_, i) => {
    const a = ((i + 0.5) / 18) * Math.PI * 2;
    return [Math.cos(a) * r * sx * s, y + Math.sin(a) * r * s, z];
  });
  k.loft('paint', [ringAt(z0, 0.72), ringAt(z0 + 0.22, 0.96), ringAt(z0 + 0.5, 1), ringAt(z1 - 0.5, 1), ringAt(z1 - 0.22, 0.96), ringAt(z1, 0.72)], color);
  for (let i = 1; i < 5; i++) k.loft('paint', [ringAt(z0 + (len * i) / 5 - 0.04, 1.015), ringAt(z0 + (len * i) / 5 + 0.04, 1.015)], shade(color, 0.78));
  // Catwalk with hatches
  k.box('matte', [0, y + r + 0.05, mid], [0.62, 0.05, len * 0.86], 0x6d7178);
  for (let i = 0; i < 4; i++) k.cyl('paint', [0, y + r + 0.13, z0 + (len * (i + 0.8)) / 4.6], 0.2, 0.12, 'y', 0xd0d4da, { seg: 10 });
  pair((s) => {
    k.box('matte', [s * 0.3, y + r + 0.3, mid], [0.03, 0.03, len * 0.84], 0xc9ccd2);
    k.box('matte', [s * W * 0.8, y - r * 0.95, mid], [0.12, 0.3, len * 0.9], 0x3a3d43);
    k.box('matte', [s * 0.2, y - 0.1, z1 + 0.02], [0.04, 2.1, 0.05], 0xc9ccd2);
  });
  for (let i = 0; i < 7; i++) k.box('matte', [0, y - 1.05 + i * 0.32, z1 + 0.02], [0.4, 0.035, 0.05], 0xc9ccd2);
}

export function tankerTruck(c = 0x63d06a) {
  const k = new Kit();
  const W = 2.0;
  const L = 5.2;
  const back = cabOver(k, c, W, -L);
  chassis(k, W, back - 0.4, L - 0.1);
  tank(k, W, back + 0.18, L - 0.06);
  tailLamps(k, W, L, 0.9);
  k.box('matte', [0.9, 1.35, L + 0.02], [0.5, 0.3, 0.03], 0xe37a1c); // hazard plate
  truckWheels(k, W, [-L + 1.15, L - 2.5, L - 1.3], 0.54, { double: [1, 2] });
  return k;
}

// Parked tank trailer on its legs.
export function tankTrailer() {
  const k = new Kit();
  const W = 1.85;
  const L = 3.55;
  chassis(k, W, -L + 0.3, L - 0.1);
  tank(k, W, -L, L - 0.06);
  tailLamps(k, W, L, 0.9);
  pair((s) => {
    k.box('matte', [s * 0.95, 0.45, -L + 1.0], [0.14, 0.9, 0.14], 0x3a3d43);
    k.box('matte', [s * 0.95, 0.03, -L + 1.0], [0.4, 0.06, 0.4], 0x3a3d43);
  });
  k.box('matte', [0, 0.7, -L + 0.1], [0.4, 0.14, 0.7], 0x3a3d43);
  truckWheels(k, W, [L - 2.0, L - 0.85], 0.5, { double: [0, 1] });
  k.wheels.forEach((w) => (w.steer = false));
  return k;
}

export function armyTruck({ missiles = false } = {}) {
  const k = new Kit();
  const W = 2.0;
  const L = 5.2;
  const c = kArmy;
  const back = cabOver(k, c, W, -L, { army: true });
  chassis(k, W, back - 0.4, L - 0.1);
  const z0 = back + 0.25;
  const mid = (z0 + L) / 2;
  k.box('matte', [0, 1.16, mid], [W * 1.98, 0.22, L - z0], shade(c, 0.8));
  if (!missiles) {
    // Canvas cover over hoops
    const sec = (z, sag) => [[W * 0.97, 1.25], [W * 0.97, 2.75 - sag], [W * 0.74, 3.12 - sag], [-W * 0.74, 3.12 - sag], [-W * 0.97, 2.75 - sag], [-W * 0.97, 1.25]].map(([x, y]) => [x, y, z]);
    const rings = [];
    for (let i = 0; i <= 8; i++) rings.push(sec(z0 + ((L - z0) * i) / 8, i % 2 ? 0.09 : 0));
    k.loft('matte', rings, (i, j) => (i % 2 ? 0x3e8a30 : 0x388028));
    for (let i = 0; i <= 8; i += 2) k.box('matte', [0, 3.13, z0 + ((L - z0) * i) / 8], [W * 1.5, 0.03, 0.08], 0x7a7a34);
    pair((s) => {
      k.box('matte', [s * W * 0.985, 2.0, mid], [0.03, 0.07, L - z0], 0x7a7a34);
      k.box('matte', [s * W * 0.99, 1.4, mid], [0.05, 0.34, L - z0], shade(c, 0.85));
    });
    k.box('matte', [0, 1.95, L + 0.01], [1.9, 1.3, 0.02], 0x1b2414);
  } else {
    pair((s) => {
      const x = s * W * 0.5;
      const len = L - z0 + 1.0;
      const zc = L - 0.35 - len / 2;
      k.cyl('paint', [x, 2.05, zc], 0.52, len, 'z', 0x9a9ea4, { seg: 14 });
      k.cyl('paint', [x, 2.05, zc - len / 2 - 0.55], 0.06, 1.1, 'z', 0x7c8086, { seg: 14, r2: 0.52 });
      for (const f of [-0.3, 0.05, 0.3]) k.cyl('paint', [x, 2.05, zc + len * f], 0.53, 0.07, 'z', f ? 0x6d7177 : 0xb02a22, { seg: 14 });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4 + 0.125) * Math.PI * 2;
        k.box('matte', [x + Math.cos(a) * 0.62, 2.05 + Math.sin(a) * 0.62, L - 0.7], [0.5, 0.05, 0.75], 0x5c6066, { rz: a });
      }
      k.cyl('matte', [x, 2.05, L - 0.28], 0.4, 0.2, 'z', kBlack, { seg: 12 });
      for (const z of [z0 + 0.8, L - 1.6]) k.box('matte', [x, 1.45, z], [0.9, 0.4, 0.24], 0x2c4a1e);
    });
  }
  tailLamps(k, W, L, 0.95);
  truckWheels(k, W, [-L + 1.15, L - 2.7, L - 1.35], 0.58, { double: [1, 2], style: 'army' });
  return k;
}

export function armyPickup() {
  const c = kArmy;
  const k = pickup(c, { army: true });
  star(k, [0, 1.235, -1.8], 0.3);
  // Canvas over the bed
  const sec = (z, d = 0) => [[1.5, 1.32], [1.46, 1.9 - d], [1.05, 2.16 - d], [-1.05, 2.16 - d], [-1.46, 1.9 - d], [-1.5, 1.32]].map(([x, y]) => [x, y, z]);
  k.loft('matte', [sec(0.34), sec(0.9, 0.07), sec(1.45), sec(2.0, 0.07), sec(2.6)], (i, j) => [0x6b6426, 0x5e5822, 0x756d2c, 0x625b24][(i + j + 8) % 4]);
  return k;
}

// Open army car with a machine gun on a post.
export function gunJeep() {
  const c = kArmy;
  const k = pickup(c, { army: true, bed: 0x74713a });
  const gun = 0x24262a;
  for (let i = -3; i <= 3; i++) k.box('matte', [i * 0.34, 1.04, 1.7], [0.06, 0.05, 1.7], 0x55531f);
  k.box('matte', [0, 1.2, 0.72], [2.4, 0.4, 0.4], 0x8a5a24); // ammunition boxes
  for (const x of [-0.8, 0, 0.8]) k.box('matte', [x, 1.42, 0.72], [0.6, 0.06, 0.36], 0xb0722c);
  k.cyl('matte', [0, 1.55, 1.75], 0.07, 1.1, 'y', gun, { seg: 8 });
  k.box('matte', [0, 2.12, 1.7], [0.2, 0.22, 0.8], gun);
  k.cyl('matte', [0, 2.16, 0.8], 0.045, 1.2, 'z', gun, { seg: 8 });
  k.box('matte', [0.22, 2.08, 1.65], [0.26, 0.24, 0.3], 0x4a5530);
  k.box('matte', [0, 2.2, 1.28], [0.9, 0.56, 0.05], shade(c, 0.8));
  pair((s) => k.box('glow', [s * 0.75, 2.2, -0.55], [0.22, 0.16, 0.12], 0xffd23c));
  return k;
}

export function battleTank() {
  const k = new Kit();
  const W = 2.2;
  const L = 4.0;
  const c = 0x2f7a22;
  const mottled = (i, j) => [0x2f7a22, 0x276a1b, 0x3b8a2b][(i * 2 + j + 9) % 3];
  k.loft('matte', [
    [[1.4, 0.7, -L + 0.5], [1.5, 1.05, -L], [-1.5, 1.05, -L], [-1.4, 0.7, -L + 0.5]],
    [[1.5, 0.5, -L + 1.0], [1.95, 1.5, -L + 0.9], [-1.95, 1.5, -L + 0.9], [-1.5, 0.5, -L + 1.0]],
    [[1.5, 0.5, L - 0.6], [1.95, 1.55, L - 0.2], [-1.95, 1.55, L - 0.2], [-1.5, 0.5, L - 0.6]],
  ], mottled);
  pair((s) => {
    // Tracks: a rounded belt around road wheels
    const pts = [];
    const n = 9;
    for (let i = 0; i <= n; i++) pts.push([-L + 0.62 - Math.sin((i / n) * Math.PI) * 0.6, 0.62 - Math.cos((i / n) * Math.PI) * 0.6]);
    for (let i = 0; i <= n; i++) pts.push([L - 0.62 + Math.sin((i / n) * Math.PI) * 0.6, 0.62 + Math.cos((i / n) * Math.PI) * 0.6]);
    const side = (x) => pts.map(([z, y]) => [x, y, z]);
    k.loft('matte', [side(s * (W - 0.6)), side(s * W)], 0x1d1e20);
    for (let i = 0; i < 26; i++) {
      const z = -L + 0.6 + ((2 * L - 1.2) * i) / 25;
      for (const y of [0.02, 1.23]) k.box('matte', [s * (W - 0.3), y, z], [0.64, 0.05, 0.13], 0x35373b);
    }
    for (let i = 0; i < 6; i++) {
      const z = -L + 0.95 + i * ((2 * L - 1.9) / 5);
      k.cyl('matte', [s * (W + 0.01), 0.52, z], 0.44, 0.08, 'x', shade(c, 0.7), { seg: 14 });
      k.cyl('matte', [s * (W + 0.04), 0.52, z], 0.16, 0.08, 'x', 0x4c5058, { seg: 8 });
    }
    k.box('matte', [s * (W - 0.28), 1.36, 0], [0.62, 0.1, L * 1.9], shade(c, 0.85));
    k.box('glow', [s * 1.2, 1.32, -L + 0.36], [0.2, 0.14, 0.08], kLamp);
    k.box('brake', [s * 1.6, 1.3, L - 0.18], [0.24, 0.12, 0.06], 0xff0000);
  });
  // Turret and gun
  const oct = (y, r, z) => Array.from({ length: 10 }, (_, i) => {
    const a = ((i + 0.5) / 10) * Math.PI * 2;
    return [Math.cos(a) * r * 1.1, y, z + Math.sin(a) * r * 1.25];
  });
  k.loft('matte', [oct(1.5, 1.2, 0.5), oct(1.75, 1.3, 0.5), oct(2.3, 0.95, 0.6)], (i, j) => mottled(i, j));
  k.box('matte', [0, 1.95, -1.0], [0.8, 0.5, 0.6], shade(c, 0.8));
  k.cyl('matte', [0, 1.95, -2.7], 0.13, 3.2, 'z', shade(c, 0.65), { seg: 12 });
  k.cyl('matte', [0, 1.95, -4.15], 0.2, 0.42, 'z', 0x20241c, { seg: 12 });
  k.cyl('matte', [-0.45, 2.38, 0.75], 0.34, 0.18, 'y', shade(c, 0.7), { seg: 12 });
  k.cyl('matte', [0.5, 2.36, 0.9], 0.26, 0.12, 'y', shade(c, 0.7), { seg: 12 });
  k.box('matte', [0.5, 2.55, 0.5], [0.08, 0.1, 0.9], 0x202226);
  for (let i = 0; i < 5; i++) k.box('matte', [-0.9, 1.58, 2.3 + i * 0.22], [1.1, 0.05, 0.1], 0x16240f);
  k.cyl('matte', [0.95, 1.62, 3.0], 0.3, 0.14, 'y', 0x4c5058, { seg: 12 });
  for (let i = 0; i < 5; i++) k.box('matte', [0.72 + i * 0.16, 1.5, -2.5], [0.06, 0.08, 0.7], 0x16240f);
  k.box('matte', [0.9, 3.1, 1.4], [0.025, 1.6, 0.025], kBlack, { rx: 0.15 });
  return k;
}

export function bulldozer() {
  const k = new Kit();
  const L = 2.85;
  const c = 0xffcf10;
  pair((s) => {
    const x = s * 1.42;
    const belt = (dx) => [[-1.75, 0.1], [-2.05, 0.55], [-1.75, 1.0], [2.0, 1.0], [2.3, 0.55], [2.0, 0.1]].map(([z, y]) => [x + dx, y, z]);
    k.loft('matte', [belt(-0.34), belt(0.34)], 0x232428);
    for (let i = 0; i < 15; i++) for (const y of [0.06, 1.03]) k.box('matte', [x, y, -1.7 + i * 0.265], [0.72, 0.06, 0.11], 0x3c3e44);
    for (let i = 0; i < 5; i++) k.cyl('matte', [x + s * 0.35, 0.5, -1.55 + i * 0.85], 0.3, 0.06, 'x', 0xd6a90c, { seg: 12 });
    k.box('paint', [s * 1.35, 0.55, -2.15], [0.16, 0.2, 1.3], c); // blade arms
    k.cyl('paint', [s * 0.7, 1.0, -2.1], 0.07, 1.0, 'z', kChrome, { seg: 8 });
    k.box('glow', [s * 0.62, 1.72, -1.72], [0.24, 0.16, 0.08], kLamp);
    k.box('brake', [s * 0.8, 1.45, 2.1], [0.26, 0.14, 0.06], 0xff0000);
  });
  // Curved blade
  for (let i = 0; i < 4; i++) k.box('paint', [0, 0.28 + i * 0.32, -L + 0.12 + Math.abs(i - 1.6) * -0.09], [3.7, 0.36, 0.09], i ? 0xf2c40c : 0x9a9da3, { rx: (i - 1.5) * 0.24 });
  k.bevelBox('paint', [0, 1.28, -0.85], [1.9, 0.95, 1.9], 0.12, c); // engine
  for (let i = 0; i < 4; i++) pair((s) => k.box('matte', [s * 0.96, 1.2, -1.4 + i * 0.3], [0.03, 0.5, 0.14], 0x1a1b1e));
  k.box('matte', [0, 1.3, -1.82], [1.4, 0.7, 0.05], 0x1a1b1e);
  k.cyl('matte', [0.55, 2.1, -0.9], 0.08, 0.9, 'y', 0x2b2d31, { seg: 8 });
  k.box('paint', [0, 1.2, 1.15], [2.0, 0.9, 2.1], c);
  cabin(k, { zf: 0.22, zr: 1.95, tf: 0.3, tr: 1.9, y0: 1.62, y1: 2.85, w0: 0.98, w1: 0.94, color: c, roof: 0x55585e, side: [[0.08, 0.48], [0.54, 0.92]] });
  k.box('glow', [0, 2.94, 1.1], [0.2, 0.18, 0.2], 0xffa21c);
  return k;
}

export function dumpTruck() {
  const k = new Kit();
  const W = 1.95;
  const L = 3.75;
  const c = 0xffc21a;
  const front = -L;
  chassis(k, W, -L + 0.4, L - 0.2);
  k.bevelBox('paint', [0, 1.3, front + 0.85], [W * 1.86, 1.0, 1.55], 0.1, c);
  cabin(k, { zf: front + 0.2, zr: front + 1.75, tf: front + 0.4, tr: front + 1.7, y0: 1.75, y1: 2.85, w0: W * 0.86, w1: W * 0.8, color: c, side: [[0.12, 0.8]], rear: false });
  pair((s) => {
    for (const x of [0.6, 0.84]) {
      k.cyl('paint', [s * W * x, 1.12, front + 0.06], 0.17, 0.1, 'z', kTrim, { seg: 12 });
      k.cyl('glow', [s * W * x, 1.12, front + 0.0], 0.13, 0.03, 'z', kLamp, { seg: 12 });
    }
  });
  k.box('matte', [0, 1.2, front + 0.06], [1.3, 0.4, 0.05], 0x15161a);
  k.bevelBox('matte', [0, 0.72, front + 0.06], [W * 1.9, 0.34, 0.26], 0.06, 0x202226);
  mirrors(k, W * 0.86, 2.2, front + 0.45);
  // Tipper body, with a lip over the cab, full of coal
  const z0 = front + 1.95;
  pair((s) => {
    k.box('paint', [s * (W - 0.06), 1.95, (z0 + L) / 2], [0.14, 1.3, L - z0], c);
    for (let i = 0; i < 6; i++) k.box('paint', [s * (W + 0.03), 1.95, z0 + 0.4 + i * 0.95], [0.08, 1.25, 0.12], shade(c, 0.8));
  });
  k.box('paint', [0, 1.36, (z0 + L) / 2], [W * 1.9, 0.14, L - z0], shade(c, 0.8));
  k.box('paint', [0, 1.95, L - 0.06], [W * 1.94, 1.3, 0.12], shade(c, 0.92));
  k.box('paint', [0, 2.2, z0], [W * 1.94, 1.8, 0.12], c);
  k.box('paint', [0, 3.08, z0 - 0.5], [W * 1.94, 0.1, 1.1], c);
  for (let i = -5; i <= 5; i++) k.box('paint', [i * 0.33, 3.14, z0 - 0.5], [0.07, 0.05, 1.05], shade(c, 0.78));
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  k.box('matte', [0, 2.2, (z0 + L) / 2], [W * 1.82, 0.4, L - z0 - 0.2], 0x26272a);
  for (let i = 0; i < 70; i++) {
    const g = [0x1b1c1f, 0x2e3034, 0x43464c][i % 3];
    k.box('matte', [(rnd() - 0.5) * W * 1.6, 2.4 + rnd() * 0.2, z0 + 0.35 + rnd() * (L - z0 - 0.7)], [0.3 + rnd() * 0.3, 0.3, 0.3 + rnd() * 0.3], g, { rx: rnd() * 3, ry: rnd() * 3, rz: rnd() });
  }
  tailLamps(k, W, L, 0.95);
  truckWheels(k, W, [front + 1.05, L - 2.5, L - 1.2], 0.58, { double: [1, 2] });
  return k;
}

export { star, mirrors, kArmy, kCamo };
