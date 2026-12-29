// Small modelling kit: builds low-poly models out of boxes, cylinders and lofts with a colour per
// face. Models face -Z, X is right, Y is up, 1 unit = 1 metre, and the origin is on the ground in the
// middle. Faces are double-sided, so their winding doesn't matter.

import * as THREE from 'three';
import { Glare } from './glare.js';
import { hubGeometry, looseWheel, rimColor } from './wheels.js';
import { wreckGeometry, wreckMaterial, emberMaterial, mainColor } from './wreck.js';

const kColor = new THREE.Color();
const kSirenPeriod = 0.5;

// A model is split into parts by material:
//   paint  glossy bodywork, chrome      matte  tyres, cloth, plastic, wood
//   glass  windows                      glow   lamps that are always lit
//   brake  rear lamps                   sirenA, sirenB  the two halves of a light bar
// Glass in an opening goes into 'window', which becomes part of 'glass'; wrecks lose it.
export const materials = {
  paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.08, side: THREE.DoubleSide, flatShading: true }),
  matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, flatShading: true }),
  glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.35, side: THREE.DoubleSide, flatShading: true }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  brakeOff: new THREE.MeshStandardMaterial({ color: 0xa01010, roughness: 0.3, side: THREE.DoubleSide }),
  brakeOn: new THREE.MeshBasicMaterial({ color: 0xff2a1a, side: THREE.DoubleSide }),
  sirenOff: new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x6a6a6a, roughness: 0.25, side: THREE.DoubleSide }),
  sirenOn: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
};
const partMaterial = {
  paint: materials.paint, matte: materials.matte, glass: materials.glass, glow: materials.glow,
  brake: materials.brakeOff, sirenA: materials.sirenOff, sirenB: materials.sirenOff,
};

export class Kit {
  constructor() {
    this.parts = {};
    this.wheels = []; // { x, y, z, r, w, style, steer }
    this.rotors = []; // { x, y, z, r, blades, axis }
    this.shell = null; // where the cabin is, for wrecks
    this.doors = null; // where the front doors are
  }

  // Whatever fn builds is a person: wrecks are empty.
  person(fn) {
    this.isPerson = true;
    fn();
    this.isPerson = false;
  }

  tri(part, a, b, c, color) {
    const p = (this.parts[part] ??= { pos: [], col: [] });
    if (this.isPerson) (p.people ??= new Set()).add(p.pos.length / 9);
    p.pos.push(...a, ...b, ...c);
    kColor.set(color);
    for (let i = 0; i < 3; i++) p.col.push(kColor.r, kColor.g, kColor.b);
  }

  quad(part, a, b, c, d, color) {
    this.tri(part, a, b, c, color);
    this.tri(part, a, c, d, color);
  }

  // Joins rings of points (all the same length) into a skin, with flat ends.
  loft(part, rings, color, { caps = true } = {}) {
    for (let i = 0; i + 1 < rings.length; i++) {
      const a = rings[i];
      const b = rings[i + 1];
      for (let k = 0; k < a.length; k++) {
        const n = (k + 1) % a.length;
        this.quad(part, a[k], a[n], b[n], b[k], typeof color === 'function' ? color(i, k) : color);
      }
    }
    if (!caps) return;
    for (const ring of [rings[0], rings.at(-1)])
      for (let k = 1; k + 1 < ring.length; k++) this.tri(part, ring[0], ring[k], ring[k + 1], typeof color === 'function' ? color(-1, k) : color);
  }

