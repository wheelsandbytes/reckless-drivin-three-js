// Runs one level of this game's simulation without a browser and prints its state hashes as JSON.
// Usage: node tools/run-level.mjs <level> [--view]
// --view also runs the part of the view that follows the objects, to show that it changes nothing.

import { fileURLToPath } from 'node:url';
import { fakeBrowser, act, recorder, readResources, kTicks } from './lockstep.mjs';

const level = Number(process.argv[2] ?? 1);
const canvas = fakeBrowser();
const { G } = await import('../src/sim/state.js');
const { ResourceFile } = await import('../src/sim/resources.js');
const { Packs } = await import('../src/sim/packs.js');
const { GameData } = await import('../src/sim/data.js');
const { LoadPrefs } = await import('../src/sim/preferences.js');
const { initInput } = await import('../src/sim/input.js');
const { StartGame, Tick } = await import('../src/sim/game.js');

const resources = new ResourceFile(readResources(fileURLToPath(new URL('..', import.meta.url))));
LoadPrefs(resources);
G.data = new GameData(resources, new Packs(resources));
initInput(canvas);
StartGame({ level });
const objects = process.argv.includes('--view') ? await followObjects(G) : null;
const rec = recorder();
while (G.frameCount < kTicks && G.playerLives) {
  act(G, level);
  objects?.remember(G);
  Tick();
  objects?.update(G);
  rec.tick(G);
}
process.stdout.write(JSON.stringify({ level, marks: rec.marks, wrecks: objects?.wrecks }), () => process.exit(0));

// The view of the objects, without a screen: a new land for each level, and one frame a tick.
async function followObjects(G) {
  const { register } = await import('node:module');
  const three = new URL('../vendor/three/three.module.js', import.meta.url).href;
  register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: ${JSON.stringify(three)}, shortCircuit: true } : n(s, c); }`)}`);
  const { ObjectsView, flatSpots } = await import('../src/view/objects.js');
  const { Terrain } = await import('../src/view/terrain.js');
  const view = new ObjectsView(G.data, { splash() {}, bubbles() {} });
  let loads = -1;
  const wrecked = new Set();
  return {
    remember: () => view.remember(G),
    update() {
      if (loads !== G.levelLoads) {
        loads = G.levelLoads;
        view.clear();
        view.terrain = view.debris.terrain = new Terrain(G.data.level(G.levelID), G.roadInfo, flatSpots(G));
        view.debris.wet = !!G.roadInfo.water;
      }
      view.update(G, 1, 1 / 60);
      for (const [o, v] of view.views) if (v.wreck) wrecked.add(o);
    },
    get wrecks() { return wrecked.size; },
  };
}
