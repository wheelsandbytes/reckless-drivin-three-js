// Pieces that come off vehicles. They lie flat, so Y is their thickness, and are about life size.
// Where a piece is nearly white it takes on the colour of the vehicle it came from.

import { Kit, toGeometry } from './kit.js';

const kInside = 0x2c2c2e;

// A dented sheet with an outer and an inner side: height(u, v), with u along X and v along Z, 0 to 1.
function sheet(k, w, d, height, { nx = 6, nz = 5, outline = () => 1 } = {}) {
  const at = (i, j, y) => {
    const v = j / nz;
    return [(i / nx - 0.5) * w * outline(v), height(i / nx, v) + y, (v - 0.5) * d];
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    k.quad('m', at(i, j, 0.02), at(i + 1, j, 0.02), at(i + 1, j + 1, 0.02), at(i, j + 1, 0.02), 0xf2f2f2);
    k.quad('m', at(i, j, -0.02), at(i + 1, j, -0.02), at(i + 1, j + 1, -0.02), at(i, j + 1, -0.02), kInside);
  }
}

const dent = (u, v, a, b, s) => Math.exp(-(((u - a) ** 2 + (v - b) ** 2) / s));

const builders = {
  // Half extents are in the order X, Y, Z.
  hood: { half: [1.05, 0.12, 0.6], build(k) {
    sheet(k, 2.1, 1.2, (u, v) => 0.1 * Math.sin(v * Math.PI) - 0.16 * dent(u, v, 0.62, 0.4, 0.05) + 0.09 * Math.abs(u - 0.4), { outline: (v) => 1 - 0.12 * v });
    k.box('m', [0, -0.03, 0.2], [1.5, 0.04, 0.08], 0x4a4a4c);
  } },
  // Outside up; the window frame is at -Z.
  door: { half: [0.58, 0.08, 0.72], build(k) {
    const T = 0.05;
    const y = 0;
    sheet(k, 1.14, 0.72, (u, v) => 0.05 * Math.sin(v * Math.PI) - 0.09 * dent(u, v, 0.35, 0.5, 0.06), { nx: 5, nz: 4 });
    k.parts.m.pos.forEach((_, i, p) => i % 3 === 2 && (p[i] += 0.36));
    k.box('m', [0, y - 0.05, 0.36], [1.02, 0.05, 0.6], 0x3a3a3d);
    for (const [x, z, w, d, ry] of [[0.02, -0.68, 0.72, 0.07, 0], [0.52, -0.32, 0.07, 0.72, 0], [-0.44, -0.34, 0.07, 0.78, 0.35]]) k.box('m', [x, y, z], [w, T, d], 0xe4e4e4, { ry: -ry });
    k.box('m', [0.38, 0.07, 0.12], [0.2, 0.04, 0.06], 0xd4d8de);
    k.box('m', [-0.05, -0.08, 0.3], [0.5, 0.05, 0.12], 0x1b1b1d); // armrest
  } },
  bumper: { half: [1.3, 0.1, 0.24], build(k) {
    const n = 8;
    const ring = (i) => {
      const t = (i / n) * 2 - 1;
      const z = 0.36 * t * t - 0.12 + 0.07 * Math.sin(i * 2.1);
      const y = 0.05 * Math.sin(i * 1.7);
      return [[0, -0.07], [0.1, -0.05], [0.1, 0.06], [0, 0.08]].map(([d, h]) => [t * 1.3, y + h, z + d]);
    };
    k.loft('m', Array.from({ length: n + 1 }, (_, i) => ring(i)), (i, side) => (side === 3 ? kInside : 0xf2f2f2));
    for (const s of [-1, 1]) k.box('m', [s * 0.6, 0, 0.12], [0.1, 0.06, 0.24], 0x55565a, { ry: s * 0.5 });
  } },
  // A torn scrap of bodywork
  scrap: { half: [0.24, 0.05, 0.18], build(k) {
    const p = [[-0.24, 0, -0.1], [-0.02, 0.07, -0.18], [0.24, -0.02, -0.04], [0.12, 0.05, 0.17], [-0.16, -0.03, 0.12]];
    for (let i = 1; i < 4; i++) {
      k.tri('m', p[0], p[i], p[i + 1], i === 2 ? 0xdadada : 0xf2f2f2);
      k.tri('m', ...[p[0], p[i], p[i + 1]].map(([x, y, z]) => [x, y - 0.012, z]), kInside);
    }
  } },
  glass: { half: [0.06, 0.01, 0.05], build(k) {
    k.tri('m', [-0.07, 0, -0.04], [0.06, 0.01, -0.05], [0.01, 0, 0.06], 0xffffff);
  } },
};

const cache = new Map();

// { key, half, geometry }
export function loosePart(shape) {
  if (!cache.has(shape)) {
    const k = new Kit();
    builders[shape].build(k);
    cache.set(shape, { key: shape, half: builders[shape].half, geometry: toGeometry(k.parts.m) });
  }
  return cache.get(shape);
}

export const looseShapes = Object.keys(builders);