  // Box by centre and size. rx/ry/rz rotate it around its centre.
  box(part, [cx, cy, cz], [w, h, d], color, { rx = 0, ry = 0, rz = 0, top = 1 } = {}) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(cx, cy, cz);
    const v = (x, y, z) => new THREE.Vector3(x * w * 0.5 * (y > 0 ? top : 1), (y * h) / 2, (z * d * (y > 0 ? top : 1)) / 2).applyMatrix4(m).toArray();
    const ring = (y) => [v(-1, y, -1), v(1, y, -1), v(1, y, 1), v(-1, y, 1)];
    this.loft(part, [ring(-1), ring(1)], color);
  }

  // Box with its long edges (along Z) bevelled, and optionally tapered ends.
  bevelBox(part, [cx, cy, cz], [w, h, d], bevel, color, { endTaper = 0 } = {}) {
    const ring = (z, s) => {
      const x = (w / 2) * s;
      const y = (h / 2) * s;
      const b = bevel;
      return [[x, -y + b], [x, y - b], [x - b, y], [-x + b, y], [-x, y - b], [-x, -y + b], [-x + b, -y], [x - b, -y]].map(([px, py]) => [cx + px, cy + py, cz + z]);
    };
    const e = endTaper;
    const rings = e ? [ring(-d / 2, 1 - e), ring(-d / 2 + e * w, 1), ring(d / 2 - e * w, 1), ring(d / 2, 1 - e)] : [ring(-d / 2, 1), ring(d / 2, 1)];
    this.loft(part, rings, color);
  }

  // Cylinder or cone along an axis ('x', 'y' or 'z'); r2 is the radius at the + end.
  cyl(part, [cx, cy, cz], r, len, axis, color, { seg = 12, r2 = r, sy = 1 } = {}) {
    const ring = (t, rad) => Array.from({ length: seg }, (_, i) => {
      const a = ((i + 0.5) / seg) * Math.PI * 2;
      const u = Math.cos(a) * rad;
      const v = Math.sin(a) * rad * sy;
      if (axis === 'x') return [cx + t, cy + v, cz + u];
      if (axis === 'y') return [cx + u, cy + t, cz + v];
      return [cx + u, cy + v, cz + t];
    });
    this.loft(part, [ring(-len / 2, r), ring(len / 2, r2)], color);
  }

  // Rounded blob from stacked rings: trees, helmets, bubble canopies.
  blob(part, [cx, cy, cz], [rx, ry, rz], color, { seg = 9, rows = 5, from = -1, to = 1, jitter = 0, seed = 1 } = {}) {
    let s = seed;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
    const rings = [];
    for (let i = 0; i <= rows; i++) {
      const t = from + ((to - from) * i) / rows;
      const k = Math.sqrt(Math.max(0, 1 - t * t));
      rings.push(Array.from({ length: seg }, (_, j) => {
        const a = (j / seg) * Math.PI * 2;
        const q = 1 + rnd() * jitter;
        return [cx + Math.cos(a) * rx * k * q, cy + t * ry * (1 + rnd() * jitter * 0.4), cz + Math.sin(a) * rz * k * q];
      }));
    }
    this.loft(part, rings, color);
  }

  // Panel on a four-cornered face: corners a b c d (a-b along the bottom, d-c along the top), covering
  // u0..u1 along and v0..v1 up it, raised by off.
  panel(part, [a, b, c, d], [u0, u1, v0, v1], color, off = 0.015) {
    const A = new THREE.Vector3(...a);
    const n = new THREE.Vector3(...b).sub(A).cross(new THREE.Vector3(...d).sub(A)).normalize().multiplyScalar(off);
    // Outwards: away from the model's middle axis at that height.
    const mid = new THREE.Vector3((a[0] + b[0] + c[0] + d[0]) / 4, 0.6, (a[2] + b[2] + c[2] + d[2]) / 4 - (this.midZ ?? 0));
    if (n.dot(mid) < 0) n.negate();
    const at = (u, v) => [0, 1, 2].map((i) => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (d[i] * (1 - u) + c[i] * u) * v + n.getComponent(i));
    this.quad(part, at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1), color);
  }

  wheel(x, z, r, { w = 0.3, style = 'alloy', steer = false, y = r } = {}) {
    this.wheels.push({ x, y, z, r, w, style, steer });
  }

  // Wheels on both sides at each z; the first axle steers.
  axles(x, zs, r, opts = {}) {
    zs.forEach((z, i) => {
      for (const s of [-1, 1]) this.wheel(s * x, z, r, { ...opts, steer: opts.steer ?? i === 0 });
    });
  }

  geometries() {
    const { window, ...parts } = this.parts;
    if (window) {
      const { pos = [], col = [], people } = parts.glass ?? {};
      parts.glass = { pos: [...pos, ...window.pos], col: [...col, ...window.col], people, openFrom: pos.length / 9 };
    }
    return Object.fromEntries(Object.entries(parts).map(([name, p]) => [name, toGeometry(p)]));
  }
}

