// Things that go into the water: off a bridge they tumble through the air first; then they splash,
// float for a moment and sink. The simulation has already removed them by then.

import * as THREE from 'three';

const kGravity = 24; // m/s², a bit more than real, so it doesn't look like slow motion
const kSink = 1.1; // m/s
const kSinkDepth = 5; // metres below the surface where they're removed
const kMaxSpeed = 24;

export class Falls {
  constructor(group, effects) {
    this.group = group;
    this.effects = effects;
    this.list = [];
  }

  // root: what falls. velo: m/s in the world. away: direction off the bridge, 1 or -1 along X.
  // size: length in metres. bridge: whether it has to clear a bridge's side.
  add(root, velo, away, size, water, bridge) {
    const speed = Math.hypot(velo.x, velo.z);
    const k = speed > kMaxSpeed ? kMaxSpeed / speed : 1;
    const v = new THREE.Vector3(velo.x * k, bridge ? 3 : 0, velo.z * k);
    if (bridge && v.x * away < 3.5) v.x = away * 3.5;
    // It rolls over the side it goes off, and dips its nose.
    const spin = new THREE.Vector3(v.z, 0, -v.x).normalize().multiplyScalar(bridge ? 2.2 + Math.min(1.6, speed * 0.08) : 0.35);
    const f = { root, v, spin, size, water, age: 0, wet: false, done: false };
    this.list.push(f);
    this.group.add(root);
    return f;
  }

  update(dt) {
    for (const f of this.list) {
      f.age += dt;
      const { root, v, spin } = f;
      const angle = spin.length() * dt;
      if (angle) root.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(spin.clone().normalize(), angle));
      if (!f.wet) {
        v.y -= kGravity * dt;
        if (root.position.y + v.y * dt <= f.water) {
          f.wet = true;
          f.drop = Math.max(1.2, -v.y);
          this.effects.splash(root.position.x, f.water, root.position.z, f.size, f.drop);
          v.y *= 0.22;
        }
      } else {
        // Water stops it quickly, then it goes down.
        const drag = Math.exp(-3.2 * dt);
        v.x *= drag;
        v.z *= drag;
        v.y = -kSink + (v.y + kSink) * drag;
        spin.multiplyScalar(Math.exp(-1.6 * dt));
        f.bubbles = (f.bubbles ?? 0) + dt;
        if (f.bubbles > 0.16 && root.position.y > f.water - 2.5) {
          f.bubbles = 0;
          this.effects.bubbles(root.position.x, f.water, root.position.z, f.size);
        }
      }
      root.position.addScaledVector(v, dt);
      if (root.position.y < f.water - kSinkDepth) {
        f.done = true;
        this.group.remove(root);
      }
    }
    this.list = this.list.filter((f) => !f.done);
  }

  clear() {
    for (const f of this.list) this.group.remove(f.root);
    this.list = [];
  }
}
