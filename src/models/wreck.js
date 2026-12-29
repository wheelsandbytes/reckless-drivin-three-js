// Turns a vehicle's model into its wreck: crushed, burnt, with parts and wheels missing. It works on
// any model, by position; cars also have a bonnet, doors and an engine to show, from kit.shell and
// kit.doors. Each wreck is one mesh, so it's cheaper to draw than the vehicle was.

import * as THREE from 'three';
import { Kit } from './kit.js';
import { hubGeometry } from './wheels.js';

export const wreckMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.12, side: THREE.DoubleSide, flatShading: true });
export const emberMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });

// What a triangle is made of decides how it burns.
const kPaint = 0;
const kDark = 1; // plastic, cloth, chassis
const kRubber = 2;
const kHole = 3; // black, whatever happens
const kShard = 4; // broken glass
const kLamp = 5;

// How each way to go looks. crush: how far the front is pushed in, in metres; roof: how much of the
// cabin's height is lost; lost: least and most wheels; open, gone: chance that a door is open or gone.
const causes = {
  blast: { heat: 0.94, crush: 0.1, roof: 0.34, crumple: 0.1, lost: [2, 4], open: 0.4, gone: 0.4, hood: 0.65, twist: 0.05, scraps: 5 },
  crash: { heat: 0.84, crush: 0.95, roof: 0.24, crumple: 0.09, lost: [1, 3], open: 0.4, gone: 0.2, hood: 0.3, twist: 0.03, scraps: 3 },
  offroad: { heat: 0.66, crush: 0.24, roof: 0.52, crumple: 0.11, lost: [1, 2], open: 0.35, gone: 0.15, hood: 0.2, twist: 0.07, scraps: 2 },
};
export const wreckCauses = Object.keys(causes);
export const kWreckSeeds = 3; // versions of each

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Smooth noise in space, -1 to 1.
const table = new Float32Array(4096);
for (let i = 0, s = 7; i < table.length; i++) table[i] = ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
const at = (x, y, z) => table[(Math.imul(x, 73) ^ Math.imul(y, 1787) ^ Math.imul(z, 409)) & 4095];
function noise(x, y, z) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  let u = x - i;
  let v = y - j;
  let w = z - k;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  w *= w * (3 - 2 * w);
  const a = at(i, j, k) * (1 - u) + at(i + 1, j, k) * u;
  const b = at(i, j + 1, k) * (1 - u) + at(i + 1, j + 1, k) * u;
  const c = at(i, j, k + 1) * (1 - u) + at(i + 1, j, k + 1) * u;
  const d = at(i, j + 1, k + 1) * (1 - u) + at(i + 1, j + 1, k + 1) * u;
  return (a * (1 - v) + b * v) * (1 - w) + (c * (1 - v) + d * v) * w;
}

const linear = (hex) => new THREE.Color(hex).toArray();
const kSoot = linear(0x191614);
const kRust = linear(0x74452a);
const kMetal = linear(0x77706a);
const kAsh = linear(0x8d877f);
const kGlassEdge = linear(0x9fb9bd);

// Triangles: 9 numbers in pos, and 3 in col and one in kind for each.
class Soup {
  constructor() {
    this.pos = [];
    this.col = [];
    this.kind = [];
  }

  tri(a, b, c, [r, g, b2], kind) {
    this.pos.push(...a, ...b, ...c);
    this.col.push(r, g, b2);
    this.kind.push(kind);
  }

  // skip(i): leaves triangle i out.
  add(geometry, kind, { matrix = null, skip = () => false, tint = null } = {}) {
    const p = geometry.attributes.position;
    const c = geometry.attributes.color;
    const v = new THREE.Vector3();
    for (let t = 0; t < p.count / 3; t++) {
      if (skip(t)) continue;
      for (let i = t * 3; i < t * 3 + 3; i++) {
        v.fromBufferAttribute(p, i);
        if (matrix) v.applyMatrix4(matrix);
        this.pos.push(v.x, v.y, v.z);
      }
      if (tint) this.col.push(...tint);
      else this.col.push(c.getX(t * 3), c.getY(t * 3), c.getZ(t * 3));
      this.kind.push(kind);
    }
  }

