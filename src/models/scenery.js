// Roadside scenery and pickups. Each builder returns a Kit, or an Object3D where it needs the
// original artwork as a texture. Whatever isn't listed is shown as its flat sprite.

import * as THREE from 'three';
import { Kit, ModelTemplate, addSpikes, materials as kitMaterials } from './kit.js';
import { looseWheel } from './wheels.js';
import { loosePart } from './loose.js';
import { spriteTexture } from '../view/assets.js';

const kSteel = 0xaab0b8;
const pair = (fn) => [-1, 1].forEach(fn);

function leafyTree(c, c2, seed) {
  const k = new Kit();
  k.cyl('matte', [0, 1.3, 0], 0.32, 2.6, 'y', 0x6a4a2c, { seg: 7, r2: 0.2 });
  k.blob('matte', [0, 3.7, 0], [2.35, 1.9, 2.3], c, { seg: 9, rows: 5, jitter: 0.28, seed });
  k.blob('matte', [0.5, 5.0, -0.3], [1.4, 1.15, 1.4], c2, { seg: 8, rows: 4, jitter: 0.3, seed: seed + 5 });
  k.blob('matte', [-0.9, 4.5, 0.6], [1.2, 1.0, 1.2], c2, { seg: 8, rows: 4, jitter: 0.3, seed: seed + 9 });
  return k;
}

function bareTree() {
  const k = new Kit();
  const c = 0x4a3426;
  k.cyl('matte', [0, 1.5, 0], 0.28, 3.0, 'y', c, { seg: 6, r2: 0.16 });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const h = 1.8 + (i % 5) * 0.55;
    const r = 1.7 - (i % 5) * 0.18;
    k.box('matte', [(Math.cos(a) * r) / 2, h + 0.55, (Math.sin(a) * r) / 2], [r * 1.25, 0.1, 0.1], c, { ry: -a, rz: 0.6 });
    k.box('matte', [Math.cos(a + 0.3) * r * 0.9, h + 1.2, Math.sin(a + 0.3) * r * 0.9], [0.8, 0.06, 0.06], c, { ry: -a - 0.5, rz: 0.9 });
  }
  return k;
}

function bush(c, seed) {
  const k = new Kit();
  k.blob('matte', [0, 0.55, 0], [1.25, 0.85, 1.15], c, { seg: 8, rows: 4, jitter: 0.35, seed });
  k.blob('matte', [0.6, 0.75, 0.3], [0.7, 0.6, 0.7], c, { seg: 7, rows: 3, jitter: 0.35, seed: seed + 3 });
  return k;
}

function spikyPlant(c) {
  const k = new Kit();
  for (let i = 0; i < 12; i++) {
    const a = i * 0.53 * Math.PI;
    const lean = 0.35 + (i % 3) * 0.35;
    const r = Math.sin(lean) * 1.1;
    const y = Math.cos(lean) * 1.1;
    const w = 0.13;
    k.quad('matte', [Math.cos(a + 1.57) * w, 0, Math.sin(a + 1.57) * w], [-Math.cos(a + 1.57) * w, 0, -Math.sin(a + 1.57) * w], [Math.cos(a) * r * 1.4, y * 1.3, Math.sin(a) * r * 1.4], [Math.cos(a) * r * 1.4, y * 1.3, Math.sin(a) * r * 1.4], c);
  }
  return k;
}

function crate(rim = false) {
  const k = new Kit();
  const c = 0xb98a3a;
  k.box('matte', [0, 1.1, 0], [1.9, 1.9, 1.9], c);
  for (const [a, b, d] of [[2.0, 0.24, 2.0]]) for (const y of [0.26, 1.94]) k.box('matte', [0, y, 0], [a, b, d], 0x8a6220);
  pair((s) => pair((t) => k.box('matte', [s * 0.9, 1.1, t * 0.9], [0.24, 1.9, 0.24], 0x8a6220)));
  pair((s) => {
    k.box('matte', [0, 1.1, s * 0.97], [2.1, 0.18, 0.06], 0x9a7028, { rz: 0.78 });
    k.box('matte', [s * 0.97, 1.1, 0], [0.06, 0.18, 2.1], 0x9a7028, { rx: 0.78 });
  });
  if (rim) k.box('matte', [0, 0.16, 0], [2.9, 0.36, 2.9], 0xc9ccd2); // raft
  return k;
}

