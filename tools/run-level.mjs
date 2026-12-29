// Runs one level of this game's simulation without a browser and prints its state hashes as JSON.
// Usage: node tools/run-level.mjs <level>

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
const rec = recorder();
while (G.frameCount < kTicks && G.playerLives) {
  act(G, level);
  Tick();
  rec.tick(G);
}
process.stdout.write(JSON.stringify({ level, marks: rec.marks }), () => process.exit(0));
