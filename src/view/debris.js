// Wheels and pieces that come off vehicles: they fly, bounce, roll, fall over and end up lying on the
// road. Only for show: nothing in the simulation knows about them. Vehicles knock them aside.

import * as THREE from 'three';
import { materials, kMaxSpin } from '../models/kit.js';
import { loosePart } from '../models/loose.js';

const kGravity = 16; // m/s², between real and the falling cars' (falls.js)
const kMostBig = 60; // wheels and large pieces
const kMostSmall = 90; // scraps and glass
const kKeep = 160; // metres from the camera along the road
const kStep = 1 / 60;
const kKnock = 2; // slowest vehicle that knocks pieces about, m/s
const kParapet = 0.54; // height of a bridge's walls

const up = new THREE.Vector3(0, 1, 0);
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const n1 = new THREE.Vector3();
const q1 = new THREE.Quaternion();
const m1 = new THREE.Matrix4();
const rand = (a, b) => a + Math.random() * (b - a);

// An instanced mesh for every shape, that grows when it has to.
class Batch {
  constructor(group, geometry) {
    this.group = group;
    this.geometry = geometry;
    this.grow(16);
  }

  grow(size) {
    this.mesh?.removeFromParent();
    this.mesh?.dispose();
    this.size = size;
    this.mesh = new THREE.InstancedMesh(this.geometry, materials.matte, size);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(size * 3).fill(1), 3);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
  }

  show(list) {
    if (list.length > this.size) this.grow(Math.max(list.length, this.size * 2));
    const { mesh } = this;
    mesh.count = list.length;
    mesh.visible = list.length > 0;
    list.forEach((p, i) => {
      mesh.setMatrixAt(i, m1.compose(p.pos, p.quat, p.scale));
      mesh.setColorAt(i, p.color);
    });
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  }
}

export class Debris {
  constructor(group, effects) {
    this.group = group;
    this.effects = effects;
    this.terrain = null;
    this.wet = false; // the road is water
    this.pieces = [];
    this.batches = new Map();
    this.changed = new Set();
    this.time = 0;
    this.rest = 0; // time not yet simulated
  }

  // loose: from ModelInstance.takeWheel or wreck. velo in m/s. owner: whoever lost it, who won't knock
  // it about right away. burnt: 0 to 1.
  addWheel({ key, r, w, geometry, matrix, scale }, velo, { owner = null, burnt = 0 } = {}) {
    const p = this.add(key, geometry, owner);
    matrix.decompose(p.pos, p.quat, p.scale);
    p.scale.setScalar(scale);
    p.wheel = true;
    p.r = r * scale;
    p.half = (w / 2) * scale;
    p.velo.copy(velo);
    this.rolling(p, p.spin).add(v1.set(rand(-3, 3), rand(-2, 2), rand(-3, 3)));
    p.color.setScalar(1 - 0.72 * burnt);
    return p;
  }

  addPart(shape, pos, quat, scale, velo, color, { owner = null, burnt = 0 } = {}) {
    const { key, half, geometry } = loosePart(shape);
    const p = this.add(key, geometry, owner);
    p.small = shape === 'glass' || shape === 'scrap';
    p.pos.copy(pos);
    p.quat.copy(quat);
    p.scale.fromArray(scale);
    p.box = half.map((h, i) => h * scale[i]);
    p.velo.copy(velo);
    const s = p.small ? 12 : 6;
    p.spin.set(rand(-s, s), rand(-s, s), rand(-s, s));
    p.color.fromArray(color).multiplyScalar(1 - 0.7 * burnt);
    return p;
  }

  add(key, geometry, owner) {
    if (!this.batches.has(key)) this.batches.set(key, new Batch(this.group, geometry));
    const p = { key, owner, born: this.time, knocked: -1, state: 'air', pos: new THREE.Vector3(), quat: new THREE.Quaternion(), scale: new THREE.Vector3(1, 1, 1), velo: new THREE.Vector3(), spin: new THREE.Vector3(), color: new THREE.Color(1, 1, 1) };
    this.pieces.push(p);
    return p;
  }

  // The direction of a wheel's axle or, for other pieces, of their thickness.
  axis(p, out) {
    return out.set(p.wheel ? 1 : 0, p.wheel ? 0 : 1, 0).applyQuaternion(p.quat);
  }

