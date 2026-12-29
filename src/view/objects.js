// Shows the simulation's objects. Reads their state and never changes it.

import * as THREE from 'three';
import { X, Z, kJump } from './units.js';
import { kOrder } from './road.js';
import { kObjectCopControl } from '../sim/state.js';
import { Falls } from './falls.js';
import { vehicleFor, vehicleTemplate } from '../models/vehicles.js';
import { buildScenery, spriteMaterial, flatGeometry, skipTypes, kRampHeight } from '../models/scenery.js';
import { spriteTexture } from './assets.js';

const kShowDist = 3600; // units ahead or behind (400 m)
const kWheelDist = 1200;
const kSlopeDist = 1400; // beyond this, vehicles don't bother leaning with the land
// Vehicles become these when they're destroyed; the model stays and turns black.
const wreckTypes = new Set([1000, 1002, 1006, 1007, 1010, 1011, 1017, 1018, 1019, 1021, 1022]);
// The same (and explosions) in deep water: the wreck types plus the road info's deathOffs.
const isWaterDeath = (id) => id >= 1100 && id < 1200;
// Fire and smoke face the camera; other sprites lie on the ground.
const fireTypes = new Set([195, 1001, 1020, 200]);
const spinTypes = new Set([158, 159, 255]); // pickups turn slowly
const kWaves = 223;
const kSpikes = 207;
const kBrakingSpeed = 0.5;
const kTopple = 0.65; // seconds for a motorbike to fall over

// Things that need level ground, because they're wide and their floor is a flat picture.
const wideTypes = new Set([205, 215, 226, 229, 235, 236, 243, 244, 252]);

const lerp = (a, b, t) => a + (b - a) * t;
const lerpAngle = (a, b, t) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  else if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

// How far over a falling motorbike is, 0 to 1, with a small bounce.
function toppled(t) {
  if (t >= 1) return 1;
  if (t < 0.6) return (t / 0.6) ** 2;
  return 1 - 0.09 * Math.sin(((t - 0.6) / 0.4) * Math.PI);
}

export function flatSpots(G) {
  const spots = [];
  for (let o = G.firstObj.next; o !== G.firstObj; o = o.next) {
    if (!wideTypes.has(o.type.id)) continue;
    const s = G.data.sprites[o.frame - 128];
    spots.push({ x: o.pos.x, y: o.pos.y, halfWidth: s.xSize / 2, halfLength: s.ySize / 2 });
  }
  return spots;
}

export class ObjectsView {
  constructor(data, effects) {
    this.data = data;
    this.group = new THREE.Group();
    this.falls = new Falls(this.group, effects);
    this.views = new Map(); // simulation object -> view
    this.previous = new Map(); // simulation object -> where it was one tick ago
    this.stamp = 0;
    this.time = 0;
    this.terrain = null;
    this.player = { x: 0, y: 0, dir: 0, height: 0, ground: 0, velo: { x: 0, y: 0 } };
    this.playerFall = null;
  }

  // Call before every tick.
  remember(G) {
    this.stamp++;
    for (let o = G.firstObj.next; o !== G.firstObj; o = o.next) {
      let p = this.previous.get(o);
      if (!p) this.previous.set(o, (p = {}));
      p.x = o.pos.x;
      p.y = o.pos.y;
      p.dir = o.dir;
      p.h = o.jumpHeight;
      p.stamp = this.stamp;
    }
    for (const [o, p] of this.previous) if (p.stamp !== this.stamp) this.previous.delete(o);
  }

  // Position between the last two ticks. Jumps (respawning, wrapping around the level) aren't smoothed.
  at(o, alpha, out = {}) {
    const p = this.previous.get(o);
    if (!p || Math.abs(p.y - o.pos.y) + Math.abs(p.x - o.pos.x) > 200) {
      out.x = o.pos.x;
      out.y = o.pos.y;
      out.dir = o.dir;
      out.h = o.jumpHeight;
    } else {
      out.x = lerp(p.x, o.pos.x, alpha);
      out.y = lerp(p.y, o.pos.y, alpha);
      out.dir = lerpAngle(p.dir, o.dir, alpha);
      out.h = lerp(p.h, o.jumpHeight, alpha);
    }
    return out;
  }

  create(G, o) {
    const { type } = o;
    const entry = vehicleFor(type.id);
    // On bridge levels boats and waves are down on the water; everything else is on the deck, and so
    // is the player, even when driving a boat.
    const afloat = o !== G.playerObj && (type.id === kWaves || entry?.group === 'Boats' || type.id === 212);
    if (entry) {
      const variant = entry.frames ? 0 : o.frame - type.frame;
      const model = vehicleTemplate(entry, variant).instance();
      model.root.rotation.order = 'YXZ';
      return { kind: 'vehicle', phase: Math.random(), type, entry, afloat, model, root: model.root, x: o.pos.x, y: o.pos.y, pitch: 0, roll: 0, speed: 0, velo: { x: 0, y: 0 } };
    }
    if (fireTypes.has(type.id)) return { kind: 'fire', type, root: new THREE.Sprite(), frame: -1 };
    // The player's spikes are part of the wheels.
    const root = type.id === kSpikes || skipTypes.has(type.id) || isWaterDeath(type.id) ? new THREE.Group() : buildScenery(this.data, type, o.frame, kOrder.decal);
    if (root) return { kind: 'scenery', type, root, spin: spinTypes.has(type.id), velo: { x: 0, y: 0 } };
    const mesh = new THREE.Mesh(flatGeometry);
    mesh.rotation.order = 'YXZ';
    mesh.renderOrder = kOrder.decal + o.layer;
    mesh.receiveShadow = true;
    return { kind: 'flat', type, afloat, root: mesh, frame: -1 };
  }

