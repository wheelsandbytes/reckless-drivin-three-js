// Records reference runs of the 2D game (reckless-drivin-js) for test/reference.test.js.
// Usage: node tools/record-reference.mjs <path to reckless-drivin-js>
// The 2D game is only read. Levels run in parallel, one process each.

import { execFile } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { fakeBrowser, act, recorder, readResources, kTicks } from './lockstep.mjs';

const self = fileURLToPath(import.meta.url);
const [dir, only] = [resolve(process.argv[2] ?? '../reckless-drivin-js'), process.argv[3]];

if (!only) {
  const run = promisify(execFile);
  const runs = await Promise.all(Array.from({ length: 10 }, (_, i) =>
    run(process.execPath, [self, dir, String(i + 1)], { maxBuffer: 1e8 }).then((r) => JSON.parse(r.stdout))));
  const commit = (await run('git', ['-C', dir, 'rev-parse', 'HEAD'])).stdout.trim();
  writeFileSync(new URL('../test/reference.json', import.meta.url), `${JSON.stringify({ source: 'reckless-drivin-js', commit, runs }, null, 1)}\n`);
  for (const r of runs) console.log(`level ${r.level}:`, r.marks.length, 'marks, ends', JSON.stringify(r.marks.at(-1)));
} else {
  // The real clock is replaced: every animation frame is exactly 1/60 s, and every tick is drawn. That
  // matters: the 2D game expires particles and counts up the time bonus while drawing.
  let now = 1000;
  performance.now = () => now;
  const canvas = fakeBrowser(() => { now += 1000 / 60 + 1e-6; });
  const load = (f) => import(pathToFileURL(`${dir}/src/${f}.js`));
  const { G } = await load('state');
  const [{ ResourceFile }, { Packs }, { GameData }, { LoadPrefs }, { initScreen }, { initInput }, { StartGame }, { GameFrame }] =
    await Promise.all(['resources', 'packs', 'data', 'preferences', 'screen', 'input', 'gameinitexit', 'gameframe'].map(load));
  const resources = new ResourceFile(readResources(dir));
  LoadPrefs(resources);
  initScreen(canvas);
  G.data = new GameData(resources, new Packs(resources));
  G.hiRes = false;
  initInput(canvas);
  const level = Number(only);
  localStorage.setItem('rd-customize', JSON.stringify({ level }));
  await StartGame(false);
  const rec = recorder();
  while (G.frameCount < kTicks && G.playerLives) {
    act(G, level);
    G.startMS = now * 1000 - ((G.frameCount + 0.5) / 60) * 1e6; // keeps to one drawing per tick
    await GameFrame();
    rec.tick(G);
  }
  process.stdout.write(JSON.stringify({ level, marks: rec.marks }), () => process.exit(0));
}