// userData, by triangle: people, a set; openFrom, where the glass in openings starts.
export function toGeometry(p) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(p.col, 3));
  g.computeVertexNormals();
  g.userData = { people: p.people, openFrom: p.openFrom ?? Infinity };
  return g;
}

const wheelCache = new Map();
const kTreads = 6;
export const kMaxSpin = 18; // radians a second
const kSpikes = 5;
const kSpikeLength = 0.25;

// Wheel geometry around its own centre, turning about X. s is the side: -1 left, 1 right.
function wheelGeometry(r, w, style, s) {
  const key = `${r.toFixed(2)}/${w.toFixed(2)}/${style}/${s}`;
  let g = wheelCache.get(key);
  if (g) return g;
  const k = new Kit();
  const seg = 16;
  k.cyl('m', [0, 0, 0], r, w * 0.7, 'x', 0x17171a, { seg });
  for (const e of [-1, 1]) k.cyl('m', [e * w * 0.42, 0, 0], e < 0 ? r * 0.9 : r, w * 0.16, 'x', 0x1e1e22, { seg, r2: e < 0 ? r : r * 0.9 });
  // Tread blocks, so that the wheels can be seen turning from behind too.
  for (let i = 0; i < kTreads; i++) {
    const a = (i / kTreads) * Math.PI * 2;
    // Only the outer face; the rest would be inside the tyre.
    const [c, d] = [Math.cos(a), Math.sin(a)];
    const at = (x, y, z) => [x * w * 0.4, y * c - z * d, y * d + z * c];
    const [y, z] = [r + 0.012, r * 0.18];
    k.quad('m', at(-1, y, -z), at(1, y, -z), at(1, y, z), at(-1, y, z), 0x4a4b51);
  }
  const x = s * (w / 2 + 0.004);
  const rim = rimColor(style);
  k.cyl('m', [x, 0, 0], r * 0.64, 0.012, 'x', 0x26272b, { seg });
  if (style === 'white') k.cyl('m', [x - s * 0.003, 0, 0], r * 0.8, 0.012, 'x', 0xf1efe6, { seg });
  if (style === 'alloy' || style === 'black') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      k.box('m', [x + s * 0.012, Math.sin(a) * r * 0.33, Math.cos(a) * r * 0.33], [0.02, r * 0.17, r * 0.62], rim, { rx: -a });
    }
    k.cyl('m', [x + s * 0.02, 0, 0], r * 0.17, 0.03, 'x', rim, { seg: 8 });
  } else {
    k.cyl('m', [x + s * 0.012, 0, 0], r * 0.56, 0.02, 'x', rim, { seg });
    k.cyl('m', [x + s * 0.03, 0, 0], r * 0.24, 0.05, 'x', style === 'truck' ? 0x8b8f95 : rim, { seg: 8 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      k.box('m', [x + s * 0.024, Math.sin(a) * r * 0.41, Math.cos(a) * r * 0.41], [0.012, r * 0.1, r * 0.1], 0x3b3d42);
    }
  }
  g = toGeometry(k.parts.m);
  wheelCache.set(key, g);
  return g;
}

// Spikes sticking out of a wheel's outer side (s: -1 left, 1 right), around the wheel's centre.
export function addSpikes(k, part, r, w, s, [cx, cy, cz] = [0, 0, 0]) {
  for (let i = 0; i < kSpikes; i++) {
    const a = ((i + 0.5) / kSpikes) * Math.PI * 2;
    k.cyl(part, [cx + s * (w / 2 + kSpikeLength / 2), cy + Math.sin(a) * r * 0.5, cz + Math.cos(a) * r * 0.5], s > 0 ? 0.06 : 0.005, kSpikeLength, 'x', 0xd4d8de, { seg: 6, r2: s > 0 ? 0.005 : 0.06 });
  }
}

const spikeCache = new Map();

function spikeGeometry({ x, r, w }) {
  const sides = Math.abs(x) < 0.1 ? [-1, 1] : [Math.sign(x)]; // both on motorbikes
  const key = `${r.toFixed(2)}/${w.toFixed(2)}/${sides}`;
  if (!spikeCache.has(key)) {
    const k = new Kit();
    for (const s of sides) addSpikes(k, 'm', r, w, s);
    spikeCache.set(key, toGeometry(k.parts.m));
  }
  return spikeCache.get(key);
}