function multiplier(color) {
  const k = new Kit();
  k.cyl('paint', [0, 1.5, 0], 1.25, 0.28, 'z', color, { seg: 24 });
  k.cyl('paint', [0, 1.5, 0], 1.38, 0.18, 'z', 0xf4f4f4, { seg: 24 });
  return k;
}

function ramp(c, stripe) {
  const k = new Kit();
  const w = 3.5;
  const l = 7.4;
  const h = kRampHeight;
  k.loft('matte', [[[w * 0.8, 0, l], [w * 0.8, 0.04, l], [-w * 0.8, 0.04, l], [-w * 0.8, 0, l]], [[w, 0, -l], [w, h, -l], [-w, h, -l], [-w, 0, -l]]], c);
  pair((s) => k.quad('matte', [s * w * 0.74, 0.06, l], [s * w * 0.66, 0.06, l], [s * w * 0.84, h + 0.02, -l], [s * w * 0.93, h + 0.02, -l], stripe));
  k.box('matte', [0, h - 0.12, -l - 0.02], [w * 2, 0.24, 0.12], 0xc4c8ce);
  return k;
}
export const kRampHeight = 1.5;

function gantry(half = 13.4, h = 6.2) {
  const k = new Kit();
  pair((s) => {
    k.cyl('matte', [s * half, h / 2, 0], 0.2, h, 'y', kSteel, { seg: 8 });
    k.box('matte', [s * half, 0.15, 0], [0.9, 0.3, 0.9], 0x8a9098);
  });
  k.box('matte', [0, h, 0], [half * 2, 0.22, 0.22], kSteel);
  k.box('matte', [0, h - 0.7, 0], [half * 2, 0.16, 0.16], kSteel);
  for (let i = 0; i < 16; i++) k.box('matte', [-half + ((i + 0.5) * half) / 8, h - 0.35, 0], [0.08, 0.95, 0.08], kSteel, { rz: i % 2 ? 0.9 : -0.9 });
  return k;
}

function trafficLights() {
  const k = gantry();
  // Red over the left lane, green over the others, as on the sprite
  [[-7.3, 0], [2.2, 1], [9.3, 1]].forEach(([x, go]) => {
    k.box('matte', [x, 5.0, 0.1], [0.9, 1.9, 0.5], 0x202226);
    [0xff2020, 0xffb020, 0x20ff50].forEach((c, i) => k.cyl(i === (go ? 2 : 0) ? 'glow' : 'matte', [x, 5.6 - i * 0.6, 0.38], 0.24, 0.08, 'z', i === (go ? 2 : 0) ? c : 0x3a3d43, { seg: 12 }));
  });
  return k;
}

function tollBooth() {
  const k = new Kit();
  k.box('matte', [0, 0.15, 0], [4.8, 0.3, 7.0], 0x9a9da3);
  k.box('matte', [0, 1.0, 0], [3.6, 1.6, 5.0], 0x7c8088);
  k.box('glass', [0, 2.25, 0], [3.4, 0.95, 4.8], 0x3c5270);
  k.box('matte', [0, 2.95, 0], [4.8, 0.36, 6.8], 0x55585e);
  k.box('matte', [0, 3.2, 0], [1.3, 0.3, 1.9], 0xaeb2b9);
  pair((s) => k.box('matte', [0, 1.0, s * 3.2], [2.6, 0.9, 0.4], 0xffc814));
  return k;
}

function barrierArm(open) {
  const k = new Kit();
  k.box('matte', [-3.0, 0.6, 0], [0.6, 1.2, 0.6], 0x55585e);
  for (let i = 0; i < 8; i++) {
    const d = 0.5 + i * 0.75;
    k.box('matte', open ? [-3.0 + d * 0.2, 1.1 + d * 0.97, 0] : [-3.0 + d, 1.1, 0], open ? [0.16, 0.76, 0.12] : [0.76, 0.16, 0.12], i % 2 ? 0xf4f4f4 : 0xe02020, { rz: open ? -0.2 : 0 });
  }
  return k;
}