  addKit(k, kind) {
    for (const p of Object.values(k.parts)) for (let t = 0; t < p.pos.length / 9; t++) {
      for (let i = 0; i < 9; i++) this.pos.push(p.pos[t * 9 + i]);
      this.col.push(p.col[t * 9], p.col[t * 9 + 1], p.col[t * 9 + 2]);
      this.kind.push(kind);
    }
  }

  // Splits every edge longer than most(kind). Neighbours of a kind split a shared edge the same way,
  // so no gaps open.
  split(most) {
    const { pos, col, kind } = this;
    const out = new Soup();
    const stack = [];
    const long = (a, i, j, limit) => (a[i] - a[j]) ** 2 + (a[i + 1] - a[j + 1]) ** 2 + (a[i + 2] - a[j + 2]) ** 2 > limit;
    for (let t = 0; t < kind.length; t++) {
      const limit = most(kind[t]) ** 2;
      stack.push(pos.slice(t * 9, t * 9 + 9));
      while (stack.length) {
        const a = stack.pop();
        const ab = long(a, 0, 3, limit);
        const bc = long(a, 3, 6, limit);
        const ca = long(a, 6, 0, limit);
        if (!ab && !bc && !ca) {
          for (let i = 0; i < 9; i++) out.pos.push(a[i]);
          out.col.push(col[t * 3], col[t * 3 + 1], col[t * 3 + 2]);
          out.kind.push(kind[t]);
          continue;
        }
        const [A, B, C] = [0, 3, 6];
        const mid = (i, j) => [(a[i] + a[j]) / 2, (a[i + 1] + a[j + 1]) / 2, (a[i + 2] + a[j + 2]) / 2];
        const p = (i) => [a[i], a[i + 1], a[i + 2]];
        const m = [ab && mid(A, B), bc && mid(B, C), ca && mid(C, A)];
        if (ab && bc && ca) stack.push([...p(A), ...m[0], ...m[2]], [...m[0], ...p(B), ...m[1]], [...m[2], ...m[1], ...p(C)], [...m[0], ...m[1], ...m[2]]);
        else if (ab + bc + ca === 1) {
          const [i, j, k, q] = ab ? [A, B, C, m[0]] : bc ? [B, C, A, m[1]] : [C, A, B, m[2]];
          stack.push([...p(i), ...q, ...p(k)], [...q, ...p(j), ...p(k)]);
        } else {
          // Edges i-j and j-k are long
          const [i, j, k, q, r] = !ca ? [A, B, C, m[0], m[1]] : !ab ? [B, C, A, m[1], m[2]] : [C, A, B, m[2], m[0]];
          stack.push([...q, ...p(j), ...r], [...p(i), ...q, ...r], [...p(i), ...r, ...p(k)]);
        }
      }
    }
    Object.assign(this, { pos: out.pos, col: out.col, kind: out.kind });
  }
}

// The paint that covers the most area.
export function mainColor(geometry) {
  const p = geometry?.attributes.position;
  if (!p) return linear(0x808080);
  const c = geometry.attributes.color;
  const areas = new Map();
  const [a, b, d] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    d.fromBufferAttribute(p, i + 2).sub(a);
    const color = [c.getX(i), c.getY(i), c.getZ(i)];
    const key = color.join();
    const e = areas.get(key) ?? { color, area: 0 };
    e.area += b.cross(d).length();
    areas.set(key, e);
  }
  return [...areas.values()].reduce((x, y) => (y.area > x.area ? y : x)).color;
}

function boundsOf(template) {
  const box = new THREE.Box3();
  for (const g of Object.values(template.geometries)) {
    g.boundingBox ?? g.computeBoundingBox();
    box.union(g.boundingBox);
  }
  return box;
}

