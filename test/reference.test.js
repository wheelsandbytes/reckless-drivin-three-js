// The simulation must play exactly like the 2D game's: same seed, same keys, same state on every
// tick. The reference comes from tools/record-reference.mjs. One process per level, in parallel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { runs } = JSON.parse(readFileSync(new URL('./reference.json', import.meta.url)));
const runner = fileURLToPath(new URL('../tools/run-level.mjs', import.meta.url));

const check = async (t, args) => Promise.all(runs.map((ref) => t.test(`level ${ref.level}`, async () => {
  const { stdout } = await promisify(execFile)(process.execPath, [runner, String(ref.level), ...args], { maxBuffer: 1e8 });
  const { marks } = JSON.parse(stdout);
  for (const [i, m] of ref.marks.entries()) assert.deepEqual(marks[i], m, `first difference by tick ${m.tick}`);
  assert.equal(marks.length, ref.marks.length);
})));

test('plays exactly like the 2D game', { concurrency: true }, (t) => check(t, []));

// Vehicles, damage, wrecks and loose pieces only look at the simulation.
test('showing the objects changes nothing', { concurrency: true }, (t) => check(t, ['--view']));
