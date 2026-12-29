// Terrain: fly along each level to review the land, bridges and water.

import * as THREE from 'three';
import { G } from '../sim/state.js';
import { StartGame, NumLevels } from '../sim/game.js';
import { LoadPrefs } from '../sim/preferences.js';
import { createRenderer, createEnvironment, addLights, setShadowRange } from '../view/stage.js';
import { loadGameData } from '../view/assets.js';
import { RoadView, averageColor } from '../view/road.js';
import { ObjectsView, flatSpots } from '../view/objects.js';
import { EffectsView } from '../view/effects.js';
import { themes } from '../view/terrain.js';
import { X, Z } from '../view/units.js';
import { $, buildPage, Review, dragToTurn, onArrowKeys, fitCanvas, failed } from './layout.js';

buildPage({
  title: 'Terrain',
  help: 'Drag to turn, scroll to zoom. ← → move along the road (hold Shift for bigger steps), ↑ ↓ change level.',
  stage: `
    <div id="spots" role="group" aria-label="Places in this level"></div>
    <div id="place"><label for="along">Along the road</label><input id="along" type="range" min="0" step="10"><output id="where"></output></div>
    <div id="tools">
      <button data-view="chase">Chase</button>
      <button data-view="side">From the side</button>
      <button data-view="high">High up</button>
      <button data-view="top">From above</button>
      <label><input type="checkbox" id="fly"> Fly along</label>
      <label><input type="checkbox" id="objects" checked> Props and traffic</label>
      <label><input type="checkbox" id="wire"> Wireframe</label>
    </div>`,
});

const canvas = $('#stage');
const renderer = createRenderer(canvas);
const scene = new THREE.Scene();
scene.environment = createEnvironment(renderer);
scene.environmentIntensity = 0.5;
const { sun } = addLights(scene, { shadowRange: 80 });
const camera = new THREE.PerspectiveCamera(48, 1, 0.5, 900);
// yaw 0 looks along the road; dist in metres; y: place along the road in units
const view = { y: 500, yaw: 0, pitch: 0.32, dist: 30 };
const views = { chase: [0, 0.31, 19], side: [1.15, 0.16, 42], high: [0.45, 0.6, 110], top: [0, 1.5707, 90] };
const focus = new THREE.Vector3();

let review;
let road = null;
let objects;
let effects;
let level = 0;

// Middle of the road, or of its left half where it's split.
function middle(y) {
  const { a, b, t } = road.terrain.sectionsAt(y);
  const mid = ({ r }) => (r[2] - r[1] > 40 && r[1] - r[0] > 8 ? (r[0] + r[1]) / 2 : (r[0] + r[3]) / 2);
  return mid(a) * (1 - t) + mid(b) * t;
}

// A few places worth looking at in this level: [label, y].
function interesting() {
  const out = [['Start', 500]];
  const split = road.terrain.runs.filter((r) => r.split && r.from >= 0);
  const wide = (r) => Math.max(...r.sections.map((s) => s.r[2] - s.r[1]));
  const narrow = split.filter((r) => r.to - r.from > 400 && wide(r) < 160)[0];
  if (narrow) out.push(['Narrow median', (narrow.from + narrow.to) / 2]);
  const widest = [...split].sort((a, b) => wide(b) - wide(a))[0];
  if (widest) out.push([G.roadInfo.deathOffs ? 'Wide gap' : 'Wide median', (widest.from + widest.to) / 2]);
  const fork = split.find((r) => r.from > 800);
  if (fork) out.push(['Fork', fork.from]);
  const named = [[188, 'Ramp'], [238, 'Water ramp'], [193, 'Toll booths'], [240, 'Tunnel'], [205, 'House'], [235, 'Farm'], [236, 'House'], [244, 'House'], [229, 'Gas station'], [243, 'Gas station'], [226, 'Army base'], [227, 'Crater']];
  const found = new Set();
  for (let o = G.firstObj.next; o !== G.firstObj; o = o.next) {
    const n = named.find(([id]) => id === o.type.id);
    if (n && !found.has(n[1])) {
      found.add(n[1]);
      out.push([n[1], o.pos.y]);
    }
  }
  return [...out, ['Finish', G.levelData.levelEnd]];
}

function show(i, y = 500) {
  level = (i + NumLevels()) % NumLevels();
  StartGame({ level: level + 1 });
  G.gameOn = false;
  if (road) {
    scene.remove(road.group);
    road.dispose();
  }
  objects.clear();
  const data = G.data.level(level);
  road = new RoadView(G.data, data, G.roadInfo, flatSpots(G));
  objects.terrain = road.terrain;
  scene.add(road.group);
  const haze = new THREE.Color(0xbcd8ee).lerp(averageColor(G.data, G.roadInfo.backgroundTex), 0.25);
  scene.background = haze;
  scene.fog = new THREE.Fog(haze, 160, 420);
  applyOptions();
  $('#along').max = G.levelData.levelEnd;
  go(y);
  $('#name').textContent = `Level ${level + 1}`;
  const { median, hills, water } = road.terrain.theme;
  $('#facts').textContent = [
    themes[G.roadInfo.id].name,
    median && `medians ${median} m high`,
    hills && `hills up to ${hills.height} m`,
    water !== undefined && `water ${Math.abs(water)} m below the road`,
  ].filter(Boolean).join(' · ');
  $('#spots').replaceChildren(...interesting().map(([label, at]) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => {
      $('#fly').checked = false;
      go(at);
    };
    return b;
  }));
  review.show(level);
}