// Splinters left around the edge of a window.
function shards(soup, glass, rnd) {
  const p = glass.attributes.position;
  const v = (i) => [p.getX(i), p.getY(i), p.getZ(i)];
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  for (let t = glass.userData.openFrom; t + 1 < p.count / 3; t += 2) {
    // Two triangles a b c and a c d make a window.
    const corners = [v(t * 3), v(t * 3 + 1), v(t * 3 + 2), v(t * 3 + 5)];
    const centre = corners[0].map((_, i) => (corners[0][i] + corners[1][i] + corners[2][i] + corners[3][i]) / 4);
    for (let e = 0; e < 4; e++) for (let u = 0; u < 1; ) {
      const w = 0.12 + rnd() * 0.22;
      const [a, b] = [mix(corners[e], corners[(e + 1) % 4], u), mix(corners[e], corners[(e + 1) % 4], Math.min(1, u + w))];
      u += w;
      if (rnd() < 0.55) continue;
      soup.tri(a, b, mix(mix(a, b, rnd()), centre, 0.08 + rnd() * 0.26), kGlassEdge, kShard);
    }
  }
}

// What's left inside: bare seat frames and a steering wheel.
function interior({ zf, zr, y0, w0, open }, soup) {
  const k = new Kit();
  const y = y0 - 0.12;
  const row = (z) => {
    for (const s of [-1, 1]) {
      const x = s * w0 * 0.44;
      k.box('m', [x, y, z], [w0 * 0.6, 0.1, 0.5], 0x3a322c);
      for (const e of [-1, 1]) k.box('m', [x + e * w0 * 0.26, y + 0.32, z + 0.3], [0.05, 0.66, 0.06], 0x6e655d, { rx: 0.2 });
      for (let i = 0; i < 4; i++) k.box('m', [x, y + 0.12 + i * 0.15, z + 0.26 + i * 0.03], [w0 * 0.5, 0.03, 0.04], 0x5d554e);
    }
  };
  if (!open) for (let z = zf + 0.95; z < zr - 0.55; z += 1.05) row(z);
  k.box('m', [0, y0 + 0.02, zf + 0.45], [w0 * 1.7, 0.16, 0.2], 0x2a2624);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.box('m', [-w0 * 0.45 + Math.cos(a) * 0.18, y0 + 0.16 + Math.sin(a) * 0.17, zf + 0.68 - Math.sin(a) * 0.08], [0.04, 0.14, 0.04], 0x4a4541, { rz: a });
  }
  soup.addKit(k, kDark);
}

function engine(front, back, y, w, soup) {
  const k = new Kit();
  const z = (front + back) / 2;
  const d = Math.min(0.9, back - front);
  k.box('m', [0, y - 0.06, z], [0.62, 0.34, d * 0.8], 0x7c7671);
  k.box('m', [0, y + 0.12, z], [0.3, 0.09, d * 0.7], 0x5a4a40);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) k.cyl('m', [s * 0.26, y + 0.08, z + (i - 1) * d * 0.24], 0.05, 0.3, 'x', 0x8a6a50, { seg: 6 });
    k.box('m', [s * w * 0.68, y - 0.06, z + s * d * 0.18], [0.3, 0.26, 0.34], s > 0 ? 0x4b4744 : 0x6b645c);
  }
  k.cyl('m', [0.05, y + 0.2, z - d * 0.12], 0.19, 0.09, 'y', 0x8c8780, { seg: 10 });
  k.box('m', [0, y - 0.04, front + 0.04], [w * 1.3, 0.34, 0.07], 0x57524e); // radiator
  soup.addKit(k, kDark);
}

const cache = new Map();
const kMostCached = 120; // about half a megabyte each

