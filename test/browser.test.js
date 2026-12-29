// Runs the real pages in Chrome: every level draws, the camera controls work, and the garage opens.

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
let server;
let browser;
let base;

before(async () => {
  server = http.createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    try {
      const body = await readFile(path.join(root, path.normalize(p)));
      res.writeHead(200, { 'Content-Type': types[path.extname(p)] ?? 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch({ channel: 'chrome' });
});

after(async () => {
  await browser?.close();
  server?.close();
});

async function open(url, viewport = { width: 800, height: 500 }) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + url);
  return { page, errors, close: () => context.close() };
}

const play = async (page) => {
  await page.waitForFunction(() => window.RD3D?.mode === 'menu');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => RD3D.mode === 'play' && RD3D.G.frameCount > 5);
};

test('every level draws within its budget', async () => {
  const { page, errors, close } = await open('');
  await page.waitForFunction(() => window.RD3D?.mode === 'menu');
  for (let level = 1; level <= 10; level++) {
    await page.selectOption('#level-select', String(level));
    await page.waitForFunction((l) => RD3D.G.levelID === l - 1, level);
    const r = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done({ ...RD3D.renderer.info.render })))));
    assert.ok(r.triangles > 1000, `level ${level}: ${r.triangles} triangles`);
    assert.ok(r.calls < 250, `level ${level}: ${r.calls} draw calls`);
  }
  assert.deepEqual(errors, []);
  await close();
});

test('driving, reversing, pausing and the camera', async () => {
  const { page, errors, close } = await open('?level=1');
  await play(page);
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(() => RD3D.G.playerObj.velo.y > 5);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.down('ArrowDown');
  await page.waitForFunction(() => RD3D.chase.reverse.on && RD3D.chase.swing.value > 3, null, { timeout: 15000 });
  assert.equal(await page.isVisible('#reversing'), true);
  await page.keyboard.up('ArrowDown');
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(() => RD3D.chase.swing.value < 0.2);
  await page.keyboard.up('ArrowUp');

  assert.equal(await page.isVisible('#cam-custom'), false, 'sliders only show for the custom camera');
  await page.keyboard.press('KeyC');
  assert.equal(await page.evaluate(() => RD3D.chase.settings.mode), 'custom');
  await page.locator('#cam-tilt').fill('50');
  await page.evaluate(() => document.activeElement.blur());
  await page.waitForFunction(() => Math.abs(RD3D.chase.camera.rotation.x + (50 * Math.PI) / 180) < 0.01);
  await page.check('[value=original]');
  await page.waitForFunction(() => Math.abs(RD3D.chase.camera.rotation.x + Math.PI / 2) < 0.01);
  await page.locator('#siren').fill('20');
  assert.equal(await page.evaluate(() => RD3D.G.sirenVolume), 0.2);
  await page.evaluate(() => document.activeElement.blur());

  await page.keyboard.press('KeyP');
  await page.waitForFunction(() => RD3D.mode === 'pause');
  const f = await page.evaluate(() => RD3D.G.frameCount);
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => RD3D.G.frameCount), f);
  await page.keyboard.press('KeyP');
  await page.waitForFunction((n) => RD3D.G.frameCount > n, f);

  await page.reload();
  await page.waitForFunction(() => window.RD3D?.mode === 'menu');
  assert.deepEqual(await page.evaluate(() => [RD3D.chase.settings.mode, RD3D.chase.settings.tilt, RD3D.G.sirenVolume]), ['original', 50, 0.2], 'settings are kept');
  assert.deepEqual(errors, []);
  await close();
});

test('Esc pauses and resumes; starting over begins a new game', async () => {
  const { page, errors, close } = await open('');
  await play(page);
  const mode = (m) => page.waitForFunction((x) => RD3D.mode === x, m);
  // Every mix of the two keys, held down for a while.
  for (const [a, b] of [['Escape', 'Escape'], ['KeyP', 'Escape'], ['Escape', 'KeyP']]) {
    await page.keyboard.press(a);
    await mode('pause');
    assert.deepEqual(await page.locator('#buttons button:visible').allTextContents(), ['Resume', 'Start over']);
    const f = await page.evaluate(() => RD3D.G.frameCount);
    await page.keyboard.down(b);
    await page.waitForFunction((n) => RD3D.G.frameCount > n + 10, f);
    await page.keyboard.up(b);
    assert.equal(await page.evaluate(() => RD3D.mode), 'play');
  }
  await page.keyboard.press('Escape');
  await mode('pause');
  await page.evaluate(() => void (window.old = RD3D.G.playerObj));
  await page.focus('#go');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await mode('play');
  assert.ok(await page.evaluate(() => RD3D.G.playerObj !== old && RD3D.G.frameCount < 60));

  await page.evaluate(() => void Object.assign(RD3D.G, { playerLives: 0, playerDeathDelay: 0.01 }));
  await mode('over');
  assert.deepEqual(await page.locator('#buttons button:visible').allTextContents(), ['Start over']);
  await page.click('#go');
  await mode('play');
  assert.deepEqual(errors, []);
  await close();
});