  // Turns a piece so that its axis points along a (a unit vector), the shortest way.
  turnTo(p, a) {
    p.quat.premultiply(q1.setFromUnitVectors(this.axis(p, v2), a)).normalize();
  }

  // How far its lowest point is below its centre.
  reach(p) {
    if (p.wheel) {
      const y = Math.min(1, Math.abs(this.axis(p, v2).y));
      return y * p.half + Math.sqrt(1 - y * y) * p.r;
    }
    let sum = 0;
    for (let i = 0; i < 3; i++) sum += Math.abs(v2.set(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0).applyQuaternion(p.quat).y) * p.box[i];
    return sum;
  }

  // Spin of a wheel that rolls the way it's moving.
  rolling(p, out) {
    return out.set(p.velo.z, 0, -p.velo.x).multiplyScalar(1 / p.r).clampLength(0, kMaxSpin);
  }

  ground(p) {
    return this.terrain.heightAt(p.pos.x * 9, -p.pos.z * 9);
  }

  normal(p, out) {
    const { terrain } = this;
    if (terrain.theme?.bridge) return out.copy(up);
    const [x, y] = [p.pos.x * 9, -p.pos.z * 9];
    return out.set(terrain.heightAt(x - 3, y) - terrain.heightAt(x + 3, y), 6 / 9, terrain.heightAt(x, y + 3) - terrain.heightAt(x, y - 3)).normalize();
  }

  // Over open water, or on a road that's a river.
  isWater(h) {
    const { water } = this.terrain;
    return (water !== null && water !== undefined && h <= water + 1e-4) || (this.wet && h < 0.05);
  }

  // vehicles: [{ o, x, z, dir, width, length, vx, vz, y }] in metres, half sizes. z: the camera's place.
  update(dt, vehicles, z) {
    if (!this.pieces.length && !this.changed.size) return;
    this.rest += dt;
    while (this.rest >= kStep) {
      this.rest -= kStep;
      this.time += kStep;
      for (const p of this.pieces) {
        if (p.state !== 'rest') this.step(p, kStep);
        for (const c of vehicles) this.knock(p, c);
      }
    }
    this.tidy(z);
    for (const p of this.pieces) if (p.state !== 'rest' || !p.shown) {
      this.changed.add(p.key);
      p.shown = p.state === 'rest';
    }
    for (const key of this.changed) this.batches.get(key).show(this.pieces.filter((p) => p.key === key));
    this.changed.clear();
  }

  tidy(z) {
    const drop = (p) => {
      p.gone = true;
      this.changed.add(p.key);
    };
    for (const p of this.pieces) if (Math.abs(p.pos.z - z) > kKeep) drop(p);
    // Too many: the farthest ones go first.
    for (const small of [false, true]) {
      const list = this.pieces.filter((p) => !p.gone && !!p.small === small);
      const extra = list.length - (small ? kMostSmall : kMostBig);
      if (extra > 0) list.sort((a, b) => Math.abs(b.pos.z - z) - Math.abs(a.pos.z - z)).slice(0, extra).forEach(drop);
    }
    this.pieces = this.pieces.filter((p) => !p.gone);
  }

  step(p, dt) {
    if (p.state === 'sink') {
      const drag = Math.exp(-3 * dt);
      p.velo.x *= drag;
      p.velo.z *= drag;
      p.velo.y += (-0.7 - p.velo.y) * (1 - drag);
      p.pos.addScaledVector(p.velo, dt);
      this.spin(p, dt * 0.3);
      if (p.pos.y < p.surface - 2.5) p.pos.z = Infinity; // tidy() takes it away
      return;
    }
    const before = this.ground(p);
    const [x, z] = [p.pos.x, p.pos.z];
    p.pos.addScaledVector(p.velo, dt);
    let h = this.ground(p);
    if (this.terrain.theme?.bridge && this.isWater(h) && !this.isWater(before) && p.pos.y < before + kParapet + 0.1) {
      // Off the bridge's wall and back onto the road
      p.pos.x = x;
      p.pos.z = z;
      p.velo.x *= -0.45;
      p.velo.z *= 0.8;
      h = before;
    }
    if (this.isWater(h)) {
      p.state = 'air';
      if (p.pos.y <= h) {
        p.state = 'sink';
        p.surface = h;
        if (!p.small) this.effects?.splash(p.pos.x, h, p.pos.z, p.wheel ? 0.9 : 1.2, Math.max(2, Math.min(9, -p.velo.y)));
      }
    }
    if (p.state === 'air' || p.state === 'sink') this.fly(p, dt, h);
    else if (p.state === 'roll') this.roll(p, dt, h);
    else this.settle(p, dt, h);
  }

