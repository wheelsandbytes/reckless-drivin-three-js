// The endless traffic cheat: destroyed cars are replaced, out of sight.

import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { fakeBrowser, readResources } from '../tools/lockstep.mjs';

const canvas = fakeBrowser();
globalThis.requestAnimationFrame = () => 0; // or the gamepad polling would never let this end
const { G, kObjectDriveUp, kObjectDriveDown, kObjectCopControl } = await import('../src/sim/state.js');
const { ResourceFile } = await import('../src/sim/resources.js');
const { Packs } = await import('../src/sim/packs.js');
const { GameData } = await import('../src/sim/data.js');
const { LoadPrefs } = await import('../src/sim/preferences.js');
const { initInput } = await import('../src/sim/input.js');
const { StartGame, Tick } = await import('../src/sim/game.js');
const { KillObject } = await import('../src/sim/objects.js');

const resources = new ResourceFile(readResources(fileURLToPath(new URL('..', import.meta.url))));
LoadPrefs(resources);
G.data = new GameData(resources, new Packs(resources));
initInput(canvas);

const drives = (o) => o !== G.playerObj && [kObjectDriveUp, kObjectDriveDown, kObjectCopControl].includes(o.control);
const traffic = () => {
  const list = [];
  for (let o = G.firstObj.next; o !== G.firstObj; o = o.next) if (drives(o)) list.push(o);
  return list;
};
const kinds = (list) => list.map((o) => o.type.id).sort().join();

// Destroys the n cars nearest the player, and returns the ones that joined.
function destroy(n) {
  const before = traffic();
  const far = (o) => Math.abs(o.pos.y - G.playerObj.pos.y);
  [...before].sort((a, b) => far(a) - far(b)).slice(0, n).forEach(KillObject);
  Tick();
  return traffic().filter((o) => !before.includes(o));
}

test('every car that’s destroyed is replaced by one of its kind, out of sight', () => {
  for (const level of [1, 2, 3, 5, 10]) {
    StartGame({ level, endless: true });
    assert.equal(G.customized, true);
    G.playerObj.pos.y = 18000;
    const all = kinds(traffic());
    const n = level === 3 ? 6 : 20; // there are few cars on level 3
    const joined = destroy(n);
    assert.equal(joined.length, n, `level ${level}`);
    assert.equal(kinds(traffic()), all, `level ${level}`);
    for (const o of joined) assert.ok(Math.abs(o.pos.y - G.playerObj.pos.y) > 3700, `level ${level}: ${Math.abs(o.pos.y - G.playerObj.pos.y)} away`);
    const up = joined.filter((o) => o.control === kObjectDriveUp).length;
    if (level === 10) assert.equal(up, n, 'no oncoming traffic there');
    else assert.ok(up > 0 && up < n, `level ${level}: ${up} of ${n} go the player’s way`);
    // They drive.
    const from = joined.map((o) => o.pos.y);
    for (let i = 0; i < 600; i++) Tick(); // boats are slow to get going
    const moved = joined.filter((o, i) => Math.abs(o.pos.y - from[i]) > 100).length;
    assert.ok(moved >= n - 1, `level ${level}: ${moved} of ${n} moved`); // one may be stuck behind something
  }
});

test('without the cheat nothing is replaced, and switching it on doesn’t bring earlier cars back', () => {
  StartGame({ level: 1 });
  assert.equal(G.customized, false);
  const n = traffic().length;
  assert.equal(destroy(10).length, 0);
  assert.equal(traffic().length, n - 10);
  G.endlessTraffic = true;
  Tick();
  assert.equal(traffic().length, n - 10);
  assert.equal(destroy(3).length, 3);
});
