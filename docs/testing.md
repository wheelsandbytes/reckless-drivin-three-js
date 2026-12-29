# Testing

The commands, and what they need, are in [CONTRIBUTING.md](../CONTRIBUTING.md#tests). This page explains
what the tests do and how to use the tools behind them.

To run some of the tests in a file, use Node’s name filter:

```sh
node --test --test-name-pattern="camera" test/view.test.js
```

## The reference

`test/reference.test.js` checks that the simulation plays exactly like the 2D game’s. `test/reference.json`
holds what the 2D game did on each of the ten levels, and the commit it was recorded from.

For each level, both games get the same random seed and the same scripted input for 4,200 ticks (70
seconds of play). The script drives, brakes, reverses, slides, uses weapons and add-ons, and jumps to
the finish line to complete a level. There are two scripts, for odd and even levels.

On every tick, the position, direction, height, frame, damage and type of every object are added to a
hash, along with the score, lives, time, level, add-ons and skid marks. The hash is saved every 100
ticks. As it builds up, one tiny difference changes every hash after it.

`test/traffic.test.js` covers the endless traffic cheat, which the 2D game doesn’t have.

Not covered: sound, gamepads, pausing, the choice of vehicle and other cheats.

### When it fails

The message names the first 100-tick mark that differs, so the cause is in the 100 ticks before it. The
usual causes are:

- a changed calculation in `src/sim`, even just a different order of additions
- one random number more or fewer than before, or in a different order

Undo the change that caused it.

A second test, “showing the objects changes nothing”, plays the same levels with `ObjectsView` running,
which covers vehicles, wrecks and loose pieces. If only that one fails, view code has changed the game’s
state. The camera, road, effects and HUD don’t run in it, so watch for that in review.

To see one level’s results as JSON:

```sh
node tools/run-level.mjs 3          # add --view to run the objects’ view too
```

### Recording it again

This needs a checkout of the [2D game](https://github.com/wheelsandbytes/reckless-drivin-js), without
local changes, as the commit is stored with the results. The 2D game is only read.

```sh
node tools/record-reference.mjs ../reckless-drivin-js
```

It overwrites `test/reference.json`. That’s only right when:

- the 2D game’s gameplay changed on purpose, and the same change was made here, or
- the script or the hash in `tools/lockstep.mjs` changed, for example to cover more. Nothing in `src/sim`
  should change at the same time.

It’s never the way to fix a failing test. In the commit message, say why it was recorded again.

## View tests

`test/view.test.js` runs in Node.js, without a browser. It covers:

- **Camera**: smooth movement at any frame rate, reversing, spinning, staying above the land.
- **Terrain**: level roads, raised medians, water under bridges, level ground for houses.
- **Models**: every vehicle builds, has one variant for each sprite, and is 0.85 to 1.2 times
  its sprite’s length (helicopters are exempt). A model that faces backwards isn’t noticed. Every kind of
  traffic in the levels has a model.
- **Wrecks**: every vehicle has them, on the ground, about the right size, with every wheel accounted for.
- **Loose pieces**: they end up lying flat on any land, sink in water, are limited in number, and cars
  knock them aside.
- **Vehicle list**: every vehicle in `index.html` exists, has an engine and has a model.
- **Details**: spikes, wheels, and how fast sirens flash.
- **Saved settings**: damaged values fall back to the defaults.

Node.js has no import maps, so the test registers a small loader that points `three` at
`vendor/three/three.module.js`.

## Browser tests

`test/browser.test.js` opens the real pages in the installed Google Chrome, without a window. It starts
its own server on a free port. It covers:

- drawing all ten levels within a limit on draw calls, which is set in the test
- driving, reversing, the three cameras and the siren slider
- pausing and resuming with P and Esc, starting over, and game over
- the vehicle list and cheats while paused, and whether they’re kept
- falling off a bridge, and driving a boat on one
- a pile-up of twelve wrecks within the same limit
- the three review pages, and their notes; taking wheels off and wrecking a car in the garage

They also fail if the page logs an error. They read the game’s state through `window.RD3D`, and
the review pages’ through `window.showroom` and `window.terrainPage`.

No test compares pictures, and none uses a gamepad. Check by eye anything that changes how the game
looks.

## Tools

| File | Purpose |
|---|---|
| `tools/lockstep.mjs` | Shared by both games’ runs: a stand-in for the browser, the scripted input and the hash |
| `tools/run-level.mjs` | Runs one level of this game and prints its results. Used by the reference test. |
| `tools/record-reference.mjs` | Records `test/reference.json` from the 2D game |
| `tools/sprite-size.mjs` | Measures the visible part of a sprite, to compare models with |