  spin(p, dt) {
    const w = p.spin.length();
    if (w > 1e-4) p.quat.premultiply(q1.setFromAxisAngle(v1.copy(p.spin).divideScalar(w), w * dt)).normalize();
  }

  fly(p, dt, h) {
    p.velo.y -= kGravity * dt;
    this.spin(p, dt);
    const low = this.reach(p);
    if (this.isWater(h) || p.pos.y - low > h) return;
    p.pos.y = h + low;
    const fall = -p.velo.y;
    const upright = p.wheel && Math.abs(this.axis(p, v1).y) < 0.75;
    if (fall > 1.6) {
      p.velo.y = fall * (p.wheel ? 0.46 : 0.28);
      p.velo.x *= 0.88;
      p.velo.z *= 0.88;
      // The road's grip makes a wheel start rolling, and other pieces tumble.
      if (p.wheel) p.spin.lerp(this.rolling(p, v1), upright ? 0.65 : 0.25);
      else p.spin.multiplyScalar(0.55).add(v1.set(rand(-2, 2), rand(-1, 1), rand(-2, 2)));
      return;
    }
    p.velo.y = 0;
    const speed = Math.hypot(p.velo.x, p.velo.z);
    if (upright && speed > 1.5) {
      p.state = 'roll';
      p.lean = rand(-0.1, 0.1);
      p.angle = 0;
    } else this.startSettling(p);
  }

  // On its edge: slowing down, leaning more and more, and curving the way it leans.
  roll(p, dt, h) {
    const n = this.normal(p, n1);
    p.velo.x += n.x * 9.8 * dt;
    p.velo.z += n.z * 9.8 * dt;
    let speed = Math.hypot(p.velo.x, p.velo.z);
    const slower = Math.max(0, speed - (1.5 + speed * 0.09) * dt) / (speed || 1);
    p.velo.x *= slower;
    p.velo.z *= slower;
    speed *= slower;
    p.lean += (p.lean * 1.5 + 0.04 * Math.sign(p.lean)) * Math.min(3, 5 / (speed + 0.5)) * dt;
    if (speed < 0.6 || Math.abs(p.lean) > 1) return this.startSettling(p);
    const turn = Math.max(-1.6, Math.min(1.6, (p.lean * 7) / Math.max(1.5, speed))) * dt;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const { x, z } = p.velo;
    p.velo.x = x * c - z * s;
    p.velo.z = x * s + z * c;
    // To the right of where it's going, tipped by the lean: leaning right lowers that side.
    v1.set(-p.velo.z / speed, 0, p.velo.x / speed).multiplyScalar(Math.cos(p.lean)).addScaledVector(up, -Math.sin(p.lean));
    const side = this.axis(p, v2).dot(v1) < 0 ? -1 : 1;
    v1.multiplyScalar(side);
    // Eases into it after landing
    v1.lerp(v2, Math.exp(-14 * dt)).normalize();
    this.turnTo(p, v1);
    const spin = Math.min(kMaxSpin, speed / p.r) * dt;
    p.quat.multiply(q1.setFromAxisAngle(v2.set(1, 0, 0), -side * spin));
    this.follow(p, h);
  }

  startSettling(p) {
    const a = this.axis(p, v1);
    p.state = 'settle';
    p.side = a.y < 0 ? -1 : 1;
    p.tilt = Math.acos(Math.min(1, Math.abs(a.y)));
    p.around = Math.atan2(a.z * p.side, a.x * p.side);
    p.left = p.whole = p.wheel ? 0.5 + p.tilt * 0.9 : 0.12 + p.tilt * 0.3;
  }