export function wreckGeometry(template, cause, seed, missing = []) {
  template.wreckId ??= ++wreckGeometry.count;
  const key = `${template.wreckId}/${cause}/${seed}/${missing}`;
  let w = cache.get(key);
  if (w) cache.delete(key); // back in as the newest
  else w = build(template, cause, seed, missing);
  cache.set(key, w);
  if (cache.size > kMostCached) {
    const [oldest, { geometry, embers }] = cache.entries().next().value;
    // One that's still on show is simply sent to the graphics card again.
    geometry.dispose();
    embers.dispose();
    cache.delete(oldest);
  }
  return w;
}
wreckGeometry.count = 0;

const isReady = (template, cause, seed, missing) => cache.has(`${template.wreckId}/${cause}/${seed}/${missing}`);

// Which version to show, as [cause, seed]: one that's ready if possible, as building one takes about as
// long as a frame.
export function chooseWreck(template, cause, missing) {
  for (const c of [cause, ...wreckCauses]) {
    const ready = [];
    for (let seed = 0; seed < kWreckSeeds; seed++) if (isReady(template, c, seed, missing)) ready.push(seed);
    if (ready.length) return [c, ready[Math.floor(Math.random() * ready.length)]];
  }
  return [cause, 0];
}

function build(template, cause, seed, missing) {
  const how = causes[cause];
  let s = 1 + template.wreckId * 131 + seed * 7919 + wreckCauses.indexOf(cause) * 104729;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5; i++) rnd();
  const offset = seed * 31.7 + template.wreckId * 5.3;
  const n3 = (x, y, z, f) => noise(x * f + offset, y * f, z * f);

  const { shell, doors, geometries } = template;
  const box = boundsOf(template);
  const size = box.getSize(new THREE.Vector3());
  const paint = mainColor(geometries.paint);
  const soup = new Soup();
  const parts = [];

  // --- Which wheels are lost
  const { wheels } = template;
  const lost = [...missing];
  const left = wheels.map((_, i) => i).filter((i) => !missing.includes(i));
  const most = wheels.length > 2 ? Math.min(how.lost[1], wheels.length) : Math.min(1, wheels.length);
  const want = Math.min(most, how.lost[0] + Math.floor(rnd() * (how.lost[1] - how.lost[0] + 1)));
  while (lost.length < want && left.length) lost.push(...left.splice(Math.floor(rnd() * left.length), 1));

  // --- The vehicle itself, without people and with broken lamps and windows
  for (const [name, g] of Object.entries(geometries)) {
    const { people, openFrom } = g.userData;
    const skip = (t) => people?.has(t) || t >= openFrom;
    if (name === 'paint') soup.add(g, kPaint, { skip });
    else if (name === 'matte') soup.add(g, kDark, { skip });
    else if (name === 'glass') soup.add(g, kHole, { skip, tint: [0.004, 0.004, 0.004] });
    else if (name === 'glow' || name.startsWith('siren')) soup.add(g, kLamp, { skip, tint: linear(0x4c4a45) });
    else soup.add(g, kLamp, { skip, tint: linear(0x54201c) });
  }
  if (geometries.glass) shards(soup, geometries.glass, rnd);
  for (const r of template.rotors) soup.add(r.geometry, kDark, { matrix: new THREE.Matrix4().makeTranslation(r.x, r.y, r.z) });
  wheels.forEach((w, i) => {
    const side = Math.sign(w.x) || 1;
    const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rnd() * 6, w.steer ? (rnd() - 0.5) * 1.1 : 0, side * (0.06 + rnd() * 0.16), 'YZX')).setPosition(w.x, w.y, w.z);
    if (lost.includes(i)) soup.add(hubGeometry(w.r, w.w, side), kDark, { matrix });
    else soup.add(w.geometry, kRubber, { matrix });
  });

  // --- Bonnet, engine and doors
  const front = box.min.z;
  const bay = shell && shell.zf - front > 0.75 && shell.zf - front < 2.4 ? { z0: front + 0.28, z1: shell.zf - 0.08, w: shell.w0 * 0.84, y: shell.y0 } : null;
  if (bay) {
    engine(bay.z0 + 0.1, bay.z1 - 0.1, bay.y - 0.22, bay.w, soup);
    const length = bay.z1 - bay.z0;
    if (rnd() < how.hood) parts.push({ shape: 'hood', position: [0, bay.y + 0.1, (bay.z0 + bay.z1) / 2], scale: [(bay.w * 2.1) / 2.1, 1, length / 1.2], color: paint });
    else hoodUp(soup, bay, length, paint, cause === 'crash' ? 0.55 + rnd() * 0.3 : cause === 'blast' ? 0.9 + rnd() * 0.5 : 0.25 + rnd() * 0.2, rnd);
  }
  if (shell) interior(shell, soup);
  const openings = [];
  if (doors && shell) for (const side of [-1, 1]) {
    const r = rnd();
    const isGone = r < how.gone;
    if (!isGone && r > how.gone + how.open) continue;
    openings.push({ ...doors, side });
    const length = doors.z1 - doors.z0;
    if (isGone) parts.push({ shape: 'door', side, position: [side * (doors.w + 0.15), 0.8, (doors.z0 + doors.z1) / 2], scale: [length / 1.14, 1, 1], color: paint });
    else openDoor(soup, doors, shell, side, 0.55 + rnd() * 0.8, paint, rnd);
  }
  for (const e of [-1, 1]) if (shell && rnd() < 0.55) parts.push({ shape: 'bumper', position: [0, 0.45, e < 0 ? box.min.z : box.max.z], scale: [size.x / 2.9, 1, 1], color: linear(0x3a3b3f) });
  for (let i = 0; i < how.scraps; i++) parts.push({ shape: 'scrap', position: [(rnd() - 0.5) * size.x, 0.6 + rnd() * 0.6, (rnd() - 0.5) * size.z * 0.8], scale: [0.7 + rnd(), 1, 0.7 + rnd()], color: rnd() < 0.7 ? paint : kSoot });
  if (geometries.glass) for (let i = 0; i < 9; i++) parts.push({ shape: 'glass', position: [(rnd() - 0.5) * size.x, 1.2, (rnd() - 0.5) * size.z * 0.6], scale: [1, 1, 1], color: kGlassEdge });

  const step = Math.min(0.75, Math.max(0.3, size.z / 13));
  soup.split((kind) => (kind === kPaint ? step : step * 1.7));

  // --- Bending it all
  // Without wheels it sits lower, and leans towards the corners that have none.
  const bikes = wheels.length <= 2;
  const plane = { y: 0, x: 0, z: 0 };
  if (!bikes) {
    const axle = Math.max(...wheels.map((w) => Math.abs(w.z)));
    const track = Math.max(...wheels.map((w) => Math.abs(w.x)));
    const corner = [0, 0, 0, 0];
    wheels.forEach((w, i) => {
      if (!lost.includes(i) || Math.abs(w.x) < track * 0.8) return;
      const c = (w.x > 0 ? 1 : 0) + (w.z > 0 ? 2 : 0);
      corner[c] = Math.max(corner[c], (w.r * 0.62 * Math.abs(w.z)) / axle);
    });
    const flat = wheels[0].r * 0.16;
    const [fl, fr, bl, br] = corner.map((d) => Math.max(d, flat));
    Object.assign(plane, { y: (fl + fr + bl + br) / 4, x: (fr + br - fl - bl) / 4 / track, z: (bl + br - fl - fr) / 4 / axle });
  }
  const roofLean = (rnd() - 0.5) * 0.5;
  const crushSide = (rnd() - 0.5) * 1.2;
  const twist = (rnd() - 0.5) * 2 * how.twist;
  const belt = shell ? shell.y0 : box.min.y + size.y * 0.55;
  const top = shell ? shell.y1 : box.max.y;
  const crush = Math.min(how.crush, size.z * 0.17);
  const crumple = how.crumple * (bikes ? 0.45 : 1);

  const bend = (x, y, z, out) => {
    let [X, Y, Z] = [x, y, z];
    // Doorways: sunk into the side
    for (const o of openings) {
      if (x * o.side < o.w * 0.8) continue;
      const k = smooth(o.z0 - 0.1, o.z0 + 0.06, z) * smooth(o.z1 + 0.1, o.z1 - 0.06, z) * smooth(o.y0 - 0.06, o.y0 + 0.06, y) * smooth(o.y1 + 0.2, o.y1 + 0.06, y);
      X -= o.side * k * 0.42;
    }
    if (shell) {
      // The deck under the cabin and the bonnet are only skin: they've sunk in.
      const inside = smooth(shell.w0, shell.w0 * 0.86, Math.abs(x)) * smooth(shell.zf - 0.02, shell.zf + 0.16, z) * smooth(shell.zr + 0.02, shell.zr - 0.16, z);
      if (y > belt - 0.16 && y < belt + 0.05) Y -= inside * 0.36;
      if (bay && y > bay.y - 0.45) Y -= smooth(bay.w, bay.w * 0.84, Math.abs(x)) * smooth(bay.z0 - 0.02, bay.z0 + 0.14, z) * smooth(bay.z1 + 0.06, bay.z1 - 0.08, z) * 0.3 * smooth(bay.y - 0.45, bay.y - 0.2, y);
      // The roof has come down, more on one side.
      const h = clamp01((y - belt - 0.05) / (top - belt));
      const loss = how.roof * (0.8 + roofLean * (x / shell.w1) + 0.35 * n3(x, 0, z, 1.1));
      Y -= h * loss * (top - belt);
      X += h * (roofLean * 0.3 + 0.1 * n3(x, y, z, 1.7));
      Z += h * how.roof * 0.35;
    } else {
      const h = clamp01((y - belt) / (top - belt || 1));
      Y -= h * how.roof * 0.35 * (top - belt) * (0.7 + 0.6 * n3(x, 0, z, 0.8));
    }
    // The front is pushed in and up
    const f = clamp01(1 - (z - front) / (size.z * 0.32));
    const push = crush * (1 + (crushSide * x) / (size.x / 2)) * f * f;
    Z += push;
    Y += push * 0.28 * Math.sin(clamp01((z - front) / (size.z * 0.3)) * Math.PI) * (y > belt - 0.4 ? 1 : 0.2);
    X += push * 0.25 * Math.sign(x) * clamp01(Math.abs(x) - 0.4);
    // Crumpled sheet metal: big soft dents and small sharp ones
    const c = crumple * smooth(0.1, 0.5, y);
    X += c * (n3(x, y, z, 1.3) + 0.6 * n3(z, x, y, 3.1));
    Y += c * 0.8 * (n3(y + 9, z, x, 1.5) + 0.6 * n3(x, z, y + 5, 3.3));
    Z += c * (n3(z, y + 7, x, 1.3) + 0.5 * n3(y, z + 3, x, 3.1));
    X += twist * z * (y - 0.5);
    Y -= plane.y + plane.x * x + plane.z * z;
    // Tyres and sills go flat against the ground
    out[0] = X;
    out[1] = Math.max(Y, 0.015 + 0.02 * clamp01(-Y * 4));
    out[2] = Z;
  };

  // --- Burning
  const hot = [];
  if (bay) hot.push([0, bay.y, (bay.z0 + bay.z1) / 2, 1.25, 1]);
  if (shell) {
    const long = Math.max(1.2, (shell.zr - shell.zf) * 0.75);
    hot.push([0, shell.y0 + 0.25, (shell.zf + shell.zr) / 2, long, 0.95]);
  }
  // Somewhere else on each wreck
  hot.push([(rnd() - 0.5) * size.x, size.y * 0.4, box.min.z + size.z * (shell ? 0.75 + rnd() * 0.2 : rnd()), size.z * 0.22, 0.9]);
  if (!shell || size.z > 7) hot.push([0, size.y * 0.5, box.min.z + size.z * (0.15 + rnd() * 0.3), size.z * 0.2, 1]);
  const burn = (x, y, z) => {
    let heat = 0;
    for (const [hx, hy, hz, r, k] of hot) heat = Math.max(heat, k * Math.exp(-((x - hx) ** 2 * 0.6 + (y - hy) ** 2 + (z - hz) ** 2) / (r * r * 1.4)));
    return heat * how.heat + 0.34 * n3(x, y, z, 1.15) + 0.2 * n3(z, x, y, 3.4);
  };

  const { pos, col, kind } = soup;
  const count = kind.length;
  const P = new Float32Array(count * 9);
  const C = new Float32Array(count * 9);
  const emberPos = [];
  const emberCol = [];
  const p = [0, 0, 0];
  const mix = (o, c, t) => {
    C[o] += (c[0] - C[o]) * t;
    C[o + 1] += (c[1] - C[o + 1]) * t;
    C[o + 2] += (c[2] - C[o + 2]) * t;
  };
  for (let t = 0; t < count; t++) {
    const what = kind[t];
    const glow = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      const o = t * 9 + i * 3;
      const [x, y, z] = [pos[o], pos[o + 1], pos[o + 2]];
      bend(x, y, z, p);
      P[o] = p[0];
      P[o + 1] = p[1];
      P[o + 2] = p[2];
      C[o] = col[t * 3];
      C[o + 1] = col[t * 3 + 1];
      C[o + 2] = col[t * 3 + 2];
      if (what === kHole) continue;
      const b = burn(x, y, z);
      const grain = 0.86 + 0.14 * n3(x, y + 3, z, 5);
      if (what === kPaint) {
        mix(o, kSoot, 0.22 * grain); // dirt
        mix(o, kMetal, 0.7 * smooth(0.2, 0.34, b));
        mix(o, kRust, 0.85 * smooth(0.28, 0.46, b));
        mix(o, kSoot, smooth(0.44, 0.66, b));
        mix(o, kAsh, 0.6 * smooth(0.25, 0.7, n3(x + 4, y, z, 2.3)) * smooth(0.6, 0.85, b));
      } else if (what === kShard) mix(o, kSoot, 0.5 * smooth(0.2, 0.8, b));
      else {
        mix(o, kRust, (what === kDark ? 0.45 : 0.08) * smooth(0.2, 0.5, b));
        mix(o, kSoot, (what === kRubber ? 0.5 : 0.62) * smooth(0.3, 0.8, b));
      }
      // Inside doorways it's dark.
      for (const d of openings) if (x * d.side > d.w * 0.8 && x * d.side < d.w + 0.12 && z > d.z0 && z < d.z1 && y > d.y0 && y < d.y1 + 0.06) mix(o, kSoot, 0.92);
      if (shell && y < belt + 0.05 && y > belt - 0.16 && Math.abs(x) < shell.w0 * 0.92 && z > shell.zf && z < shell.zr) mix(o, kSoot, 0.85);
      if (bay && what === kPaint && y > bay.y - 0.45 && Math.abs(x) < bay.w * 0.95 && z > bay.z0 && z < bay.z1 && y < bay.y + 0.02) mix(o, kSoot, 0.8);
      C[o] *= grain;
      C[o + 1] *= grain;
      C[o + 2] *= grain;
      glow[i] = Math.min(1, Math.max(0, b * how.heat - 1.02 + 0.8 * n3(x, y, z + 6, 2.6)) * 1.8);
    }
    if (Math.max(...glow) > 0.12 && what !== kHole && what !== kShard && pos[t * 9 + 1] < belt + 0.1) {
      for (let i = 0; i < 9; i++) emberPos.push(P[t * 9 + i] + (i % 3 === 1 ? 0.012 : 0));
      for (let i = 0; i < 3; i++) emberCol.push(glow[i] * 0.7, glow[i] ** 2 * 0.13, 0);
    }
  }
  const make = (a, c) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    g.computeVertexNormals();
    // Smaller, as there are many of these
    const n = g.attributes.normal.array;
    const normals = new Int8Array((n.length / 3) * 4);
    const colors = new Uint16Array((n.length / 3) * 4);
    for (let i = 0; i < n.length; i++) {
      const o = Math.floor(i / 3) * 4 + (i % 3);
      normals[o] = n[i] * 127;
      colors[o] = clamp01(c[i]) * 65535;
    }
    g.setAttribute('normal', new THREE.BufferAttribute(normals, 4, true));
    g.setAttribute('color', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(colors, 4), 3, 0, true));
    return g;
  };
  return {
    geometry: make(P, C),
    embers: make(Float32Array.from(emberPos), Float32Array.from(emberCol)),
    lost: lost.filter((i) => !missing.includes(i)),
    parts,
  };
}