function rotorGeometry({ r, blades, axis }) {
  const k = new Kit();
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2;
    if (axis === 'y') k.box('m', [Math.cos(a) * r * 0.5, 0, Math.sin(a) * r * 0.5], [r, 0.03, 0.2], 0x2a2c30, { ry: -a });
    else k.box('m', [0, Math.sin(a) * r * 0.5, Math.cos(a) * r * 0.5], [0.03, 0.09, r], 0x2a2c30, { rx: -a });
  }
  k.cyl('m', [0, 0, 0], 0.16, 0.16, axis, 0x55585e, { seg: 8 });
  return toGeometry(k.parts.m);
}

// A finished model that can be placed in a scene many times; all copies share their geometry.
export class ModelTemplate {
  constructor(kit, scale = 1) {
    this.scale = scale;
    this.shell = kit.shell;
    this.doors = kit.doors;
    this.geometries = kit.geometries();
    this.wheels = kit.wheels.map((w) => ({ ...w, geometry: wheelGeometry(w.r, w.w, w.style, Math.sign(w.x) || 1) }));
    this.rotors = kit.rotors.map((r) => ({ ...r, geometry: rotorGeometry(r) }));
    this.triangles = [...Object.values(this.geometries), ...this.wheels.map((w) => w.geometry), ...this.rotors.map((r) => r.geometry)]
      .reduce((n, g) => n + g.attributes.position.count / 3, 0);
  }

  instance() {
    return new ModelInstance(this);
  }
}

export class ModelInstance {
  constructor(template) {
    this.root = new THREE.Group();
    this.template = template;
    this.root.scale.setScalar(template.scale);
    this.body = new THREE.Group(); // tilts with acceleration and cornering; the wheels stay put
    this.root.add(this.body);
    this.parts = {};
    for (const [name, g] of Object.entries(template.geometries)) {
      const m = new THREE.Mesh(g, partMaterial[name]);
      m.castShadow = name === 'paint' || name === 'matte';
      m.receiveShadow = name === 'paint' || name === 'matte';
      this.parts[name] = m;
      this.body.add(m);
    }
    this.wheels = template.wheels.map((w) => {
      const pivot = new THREE.Group();
      pivot.position.set(w.x, w.y, w.z);
      const mesh = new THREE.Mesh(w.geometry, materials.matte);
      mesh.castShadow = true;
      pivot.add(mesh);
      this.root.add(pivot);
      return { pivot, mesh, steer: w.steer, r: w.r * template.scale, gone: false };
    });
    this.rotors = template.rotors.map((r) => {
      const mesh = new THREE.Mesh(r.geometry, materials.matte);
      mesh.position.set(r.x, r.y, r.z);
      mesh.castShadow = r.axis === 'y';
      this.body.add(mesh);
      return { mesh, axis: r.axis };
    });
    this.wheelsShown = true;
  }

  // Far away the wheels are too small to see, and they're many separate pieces to draw.
  showWheels(on) {
    if (this.wheelsShown === on) return;
    this.wheelsShown = on;
    for (const w of this.wheels) w.pivot.visible = on;
  }

  // distance: metres rolled in the last dt seconds. steer: front wheel angle, positive to the right.
  // At speed the wheels turn slower than they should: at 60 frames a second they'd seem to stand
  // still or run backwards.
  rollWheels(distance, steer = 0, dt = 1 / 60) {
    const most = kMaxSpin * dt;
    for (const w of this.wheels) {
      if (w.gone) continue;
      w.mesh.rotation.x -= Math.max(-most, Math.min(most, distance / w.r));
      if (w.steer) w.pivot.rotation.y = -steer;
    }
  }

  // Spikes on the wheels, turning with them.
  setSpikes(on) {
    if (on && !this.spikes) this.spikes = this.wheels.map(({ mesh }, i) => {
      const spikes = new THREE.Mesh(spikeGeometry(this.template.wheels[i]), materials.paint);
      spikes.castShadow = true;
      mesh.add(spikes);
      return spikes;
    });
    for (const s of this.spikes ?? []) s.visible = on;
  }

