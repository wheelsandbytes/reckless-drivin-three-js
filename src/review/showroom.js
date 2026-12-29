// Turntable for looking at models one at a time next to their original sprites. Used by the garage
// (vehicles) and props pages.

import * as THREE from 'three';
import { createRenderer, createEnvironment, addLights } from '../view/stage.js';
import { loadGameData, toRGBA } from '../view/assets.js';
import { Debris } from '../view/debris.js';
import { kWreckSeeds } from '../models/wreck.js';
import { $, buildPage, Review, dragToTurn, onArrowKeys, fitCanvas, failed } from './layout.js';

// entries(data): [{ id, name, group, variants: [{ label, frame }] }]
// build(data, entry, variant): { root, model?, facts }
export async function startShowroom({ title, storageKey, entries, build, vehicleTools = false }) {
  buildPage({
    title,
    help: '↑ ↓ change item, ← → change version. Drag to turn, scroll to zoom.',
    stage: `
      <figure id="original"><canvas></canvas><figcaption>Original sprite</figcaption></figure>
      <div id="variants" role="group" aria-label="Versions"></div>
      <div id="tools">
        <button data-view="orbit">3/4 view</button>
        <button data-view="side">Side</button>
        <button data-view="front">Front</button>
        <button data-view="rear">Rear</button>
        <button data-view="top">From above</button>
        <label><input type="checkbox" id="turn" checked> Turn</label>
        <label${vehicleTools ? '' : ' hidden'}><input type="checkbox" id="lights"> Brakes and sirens</label>
        <label${vehicleTools ? '' : ' hidden'}><input type="checkbox" id="roll"> Wheels turning</label>
        <label${vehicleTools ? '' : ' hidden'}><input type="checkbox" id="spikes"> Spikes</label>
        <label><input type="checkbox" id="box"> Collision box</label>
        <label${vehicleTools ? '' : ' hidden'}>Wreck <select id="wreck"><option value="">None</option><option value="blast">Blown up</option><option value="crash">Crashed</option><option value="offroad">Off the road</option></select></label>
        <button id="again" hidden>Wreck it again</button>
        <button id="wheel-off"${vehicleTools ? '' : ' hidden'}>Take a wheel off</button>
      </div>`,
  });

  const canvas = $('#stage');
  const renderer = createRenderer(canvas);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x6b727c);
  scene.fog = new THREE.Fog(0x6b727c, 60, 150);
  scene.environment = createEnvironment(renderer);
  scene.environmentIntensity = 0.55;
  const { sun } = addLights(scene, { shadowRange: 20 });
  sun.position.set(-20, 40, -18);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 300);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(200, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x565c65, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }));
  floor.receiveShadow = true;
  scene.add(floor);
  // Metre marks
  const grid = new THREE.GridHelper(60, 60, 0x7a818c, 0x666d77);
  grid.renderOrder = -1;
  grid.material.depthWrite = false;
  scene.add(grid);

  // Loose wheels and parts fall onto the floor.
  const debris = new Debris(scene, null);
  debris.terrain = { water: null, heightAt: () => 0 };
  let seed = 0;
  let wreckTime = 0;

  const view = { yaw: 0.65, pitch: 0.42, dist: 12, targetY: 1, turn: true };
  let data = null;
  let list = [];
  let review = null;
  let index = 0;
  let variant = 0;
  let shown = null;
  let box = null;

  function drawOriginal(frame) {
    const s = data.sprites[frame - 128];
    const c = $('#original canvas');
    c.width = s.xSize;
    c.height = s.ySize;
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(toRGBA(s.data, s.xSize, s.ySize, s.data[0])), s.xSize, s.ySize), 0, 0);
    const k = Math.min(4, 200 / s.ySize, 240 / s.xSize);
    c.style.width = `${s.xSize * k}px`;
    c.style.height = `${s.ySize * k}px`;
  }

  function applyOptions() {
    box.visible = $('#box').checked;
    if (shown.model?.wrecked) return;
    shown.model?.setBrake($('#lights').checked);
    shown.model?.setSpikes($('#spikes').checked);
  }

  function wreck() {
    const cause = $('#wreck').value;
    $('#again').hidden = !cause;
    if (!cause || !shown.model) return;
    debris.scatter(shown.model.wreck(cause, seed++ % kWreckSeeds), shown.root, new THREE.Vector3(), { force: 0.8 });
    wreckTime = 0;
  }

  function wheelOff() {
    const { model } = shown;
    if (model.wrecked) return;
    const i = model.wheels.findIndex((w) => !w.gone);
    if (i < 0) return show(index, variant); // puts them back
    const side = Math.sign(model.template.wheels[i].x) || 1;
    debris.addWheel(model.takeWheel(i), new THREE.Vector3(side * 2.4, 1.5, -1.5));
  }

  function show(i, v = 0) {
    index = (i + list.length) % list.length;
    const entry = list[index];
    variant = (v + entry.variants.length) % entry.variants.length;
    if (shown) {
      scene.remove(shown.root, box);
      shown.model?.dispose();
    }
    debris.clear();
    shown = build(data, entry, variant);
    scene.add(shown.root);
    const type = data.objectType(entry.id);
    box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(type.width * 2, 1.5, type.length * 2)), new THREE.LineBasicMaterial({ color: 0xffcc00 }));
    box.position.y = 0.75;
    scene.add(box);
    const bounds = new THREE.Box3().setFromObject(shown.root);
    const size = bounds.getSize(new THREE.Vector3());
    view.dist = Math.max(size.z, size.x, size.y) * 1.35 + 5;
    view.targetY = (bounds.min.y + bounds.max.y) / 2 - size.y * 0.06;
    $('#name').textContent = entry.name;
    $('#facts').textContent = `Type ${[entry.id, ...(entry.also ?? [])].join(', ')} · ${size.x.toFixed(1)} × ${size.z.toFixed(1)} m, ${size.y.toFixed(1)} m high · ${shown.facts}`;
    drawOriginal(entry.variants[variant].frame);
    $('#variants').replaceChildren(...(entry.variants.length > 1 ? entry.variants.map((x, n) => {
      const b = document.createElement('button');
      b.textContent = x.label;
      b.setAttribute('aria-pressed', n === variant);
      b.onclick = () => show(index, n);
      return b;
    }) : []));
    applyOptions();
    wreck();
    review.show(index);
    history.replaceState(null, '', `#${entry.id}${variant ? `/${variant}` : ''}`);
  }

  const turning = (on) => ($('#turn').checked = view.turn = on);
  const views = { orbit: [0.65, 0.42], side: [Math.PI / 2, 0.12], front: [0, 0.12], rear: [Math.PI, 0.12], top: [Math.PI, 1.5707] };
  for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => {
    [view.yaw, view.pitch] = views[b.dataset.view];
    turning(b.dataset.view === 'orbit');
  };
  $('#turn').onchange = (e) => (view.turn = e.target.checked);
  $('#lights').onchange = $('#spikes').onchange = $('#box').onchange = applyOptions;
  $('#wreck').onchange = $('#again').onclick = () => show(index, variant);
  $('#wheel-off').onclick = wheelOff;
  dragToTurn(canvas, {
    onTurn(dx, dy) {
      turning(false);
      view.yaw -= dx * 0.008;
      view.pitch = Math.min(1.5707, Math.max(0.02, view.pitch + dy * 0.006));
    },
    onZoom: (k) => (view.dist = Math.min(90, Math.max(4, view.dist * k))),
  });
  onArrowKeys({ ArrowDown: () => show(index + 1), ArrowUp: () => show(index - 1), ArrowRight: () => show(index, variant + 1), ArrowLeft: () => show(index, variant - 1) });

  let last = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    fitCanvas(renderer, camera, canvas);
    if (view.turn) view.yaw += dt * 0.45;
    // Yaw 0 looks at the front, which faces -Z.
    const cp = Math.cos(view.pitch);
    camera.position.set(Math.sin(view.yaw) * cp * view.dist, view.targetY + Math.sin(view.pitch) * view.dist, -Math.cos(view.yaw) * cp * view.dist);
    camera.rotation.set(-view.pitch, Math.PI - view.yaw, 0, 'YXZ');
    shown.model?.spinRotors(dt * 14);
    shown.model?.setSiren($('#lights').checked ? now / 1000 : null);
    if ($('#roll').checked) shown.model?.rollWheels(dt * 4, 0, dt);
    debris.update(dt, [], 0);
    if (shown.model?.wrecked) shown.model.setEmbers(Math.max(0, 1 - (wreckTime += dt) / 11) ** 1.5);
    renderer.render(scene, camera);
    window.showroom.frames++;
    requestAnimationFrame(frame);
  }

  window.showroom = { show, view, frames: 0, scene, debris, get shown() { return shown; }, get list() { return list; } }; // for tests
  try {
    ({ data } = await loadGameData());
    list = entries(data);
    review = new Review(storageKey, list, show);
    const [id, v] = location.hash.slice(1).split('/').map(Number);
    show(Math.max(0, list.findIndex((e) => e.id === id)), v || 0);
    requestAnimationFrame(frame);
  } catch (err) {
    failed(err);
  }
}
