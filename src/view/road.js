// Draws a level's land (terrain.js): road, edges, medians, hills, bridges, water, lane marks and
// skid marks.
//
// What's painted on the road (marks, skid marks, flat sprites) lies at the same height as the road.
// The road is pushed back a little in depth (polygonOffset) so that it can't flicker through them.

import * as THREE from 'three';
import { X, Z, kUnit } from './units.js';
import { toRGBA, makeTexture } from './assets.js';
import { Terrain, decks, kEdgeWidth, kDeckEdge } from './terrain.js';

const kChunk = 1280; // units along the road per mesh
const kMarkWidth = 4.2;
const kTrackWidth = 3.4;
const kTrackLife = 14 * 60; // ticks
const kTrackFade = 0.8 * 60;
const kGroundSize = 1800; // metres

// Bridges, in metres
const kParapet = 0.42;
const kParapetWidth = 2.4; // units
const kGirder = -1.5;
const kPierStep = 360; // units
const kPierFoot = -13;

export const kOrder = { ground: 0, road: 1, edge: 2, marks: 3, tracks: 4, decal: 5 };

const surface = (map, extra) => new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2, ...extra });

// The edge textures have stray pink pixels, which show from this close; they take the colour to their left.
function withoutPink(texture) {
  const out = texture.slice();
  for (let i = 0; i < out.length; i++) {
    const g = (out[i] >> 5) & 31;
    if (i % 16 && (out[i] >> 10) > g + 2 && (out[i] & 31) > g + 2) out[i] = out[i - 1];
  }
  return out;
}

// One geometry out of several. Where a road keeps splitting it comes in many short runs, and drawing
// each piece on its own is slow.
function join(geometries) {
  if (geometries.length === 1) return geometries[0];
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const size = geometries[0].attributes[name].itemSize;
    out.setAttribute(name, new THREE.Float32BufferAttribute(geometries.flatMap((g) => Array.from(g.attributes[name].array)), size));
  }
  let first = 0;
  out.setIndex(geometries.flatMap((g) => {
    const index = Array.from(g.index.array, (i) => i + first);
    first += g.attributes.position.count;
    return index;
  }));
  return out;
}

export class RoadView {
  // roadInfo: the level's. flatSpots: see Terrain.
  constructor(data, level, roadInfo, flatSpots) {
    this.group = new THREE.Group();
    this.terrain = new Terrain(level, roadInfo, flatSpots);
    const ri = roadInfo;
    this.textures = [];
    const tex = (id, w, h) => {
      const pixels = w === 16 ? withoutPink(data.texture(id)) : data.texture(id);
      const t = makeTexture(toRGBA(pixels, w, h), w, h, { repeat: true, anisotropy: 16 });
      this.textures.push(t);
      return t;
    };
    this.groundMap = tex(ri.backgroundTex, 128, 128);
    this.roadMap = tex(ri.foregroundTex, 128, 128);
    const left = tex(ri.roadLeftBorder, 16, 128);
    const right = tex(ri.roadRightBorder, 16, 128);
    left.wrapS = right.wrapS = THREE.ClampToEdgeWrapping;
    this.materials = {
      ground: surface(this.groundMap), road: surface(this.roadMap), left: surface(left), right: surface(right),
      concrete: new THREE.MeshLambertMaterial({ color: 0xa4a6aa, side: THREE.DoubleSide, flatShading: true }),
    };
    this.buildPlane();
    this.pieces = new Map(); // road pieces that can be drawn together
    for (const run of this.terrain.runs) this.buildRun(run);
    for (const { geometries, material, order } of this.pieces.values()) this.add(join(geometries), this.materials[material], order).castShadow = !!this.terrain.theme.bridge;
    this.pieces = null;
    if (this.terrain.theme.bridge) this.buildBridge();
    if (level.markSize) this.buildMarks(level.marks, tex(ri.marks, 128, 128));
    this.buildTracks(data, ri.tracks);
  }

  add(geometry, material, order) {
    const m = new THREE.Mesh(geometry, material);
    m.renderOrder = order;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    this.group.add(m);
    return m;
  }

