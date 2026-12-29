// Wheels on their own, modelled all round, and the hubs they leave behind. Wheels on a vehicle
// (wheelGeometry in kit.js) only have an outside, as nobody sees the rest.

import { Kit, toGeometry } from './kit.js';

const kSeg = 18;
const kRubber = 0x1c1c20;
const kSteel = 0x7d8187;

const rims = { alloy: 0xb9bec6, steel: 0x8f9499, chrome: 0xe3e7ec, truck: 0xc9ccd0, white: 0xe9e6dc, army: 0x46542f, black: 0x34363a };
export const rimColor = (style) => rims[style] ?? rims.alloy;

// Turned on a lathe around X. profile: [x, radius] pairs; colors: one for each piece between them.
function lathe(k, profile, colors, seg = kSeg) {
  const rings = profile.map(([x, r]) => Array.from({ length: seg }, (_, i) => {
    const a = ((i + 0.5) / seg) * Math.PI * 2;
    return [x, Math.sin(a) * r, Math.cos(a) * r];
  }));
  k.loft('m', rings, (i) => colors[i], { caps: false });
}

const cache = new Map();
const cached = (key, build) => cache.get(key) ?? cache.set(key, build()).get(key);

// Around its centre, turning about X, with its outer side at +X.
export function looseWheel(r, w, style) {
  const key = `${r.toFixed(2)}/${w.toFixed(2)}/${style}`;
  return cached(key, () => {
    const k = new Kit();
    const h = w / 2;
    const rim = rimColor(style);
    const wall = style === 'white' ? 0xf1efe6 : 0x26262b;
    lathe(k, [
      [h * 0.4, r * 0.53], [h * 0.82, r * 0.62], [h * 0.9, r * 0.66], // rim, from the inside out
      [h, r * 0.82], [h * 0.86, r * 0.95], [h * 0.62, r], // outer side wall and shoulder
      [-h * 0.62, r], [-h * 0.86, r * 0.95], [-h, r * 0.82], // tread and inner side wall
      [-h * 0.9, r * 0.66], [-h * 0.82, r * 0.62], [-h * 0.2, r * 0.55], [h * 0.4, r * 0.53], // the hollow back
    ], [rim, rim, wall, wall, kRubber, kRubber, kRubber, 0x242428, 0x242428, kSteel, 0x5d6066, 0x5d6066]);
    // Tread blocks: two staggered rows
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      const at = (x, z) => [x * h, (r + 0.012) * c - z * d, (r + 0.012) * d + z * c];
      const [x0, x1] = i % 2 ? [-0.6, 0.05] : [-0.05, 0.6];
      const z = r * 0.12;
      k.quad('m', at(x0, -z), at(x1, -z), at(x1, z), at(x0, z), 0x4a4b51);
    }
    const x = h * 0.72;
    if (style === 'alloy' || style === 'black') {
      // Five spokes with gaps between them
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        k.box('m', [x, Math.sin(a) * r * 0.36, Math.cos(a) * r * 0.36], [h * 0.2, r * 0.17, r * 0.56], rim, { rx: -a });
      }
    } else {
      // A pressed steel disc with holes near its edge
      lathe(k, [[x * 0.7, r * 0.55], [x, r * 0.44], [x * 0.8, r * 0.2]], [rim, rim]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        k.box('m', [x * 0.92, Math.sin(a) * r * 0.45, Math.cos(a) * r * 0.45], [h * 0.22, r * 0.12, r * 0.12], 0x1b1c1f, { rx: -a });
      }
    }
    k.cyl('m', [x * 0.9, 0, 0], r * 0.21, h * 0.4, 'x', style === 'truck' ? 0x8b8f95 : rim, { seg: 10 });
    // The bore at the back, where it was bolted on
    k.cyl('m', [x * 0.9 - h * 0.21, 0, 0], r * 0.12, 0.01, 'x', 0x0c0c0e, { seg: 8 });
    return { key, r, w, geometry: toGeometry(k.parts.m) };
  });
}

// Brake disc, hub and bolts, where a wheel was. s: -1 left, 1 right.
export function hubGeometry(r, w, s) {
  return cached(`hub/${r.toFixed(2)}/${w.toFixed(2)}/${s}`, () => {
    const k = new Kit();
    const x = s * w * 0.46; // clear of the black disc that stands for the wheel arch
    k.cyl('m', [x, 0, 0], r * 0.52, w * 0.09, 'x', 0x8b8782, { seg: 16 });
    k.cyl('m', [x + s * w * 0.1, 0, 0], r * 0.26, w * 0.2, 'x', 0x54504c, { seg: 10 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      k.box('m', [x + s * w * 0.24, Math.sin(a) * r * 0.17, Math.cos(a) * r * 0.17], [w * 0.14, r * 0.06, r * 0.06], 0xc4c6c9);
    }
    k.box('m', [x, r * 0.3, r * 0.34], [w * 0.3, r * 0.34, r * 0.24], 0x3d3a38, { rx: 0.8 }); // caliper
    k.box('m', [0, 0, 0], [w * 0.9, r * 0.16, r * 0.16], 0x232326); // axle
    return toGeometry(k.parts.m);
  });
}
