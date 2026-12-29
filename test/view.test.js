// The parts of the 3D view that work without a browser.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { opaqueSize } from '../tools/sprite-size.mjs';

// Node has no import map: point 'three' at the vendored copy.
const three = new URL('../vendor/three/three.module.js', import.meta.url).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: ${JSON.stringify(three)}, shortCircuit: true } : n(s, c); }`)}`);

const { smooth, ReverseDetector, ChaseCamera, loadCameraSettings, defaultCamera } = await import('../src/view/camera.js');
const { stretch, isSplit, Terrain, themes, decks } = await import('../src/view/terrain.js');
const { loadSirenVolume } = await import('../src/view/settings.js');
const { loadCheats, defaultCheats } = await import('../src/view/cheats.js');
const { vehicles, vehicleTemplate, vehicleFor } = await import('../src/models/vehicles.js');
const { wreckCauses, wreckGeometry } = await import('../src/models/wreck.js');
const { Debris } = await import('../src/view/debris.js');
const { Group, Vector3 } = await import('three');
const { ResourceFile } = await import('../src/sim/resources.js');
const { Packs } = await import('../src/sim/packs.js');
const { GameData } = await import('../src/sim/data.js');

const file = readFileSync(new URL('../data/resources.dat', import.meta.url));
const resources = new ResourceFile(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
const data = new GameData(resources, new Packs(resources));

test('smoothing reaches its target without overshooting, at any frame rate', () => {
  for (const fps of [30, 60, 144]) {
    const s = { value: 0, speed: 0 };
    for (let i = 0; i < fps * 3; i++) assert.ok(smooth(s, 1, 0.5, 1 / fps) <= 1 + 1e-9);
    assert.ok(Math.abs(s.value - 1) < 0.001);
  }
});

test('reversing needs reverse gear, backward movement and a moment', () => {
  const run = (d, speed, gear, seconds) => {
    let on;
    for (let t = 0; t < seconds; t += 1 / 60) on = d.update(speed, gear, 1 / 60);
    return on;
  };
  const d = new ReverseDetector();
  assert.equal(run(d, -5, false, 1), false, 'sliding backwards in a forward gear');
  assert.equal(run(d, 0, true, 1), false, 'standing still');
  assert.equal(run(d, -5, true, 0.1), false, 'only just started');
  assert.equal(run(d, -5, true, 0.5), true);
  assert.equal(run(d, -0.1, true, 1), true, 'stopping keeps the view');
  assert.equal(run(d, 5, false, 0.5), false);
});

const follow = (chase, car, speed, reverse, seconds = 5) => {
  for (let i = 0; i < seconds * 60; i++) chase.update(car, speed, reverse, 1 / 60);
};
const at = (dir, speed, travel = dir) => ({ x: 0, y: 0, dir, velo: { x: Math.sin(travel) * speed, y: Math.cos(travel) * speed }, height: 0 });

test('the camera sits behind the car, and in front of it when reversing', () => {
  const chase = new ChaseCamera({ ...defaultCamera });
  follow(chase, at(0, 20), 20, false);
  assert.ok(chase.camera.position.z > 3, 'behind: forward is -Z');
  follow(chase, at(0, -10), -10, true);
  assert.ok(chase.camera.position.z < -3, 'in front');
  chase.settings.reverseTurn = false;
  follow(chase, at(0, -10), -10, true);
  assert.ok(chase.camera.position.z > 3, 'switched off');
});

test('the original camera looks straight down and never turns', () => {
  const chase = new ChaseCamera({ ...defaultCamera, mode: 'original' });
  follow(chase, at(2, 20), 20, false);
  follow(chase, at(1, -20), -20, true);
  assert.ok(Math.abs(chase.camera.rotation.y) < 1e-6);
  assert.ok(Math.abs(chase.camera.rotation.x + Math.PI / 2) < 1e-6);
});

test('the chase camera ignores the car spinning while it slides on', () => {
  const chase = new ChaseCamera({ ...defaultCamera });
  follow(chase, at(0, 30), 30, false);
  for (let i = 0; i < 60; i++) {
    const dir = (i / 60) * Math.PI * 2;
    chase.update(at(dir, 30, 0), 30 * Math.cos(dir), false, 1 / 60);
    assert.ok(Math.abs(Math.sin(chase.camera.rotation.y)) < 0.01, `turned at ${i}`);
  }
});

test('the camera stays above the land', () => {
  const chase = new ChaseCamera({ ...defaultCamera });
  chase.update(at(0, 0), 0, false, 1 / 60, () => 50);
  assert.ok(chase.camera.position.y > 50);
});

test('damaged camera settings fall back to the defaults', () => {
  const get = (v) => loadCameraSettings({ getItem: () => v });
  assert.deepEqual(get('{broken'), defaultCamera);
  assert.deepEqual(get(null), defaultCamera);
  assert.equal(get('{"tilt":999}').tilt, 90);
});

test('road stretches never mix split and unsplit rows', () => {
  for (let l = 0; l < 10; l++) {
    const { roadData, roadLength } = data.level(l);
    for (let i = 0; i < roadLength - 1; i++) {
      const [a, b] = stretch(roadData, i);
      assert.equal(isSplit(a), isSplit(b));
      for (const r of [a, b]) assert.ok(r.every(Number.isFinite));
    }
  }
});

test('every vehicle builds, faces the right way and is about as big as its sprite', () => {
  for (const entry of vehicles) {
    const type = data.objectType(entry.id);
    const s = data.sprites[type.frame - 128];
    const length = opaqueSize(s).height;
    if (!entry.frames) assert.equal(entry.variants.length, Math.max(1, type.numFrames), `${entry.name}: one variant per sprite`);
    entry.variants.forEach((v, i) => {
      const t = vehicleTemplate(entry, i);
      assert.ok(t.triangles > 100 && t.triangles < 10000, `${entry.name}: ${t.triangles} triangles`);
      const root = t.instance().root;
      const box = { min: Infinity, max: -Infinity };
      root.updateMatrixWorld(true);
      root.traverse((o) => {
        const p = o.geometry?.attributes.position;
        for (let j = 0; p && j < p.count; j++) {
          const z = o.matrixWorld.elements[2] * p.getX(j) + o.matrixWorld.elements[6] * p.getY(j) + o.matrixWorld.elements[10] * p.getZ(j) + o.matrixWorld.elements[14];
          box.min = Math.min(box.min, z);
          box.max = Math.max(box.max, z);
        }
      });
      const ratio = (box.max - box.min) / length;
      if (entry.frames !== 'rotor') assert.ok(ratio > 0.85 && ratio < 1.2, `${entry.name}: length is ${ratio.toFixed(2)} of the sprite's`);
    });
  }
});

test('every kind of traffic has a model', () => {
  const animals = [163, 185]; // the deer and the tumbleweed also move by themselves
  const seen = new Set();
  for (let l = 0; l < 10; l++) {
    const level = data.level(l);
    for (const { resID } of level.levelData.objGrps) if (resID) for (const e of data.objectGroup(resID).data) seen.add(e.typeRes);
    for (const o of level.objs ?? []) seen.add(o.typeRes);
  }
  assert.ok(seen.size > 40);
  const missing = [...seen].filter((id) => id >= 128 && data.objectType(id).maxEngineForce > 0 && !vehicleFor(id) && !animals.includes(id));
  assert.deepEqual(missing, []);
});

test('a damaged siren volume falls back to the default', () => {
  const get = (v) => loadSirenVolume({ getItem: () => v });
  assert.equal(get('{"siren":0}'), 0);
  assert.equal(get('{"siren":100}'), 100);
  for (const bad of [null, '{', '{"siren":-5}', '{"siren":"loud"}']) assert.equal(get(bad), 50);
});

test('the land: roads are level, medians are raised, bridges stand above the water', () => {
  for (let l = 0; l < 10; l++) {
    const level = data.level(l);
    const terrain = new Terrain(level, data.roadInfo(level.levelData.roadInfo));
    const { median, bridge } = terrain.theme;
    let medians = 0;
    let gaps = 0;
    for (let y = 600; y < level.levelData.levelEnd; y += 137) {
      const { run, a, b } = terrain.sectionsAt(y);
      const s = Math.min(...[a, b].map(({ r }) => r[1] - r[0]));
      const road = (a.r[0] + a.r[1] + b.r[0] + b.r[1]) / 4;
      if (s > 60 && Math.abs(a.r[0] - b.r[0]) < 20) assert.ok(Math.abs(terrain.heightAt(road, y)) < 0.02, `level ${l + 1}: the road at ${y}`);
      const gap = Math.min(...[a, b].map(({ r }) => r[2] - r[1]));
      if (!run.split || !isSplit(a.r) || gap < 40 || y - run.from < 60 || run.to - y < 60) continue;
      const h = terrain.heightAt((a.r[1] + a.r[2] + b.r[1] + b.r[2]) / 4, y);
      if (median) {
        medians++;
        assert.ok(h > median * 0.85, `level ${l + 1}: median ${h.toFixed(2)} m at ${y}`);
      } else if (bridge && gap > 60) {
        gaps++;
        assert.equal(h, terrain.water);
      }
    }
    if (median) assert.ok(medians > 5, `level ${l + 1}: ${medians} medians`);
    if (bridge) assert.ok(gaps > 5);
  }
  assert.equal(decks([0, 100, 120, 200]).length, 1, 'a narrow gap is covered');
  assert.equal(decks([0, 100, 200, 300]).length, 2);
});

test('houses get level ground', () => {
  const level = data.level(0);
  const info = data.roadInfo(level.levelData.roadInfo);
  const y = 9000;
  const right = new Terrain(level, info).sectionsAt(y).a.r[3];
  const spot = { x: right + 260, y, halfWidth: 128, halfLength: 128 };
  const terrain = new Terrain(level, info, [spot]);
  for (const dx of [-120, 0, 120]) for (const dy of [-120, 0, 120])
    assert.ok(Math.abs(terrain.heightAt(spot.x + dx, y + dy) - themes[info.id].verge) < 0.02);
});

test('damaged cheats fall back to the defaults, one by one', () => {
  const cars = [128, 156];
  const get = (v) => loadCheats({ getItem: () => (typeof v === 'string' ? v : JSON.stringify(v)) }, 10, cars);
  const good = { level: 4, car: 156, addOns: 96, lives: 9, mines: 5, missiles: 7, endless: true };
  assert.deepEqual(get(good), good);
  for (const bad of ['null', '{', '[]', { level: 11, car: 182, lives: 0, mines: 100, missiles: 1.5, addOns: 'x', endless: 1 }]) assert.deepEqual(get(bad), defaultCheats);
  assert.deepEqual(get({ level: 99, lives: 7, addOns: 0xffff }), { ...defaultCheats, lives: 7, addOns: 120 });
});

test('every vehicle in the list exists and has a model', () => {
  const list = readFileSync(new URL('../index.html', import.meta.url), 'utf8').match(/<select id="vehicle-select">.*?<\/select>/s)[0];
  const ids = [...list.matchAll(/value="(\d+)"/g)].map((m) => Number(m[1]));
  assert.ok(ids.length > 30 && ids.includes(128));
  for (const id of ids) assert.ok(vehicleFor(id) && data.objectType(id).maxEngineForce > 0, `vehicle ${id}`);
});

test('spikes turn with the wheels, which never turn fast enough to seem to run backwards', () => {
  const model = vehicleTemplate(vehicleFor(128)).instance();
  model.setSpikes(true);
  assert.equal(model.spikes.length, 4);
  model.spikes.forEach((s, i) => assert.equal(s.parent, model.wheels[i].mesh));
  model.rollWheels(0.05);
  const slow = -model.wheels[0].mesh.rotation.x;
  assert.ok(Math.abs(slow - 0.05 / model.wheels[0].r) < 1e-9);
  model.rollWheels(10, 0, 1 / 60);
  assert.ok(-model.wheels[0].mesh.rotation.x - slow < Math.PI / 6, 'less than half a tread block');
  model.setSpikes(false);
  assert.ok(model.spikes.every((s) => !s.visible));
});

test('sirens flash one half at a time, and stop when the car is wrecked', () => {
  const model = vehicleTemplate(vehicleFor(156)).instance();
  model.setSiren(null);
  assert.equal(model.glares, undefined, 'nothing extra until the first chase');
  let changes = 0;
  let was = -1;
  for (let i = 0; i < 60; i++) {
    model.setSiren(i / 60);
    const lit = model.glares.map((g) => g.flare.visible);
    assert.equal(lit.filter(Boolean).length, 1);
    if (lit.indexOf(true) !== was) changes++;
    was = lit.indexOf(true);
  }
  assert.equal(changes, 4, 'each half twice a second');
  model.wreck('blast', 0);
  model.setSiren(0);
  assert.ok(model.glares.every((g) => !g.flare.visible && !g.pool.visible));
});

test('every vehicle has a wreck: about as big, standing on the ground, with all its wheels accounted for', () => {
  for (const entry of vehicles) {
    const template = vehicleTemplate(entry);
    const model = template.instance();
    model.root.updateMatrixWorld(true);
    const all = model.wheels.length;
    for (const cause of wreckCauses) {
      const { geometry, lost, parts } = wreckGeometry(template, cause, 0);
      const p = geometry.attributes.position;
      assert.ok(p.array.every(Number.isFinite), `${entry.name}, ${cause}`);
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox;
      const length = Math.max(...Object.values(template.geometries).map((g) => (g.computeBoundingBox(), g.boundingBox.max.z))) * 2;
      assert.ok(min.y >= 0 && max.z - min.z > length * 0.6 && max.z - min.z < length * 1.6, `${entry.name}, ${cause}`);
      assert.ok(p.count / 3 < 25000, `${entry.name}: ${p.count / 3} triangles`);
      assert.equal(new Set(lost).size, lost.length);
      assert.ok(all ? lost.length >= 1 && lost.length <= Math.max(1, Math.min(4, all)) : !lost.length, `${entry.name} loses ${lost.length} of ${all} wheels`);
      assert.ok(parts.length);
    }
  }
});

test('a wheel that came off earlier doesn’t come off again', () => {
  const model = vehicleTemplate(vehicleFor(131)).instance();
  const i = model.wheelAt(-1, -1);
  assert.deepEqual([Math.sign(model.template.wheels[i].x), Math.sign(model.template.wheels[i].z)], [-1, -1]);
  model.takeWheel(i);
  assert.equal(model.wheelAt(-1, -1), -1);
  for (let seed = 0; seed < 3; seed++) assert.ok(!wreckGeometry(model.template, 'blast', seed, [i]).lost.includes(i));
});

// Loose wheels and parts on a piece of land.
function scattered(heightAt, water = null, velo = new Vector3(6, 0, -12)) {
  const debris = new Debris(new Group(), null);
  debris.terrain = { water, heightAt, theme: {} };
  const model = vehicleTemplate(vehicleFor(131)).instance();
  debris.scatter(model.wreck('blast', 0), model.root, velo);
  return debris;
}
const run = (debris, seconds, cars = []) => {
  for (let i = 0; i < seconds * 60; i++) debris.update(1 / 60, cars, 0);
};

test('loose wheels and parts end up lying on the ground, on hills too', () => {
  for (const heightAt of [() => 0, (x, y) => 3 + x * 0.01 + Math.sin(y * 0.02)]) {
    const debris = scattered(heightAt);
    const count = debris.pieces.length;
    run(debris, 15);
    assert.equal(debris.pieces.length, count);
    for (const p of debris.pieces) {
      const flat = Math.abs(debris.axis(p, new Vector3()).dot(debris.normal(p, new Vector3())));
      assert.ok(p.pos.toArray().every(Number.isFinite));
      assert.equal(p.state, 'rest', `${p.key} is still in state ${p.state}`);
      assert.ok(flat > 0.98, `${p.key} isn’t flat: ${flat.toFixed(2)}`);
      const gap = p.pos.y - debris.reach(p) - debris.ground(p);
      assert.ok(Math.abs(gap) < 0.05, `${p.key} is ${gap.toFixed(2)} m off the ground`);
    }
  }
});

test('loose pieces sink in water, and are limited in number', () => {
  const debris = scattered(() => -9, -9);
  run(debris, 9);
  assert.equal(debris.pieces.length, 0);
  const many = scattered(() => 0);
  const model = vehicleTemplate(vehicleFor(131)).instance();
  const came = model.wreck('blast', 0);
  for (let i = 0; i < 30; i++) many.scatter(came, model.root, new Vector3());
  run(many, 0.1);
  assert.equal(many.pieces.filter((p) => !p.small).length, 60);
  assert.equal(many.pieces.filter((p) => p.small).length, 90);
});

test('cars knock loose wheels aside', () => {
  const debris = scattered(() => 0);
  run(debris, 15);
  const p = debris.pieces.find((x) => x.wheel);
  const from = p.pos.clone();
  const car = { o: {}, x: p.pos.x, y: 0, z: p.pos.z + 2, dir: 0, width: 1.5, length: 2.7, vx: 0, vz: -20 };
  run(debris, 0.1, [car]);
  assert.notEqual(p.state, 'rest');
  run(debris, 2);
  assert.ok(p.pos.distanceTo(from) > 2);
});