function roadBarrier() {
  const k = new Kit();
  for (const y of [0.75, 1.25]) for (let i = 0; i < 7; i++) k.box('matte', [-1.5 + i * 0.5, y, 0], [0.5, 0.32, 0.1], i % 2 ? 0x18191c : 0xffc814);
  pair((s) => pair((t) => k.box('matte', [s * 1.3, 0.7, t * 0.3], [0.1, 1.5, 0.1], kSteel, { rx: t * 0.4 })));
  return k;
}

function hayBale() {
  const k = new Kit();
  k.cyl('matte', [0, 1.0, 0], 1.0, 2.6, 'x', 0xd8c04a, { seg: 14 });
  pair((s) => k.cyl('matte', [s * 1.31, 1.0, 0], 0.6, 0.02, 'x', 0xb89a30, { seg: 12 }));
  return k;
}

function buoy() {
  const k = new Kit();
  k.cyl('paint', [0, 0.25, 0], 1.4, 0.9, 'y', 0xff6a14, { seg: 14, r2: 1.1 });
  k.cyl('paint', [0, 1.3, 0], 0.7, 1.3, 'y', 0xff6a14, { seg: 10, r2: 0.25 });
  k.cyl('paint', [0, 1.2, 0], 0.62, 0.3, 'y', 0xf4f4f4, { seg: 10, r2: 0.5 });
  k.box('glow', [0, 2.1, 0], [0.24, 0.3, 0.24], 0xffe060);
  return k;
}

function deer() {
  const k = new Kit();
  const c = 0x8a5a30;
  k.bevelBox('matte', [0, 1.15, 0.1], [0.5, 0.55, 1.35], 0.1, c);
  k.box('matte', [0, 1.6, -0.68], [0.24, 0.75, 0.28], c, { rx: 0.5 });
  k.bevelBox('matte', [0, 1.98, -0.98], [0.24, 0.25, 0.5], 0.05, c);
  k.box('matte', [0, 1.35, 0.8], [0.16, 0.2, 0.1], 0xf4efe6);
  pair((s) => {
    for (const z of [-0.4, 0.62]) k.box('matte', [s * 0.17, 0.46, z], [0.12, 0.95, 0.13], 0x74481f);
    k.box('matte', [s * 0.2, 2.35, -0.85], [0.05, 0.6, 0.05], 0xcbb894, { rz: -s * 0.4 });
    k.box('matte', [s * 0.36, 2.45, -0.95], [0.05, 0.4, 0.05], 0xcbb894, { rx: 0.7 });
  });
  return k;
}

function tumbleweed() {
  const k = new Kit();
  for (let i = 0; i < 16; i++) k.box('matte', [0, 0.85, 0], [1.6, 0.06, 0.06], i % 2 ? 0xa88a58 : 0x8a6c40, { rx: i * 1.1, ry: i * 0.7, rz: i * 0.45 });
  return k;
}

function mine(water) {
  const k = new Kit();
  k.cyl('matte', [0, 0.2, 0], 0.62, 0.36, 'y', water ? 0x2a4a9a : 0x4a4d54, { seg: 14, r2: 0.45 });
  for (let i = 0; i < 8; i++) k.cyl('matte', [Math.cos(i * 0.785) * 0.66, 0.24, Math.sin(i * 0.785) * 0.66], 0.1, 0.2, 'y', 0x7a7e86, { seg: 6 });
  k.box('glow', [0, 0.45, 0], [0.18, 0.12, 0.18], 0xff2020);
  return k;
}

function missile() {
  const k = new Kit();
  k.cyl('paint', [0, 0.8, 0], 0.2, 1.7, 'z', 0xd4d8de, { seg: 10 });
  k.cyl('paint', [0, 0.8, -1.1], 0.02, 0.5, 'z', 0xd02020, { seg: 10, r2: 0.2 });
  for (let i = 0; i < 4; i++) k.box('matte', [Math.cos(i * 1.57) * 0.3, 0.8 + Math.sin(i * 1.57) * 0.3, 0.65], [0.36, 0.04, 0.4], 0x8a8f98, { rz: i * 1.57 });
  k.cyl('glow', [0, 0.8, 1.15], 0.17, 0.7, 'z', 0xffa030, { seg: 8, r2: 0.02 });
  return k;
}

