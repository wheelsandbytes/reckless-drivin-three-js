// Entry point: loads the data, runs the simulation at 60 ticks a second and draws it with three.js.

import * as THREE from 'three';
import { G } from './sim/state.js';
import { StartGame, Tick, NumLevels, SetPlayerCar, ForceAddOns } from './sim/game.js';
import { LoadPrefs } from './sim/preferences.js';
import { initInput, takeEvents, FlushEvents, InputMode } from './sim/input.js';
import { initSound, StartCarChannels, BeQuiet, SimplePlaySound, SetSplashDelay } from './sim/sound.js';
import { kPadA, kPadStart } from './sim/gamepad.js';
import { loadGameData } from './view/assets.js';
import { createRenderer, createEnvironment, addLights, setShadowRange } from './view/stage.js';
import { RoadView, averageColor } from './view/road.js';
import { ObjectsView, flatSpots } from './view/objects.js';
import { EffectsView } from './view/effects.js';
import { ChaseCamera, loadCameraSettings } from './view/camera.js';
import { initCameraControls, initSoundControls } from './view/settings.js';
import { initCheats, isChanged } from './view/cheats.js';
import { buildAllVehicles, vehicleFor, vehicleTemplate } from './models/vehicles.js';
import { Hud } from './view/hud.js';

const $ = (s) => document.querySelector(s);
const kTick = 1 / 60;
const kMaxCatchUp = 0.25; // after a hidden tab or a long hitch, don't fast-forward

const canvas = $('#view');
const renderer = createRenderer(canvas);
const scene = new THREE.Scene();
scene.environment = createEnvironment(renderer);
scene.environmentIntensity = 0.5;
let shadowRange = 55;
const { sun } = addLights(scene, { shadowRange });
const kButtonSound = 147;
const kFallTime = 1; // seconds from a bridge to the water, for the splash sound
const kSunOffset = new THREE.Vector3(-34, 70, 26);
const chase = new ChaseCamera(loadCameraSettings(localStorage));
const { camera } = chase;
const hud = new Hud(camera);

let objects = null;
let effects = null;
let road = null;
let levelLoads = -1;
let player = null; // the car the camera is following
let mode = 'loading'; // loading, menu, play, pause or over
let cheats = null; // also the starting level and vehicle

function buildLevel() {
  levelLoads = G.levelLoads;
  if (road) {
    scene.remove(road.group);
    road.dispose();
  }
  objects.clear();
  effects.clear();
  road = new RoadView(G.data, G.data.level(G.levelID), G.roadInfo, flatSpots(G));
  objects.terrain = objects.debris.terrain = road.terrain;
  objects.debris.wet = !!G.roadInfo.water;
  objects.prepare(G);
  SetSplashDelay(road.terrain.theme.bridge ? kFallTime : 0);
  scene.add(road.group);
  // Distance fades into a haze between the sky and the ground's own colour.
  const haze = new THREE.Color(0xbcd8ee).lerp(averageColor(G.data, G.roadInfo.backgroundTex), 0.25);
  scene.background = haze;
  scene.fog = new THREE.Fog(haze, 130, 390);
}

function setMode(next) {
  mode = next;
  $('#overlay').hidden = next === 'play';
  $('#hud').hidden = next === 'menu' || next === 'loading';
  const over = next === 'over';
  $('#overlay h1').textContent = next === 'pause' ? 'Paused' : over ? 'Game over' : 'Reckless Drivin’';
  $('#overlay-text').textContent = over ? `Score: ${G.playerScore}` : next === 'menu' ? 'The 2000 Mac classic, in 3D' : '';
  $('#go').textContent = next === 'pause' ? 'Resume' : over ? 'Start over' : 'Drive';
  $('#restart').hidden = next !== 'pause';
  $('#menu-only').hidden = next === 'pause';
  $('#cheats').open = next === 'pause';
  $('#level-label').textContent = next === 'pause' || over ? 'Start over at' : 'Start at';
  $('#cheats-when').textContent = next === 'pause' ? 'These work right away, and in new games.' : 'These work from the start of the game.';
  if (cheats) {
    cheats.show(next === 'pause' ? { lives: G.playerLives, mines: G.numMines, missiles: G.numMissiles } : {});
    showNotes();
  }
}

function showNotes() {
  $('#no-records').hidden = !(mode === 'pause' ? G.customized : isChanged(cheats.settings));
  $('#boat-note').hidden = !G.roadInfo.water;
}

function onCheat(changed) {
  SimplePlaySound(kButtonSound);
  const c = cheats.settings;
  if (mode === 'pause') {
    const now = {
      car: () => SetPlayerCar(c.car),
      addOns: () => ForceAddOns(c.addOns),
      lives: () => (G.playerLives = c.lives),
      mines: () => (G.numMines = c.mines),
      missiles: () => (G.numMissiles = c.missiles),
      endless: () => (G.endlessTraffic = c.endless),
    };
    // The level is for starting over.
    for (const k of changed) if (now[k]) {
      now[k]();
      G.customized = true;
    }
  } else if (changed.includes('level') || changed.includes('car')) showBackdrop();
  showNotes();
}

function start() {
  hud.clear();
  FlushEvents();
  StartGame(cheats.settings);
  accumulator = 0;
  setMode('play');
}

