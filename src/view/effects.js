// Dust, spray and sparks from the simulation's particle bursts, and splashes in the water.

import * as THREE from 'three';
import { X, Z } from './units.js';
import { particleFX, kParticleDuration } from '../sim/particlefx.js';
import { toRGBA } from './assets.js';

const kMax = 4096;
const kMaxDrops = 1200;
const kMaxRings = 24;

function points(max, size) {
  const g = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const col = new THREE.BufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', pos);
  g.setAttribute('color', col);
  g.setDrawRange(0, 0);
  const mesh = new THREE.Points(g, new THREE.PointsMaterial({ size, vertexColors: true, transparent: true, depthWrite: false }));
  mesh.frustumCulled = false;
  return { mesh, pos, col };
}

export class EffectsView {
  constructor(data) {
    this.data = data;
    this.group = new THREE.Group();
    this.dust = points(kMax, 0.17);
    this.water = points(kMaxDrops, 0.3);
    this.group.add(this.dust.mesh, this.water.mesh);
    this.drops = [];
    this.rings = [];
    this.ringGeometry = new THREE.RingGeometry(0.72, 1, 28).rotateX(-Math.PI / 2);
    this.colors = new Map();
  }

  color(c16) {
    let c = this.colors.get(c16);
    if (!c) {
      const [r, g, b] = toRGBA([c16], 1, 1);
      c = new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
      this.colors.set(c16, c);
    }
    return c;
  }

  // size: length of what fell in, in metres. speed: how fast it hit the water.
  splash(x, y, z, size, speed) {
    const n = Math.round(30 + size * speed * 2.2);
    for (let i = 0; i < n && this.drops.length < kMaxDrops; i++) {
      const a = Math.random() * Math.PI * 2;
      const out = (0.4 + Math.random()) * speed * 0.26;
      this.drops.push({
        x: x + Math.cos(a) * size * 0.3 * Math.random(), y, z: z + Math.sin(a) * size * 0.3 * Math.random(),
        vx: Math.cos(a) * out, vy: (0.35 + Math.random() * 0.65) * speed * 0.72, vz: Math.sin(a) * out, floor: y,
      });
    }
    for (let i = 0; i < 3; i++) this.ring(x, y, z, size * (0.35 + i * 0.12), size * (1 + i * 0.45), 1.1 + i * 0.5, i * 0.16);
  }

  bubbles(x, y, z, size) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * size * 0.35;
    this.ring(x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0.1, 0.5 + Math.random() * 0.5, 0.8, 0);
  }

  ring(x, y, z, from, to, life, delay) {
    if (this.rings.length >= kMaxRings) return;
    const material = new THREE.MeshBasicMaterial({ color: 0xeaf4ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(this.ringGeometry, material);
    mesh.position.set(x, y + 0.04, z);
    this.group.add(mesh);
    this.rings.push({ mesh, from, to, life, age: -delay });
  }

  updateWater(dt) {
    const { pos, col, mesh } = this.water;
    this.drops = this.drops.filter((d) => {
      d.vy -= 18 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      return d.y > d.floor;
    });
    this.drops.forEach((d, i) => {
      pos.setXYZ(i, d.x, d.y, d.z);
      col.setXYZW(i, 0.9, 0.96, 1, 0.9);
    });
    mesh.geometry.setDrawRange(0, this.drops.length);
    if (this.drops.length) pos.needsUpdate = col.needsUpdate = true;
    this.rings = this.rings.filter((r) => {
      r.age += dt;
      const t = Math.max(0, r.age / r.life);
      r.mesh.scale.setScalar(r.from + (r.to - r.from) * Math.sqrt(t));
      r.mesh.material.opacity = r.age < 0 ? 0 : 0.75 * (1 - t);
      if (t < 1) return true;
      this.group.remove(r.mesh);
      r.mesh.material.dispose();
      return false;
    });
  }

  update(G, alpha, dt, terrain) {
    this.updateWater(dt);
    const { pos, col, mesh } = this.dust;
    let n = 0;
    for (const fx of particleFX) {
      if (!fx.active) continue;
      const t = (G.frameCount - fx.fxStartFrame + alpha - 1) / 60;
      if (t < 0) continue;
      const c = this.color(fx.color16);
      const ground = Math.max(terrain.heightAt(fx.pos.x, fx.pos.y), terrain.theme.bridge ? 0 : -Infinity);
      const spread = 1 - Math.exp(-t); // the original's drag
      const life = Math.min(1, t / kParticleDuration);
      const count = Math.min(64, Math.trunc(fx.numParticles) * 4);
      for (let i = 0; i < count && n < kMax; i++, n++) {
        // Height is made up: every particle hops a little.
        const hop = 0.35 + ((i * 37) % 64) / 64;
        pos.setXYZ(n, X(fx.pos.x + fx.px[i] * spread), ground + 0.1 + hop * 3.2 * life * (1 - life), Z(fx.pos.y + fx.py[i] * spread));
        col.setXYZW(n, c.r, c.g, c.b, 0.9 * (1 - life * life));
      }
    }
    mesh.geometry.setDrawRange(0, n);
    if (n) pos.needsUpdate = col.needsUpdate = true;
  }

  clear() {
    this.drops = [];
    for (const r of this.rings) {
      this.group.remove(r.mesh);
      r.mesh.material.dispose();
    }
    this.rings = [];
  }
}