function wheelSpikes() {
  const k = new Kit();
  pair((s) => {
    for (const z of [-1.6, 1.5]) addSpikes(k, 'paint', 0.46, 0.3, s, [s * 1.42, 0.46, z]);
  });
  return k;
}

function chain() {
  const k = new Kit();
  pair((s) => {
    k.box('paint', [s * 13.4, 0.8, 0], [1.3, 1.6, 1.3], 0xd8a820);
    k.box('glow', [s * 13.4, 1.75, 0], [0.6, 0.3, 0.6], 0xffffc0);
  });
  for (let i = 0; i < 44; i++) k.box('paint', [-12.6 + i * 0.586, 0.9 - Math.sin(((i + 0.5) / 44) * Math.PI) * 0.35, 0], [0.5, i % 2 ? 0.26 : 0.09, i % 2 ? 0.09 : 0.26], 0x8f949c);
  return k;
}

// One of the pieces cars lose (loose.js, wheels.js), lying on the ground.
function lying({ geometry }, lift, turn = 0) {
  const mesh = new THREE.Mesh(geometry, kitMaterials.matte);
  mesh.position.y = lift;
  mesh.rotation.z = turn;
  mesh.castShadow = mesh.receiveShadow = true;
  const root = new THREE.Group();
  root.add(mesh);
  return root;
}

const loose = {
  1012: () => lying(looseWheel(0.44, 0.34, 'alloy'), 0.17, Math.PI / 2),
  1014: () => lying(loosePart('bumper'), 0.08),
  1015: () => lying(loosePart('door'), 0.09),
};
loose[1016] = loose[1015];

function crater() {
  const k = new Kit();
  const n = 18;
  const ring = (r, y, wobble) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const q = 1 + (((i * 7) % 5) / 5 - 0.4) * wobble;
    return [Math.cos(a) * r * q, y * q, Math.sin(a) * r * q * 0.72];
  });
  k.loft('matte', [ring(2.9, 0, 0.12), ring(2.2, 0.42, 0.18), ring(1.75, 0.3, 0.12), ring(1.2, 0.05, 0)], (i) => [0x7a5a2c, 0x5e4218, 0x3e2a10, 0x24180a][Math.max(0, i)], { caps: false });
  k.tri('matte', [0, 0.05, 0], [0.01, 0.05, 0], [0, 0.05, 0.01], 0x24180a);
  k.cyl('matte', [0, 0.04, 0], 1.25, 0.02, 'y', 0x1e1408, { seg: n, sy: 0.72 });
  return k;
}

function bones() {
  const k = new Kit();
  const c = 0xece6d4;
  k.box('matte', [0, 0.3, 0], [0.1, 0.1, 1.7], c); // spine
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
    k.box('matte', [s * 0.24, 0.34, -0.5 + i * 0.24], [0.42, 0.06, 0.06], c, { rz: s * 0.35 });
    k.box('matte', [s * 0.44, 0.2, -0.5 + i * 0.24], [0.06, 0.36, 0.06], c, { rz: -s * 0.12 });
  }
  k.bevelBox('matte', [0, 0.26, -1.15], [0.34, 0.32, 0.55], 0.07, c);
  for (const s of [-1, 1]) {
    k.box('matte', [s * 0.3, 0.44, -1.05], [0.42, 0.07, 0.07], c, { rz: s * 0.4 });
    k.box('matte', [s * 0.11, 0.34, -1.38], [0.09, 0.1, 0.05], 0x2a241a);
  }
  return k;
}