  update(G, alpha, dt) {
    this.time += dt;
    const centre = G.cameraObj.pos.y;
    const seen = ++this.stamp;
    const pos = {};
    this.ramps = [];
    for (let o = G.firstObj.next; o !== G.firstObj; o = o.next) {
      if (Math.abs(o.pos.y - centre) > kShowDist) continue;
      if (!o.frame && !(o === G.playerObj)) continue;
      let v = this.views.get(o);
      if (v && v.type !== o.type) {
        if (isWaterDeath(o.type.id) && (v.kind === 'vehicle' || v.kind === 'scenery')) {
          this.fall(G, o, v);
          v = null;
        } else if (v.kind === 'vehicle' && wreckTypes.has(o.type.id)) {
          v.model.char();
          v.type = o.type;
          v.wreck = true;
          v.wreckTime = 0;
          v.side = (o.rotVelo || Math.sin(o.pos.x)) > 0 ? 1 : -1;
        } else {
          this.remove(o, v);
          v = null;
        }
      }
      if (!v) {
        if (!o.frame) continue;
        v = this.create(G, o);
        this.views.set(o, v);
        this.group.add(v.root);
      }
      v.seen = seen;
      this.at(o, alpha, pos);
      if (o.type.flags2 & 0x100) this.ramps.push(o);
      this.place(G, o, v, pos, dt);
      if (o === G.playerObj && !this.playerFall) Object.assign(this.player, { x: pos.x, y: pos.y, dir: pos.dir, height: pos.h, velo: o.velo, ground: v.kind === 'vehicle' ? v.ground : this.player.ground });
    }
    for (const [o, v] of this.views) if (v.seen !== seen) this.remove(o, v);
    // The player's car drives up ramps it's too slow to jump off.
    const pv = this.views.get(G.playerObj);
    if (pv?.kind === 'vehicle') pv.root.position.y += this.rampHeight(this.player);

    this.falls.update(dt);
    // The camera goes with the player's car when it falls, until the next one appears.
    if (this.playerFall) {
      const { root, obj } = this.playerFall;
      if (obj !== G.playerObj) this.playerFall = null;
      else Object.assign(this.player, { x: root.position.x * 9, y: -root.position.z * 9, height: 0, ground: root.position.y, velo: { x: 0, y: 0 } });
    }
  }

  // The object has gone off the road into the water: its model leaves the simulation's hands.
  fall(G, o, v) {
    const { terrain } = this;
    this.views.delete(o);
    if (v.model && !v.wreck) {
      v.model.setBrake(false);
      v.model.setSiren(null);
    }
    const water = terrain.water ?? 0;
    const { r } = terrain.sectionsAt(o.pos.y).a;
    // Off the nearest edge
    const edges = [[r[0], -1], [r[3], 1], ...(r[2] > r[1] ? [[r[1], 1], [r[2], -1]] : [])];
    const [, away] = edges.reduce((a, b) => (Math.abs(b[0] - o.pos.x) < Math.abs(a[0] - o.pos.x) ? b : a));
    const size = Math.min(16, Math.max(1.5, v.type.length * 2));
    const f = this.falls.add(v.root, { x: v.velo.x, z: -v.velo.y }, away, size, water, !!terrain.theme.bridge);
    if (o === G.playerObj) this.playerFall = Object.assign(f, { obj: o });
  }

  rampHeight({ x, y, height }) {
    if (height) return 0;
    for (const r of this.ramps) {
      const dx = (x - r.pos.x) / 9;
      const dy = (y - r.pos.y) / 9;
      if (Math.abs(dx) < 3.6 && Math.abs(dy) < 7.4) return (kRampHeight * (dy + 7.4)) / 14.8;
    }
    return 0;
  }

  // Height of the ground under an object. Only worked out again when it has moved.
  groundUnder(v, p) {
    const { terrain } = this;
    if (v.gx !== p.x || v.gy !== p.y) {
      v.gx = p.x;
      v.gy = p.y;
      if (v.afloat && terrain.water !== null) v.ground = terrain.water;
      else {
        v.ground = terrain.heightAt(p.x, p.y);
        if (terrain.theme.bridge) v.ground = Math.max(0, v.ground);
      }
    }
    return v.ground;
  }