function go(y) {
  view.y = Math.min(G.levelData.levelEnd, Math.max(0, y));
  $('#along').value = view.y;
  $('#where').textContent = `${Math.round(view.y / 9)} of ${Math.round(G.levelData.levelEnd / 9)} m`;
  history.replaceState(null, '', `#${level + 1}/${Math.round(view.y)}`);
}

function applyOptions() {
  objects.group.visible = $('#objects').checked;
  for (const m of Object.values(road.materials)) m.wireframe = $('#wire').checked;
}

for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => ([view.yaw, view.pitch, view.dist] = views[b.dataset.view]);
$('#along').oninput = (e) => go(Number(e.target.value));
$('#objects').onchange = $('#wire').onchange = applyOptions;
dragToTurn(canvas, {
  onTurn(dx, dy) {
    view.yaw -= dx * 0.006;
    view.pitch = Math.min(1.5707, Math.max(0.03, view.pitch + dy * 0.005));
  },
  onZoom: (k) => (view.dist = Math.min(260, Math.max(8, view.dist * k))),
});
let shift = false;
for (const t of ['keydown', 'keyup']) window.addEventListener(t, (e) => (shift = e.shiftKey), true);
onArrowKeys({
  ArrowDown: () => show(level + 1), ArrowUp: () => show(level - 1),
  ArrowRight: () => go(view.y + (shift ? 900 : 90)), ArrowLeft: () => go(view.y - (shift ? 900 : 90)),
});

// Notes can point at a place.
const mark = Object.assign(document.createElement('button'), { textContent: 'Add this place to the notes', id: 'mark' });
mark.onclick = () => {
  const { note = '' } = review.current;
  review.set({ note: `${note}${note && !note.endsWith('\n') ? '\n' : ''}[at ${Math.round(view.y / 9)} m] ` });
  $('#note').focus();
};
$('#note-tools').append(mark);

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  fitCanvas(renderer, camera, canvas);
  if ($('#fly').checked) go(view.y >= G.levelData.levelEnd ? 0 : view.y + dt * 30 * 9);
  G.cameraObj.pos.y = view.y;
  G.cameraObj.pos.x = middle(view.y);
  G.xDriftPos += G.roadInfo.xDrift * dt;
  G.yDriftPos += G.roadInfo.yDrift * dt;
  G.xFrontDriftPos += G.roadInfo.xFrontDrift * dt;
  G.yFrontDriftPos += G.roadInfo.yFrontDrift * dt;
  focus.set(X(middle(view.y)), 0.8, Z(view.y));
  const cp = Math.cos(view.pitch);
  camera.position.set(focus.x - Math.sin(view.yaw) * cp * view.dist, focus.y + Math.sin(view.pitch) * view.dist, focus.z + Math.cos(view.yaw) * cp * view.dist);
  camera.position.y = Math.max(camera.position.y, road.terrain.heightAt(camera.position.x * 9, -camera.position.z * 9) + 1);
  camera.rotation.set(-view.pitch, -view.yaw, 0, 'YXZ');
  setShadowRange(sun, Math.min(110, 45 + view.dist * 0.7));
  sun.target.position.copy(focus);
  sun.position.set(focus.x - 34, focus.y + 70, focus.z + 26);
  objects.update(G, 1, dt);
  effects.update(G, 1, dt, road.terrain);
  road.update(G, camera);
  renderer.render(scene, camera);
  window.terrainPage.frames++;
}

window.terrainPage = { show, go, view, renderer, frames: 0, get road() { return road; } }; // for tests
try {
  const { resources, data } = await loadGameData();
  LoadPrefs(resources);
  G.data = data;
  effects = new EffectsView(data);
  objects = new ObjectsView(data, effects);
  scene.add(objects.group, effects.group);
  const items = Array.from({ length: NumLevels() }, (_, i) => ({ id: i + 1, name: `Level ${i + 1}: ${themes[data.level(i).levelData.roadInfo].name}`, group: 'Levels' }));
  review = new Review('rd3d-terrain-review', items, (i) => show(i));
  const [l, y] = location.hash.slice(1).split('/').map(Number);
  show(l >= 1 && l <= NumLevels() ? l - 1 : 0, y || 500);
  [view.yaw, view.pitch, view.dist] = [0.45, 0.35, 45];
  requestAnimationFrame(frame);
} catch (err) {
  failed(err);
}