// Object type -> Kit
const kits = {
  146: () => bush(0x2f8a4a, 3),
  149: () => leafyTree(0x46a81e, 0x5fc42c, 4),
  150: bareTree,
  152: () => leafyTree(0x2a8a56, 0x3aa468, 12),
  158: () => crate(),
  255: () => crate(true),
  163: deer,
  176: roadBarrier,
  185: tumbleweed,
  186: () => spikyPlant(0x6a8a2a),
  246: () => spikyPlant(0x9aa838),
  188: () => ramp(0x55585e, 0xe8b020),
  238: () => ramp(0x4a58a8, 0xe8b020),
  189: trafficLights,
  193: tollBooth,
  191: () => barrierArm(true),
  192: () => barrierArm(false),
  216: hayBale,
  239: buoy,
  227: crater,
  237: bones,
  206: () => mine(false),
  253: () => mine(false),
  254: () => mine(true),
  162: missile,
  219: missile,
  207: wheelSpikes,
  250: chain,
};

// Signs stand upright on a post: type -> height of the picture in metres
const signs = { 165: 2.6, 166: 2.6, 167: 2.6, 168: 2.6, 169: 2.6, 170: 2.6, 171: 2.6, 172: 2.6, 173: 2.6, 174: 2.6, 183: 2.9, 213: 2.4, 214: 2.4 };

// Buildings: the ground they stand on is the sprite, and these parts of it (in sprite pixels) are
// roofs, raised to a height. gable: which way the ridge runs.
const buildings = {
  205: { walls: 0xe8dcc4, roofs: [{ r: [120, 86, 216, 191], h: 3.2, gable: 'y' }, { r: [149, 57, 212, 86], h: 2.7 }] },
  236: { walls: 0xd8dce2, roofs: [{ r: [120, 86, 216, 191], h: 3.2, gable: 'y' }, { r: [149, 57, 212, 86], h: 2.7 }] },
  244: { walls: 0xcbbca0, roofs: [{ r: [80, 86, 201, 162], h: 3.2, gable: 'x' }, { r: [109, 58, 201, 86], h: 2.7 }] },
  235: { walls: 0x9a7a4a, roofs: [{ r: [120, 86, 216, 191], h: 3.6, gable: 'y' }, { r: [150, 57, 212, 86], h: 2.9 }, { r: [216, 100, 251, 150], h: 2.8 }] },
  229: { walls: 0xe4e0d6, roofs: [{ r: [132, 44, 236, 216], h: 3.8 }], pumps: true },
  243: { walls: 0xe4e0d6, roofs: [{ r: [132, 44, 236, 216], h: 3.8 }], pumps: true },
  252: { walls: 0x2a2826, roofs: [{ r: [133, 44, 243, 212], h: 1.6 }] },
  226: { walls: 0x9a9c94, roofs: [{ r: [130, 154, 253, 240], h: 3.4, gable: 'x', arch: true }, { r: [190, 130, 246, 154], h: 2.6 }] },
};

// Shadows that were painted as separate sprites; the 3D view has real ones.
export const skipTypes = new Set([228, 231, 232, 233, 241, 251, 242]);

const templates = new Map();
function kitTemplate(key, build) {
  if (!templates.has(key)) templates.set(key, new ModelTemplate(build()));
  return templates.get(key);
}