  place(G, o, v, p, dt) {
    const { root } = v;
    root.position.set(X(p.x), this.groundUnder(v, p) + p.h * kJump, Z(p.y));
    if (v.velo && (o.velo.x || o.velo.y)) {
      v.velo.x = o.velo.x;
      v.velo.y = o.velo.y;
    }
    if (v.kind === 'vehicle') this.placeVehicle(G, o, v, p, dt);
    else if (v.kind === 'fire') {
      if (this.setSprite(o, v, 'fire')) root.scale.set(v.width * 1.25, v.height * 1.25, 1);
      root.position.y += 0.9;
    } else if (v.kind === 'flat') {
      if (this.setSprite(o, v, 'flat')) root.scale.set(v.width, 1, v.height);
      const [f, r] = this.slope(G, v, p);
      root.rotation.set(Math.atan(f), -p.dir, Math.atan(r));
      root.position.y += 0.02;
    } else {
      root.rotation.y = v.spin ? this.time * 1.2 : -p.dir;
      if (o.type.id === 185) root.children[0].rotation.x = -p.y * 0.12; // tumbleweed
      const roof = root.userData.roof;
      if (roof) {
        const under = Math.abs(G.playerObj.pos.y - o.pos.y) < 260 && Math.abs(G.playerObj.pos.x - o.pos.x) < 120;
        roof.opacity += ((under ? 0.18 : 1) - roof.opacity) * Math.min(1, dt * 8);
        roof.depthWrite = !under;
      }
    }
  }

  // Shows the object's current sprite. True if it changed.
  setSprite(o, v, kind) {
    if (v.frame === o.frame) return false;
    v.frame = o.frame;
    const s = spriteTexture(this.data, o.frame);
    v.root.visible = !!s;
    if (!s) return false;
    v.root.material = spriteMaterial(this.data, o.frame, kind);
    v.width = s.width;
    v.height = s.height;
    return true;
  }

  slope(G, v, p) {
    if (v.sx === p.x && v.sy === p.y && v.sdir === p.dir) return v.slope;
    v.sx = p.x;
    v.sy = p.y;
    v.sdir = p.dir;
    v.slope = v.afloat || Math.abs(p.y - G.cameraObj.pos.y) > kSlopeDist ? [0, 0] : this.terrain.slopeAt(p.x, p.y, p.dir);
    return v.slope;
  }

  placeVehicle(G, o, v, p, dt) {
    const { root } = v;
    const heli = o.type.flags & 0x4000;
    const fx = Math.sin(p.dir);
    const fy = Math.cos(p.dir);
    const speed = o.velo.x * fx + o.velo.y * fy;
    const moved = ((p.x - v.x) * fx + (p.y - v.y) * fy) / 9;
    v.x = p.x;
    v.y = p.y;
    if (Math.abs(moved) < 20) v.model.rollWheels(moved, o === G.playerObj ? o.steering : o.steering * 0.5, dt);
    v.model.showWheels(Math.abs(p.y - G.cameraObj.pos.y) < kWheelDist);
    v.model.spinRotors(v.wreck ? 0 : dt * 24);

    // Lie along the slope; motorbikes fall over when they're wrecked.
    const [f, r] = p.h && !v.wreck ? [0, 0] : this.slope(G, v, p);
    let lean = Math.atan(r);
    if (v.wreck && v.entry.topples) {
      v.wreckTime += dt;
      const t = toppled(v.wreckTime / kTopple);
      lean -= v.side * 1.42 * t;
      root.position.y += 0.24 * t;
    }
    root.rotation.set(Math.atan(f), -p.dir, lean);
    if (v.wreck) return;

    const isPlayer = o === G.playerObj;
    v.model.setBrake(isPlayer ? o.input.brake > 0 || o.input.handbrake > 0 : o.input.brake > 0 && speed > kBrakingSpeed);
    // Every car flashes at its own moment.
    v.model.setSiren(v.entry.frames === 'siren' && o.control === kObjectCopControl ? this.time + v.phase : null);
    v.model.setSpikes(isPlayer && !!G.spikeObj);
    // Lean back when accelerating, dive when braking, roll in corners, and pitch in the air.
    if (dt > 0) {
      const accel = Math.max(-25, Math.min(25, (speed - v.speed) / dt));
      v.speed = speed;
      const pitch = heli ? -0.12 * Math.min(1, speed / 30) : p.h ? Math.max(-0.3, Math.min(0.3, o.jumpVelo * 0.008)) : accel * 0.0028;
      const roll = p.h && !heli ? 0 : Math.max(-0.09, Math.min(0.09, o.rotVelo * speed * 0.0016));
      const k = 1 - Math.exp(-dt * 7);
      v.pitch += (pitch - v.pitch) * k;
      v.roll += ((heli ? -roll * 3 : roll) - v.roll) * k;
      v.model.body.rotation.set(v.pitch, 0, v.roll);
    }
    if (v.afloat || (G.roadInfo.water && isPlayer)) root.position.y += Math.sin(this.time * 2.6 + o.type.id) * 0.08;
  }

  remove(o, v) {
    this.group.remove(v.root);
    v.root.userData.roof?.dispose();
    this.views.delete(o);
  }

  clear() {
    for (const [o, v] of this.views) this.remove(o, v);
    this.previous.clear();
    this.falls.clear();
    this.playerFall = null;
  }
}
