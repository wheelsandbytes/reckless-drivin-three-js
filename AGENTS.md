# Instructions for AI agents

A three.js view of an existing 2D game. `src/sim` is the game, copied from
[reckless-drivin-js](https://github.com/wheelsandbytes/reckless-drivin-js). `src/view` and `src/models`
draw it. Plain JavaScript modules, no build step.

## Commands

```sh
npm run serve                        # http://localhost:8081 (python3); may already be running
npm install                          # only for the browser tests (Playwright)
npm test                             # everything
node --test test/reference.test.js   # gameplay parity; no install or browser needed
node --test test/traffic.test.js     # endless traffic cheat; no install or browser needed
node --test test/view.test.js        # camera, terrain, models, settings; no install or browser needed
node --test test/browser.test.js     # real pages; needs Playwright and Google Chrome
```

There is no linter or type checker.

## Where things are

| To change | Look in |
|---|---|
| Frame loop, modes, start-up | `src/main.js` |
| Camera | `src/view/camera.js` |
| Land heights, water | `src/view/terrain.js` |
| Road, bridge, lane and skid marks | `src/view/road.js` |
| How objects are placed and animated | `src/view/objects.js`, `src/view/falls.js` |
| Wrecks, loose wheels and parts | `src/models/wreck.js`, `src/models/wheels.js`, `src/models/loose.js`, `src/view/debris.js` |
| Vehicle models | `src/models/vehicles.js` (list), then `cars.js`, `trucks.js`, `others.js` beside it |
| Props | `src/models/scenery.js` (models), `src/models/props.js` (names) |
| HUD, settings, cheats | `index.html`, `style.css`, `src/view/hud.js`, `src/view/settings.js`, `src/view/cheats.js` |
| Review pages | `src/review/` |
| Game rules | `src/sim`: normally don’t |

## Never break these

1. **Gameplay is identical to the 2D game.** `test/reference.test.js` must pass. Do not regenerate
   `test/reference.json` to make it pass; [docs/testing.md](docs/testing.md#recording-it-again) says when
   that’s allowed.
2. **The view never writes simulation state.** Don’t assign to `G`, or to an object from its list, in
   `src/view` or `src/models`. Keep view data in the view’s own records. A test catches this for `ObjectsView` only.
3. **The view never imports `src/sim/random.js`.** One extra draw changes the traffic. Use `Math.random`.
4. **`src/sim` never imports from `src/view` or `src/models`.**
5. **Sirens flash twice a second per colour.** Never reach three: faster flashing can trigger seizures.
   This holds for any new flashing effect.
6. **No build step, bundler or runtime dependency.** Don’t edit `vendor/three`.
7. **Best times are only saved for uncustomized games** (`G.customized`). A new cheat must set it.

## Pitfalls

- Units: 9 simulation units = 1 metre. `X = x / 9`, `Z = -y / 9`, `rotation.y = -dir`. Use
  `src/view/units.js`. Models face -Z.
- An object type’s `width` and `length` are half sizes, already in metres.
- Looks like dead code, but isn’t: `src/sim/sprites.js` dents sprites nobody sees, because that uses up
  random numbers. Don’t remove it or reorder random draws.
- `src/sim/trig.js` uses 3.1415 for pi and a lookup table, like the original. Don’t “fix” it.
- `src/sim` runs in Node.js for the tests. A browser API used there needs a stand-in in
  `tools/lockstep.mjs`.
- `src/sim/hits.js` is a log for the view. The simulation must never read it, or draw random numbers for it.
- Building a wreck takes about as long as a frame. Use ones that are ready while driving (`chooseWreck`).
- In a model, wrap people in `k.person(...)` (wrecks are empty), and put glass over an opening in the
  `window` part.
- The simulation is flat. Heights exist only in the view, and the road must stay at height 0.
- An object’s type can change while it exists (cars become wrecks). Views are kept per object; see
  `update` in `src/view/objects.js`.
- The vehicle list in `index.html` is hardcoded on purpose. Don’t generate it.
- `three` resolves through an import map in each HTML page. A new page needs one too.
- A level change disposes of the road view. Dispose of any geometry, material or texture you add there.
- Ticks and frames are different things: anything animated in the view must use `dt`, and must stop when
  `dt` is 0 (paused).

## Check your change

1. Run the test file that covers it, then `npm test`.
2. For anything visible, look at it. Use `/garage/#<type ID>`, `/props/#<type ID>` or
   `/terrain/#<level>/<y>`, then the game at `/?level=<n>`. Check the Original and Chase cameras.
3. For terrain or road changes, look at one level of each kind: 1 (hills), 2 (bridge), 5 (river) and 10
   (beach).
4. In the browser, `window.RD3D` has `G`, `scene`, `renderer`, `chase`, `mode` and `objects`. Headless
   Chrome with Playwright works; see `open` and `play` in `test/browser.test.js`.
5. Say what you couldn’t check. No test compares pictures or uses a gamepad, and gamepad support hasn’t
   been tried with a real one here.

## Conventions

- Match the surrounding style: two spaces, single quotes, semicolons, `k` prefix for constants.
- Keep original C names in `src/sim`.
- Comments explain why, in plain words. Text in the game is short and plain, with curly apostrophes.
- When behaviour, controls or commands change, update the document that covers them. Keep `README.md`
  short and for players only.

## More

- [docs/architecture.md](docs/architecture.md): design, full file map, differences from the 2D code
- [docs/testing.md](docs/testing.md): what the tests cover, the reference, tools
- [CONTRIBUTING.md](CONTRIBUTING.md): steps for adding vehicles, props and terrain