const materials = new Map();
export function spriteMaterial(data, frame, kind) {
  const key = `${frame}/${kind}`;
  if (materials.has(key)) return materials.get(key);
  const s = spriteTexture(data, frame);
  let m = null;
  if (s) {
    if (kind === 'flat') m = new THREE.MeshLambertMaterial({ map: s.texture, transparent: true, opacity: s.translucent ? 0.6 : 1, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    else if (kind === 'fire') m = new THREE.SpriteMaterial({ map: s.texture, transparent: true, opacity: s.translucent ? 0.6 : 0.95, depthWrite: false });
    else m = new THREE.MeshLambertMaterial({ map: s.texture, alphaTest: 0.5, side: THREE.DoubleSide });
  }
  materials.set(key, m);
  return m;
}

export const flatGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
// The textures' first row is the sprite's top, which points forward.
for (let uv = flatGeometry.attributes.uv, i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
const uprightGeometry = new THREE.PlaneGeometry(1, 1);

// Upright picture cut from a sprite. cut: [x0, y0, x1, y1] in pixels.
function picture(data, frame, cut, w, h) {
  const s = data.sprites[frame - 128];
  const g = uprightGeometry.clone();
  const [x0, y0, x1, y1] = cut ?? [0, 0, s.xSize, s.ySize];
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x0 + uv.getX(i) * (x1 - x0)) / s.xSize, (y1 - uv.getY(i) * (y1 - y0)) / s.ySize);
  const m = new THREE.Mesh(g, spriteMaterial(data, frame, 'solid'));
  m.scale.set(w, h, 1);
  m.castShadow = true;
  return m;
}

function sign(data, frame, h) {
  const g = new THREE.Group();
  const s = data.sprites[frame - 128];
  const p = picture(data, frame, null, (h * s.xSize) / s.ySize, h);
  p.position.y = 1.1 + h / 2;
  p.position.z = 0.07;
  const post = kitTemplate('post', () => {
    const k = new Kit();
    k.cyl('matte', [0, 1.1, 0], 0.07, 2.2, 'y', 0x9a9da3, { seg: 6 });
    return k;
  }).instance().root;
  g.add(p, post);
  return g;
}

const kRoofGap = 0.12;

function building(data, frame, { walls, roofs, pumps }, order) {
  const s = data.sprites[frame - 128];
  const g = new THREE.Group();
  const base = new THREE.Mesh(flatGeometry, spriteMaterial(data, frame, 'flat'));
  base.scale.set(s.xSize / 9, 1, s.ySize / 9);
  base.renderOrder = order;
  base.receiveShadow = true;
  g.add(base);
  const pos = [];
  const uv = [];
  const m = (px, size) => (px - size / 2) / 9;
  const roofTri = (...pts) => {
    for (const [px, py, y] of pts) {
      pos.push(m(px, s.xSize), y, m(py, s.ySize));
      uv.push(px / s.xSize, py / s.ySize);
    }
  };
  const roofQuad = (a, b, c, d) => {
    roofTri(a, b, c);
    roofTri(a, c, d);
  };
  const k = new Kit();
  for (const { r: [x0, y0, x1, y1], h, gable, arch } of roofs) {
    const cx = (m(x0, s.xSize) + m(x1, s.xSize)) / 2;
    const cz = (m(y0, s.ySize) + m(y1, s.ySize)) / 2;
    const w = (x1 - x0) / 9;
    const d = (y1 - y0) / 9;
    // The walls stop just under the roof: at the same height the two would flicker.
    k.box('matte', [cx, (h - kRoofGap) / 2, cz], [w - 0.5, h - kRoofGap, d - 0.5], walls);
    // A base over the roof that's painted on the ground picture
    k.box('matte', [cx, 0.09, cz], [w + 0.1, 0.18, d + 0.1], 0x8d8f92);
    if (!gable) for (const e of [-1, 1]) {
      k.box('matte', [cx + e * w / 2, h - 0.02, cz], [0.16, 0.3, d + 0.16], 0xd8d4ca);
      k.box('matte', [cx, h - 0.02, cz + e * d / 2], [w + 0.16, 0.3, 0.16], 0xd8d4ca);
    }
    // Door and windows on the side facing the road's traffic
    for (const e of [-1, 1]) for (let i = 0; i < 3; i++) k.box('glass', [cx + (i - 1) * w * 0.28, h * 0.55, cz + e * (d / 2 - 0.24)], [w * 0.13, h * 0.32, 0.04], 0x24324a);
    const rise = gable ? Math.min(w, d) * 0.22 : 0;
    if (!gable) roofQuad([x0, y0, h], [x1, y0, h], [x1, y1, h], [x0, y1, h]);
    else {
      const steps = arch ? 8 : 2;
      const at = (t) => h + rise * (arch ? Math.sin(t * Math.PI) : 1 - Math.abs(t * 2 - 1));
      for (let i = 0; i < steps; i++) {
        const a = i / steps;
        const b = (i + 1) / steps;
        if (gable === 'y') roofQuad([x0 + (x1 - x0) * a, y0, at(a)], [x0 + (x1 - x0) * b, y0, at(b)], [x0 + (x1 - x0) * b, y1, at(b)], [x0 + (x1 - x0) * a, y1, at(a)]);
        else roofQuad([x0, y0 + (y1 - y0) * a, at(a)], [x1, y0 + (y1 - y0) * a, at(a)], [x1, y0 + (y1 - y0) * b, at(b)], [x0, y0 + (y1 - y0) * b, at(b)]);
        // Gable ends
        for (const e of [-1, 1]) {
          const P = (t, y) => (gable === 'y' ? [cx + (t - 0.5) * (w - 0.5), y, cz + e * (d / 2 - 0.25)] : [cx + e * (w / 2 - 0.25), y, cz + (t - 0.5) * (d - 0.5)]);
          k.quad('matte', P(a, h - kRoofGap - 0.02), P(b, h - kRoofGap - 0.02), P(b, at(b) - 0.03), P(a, at(a) - 0.03), walls);
        }
      }
    }
  }
  if (pumps) for (const py of [95, 143]) {
    const x = m(61, s.xSize);
    const z = m(py, s.ySize);
    k.box('paint', [x, 1.1, z], [1.0, 2.0, 1.2], 0xd8dade);
    k.box('matte', [x, 1.6, z], [1.04, 0.5, 0.8], 0x2b2d31);
    k.box('glow', [x, 2.2, z], [1.1, 0.3, 1.3], 0xfff06a);
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  rg.computeVertexNormals();
  const roof = new THREE.Mesh(rg, spriteMaterial(data, frame, 'solid'));
  roof.castShadow = roof.receiveShadow = true;
  g.add(roof, new ModelTemplate(k).instance().root);
  return g;
}

// Rock tunnel over the road. The roof turns see-through while the player is under it.
function tunnel(data, frame) {
  const s = data.sprites[frame - 128];
  const g = new THREE.Group();
  const w = s.xSize / 9;
  const d = s.ySize / 9;
  const h = 5.6;
  const roof = new THREE.Mesh(flatGeometry, new THREE.MeshLambertMaterial({ map: spriteTexture(data, frame).texture, transparent: true, side: THREE.DoubleSide }));
  roof.scale.set(w, 1, d);
  roof.position.y = h;
  roof.castShadow = true;
  const k = new Kit();
  pair((e) => {
    k.box('matte', [e * (w / 2 - 0.55), h / 2, 0], [1.0, h, d * 0.9], 0x6a666c);
    k.box('matte', [0, h - 0.35, e * d * 0.45], [w - 0.4, 0.7, 0.5], 0x8a868c);
  });
  g.add(roof, new ModelTemplate(k).instance().root);
  g.userData.roof = roof.material;
  return g;
}

const shared = new Map();
const once = (key, build) => {
  if (!shared.has(key)) shared.set(key, build());
  return shared.get(key).clone();
};

// The 3D stand-in for a scenery type, or null to show its sprite flat on the ground.
export function buildScenery(data, type, frame, order) {
  const { id } = type;
  if (id === 159) return kitTemplateWithNumber(data, frame);
  if (signs[id]) return once(`sign${frame}`, () => sign(data, frame, signs[id]));
  if (buildings[id]) return once(`building${frame}`, () => building(data, frame, buildings[id], order));
  if (id === 240) return tunnel(data, frame);
  if (id === 190 || id === 184) {
    return once(`board${id}`, () => {
      const g = new THREE.Group();
      g.add(kitTemplate('gantry', gantry).instance().root);
      const board = id === 190 ? picture(data, frame, [12, 20, 240, 44], 22, 2.3) : picture(data, frame, [6, 5, 250, 18], 25, 1.9);
      board.position.set(0, 5.4, 0.25);
      g.add(board);
      return g;
    });
  }
  if (loose[id]) return loose[id]();
  if (kits[id]) return kitTemplate(id, kits[id]).instance().root;
  return null;
}

function kitTemplateWithNumber(data, frame) {
  const n = frame - data.objectType(159).frame; // x2, x3, x4
  return once(`times${n}`, () => {
    const g = kitTemplate(`times${n}`, () => multiplier([0x18d818, 0x2038e8, 0xe81818][n] ?? 0x18d818)).instance().root;
    for (const e of [-1, 1]) {
      const p = picture(data, frame, null, 2.7, 2.7);
      p.position.set(0, 1.5, e * 0.2);
      if (e < 0) p.rotation.y = Math.PI;
      g.add(p);
    }
    return g;
  });
}