// The bonnet, buckled and hinged at the windscreen. angle: how far it stands open.
function hoodUp(soup, { z0, z1, w, y }, length, color, angle, rnd) {
  const n = 6;
  const kink = 0.4 + rnd() * 0.2;
  const lean = (rnd() - 0.5) * 0.25;
  const point = (i, j, dy) => {
    const u = i / n - 0.5;
    const v = j / n;
    // Folds in the middle, the way bonnets are made to
    const a = v < kink ? angle : angle - 0.75;
    const base = v < kink ? [0, 0] : [Math.cos(angle) * kink * length, Math.sin(angle) * kink * length];
    const d = (v < kink ? v : v - kink) * length;
    const bump = 0.05 * Math.sin(i * 2.3 + j * 1.7) + dy;
    return [u * 2 * w * (1 - v * 0.1), y + 0.05 + base[1] + Math.sin(a) * d + bump + u * lean * v, z1 - base[0] - Math.cos(a) * d];
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (const [dy, c, kind] of [[0.015, color, kPaint], [-0.015, kSoot, kDark]]) {
    const q = [point(i, j, dy), point(i + 1, j, dy), point(i + 1, j + 1, dy), point(i, j + 1, dy)];
    soup.tri(q[0], q[1], q[2], c, kind);
    soup.tri(q[0], q[2], q[3], c, kind);
  }
}

// A door hanging open on its front hinge.
function openDoor(soup, { z0, z1, y0, y1, w }, shell, side, angle, color, rnd) {
  const k = new Kit();
  const length = z1 - z0;
  const h = y1 + 0.08 - y0;
  // Built closed, with the hinge at the origin, and then swung open
  k.box('p', [0, y0 + h / 2, length / 2], [0.07, h, length], 0xffffff);
  k.box('m', [-side * 0.045, y0 + h / 2, length / 2], [0.03, h * 0.82, length * 0.86], 0x252324);
  const up = shell.open ? 0 : (shell.y1 - y1) * 0.62;
  if (up) {
    k.box('p', [-side * 0.08, y0 + h + up, length * 0.62], [0.05, 0.06, length * 0.66], 0xffffff);
    k.box('p', [-side * 0.05, y0 + h + up / 2, length * 0.96], [0.05, up, 0.07], 0xffffff);
    k.box('p', [-side * 0.05, y0 + h + up / 2, length * 0.18], [0.05, up * 1.1, 0.07], 0xffffff, { rx: 0.45 });
  }
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, side * angle, (rnd() - 0.5) * 0.2, 'YXZ')).setPosition(side * (w + 0.06), 0, z0);
  const v = new THREE.Vector3();
  for (const [name, { pos, col }] of Object.entries(k.parts)) for (let t = 0; t < pos.length / 9; t++) {
    const tri = [0, 3, 6].map((i) => v.set(pos[t * 9 + i], pos[t * 9 + i + 1], pos[t * 9 + i + 2]).applyMatrix4(m).toArray());
    soup.tri(...tri, name === 'p' ? color : [col[t * 9], col[t * 9 + 1], col[t * 9 + 2]], name === 'p' ? kPaint : kDark);
  }
}