test('the vehicle list and cheats work while paused, and are kept', async () => {
  const { page, errors, close } = await open('');
  await play(page);
  const state = () => page.evaluate(() => {
    const { G } = RD3D;
    return { car: G.playerObj.type.id, lives: G.playerLives, mines: G.numMines, missiles: G.numMissiles, addOns: G.playerAddOns, level: G.levelID + 1 };
  });
  await page.evaluate(() => (RD3D.G.numMines = 2));
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => RD3D.mode === 'pause');
  assert.equal(await page.isVisible('#no-records'), false);
  assert.equal(await page.inputValue('#cheat-mines'), '2', 'shows what the player has');
  await page.selectOption('#level-select', '3');
  assert.equal((await state()).level, 1, 'the level is for starting over');
  assert.equal(await page.isVisible('#no-records'), false);
  await page.selectOption('#vehicle-select', { label: 'School bus' });
  await page.fill('#cheat-lives', '9');
  await page.fill('#cheat-lives', '900');
  await page.fill('#cheat-missiles', '12');
  assert.equal(await page.inputValue('#cheat-lives'), '9', 'too many: back to the last good number');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => RD3D.mode), 'pause', 'typing doesn’t resume');
  await page.check('[name=addon][value="32"]');
  await page.check('[name=addon][value="64"]');
  await page.uncheck('[name=addon][value="64"]');
  assert.deepEqual(await state(), { car: 145, lives: 9, mines: 2, missiles: 12, addOns: 32, level: 1 });
  assert.equal(await page.isVisible('#no-records'), true);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => RD3D.mode === 'play');
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(() => RD3D.G.playerObj.velo.y > 5);
  await page.keyboard.up('ArrowUp');

  await page.reload();
  await play(page);
  assert.deepEqual(await state(), { car: 145, lives: 9, mines: 0, missiles: 12, addOns: 32, level: 3 });
  await page.keyboard.press('Escape');
  await page.click('#cheats-reset');
  await page.click('#restart');
  await page.waitForFunction(() => RD3D.mode === 'play' && RD3D.G.levelID === 0);
  assert.deepEqual(await state(), { car: 128, lives: 3, mines: 0, missiles: 0, addOns: 0, level: 1 });
  assert.equal(await page.evaluate(() => RD3D.G.customized), false);
  assert.deepEqual(errors, []);
  await close();
});

test('driving off a bridge: the car falls into the water and a new one appears', async () => {
  const { page, errors, close } = await open('?level=2');
  await play(page);
  await page.evaluate(() => {
    const { G } = RD3D;
    const y = 5000;
    const road = G.data.level(1).roadData;
    Object.assign(G.playerObj, { pos: { x: road[(y / 2) * 4 + 3] - 20, y }, dir: 0.6, velo: { x: 15, y: 20 } });
    window.lost = G.playerObj;
  });
  await page.waitForFunction(() => RD3D.objects.falls.list.some((f) => f.obj === lost && f.wet));
  await page.waitForFunction(() => RD3D.G.playerObj !== lost && !RD3D.objects.playerFall);
  assert.equal(await page.evaluate(() => RD3D.G.playerLives), 2);
  assert.deepEqual(errors, []);
  await close();
});

for (const [url, storage] of [['garage/', 'rd3d-garage-review'], ['props/', 'rd3d-props-review']]) test(`${url} shows everything and keeps reviews`, async () => {
  const { page, errors, close } = await open(url, { width: 1100, height: 700 });
  await page.waitForFunction(() => window.showroom?.frames > 1);
  const names = await page.evaluate(() => showroom.list.map((v) => v.name));
  assert.ok(names.length > 40);
  for (const name of names) {
    assert.equal(await page.textContent('#name'), name);
    await page.keyboard.press('ArrowDown');
  }
  await page.click('[data-verdict=change]');
  await page.fill('#note', 'Rounder roof');
  await page.reload();
  await page.waitForFunction(() => window.showroom?.frames > 1);
  assert.equal(await page.inputValue('#note'), 'Rounder roof');
  assert.ok(await page.evaluate((k) => localStorage.getItem(k).includes('Rounder roof'), storage));
  assert.deepEqual(errors, []);
  await close();
});

test('the terrain page shows every level and notes places', async () => {
  const { page, errors, close } = await open('terrain/', { width: 1100, height: 700 });
  await page.waitForFunction(() => window.terrainPage?.frames > 1);
  for (let level = 1; level <= 10; level++) {
    assert.equal(await page.textContent('#name'), `Level ${level}`);
    const n = await page.evaluate(() => terrainPage.frames);
    await page.waitForFunction((k) => terrainPage.frames > k + 1, n);
    assert.ok(await page.locator('#spots button').count() >= 2);
    await page.keyboard.press('ArrowDown');
  }
  await page.evaluate(() => terrainPage.go(9000));
  await page.click('#mark');
  assert.match(await page.inputValue('#note'), /\[at 1000 m\]/);
  assert.deepEqual(errors, []);
  await close();
});

test('a boat drives on the bridge, and a level without a best time shows a dash', async () => {
  const { page, errors, close } = await open('?level=2');
  await page.waitForFunction(() => window.RD3D?.mode === 'menu');
  await page.selectOption('#vehicle-select', { label: 'Trawler' });
  await play(page);
  const height = await page.evaluate(() => RD3D.objects.views.get(RD3D.G.playerObj).root.position.y);
  assert.ok(height > -0.5, `the boat is at ${height} m`);
  await page.evaluate(() => void (RD3D.G.playerObj.pos.y = RD3D.G.levelData.levelEnd + 10));
  await page.waitForFunction(() => RD3D.G.tally && document.querySelector('#tally-time').textContent);
  assert.equal(await page.textContent('#tally-best'), '–');
  assert.deepEqual(errors, []);
  await close();
});