  spinRotors(angle) {
    for (const r of this.rotors) r.mesh.rotation[r.axis] += r.axis === 'y' ? angle : angle * 1.7;
  }

  setBrake(on) {
    if (this.parts.brake) this.parts.brake.material = on ? materials.brakeOn : materials.brakeOff;
  }

  // time: seconds, for the flashing; null switches the lights off. The two halves take turns, each
  // flashing about twice a second: more than three can trigger seizures.
  setSiren(time) {
    if (this.wrecked || !this.parts.sirenA || (time === null && !this.glares)) return;
    this.glares ??= ['sirenA', 'sirenB'].map((n) => new Glare(n, this.parts[n].geometry, this.body, this.root));
    const t = time === null ? 0 : (time / kSirenPeriod) % 1;
    ['sirenA', 'sirenB'].forEach((n, i) => {
      const lit = time !== null && Math.floor(t * 2) === i;
      this.parts[n].material = lit ? materials.sirenOn : materials.sirenOff;
      this.glares[i].set(lit ? 1 - 0.35 * ((t * 2) % 1) : 0); // bright at first, then fading a little
    });
  }

  get paint() {
    return (this.template.paint ??= mainColor(this.template.geometries.paint));
  }

  // The wheel nearest a corner that's still on (side: -1 left, 1 right; front: -1, 1 rear), or -1.
  wheelAt(side, front) {
    let best = -1;
    this.template.wheels.forEach((w, i) => {
      if (this.wheels[i].gone || (w.x && Math.sign(w.x) !== side) || Math.sign(w.z) !== front) return;
      const b = this.template.wheels[best];
      if (!b || Math.abs(w.x) + Math.abs(w.z) > Math.abs(b.x) + Math.abs(b.z)) best = i;
    });
    return best;
  }

  // Takes a wheel off, leaving its hub. Returns what it takes to show it on its own.
  takeWheel(i) {
    const w = this.wheels[i];
    const t = this.template.wheels[i];
    this.root.updateWorldMatrix(true, true);
    const loose = this.looseWheel(i);
    w.gone = true;
    w.mesh.removeFromParent();
    w.pivot.add(new THREE.Mesh(hubGeometry(t.r, t.w, Math.sign(t.x) || 1), materials.matte));
    return loose;
  }

  looseWheel(i) {
    const { mesh } = this.wheels[i];
    const t = this.template.wheels[i];
    const matrix = mesh.matrixWorld.clone();
    // Loose wheels have their outer side at +X.
    if (t.x < 0) matrix.multiply(new THREE.Matrix4().makeRotationY(Math.PI));
    return { ...looseWheel(t.r, t.w, t.style), scale: this.template.scale, matrix };
  }

  // Swaps the vehicle for its wreck. cause: 'blast', 'crash' or 'offroad'; seed picks a version.
  // Returns what came off: { wheels: [as looseWheel()], parts: [{ shape, position, scale, color }] },
  // with positions in the vehicle's own space.
  wreck(cause, seed) {
    this.setSiren(null);
    this.setSpikes(false);
    this.root.updateWorldMatrix(true, true);
    const missing = this.wheels.flatMap((w, i) => (w.gone ? [i] : []));
    const w = wreckGeometry(this.template, cause, seed, missing);
    const wheels = w.lost.map((i) => this.looseWheel(i));
    this.wrecked = w;
    this.body.removeFromParent();
    for (const { pivot } of this.wheels) pivot.removeFromParent();
    const mesh = new THREE.Mesh(w.geometry, wreckMaterial);
    mesh.castShadow = mesh.receiveShadow = true;
    this.root.add(mesh);
    this.embers = new THREE.Mesh(w.embers, emberMaterial.clone());
    this.root.add(this.embers);
    return { wheels, parts: w.parts };
  }

  // Embers die down, steadily: no flicker. glow: 1 to 0.
  setEmbers(glow) {
    if (!this.embers) return;
    this.embers.material.opacity = glow;
    if (glow > 0) return;
    this.embers.removeFromParent();
    this.dispose();
  }

  dispose() {
    this.embers?.material.dispose();
    this.embers = null;
  }
}