function go() {
  document.activeElement?.blur(); // the keyboard drives again
  SimplePlaySound(kButtonSound);
  if (mode === 'pause') {
    InputMode();
    FlushEvents();
    StartCarChannels();
    setMode('play');
  } else if (mode === 'menu' || mode === 'over') start();
}

function startOver() {
  document.activeElement?.blur();
  SimplePlaySound(kButtonSound);
  start();
}

function pause() {
  G.pauseRequested = false;
  BeQuiet();
  setMode('pause');
}

let accumulator = 0;
let last = 0;
const size = new THREE.Vector2();

function resize() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  renderer.getSize(size);
  if (size.x === w && size.y === h) return;
  renderer.setSize(w, h, false);
  chase.resize(w / Math.max(h, 1));
}

// From high up, shadows have to cover more ground.
function updateShadowArea() {
  const want = Math.min(110, Math.max(55, Math.ceil(chase.distance / 12) * 12 + 7));
  if (want === shadowRange) return;
  shadowRange = want;
  setShadowRange(sun, want);
}

function tick() {
  objects.remember(G);
  Tick();
  if (G.levelLoads !== levelLoads) buildLevel();
}

function draw(alpha, dt) {
  if (G.levelLoads !== levelLoads) buildLevel();
  const p = G.playerObj;
  objects.update(G, alpha, dt);
  effects.update(G, alpha, dt, road.terrain);
  if (p !== player) {
    // A new level, or a new car after a crash
    player = p;
    chase.reset(p.dir);
  }
  const speed = p.velo.x * Math.sin(p.dir) + p.velo.y * Math.cos(p.dir);
  chase.update(objects.player, speed, !!p.input.reverse, dt, (x, y) => road.terrain.heightAt(x, y));
  updateShadowArea();
  // The shadow area follows the view in steps of a shadow pixel, or the shadows would shimmer.
  const step = (shadowRange * 2) / 2048;
  sun.target.position.set(Math.round(chase.focus.x / step) * step, 0, Math.round(chase.focus.z / step) * step);
  sun.position.copy(sun.target.position).add(kSunOffset);
  road.update(G, camera);
  if (mode !== 'menu') hud.update(dt, chase);
  renderer.render(scene, camera);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, kMaxCatchUp);
  last = now;
  resize();
  const events = takeEvents();
  if (mode !== 'play') {
    for (const e of events) {
      if (e.type === 'padbutton' && (e.button === kPadA || e.button === kPadStart)) return go();
      if (e.type === 'keydown' && (e.code === 'Enter' || e.code === 'Space' || (mode === 'pause' && (e.code === 'KeyP' || e.code === 'Escape')))) return go();
    }
    draw(1, mode === 'menu' ? dt : 0);
    objects.prepareMore();
    return;
  }
  accumulator += dt;
  while (accumulator >= kTick && mode === 'play') {
    accumulator -= kTick;
    tick();
    if (G.gameOver) setMode('over');
    else if (G.pauseRequested) pause();
  }
  draw(mode === 'play' ? accumulator / kTick : 1, dt);
}

async function main() {
  const { resources, data } = await loadGameData();
  LoadPrefs(resources);
  G.data = data;
  buildAllVehicles();
  effects = new EffectsView(data);
  objects = new ObjectsView(data, effects);
  scene.add(objects.group, effects.group);
  initInput(canvas);
  const click = () => SimplePlaySound(kButtonSound);
  initCameraControls(chase, canvas, click);
  initSoundControls();
  cheats = initCheats(NumLevels(), onCheat);
  const wanted = Number(new URLSearchParams(location.search).get('level'));
  if (wanted >= 1 && wanted <= NumLevels()) cheats.settings.level = Math.trunc(wanted);
  $('#go').onclick = go;
  $('#restart').onclick = startOver;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode === 'play') pause();
  });
  initSound();
  showBackdrop();
  draw(1, 0);
  prepareSirens();
  prepareWrecks();
  setMode('menu');
  requestAnimationFrame((t) => {
    last = t;
    frame(t);
  });
}

// Gets the siren lights ready to draw, or the first chase would start with a hitch.
function prepareSirens() {
  const car = vehicleTemplate(vehicleFor(156)).instance();
  car.setSiren(0);
  scene.add(car.root);
  renderer.compile(scene, camera);
  scene.remove(car.root);
}

// The same for wrecks and loose pieces: draws one of each once.
function prepareWrecks() {
  const car = vehicleTemplate(vehicleFor(131)).instance();
  car.root.position.copy(chase.focus);
  scene.add(car.root);
  objects.debris.scatter(car.wreck('blast', 0), car.root, new THREE.Vector3());
  objects.debris.update(kTick, [], chase.focus.z);
  renderer.render(scene, camera);
  scene.remove(car.root);
  car.dispose();
  objects.debris.clear();
  draw(1, 0);
}

// The chosen level stands still behind the menu.
function showBackdrop() {
  StartGame(cheats.settings);
  G.gameOn = false;
  BeQuiet();
}

// For debugging and the browser tests.
window.RD3D = { G, renderer, scene, chase, get mode() { return mode; }, get objects() { return objects; } };

main().catch((err) => {
  console.error(err);
  setMode('menu');
  $('#overlay-text').textContent = `The game couldn’t load: ${err.message ?? err}`;
  for (const s of ['#menu-only', '#buttons', '#setup', '#cheats']) $(s).hidden = true;
});