  // Endless plane: the water, or a backstop under the land.
  buildPlane() {
    const g = new THREE.PlaneGeometry(kGroundSize, kGroundSize).rotateX(-Math.PI / 2);
    const { uv } = g.attributes;
    const repeats = kGroundSize / (128 * kUnit);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - 0.5) * repeats, (0.5 - uv.getY(i)) * repeats);
    this.ground = this.add(g, this.materials.ground, kOrder.ground);
    this.ground.matrixAutoUpdate = true;
    this.ground.frustumCulled = false;
    this.ground.position.y = this.terrain.water ?? -1;
  }

  // A run's cross-sections all have the same number of points, so they make a grid. It's cut into
  // lanes, one per texture.
  buildRun(run) {
    const { columns, theme } = this.terrain;
    const n = columns.length;
    const edge = columns.indexOf(kEdgeWidth);
    const total = run.sections[0].xs.length;
    const uEdge = (d) => Math.min(d, kEdgeWidth) / kEdgeWidth;
    // [first column, last column, material, order, distance from the road for the edge textures]
    const lanes = [];
    const outer = theme.hills ? edge : n - 1;
    if (theme.hills) lanes.push([0, n - 1 - edge, 'ground', kOrder.road], [total - n + edge, total - 1, 'ground', kOrder.road]);
    lanes.push([n - 1 - outer, n - 1, 'right', kOrder.edge, (s, x) => 1 - uEdge(s.r[0] - x)]);
    lanes.push([total - n, total - n + outer, 'left', kOrder.edge, (s, x) => uEdge(x - s.r[3])]);
    if (run.split) {
      lanes.push([n - 1, n, 'road', kOrder.road], [total - n - 1, total - n, 'road', kOrder.road]);
      const side = theme.hills ? 3 : n - 1;
      lanes.push([n, n + side, 'left', kOrder.edge, (s, x) => uEdge(x - s.r[1])]);
      lanes.push([total - n - 1 - side, total - n - 1, 'right', kOrder.edge, (s, x) => 1 - uEdge(s.r[2] - x)]);
      if (theme.hills) lanes.push([n + side, total - n - 1 - side, 'ground', kOrder.road]);
    } else lanes.push([n - 1, n, 'road', kOrder.road]);

    const { sections } = run;
    for (let from = 0; from < sections.length - 1;) {
      let to = from + 1;
      while (to < sections.length - 1 && sections[to].y - sections[from].y < kChunk) to++;
      for (const [a, b, material, order, u] of lanes) {
        const g = this.lane(sections, from, to, a, b, material === 'road', u);
        if (!g) continue;
        const key = `${Math.floor(sections[from].y / kChunk)} ${material} ${order}`;
        if (!this.pieces.has(key)) this.pieces.set(key, { geometries: [], material, order });
        this.pieces.get(key).geometries.push(g);
      }
      from = to;
    }
  }

  lane(sections, from, to, a, b, isRoad, u) {
    const cols = b - a + 1;
    const rows = to - from + 1;
    const pos = new Float32Array(cols * rows * 3);
    const nor = new Float32Array(cols * rows * 3);
    const uv = new Float32Array(cols * rows * 2);
    const index = [];
    for (let i = 0; i < rows; i++) {
      const s = sections[from + i];
      const before = sections[Math.max(0, from + i - 1)];
      const after = sections[Math.min(sections.length - 1, from + i + 1)];
      for (let j = 0; j < cols; j++) {
        const c = a + j;
        const k = (i * cols + j) * 3;
        const x = s.xs[c];
        pos[k] = X(x);
        pos[k + 1] = s.hs[c];
        pos[k + 2] = Z(s.y);
        let nx = 0;
        let nz = 0;
        if (!isRoad) {
          const l = Math.max(0, c - 1);
          const r = Math.min(s.xs.length - 1, c + 1);
          nx = -(s.hs[r] - s.hs[l]) / Math.max(0.05, X(s.xs[r] - s.xs[l]));
          // Along the road, at this x
          const { terrain } = this;
          nz = terrain.theme.hills ? (terrain.heightIn(after, x) - terrain.heightIn(before, x)) / Math.max(0.05, X(after.y - before.y)) : 0;
          nz = Math.max(-1.5, Math.min(1.5, nz));
        }
        const len = Math.hypot(nx, 1, nz);
        nor[k] = nx / len;
        nor[k + 1] = 1 / len;
        nor[k + 2] = nz / len;
        uv[(i * cols + j) * 2] = u ? u(s, x) : x / 128;
        uv[(i * cols + j) * 2 + 1] = -s.y / 128;
        if (i + 1 < rows && j + 1 < cols) {
          const t = sections[from + i + 1];
          // Skip parts without any width, such as a branch that has ended.
          if (s.xs[c + 1] - s.xs[c] < 0.01 && t.xs[c + 1] - t.xs[c] < 0.01) continue;
          if (this.terrain.theme.bridge && !isRoad && this.isGone(s, x) && this.isGone(t, t.xs[c])) continue;
          const p = i * cols + j;
          index.push(p, p + 1, p + cols + 1, p, p + cols + 1, p + cols);
        }
      }
    }
    if (!index.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(index);
    return g;
  }

  isGone(s, x) {
    return !decks(s.r).some(([l, r]) => x >= l - 0.1 && x <= r + 0.1);
  }

  // Sides, low walls and piers of a bridge.
  buildBridge() {
    const chunks = new Map();
    const quad = (y, a, b, c, d) => {
      const k = Math.floor(y / kChunk);
      const pos = chunks.get(k) ?? chunks.set(k, []).get(k);
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    };
    // A wall between two points of the deck's outline; (ox, oy) points off the deck, in units.
    const wall = (x0, y0, x1, y1, ox, oy) => {
      const P = (x, y, k, h) => [X(x + ox * k), h, Z(y + oy * k)];
      const profile = [[-kParapetWidth, kDeckEdge], [-kParapetWidth, kDeckEdge + kParapet], [0, kDeckEdge + kParapet], [0, kGirder]];
      for (let i = 0; i < 3; i++) {
        const [k0, h0] = profile[i];
        const [k1, h1] = profile[i + 1];
        quad(y0, P(x0, y0, k0, h0), P(x1, y1, k0, h0), P(x1, y1, k1, h1), P(x0, y0, k1, h1));
      }
    };
    const piers = [];
    let nextPier = -kPierStep * 3;
    let before = null;
    for (const run of this.terrain.runs) {
      const { sections } = run;
      for (let i = 0; i + 1 < sections.length; i++) {
        const a = sections[i];
        const b = sections[i + 1];
        const da = decks(a.r);
        const db = decks(b.r);
        if (da.length === db.length) {
          da.forEach(([l, r], k) => {
            wall(l, a.y, db[k][0], b.y, -1, 0);
            wall(r, a.y, db[k][1], b.y, 1, 0);
          });
        } else this.closeGap(wall, a, da, db);
        if (a.y >= nextPier) {
          nextPier = a.y + kPierStep;
          for (const [l, r] of da) piers.push([l, r, a.y]);
        }
      }
      const first = decks(sections[0].r);
      if (before) this.closeGap(wall, sections[0], before, first);
      before = decks(sections.at(-1).r);
    }
    for (const pos of chunks.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      this.add(g, this.materials.concrete, 0).castShadow = true;
    }
    // Each pier is a column with a beam on top.
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.materials.concrete, piers.length * 2);
    const m = new THREE.Matrix4();
    piers.forEach(([l, r, y], i) => {
      const w = X(r - l);
      const x = X((l + r) / 2);
      m.makeScale(w * 0.45, kGirder - kPierFoot, 2.2).setPosition(x, (kGirder + kPierFoot) / 2, Z(y));
      mesh.setMatrixAt(i * 2, m);
      m.makeScale(w * 0.86, 0.9, 2.8).setPosition(x, kGirder - 0.35, Z(y));
      mesh.setMatrixAt(i * 2 + 1, m);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.group.add(mesh);
  }

  // Walls across the ends of decks: where there's deck on one side of a line across the road only.
  closeGap(wall, { y }, before, after) {
    const points = [...before, ...after].flat().sort((a, b) => a - b);
    const on = (list, x) => list.some(([l, r]) => x > l && x < r);
    for (let i = 0; i + 1 < points.length; i++) {
      const [l, r] = [points[i], points[i + 1]];
      if (r - l < 6) continue; // just the edge wobbling
      const m = (l + r) / 2;
      const a = on(before, m);
      const b = on(after, m);
      if (a !== b) wall(l, y, r, y, 0, a ? 1 : -1);
    }
  }

  buildMarks(marks, map) {
    const material = surface(map, { polygonOffsetFactor: 0, polygonOffsetUnits: 0, depthWrite: false });
    this.materials.marks = material;
    for (let i = 0; i < marks.length; i += 250) {
      const pos = [];
      const uv = [];
      const nor = [];
      for (const { p1, p2 } of marks.slice(i, i + 250)) {
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = ((dy / len) * kMarkWidth) / 2;
        const ny = ((-dx / len) * kMarkWidth) / 2;
        for (const [x, y] of [[p1.x - nx, p1.y - ny], [p1.x + nx, p1.y + ny], [p2.x + nx, p2.y + ny], [p1.x - nx, p1.y - ny], [p2.x + nx, p2.y + ny], [p2.x - nx, p2.y - ny]]) {
          pos.push(X(x), 0, Z(y));
          nor.push(0, 1, 0);
          uv.push(x / 128, -y / 128);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      this.add(g, material, kOrder.marks);
    }
  }

  buildTracks(data, id) {
    // The darkest of the four skid textures, averaged, gives the colour.
    const t = data.texture(id);
    const c = [0, 0, 0];
    for (let i = 128 * 128 * 3; i < t.length; i++) for (let k = 0; k < 3; k++) c[k] += ((t[i] >> (10 - 5 * k)) & 31) / 31;
    const n = t.length - 128 * 128 * 3;
    const color = new THREE.Color().setRGB(c[0] / n, c[1] / n, c[2] / n, THREE.SRGBColorSpace);
    const max = 4096;
    const g = new THREE.BufferGeometry();
    this.trackPos = new THREE.BufferAttribute(new Float32Array(max * 12), 3).setUsage(THREE.DynamicDrawUsage);
    this.trackCol = new THREE.BufferAttribute(new Float32Array(max * 16), 4).setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < max * 4; i++) this.trackCol.setXYZ(i, color.r, color.g, color.b);
    const index = [];
    for (let i = 0; i < max; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    g.setAttribute('position', this.trackPos);
    g.setAttribute('color', this.trackCol);
    g.setIndex(index);
    this.tracks = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    this.tracks.renderOrder = kOrder.tracks;
    this.tracks.frustumCulled = false;
    this.group.add(this.tracks);
  }

  updateTracks(G) {
    let n = 0;
    const put = (i, x, y) => this.trackPos.setXYZ(i, X(x), this.trackHeight(x, y), Z(y));
    // Slot 0 is never used by the simulation (AddTrack counts first).
    for (let i = 1; i <= G.trackCount; i++) {
      const t = G.tracks[i];
      const age = G.frameCount - t.time;
      if (age > kTrackLife + kTrackFade || age < 0) continue;
      const fade = age > kTrackLife ? 1 - (age - kTrackLife) / kTrackFade : 1;
      const dx = t.p2.x - t.p1.x;
      const dy = t.p2.y - t.p1.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = ((dy / len) * kTrackWidth) / 2;
      const ny = ((-dx / len) * kTrackWidth) / 2;
      put(n * 4, t.p1.x - nx, t.p1.y - ny);
      put(n * 4 + 1, t.p1.x + nx, t.p1.y + ny);
      put(n * 4 + 2, t.p2.x + nx, t.p2.y + ny);
      put(n * 4 + 3, t.p2.x - nx, t.p2.y - ny);
      for (let k = 0; k < 4; k++) this.trackCol.setW(n * 4 + k, (0.25 + 0.6 * t.intensity) * fade);
      n++;
    }
    this.tracks.geometry.setDrawRange(0, n * 6);
    if (n) this.trackPos.needsUpdate = this.trackCol.needsUpdate = true;
  }

  trackHeight(x, y) {
    const h = this.terrain.heightAt(x, y);
    return this.terrain.theme.bridge ? Math.max(0, h) : h + (h > 0.01 ? 0.03 : 0);
  }

  update(G, camera) {
    // The plane follows the camera in whole texture repeats.
    const step = 128 * kUnit;
    this.ground.position.x = Math.round(camera.position.x / step) * step;
    this.ground.position.z = Math.round(camera.position.z / step) * step;
    this.groundMap.offset.set((G.xDriftPos / 128) % 1, (G.yDriftPos / 128) % 1);
    this.roadMap.offset.set((G.xFrontDriftPos / 128) % 1, (G.yFrontDriftPos / 128) % 1);
    this.updateTracks(G);
  }

  dispose() {
    this.group.traverse((o) => o.geometry?.dispose());
    for (const m of Object.values(this.materials)) m.dispose();
    this.tracks.material.dispose();
    for (const t of this.textures) t.dispose();
  }
}

// Average colour of a ground texture, for the haze in the distance.
export function averageColor(data, id) {
  const t = data.texture(id);
  const c = [0, 0, 0];
  for (const p of t) for (let k = 0; k < 3; k++) c[k] += ((p >> (10 - 5 * k)) & 31) / 31;
  return new THREE.Color().setRGB(c[0] / t.length, c[1] / t.length, c[2] / t.length, THREE.SRGBColorSpace);
}
