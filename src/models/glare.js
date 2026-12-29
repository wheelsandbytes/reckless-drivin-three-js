// Glare around flashing police lights: a flare that faces the camera and a pool of light on the
// ground. Real light sources would slow every material down, and there can be several cars at once.

import * as THREE from 'three';

const kSize = 128;

// White-hot middle, a coloured halo and, for the flare, a streak to each side.
function texture(color, { core = 1, streak = 1, strength = 1 } = {}) {
  const px = new Uint8Array(kSize * kSize * 4);
  for (let i = 0; i < kSize * kSize; i++) {
    const x = ((i % kSize) + 0.5) / (kSize / 2) - 1;
    const y = (Math.floor(i / kSize) + 0.5) / (kSize / 2) - 1;
    const d = Math.min(1, Math.hypot(x, y));
    const edge = (1 - d) ** 2;
    const halo = Math.min(1, 1.25 * edge + streak * 0.8 * Math.exp(-Math.abs(y) * 26) * (1 - Math.min(1, Math.abs(x))) ** 1.2) * strength;
    const white = core * Math.exp(-((d / 0.13) ** 2));
    for (let c = 0; c < 3; c++) px[i * 4 + c] = Math.min(255, (color[c] * halo + white) * 255);
    px[i * 4 + 3] = Math.min(1, halo * 0.75 + white) * 255;
  }
  const t = new THREE.DataTexture(px, kSize, kSize);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// Adds light, and covers a little of what's behind, so that the colour also shows against a bright sky.
const blend = { transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

function flareMaterial(color) {
  const m = new THREE.SpriteMaterial({ map: texture(color), ...blend });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      // Shrinks less than it should with distance, so that far-off sirens can be seen.
      .replace('vec2 alignedPosition', 'scale *= 1.0 + max(0.0, -mvPosition.z - 12.0) / 40.0;\n\tvec2 alignedPosition')
      // In front of the car it's on, but still behind whatever hides the car.
      .replace('gl_Position = projectionMatrix * mvPosition;', `gl_Position = projectionMatrix * mvPosition;
        vec4 nearer = projectionMatrix * vec4(mvPosition.xy, min(mvPosition.z + 1.6, -0.6), 1.0);
        gl_Position.z = nearer.z / nearer.w * gl_Position.w;`);
  };
  return m;
}

const colors = { sirenA: [1, 0.06, 0.04], sirenB: [0.1, 0.25, 1] };
const pool = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
let made = null;

function materials() {
  return (made ??= Object.fromEntries(Object.entries(colors).map(([k, c]) => [k, {
    flare: flareMaterial(c),
    pool: new THREE.MeshBasicMaterial({ map: texture(c, { core: 0, streak: 0, strength: 0.55 }), ...blend }),
  }])));
}

// The lights of one half of a light bar ('sirenA' or 'sirenB').
export class Glare {
  constructor(name, geometry, body, root) {
    const m = materials()[name];
    geometry.computeBoundingBox();
    this.flare = new THREE.Sprite(m.flare);
    geometry.boundingBox.getCenter(this.flare.position);
    this.flare.renderOrder = 9;
    body.add(this.flare);
    this.pool = new THREE.Mesh(pool, m.pool);
    this.pool.position.set(this.flare.position.x + Math.sign(this.flare.position.x) * 1.2, 0.07, this.flare.position.z);
    this.pool.renderOrder = 6;
    root.add(this.pool);
  }

  // power: 0 (off) to 1
  set(power) {
    this.flare.visible = this.pool.visible = power > 0;
    this.flare.scale.setScalar(4.4 * power);
    this.pool.scale.set(8 * power, 1, 9 * power);
  }
}
