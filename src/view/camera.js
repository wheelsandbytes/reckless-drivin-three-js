// The camera has three settings:
//   original  straight down, with the road always running up the screen, like the 2D game
//   chase     low behind the car
//   custom    whatever the sliders say
// It never copies the car's own turning: it eases towards the direction of travel, so sliding,
// spinning and small corrections don't swing the picture around. While reversing it goes round to
// the front of the car, to show where the car is going.

import * as THREE from 'three';
import { X, Z, kJump } from './units.js';

const kKey = 'rd3d-camera';
export const kLimits = { tilt: [12, 90], height: [4, 90] };
export const presets = {
  original: { tilt: 90, height: 60, turn: false },
  chase: { tilt: 18, height: 6, turn: true },
};
export const cameraModes = ['original', 'chase', 'custom'];
// tilt, height and turn belong to the custom camera.
export const defaultCamera = { mode: 'chase', tilt: 32, height: 9, turn: true, speedZoom: true, reverseTurn: true };

const kReverseSpeed = 1.5; // m/s backwards before the camera turns
const kReverseDelay = 0.3; // and for how long
const kForwardDelay = 0.12;
const kTurnTime = 0.55; // seconds to swing round, roughly
const kFollowTime = 0.5; // following the direction of travel
const kChangeTime = 0.22; // changing the tilt or height
const kSpeedZoom = 0.55; // extra height at full speed
const kFullSpeed = 80;
const kClearance = 1.6; // metres above the land
const kMaxDrop = -5; // how far it follows a car that falls off a bridge

const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
const wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

export function loadCameraSettings(storage) {
  let s = {};
  try {
    s = JSON.parse(storage.getItem(kKey)) ?? {};
  } catch {
    // damaged or unavailable; use the defaults
  }
  const num = (k) => (Number.isFinite(s[k]) ? clamp(s[k], kLimits[k]) : defaultCamera[k]);
  const flag = (k) => (typeof s[k] === 'boolean' ? s[k] : defaultCamera[k]);
  return {
    mode: cameraModes.includes(s.mode) ? s.mode : defaultCamera.mode,
    tilt: num('tilt'), height: num('height'), turn: flag('turn'), speedZoom: flag('speedZoom'), reverseTurn: flag('reverseTurn'),
  };
}

export function saveCameraSettings(storage, settings) {
  try {
    storage.setItem(kKey, JSON.stringify(settings));
  } catch {
    // storage unavailable (e.g. private mode)
  }
}

// Critically damped spring towards target: no overshoot, whatever the frame rate.
export function smooth(state, target, time, dt) {
  const w = 2 / Math.max(time, 1e-4);
  const e = Math.exp(-w * dt);
  const d = state.value - target;
  const t = (state.speed + w * d) * dt;
  state.speed = (state.speed - w * t) * e;
  state.value = target + (d + t) * e;
  return state.value;
}

// Whether the car counts as reversing: in reverse gear and rolling backwards for a moment.
export class ReverseDetector {
  constructor() {
    this.on = false;
    this.time = 0;
  }

  update(speed, reverseGear, dt) {
    const want = this.on ? reverseGear && speed < 0.3 : reverseGear && speed < -kReverseSpeed;
    if (want === this.on) this.time = 0;
    else {
      this.time += dt;
      if (this.time >= (want ? kReverseDelay : kForwardDelay)) {
        this.on = want;
        this.time = 0;
      }
    }
    return this.on;
  }
}

const still = (value) => ({ value, speed: 0 });

export class ChaseCamera {
  constructor(settings) {
    this.settings = settings;
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.5, 900);
    this.camera.rotation.order = 'YXZ';
    this.focus = new THREE.Vector3();
    this.distance = 0;
    this.reset(0);
  }

  get view() {
    return presets[this.settings.mode] ?? this.settings;
  }

  // Jumps straight to the car, for a new level.
  reset(dir) {
    const { tilt, height, turn } = this.view;
    this.yaw = still(turn ? dir : 0); // the way it faces, apart from the swing
    this.swing = still(0); // 0 behind the car, pi in front of it
    this.zoom = still(1);
    this.lift = still(0);
    this.tilt = still(tilt);
    this.height = still(height);
    this.reverse = new ReverseDetector();
  }

  // Where the car is going, or where it points when it's hardly moving.
  heading({ dir, velo }, speed, reverseGear) {
    const v = Math.hypot(velo.x, velo.y);
    const w = Math.min(1, Math.max(0, (v - 2) / 6));
    if (!w) return dir;
    const travel = Math.atan2(velo.x, velo.y) + (reverseGear && speed < 0 ? Math.PI : 0);
    return dir + wrap(travel - dir) * w;
  }

  // car: { x, y, dir, velo, height, ground } in simulation units, ground in metres; speed: m/s along
  // its heading; heightAt: height of the land, to stay above it.
  update(car, speed, reverseGear, dt, heightAt = null) {
    const s = this.settings;
    const { turn } = this.view;
    const reversing = this.reverse.update(speed, reverseGear, dt) && s.reverseTurn && turn;
    const target = turn ? this.heading(car, speed, reverseGear) : 0;
    this.yaw.value = target + wrap(this.yaw.value - target); // the short way round
    smooth(this.yaw, target, kFollowTime, dt);
    smooth(this.swing, reversing ? Math.PI : 0, kTurnTime, dt);
    smooth(this.zoom, s.speedZoom ? 1 + kSpeedZoom * Math.min(1, Math.abs(speed) / kFullSpeed) : 1, 0.7, dt);
    smooth(this.lift, Math.max(kMaxDrop, (car.ground ?? 0) + car.height * kJump * 0.7), 0.2, dt);
    smooth(this.tilt, this.view.tilt, kChangeTime, dt);
    smooth(this.height, this.view.height, kChangeTime, dt);

    const heading = this.yaw.value + this.swing.value;
    const tilt = (this.tilt.value * Math.PI) / 180;
    const height = this.height.value * this.zoom.value;
    const distance = height / Math.sin(tilt); // from the point the camera looks at
    this.distance = distance;
    // Looking ahead of the car puts it in the lower part of the picture.
    const ahead = distance * 0.2;
    const fx = Math.sin(heading);
    const fz = -Math.cos(heading);
    this.focus.set(X(car.x) + fx * ahead, this.lift.value + 0.8, Z(car.y) + fz * ahead);
    const back = distance * Math.cos(tilt);
    const p = this.camera.position.set(this.focus.x - fx * back, this.focus.y + height, this.focus.z - fz * back);
    if (heightAt) p.y = Math.max(p.y, heightAt(p.x * 9, -p.z * 9) + kClearance);
    this.camera.rotation.set(-tilt, -heading, 0);
  }

  // Widens the view on narrow windows so the road still fits.
  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.fov = aspect >= 1.2 ? 52 : Math.min(85, 52 * (1.2 / aspect) ** 0.7);
    this.camera.updateProjectionMatrix();
  }
}
