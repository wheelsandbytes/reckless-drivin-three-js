// Renderer and lighting shared by the game and the garage.

import * as THREE from 'three';

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping; // keeps the original artwork's colours
  return renderer;
}

// A plain sky and ground, blurred into reflections for paint, chrome and glass.
export function createEnvironment(renderer, { sky = 0xbfdcff, ground = 0x6f7a68 } = {}) {
  const scene = new THREE.Scene();
  const g = new THREE.SphereGeometry(10, 24, 16);
  const col = [];
  const a = new THREE.Color(sky);
  const w = new THREE.Color(0xffffff);
  const b = new THREE.Color(ground);
  const c = new THREE.Color();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / 10;
    if (t > 0) c.copy(w).lerp(a, Math.min(1, t * 2.2));
    else c.copy(b).multiplyScalar(0.9);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const { texture } = pmrem.fromScene(scene, 0.03);
  pmrem.dispose();
  g.dispose();
  return texture;
}

export function addLights(scene, { shadowRange = 40, mapSize = 2048 } = {}) {
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a9080, 1.1);
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mapSize, mapSize);
  setShadowRange(sun, shadowRange);
  sun.shadow.normalBias = 0; // the models' faces are double-sided, so their normals can point inwards
  scene.add(hemi, sun, sun.target);
  return { hemi, sun };
}

// Shadows cover this many metres around the light's target.
export function setShadowRange(sun, range) {
  const cam = sun.shadow.camera;
  cam.left = cam.bottom = -range;
  cam.right = cam.top = range;
  cam.near = 10;
  cam.far = 150;
  cam.updateProjectionMatrix();
  sun.shadow.bias = range * -0.00005;
}
