// Props: scenery, buildings, signs, pickups and debris, for reviewing them.

import * as THREE from 'three';
import { startShowroom } from './showroom.js';
import { props } from '../models/props.js';
import { buildScenery, spriteMaterial, flatGeometry } from '../models/scenery.js';
import { spriteTexture } from '../view/assets.js';

function flatPicture(data, frame) {
  const s = spriteTexture(data, frame);
  const mesh = new THREE.Mesh(flatGeometry, spriteMaterial(data, frame, 'flat'));
  mesh.scale.set(s.width, 1, s.height);
  mesh.receiveShadow = true;
  return mesh;
}

startShowroom({
  title: 'Props',
  storageKey: 'rd3d-props-review',
  entries: (data) => props.map((e) => ({
    ...e,
    variants: Array.from({ length: e.frames ?? 1 }, (_, i) => ({ label: `Version ${i + 1}`, frame: data.objectType(e.id).frame + i })),
  })),
  build(data, { id, variants }, variant) {
    const { frame } = variants[variant];
    const model = buildScenery(data, data.objectType(id), frame, 5);
    const root = model ?? flatPicture(data, frame);
    let triangles = 0;
    root.traverse((o) => {
      if (o.geometry) triangles += (o.geometry.index ?? o.geometry.attributes.position).count / 3;
    });
    return { root, facts: model ? `${Math.round(triangles)} triangles` : 'flat picture on the ground' };
  },
});