  // Falling over: a wheel wobbles round like a coin, faster and faster; other pieces just drop flat.
  settle(p, dt, h) {
    p.left -= dt;
    const t = Math.max(0, p.left / p.whole);
    const drag = Math.exp(-(p.wheel ? 2.2 : 4) * dt);
    p.velo.x *= drag;
    p.velo.z *= drag;
    const n = this.normal(p, n1);
    if (p.wheel) p.around += (4 + 15 * (1 - t)) * dt;
    const tilt = p.tilt * (p.wheel ? t ** 0.7 : t * t);
    v1.set(Math.cos(p.around), 0, Math.sin(p.around)).multiplyScalar(Math.sin(tilt)).addScaledVector(n, Math.cos(tilt)).multiplyScalar(p.side).normalize();
    this.turnTo(p, v1);
    this.follow(p, h);
    if (p.state === 'settle' && p.left <= 0 && Math.hypot(p.velo.x, p.velo.z) < 0.25) p.state = 'rest';
  }

  // Stays on the ground, unless that drops away.
  follow(p, h) {
    const y = h + this.reach(p);
    if (p.pos.y - y > 0.3) {
      p.state = 'air';
      p.spin.set(0, 0, 0);
    } else {
      p.velo.y = 0;
      p.pos.y = y;
    }
  }

  knock(p, c) {
    if (p.state === 'sink' || this.time - p.knocked < 0.35 || (c.o === p.owner && this.time - p.born < 0.7)) return;
    const [dx, dz] = [p.pos.x - c.x, p.pos.z - c.z];
    const r = p.wheel ? p.r * 0.8 : p.small ? 0.05 : 0.4;
    if (Math.abs(dx) + Math.abs(dz) > c.length + c.width + r * 2 || p.pos.y > c.y + 1.3 || p.pos.y < c.y - 1) return;
    const [s, k] = [Math.sin(c.dir), Math.cos(c.dir)];
    const ahead = dx * s - dz * k;
    const right = dx * k + dz * s;
    if (Math.abs(ahead) > c.length + r || Math.abs(right) > c.width + r) return;
    const speed = Math.hypot(c.vx - p.velo.x, c.vz - p.velo.z);
    if (speed < kKnock) return;
    p.knocked = this.time;
    const out = (right < 0 ? -1 : 1) * (1 + speed * rand(0.08, 0.2));
    const push = rand(0.55, 0.95);
    p.velo.set(c.vx * push + k * out, Math.min(6, 1 + speed * rand(0.08, 0.17)), c.vz * push + s * out);
    if (p.wheel) this.rolling(p, p.spin).multiplyScalar(0.6).add(v1.set(rand(-4, 4), rand(-4, 4), rand(-4, 4)));
    else p.spin.set(rand(-9, 9), rand(-9, 9), rand(-9, 9));
    p.state = 'air';
  }

  clear() {
    this.pieces = [];
    for (const b of this.batches.values()) b.show([]);
    this.changed.clear();
  }

  // What a destroyed vehicle throws off. came: from ModelInstance.wreck. root: the vehicle's.
  // velo: its speed in the world, m/s. force: about 1.
  scatter(came, root, velo, { force = 1, owner = null, burnt = 0.5 } = {}) {
    const centre = new THREE.Vector3().setFromMatrixPosition(root.matrixWorld);
    const quat = root.getWorldQuaternion(new THREE.Quaternion());
    const away = new THREE.Vector3();
    const speed = (pos, k) => {
      away.copy(pos).sub(centre).setY(0);
      if (away.lengthSq() < 0.04) away.set(rand(-1, 1), 0, rand(-1, 1));
      away.normalize().multiplyScalar(rand(2, 5.5) * force * k);
      away.x += rand(-1.2, 1.2);
      away.z += rand(-1.2, 1.2);
      away.y = rand(3, 7) * Math.sqrt(force) * k;
      return away.addScaledVector(velo, rand(0.5, 0.95));
    };
    const pos = new THREE.Vector3();
    for (const w of came.wheels) this.addWheel(w, speed(pos.setFromMatrixPosition(w.matrix), 1), { owner, burnt: burnt * rand(0.3, 1) });
    for (const { shape, position, scale, color, side } of came.parts) {
      pos.fromArray(position).applyMatrix4(root.matrixWorld);
      const q = quat.clone();
      // Doors start out upright, with their outer side out.
      if (shape === 'door') q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -side * Math.PI / 2))).multiply(new THREE.Quaternion().setFromAxisAngle(up, Math.PI / 2));
      this.addPart(shape, pos, q, scale, speed(pos, shape === 'glass' ? 1.2 : 0.9), color, { owner, burnt: shape === 'glass' ? 0 : burnt * rand(0.2, 1) });
    }
  }
}
