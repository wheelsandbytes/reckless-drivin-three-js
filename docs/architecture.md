# Architecture

The code has two halves. The **simulation** (`src/sim`) is the game: a flat, 2D world that advances 60
times a second. The **view** (`src/view` and `src/models`) draws that world in 3D with three.js.

```
keyboard, gamepad ──> src/sim ──> G (game state) ──> src/view + src/models ──> screen
                         └──────> Web Audio (src/sim/sound.js)
```

`src/main.js` connects them. The simulation imports nothing from the view, and the view never changes
the simulation’s state. So the simulation can run on its own, and be [tested](testing.md) against the 2D
game.

A few things cross the line on purpose, and none of them affects a normal game:

- `main.js` starts games and applies cheats, through `StartGame`, `SetPlayerCar` and `ForceAddOns` in
  `src/sim/game.js`, and by setting the lives, mines and missiles.
- The HUD empties the queue of text messages (`takeTextFX`), which the simulation only adds to.
- Settings change the siren’s volume, and bridge levels delay the splash sound until the car lands.

## Units and axes

| | Simulation | three.js |
|---|---|---|
| Length | 9 units = 1 metre | 1 unit = 1 metre |
| Right | +x | +X |
| Along the road | +y | -Z |
| Up | none (`jumpHeight` only) | +Y |
| Heading | `dir`, 0 along the road, clockwise from above | `rotation.y = -dir` |

So `X = x / 9` and `Z = -y / 9`; use the functions in `src/view/units.js`. Speeds are in metres a
second. An object type’s `width` and `length` are half sizes, in metres.

`jumpHeight` only made sprites bigger in the original. Here one unit of it is 0.45 m (`kJump`).

## The frame loop

`frame()` in `src/main.js` runs on every display frame:

1. It adds the time since the last frame to an accumulator, at most 0.25 s, so that the game doesn’t
   fast-forward after a hitch.
2. For each 1/60 s in it, `tick()` stores where every object is (`ObjectsView.remember`) and calls the
   simulation’s `Tick()`.
3. `draw(alpha, dt)` draws everything between the last two ticks’ positions, `alpha` of the way. This
   keeps movement smooth at any frame rate.

`Tick()` in `src/sim/game.js` does this:

1. `MoveObjects()` reads the input, then runs control, physics, movement and animation. The player’s
   physics runs on every tick and everyone else’s on every fourth, but everything moves on every tick.
2. `PlayerHandling()` looks after weapons, time, score, extra lives, the finish line and coming back
   after a crash.
3. `CompleteLevel()` counts up the time bonus after the finish, then loads the next level.
4. Old particle bursts end, and the game may be over.

`G.levelLoads` goes up whenever a level loads, which tells `main.js` to rebuild the scene.

### Modes

`main.js` is always in one of five modes: `loading`, `menu`, `play`, `pause` or `over`. Ticks only run
in `play`. The menu’s background is the chosen level, loaded but standing still. The game also pauses
when its tab is hidden, or when the gamepad in use disconnects.

`window.RD3D` gives access to the state, scene, camera and mode in the browser’s console. The tests use
it too.

## The view

### Camera

`src/view/camera.js` has three settings:

| | Tilt | Height | Turns with the road |
|---|---|---|---|
| Original | 90° | 60 m | no |
| Chase (default) | 18° | 6 m | yes |
| Custom | 12–90°, at first 32° | 4–90 m, at first 9 m | can be switched off |

When it turns, the camera follows the direction of travel and not the car’s own rotation, so spinning
and sliding don’t swing the picture around. While reversing it swings to the front of the car, to show
where it’s going. It rises by up to 55% with speed. Both can be switched off. All its movements are
springs that don’t overshoot (`smooth`), and it stays above the land.

### Terrain

The simulation has no heights. `src/view/terrain.js` makes them up, and nothing in the game depends on
them. It cuts the level into cross-sections: rows of points from far left to far right, with the road
always at height 0. The meshes and `heightAt(x, y)` both use those points, so objects stand exactly on
what’s drawn.

Each kind of landscape has a theme, chosen by the level’s road info ID:

| Theme | Levels | |
|---|---|---|
| Countryside | 1, 4 | Hills, raised medians |
| Bridge | 2, 6 | A deck 9 m above the water, with walls and piers |
| Desert | 3 | Hills, raised medians |
| River | 5 | The “road” is water, between banks |
| Snow | 7 | Hills, raised medians |
| Mountains | 8 | The highest hills, up to 34 m |
| Jungle | 9 | Hills, raised medians |
| Beach | 10 | Sand sloping into the water |

Places under wide things such as houses are kept level (`flatSpots`).

### Road

`src/view/road.js` turns the cross-sections into meshes, using the original ground, road and edge
textures. It also makes bridges, lane marks and skid marks. The road data has one row for every 2
units, with four x positions: left edge, two median edges, right edge. Rows can switch between one road
and two without a transition, so the terrain is built in runs that are all split or all unsplit.

What’s painted on the road lies at the road’s own height. The road is pushed back in depth with
`polygonOffset`, and `kOrder` sets the drawing order, so that the layers don’t flicker.

### Objects

`src/view/objects.js` keeps one view for each simulation object within 400 m of the player:

- **Vehicles** use a model from `src/models/vehicles.js`. The view adds the slope of the land, body
  roll, brake lights, sirens, spikes and wheel movement.
- **Scenery** uses `src/models/scenery.js`: signs, buildings, trees, pickups.
- **Fire and smoke** are the original sprites, facing the camera.
- **Everything else** is its original sprite, flat on the ground.

When something is destroyed, the simulation changes its type. The view then keeps a vehicle’s model and
turns it black, or passes it to `src/view/falls.js` if it went into the water. Dents aren’t drawn.

### Models

A model is described with a `Kit` (`src/models/kit.js`), which sorts coloured faces into parts by
material. A `ModelTemplate` holds the finished geometry, and each `instance()` shares it. All vehicles
are built when the game loads, so that the first appearance of one doesn’t cause a hitch.

The two halves of a police light take turns, each lit twice a second. This is deliberately slow,
because flashing more than three times a second can trigger seizures. Their glare (`src/models/glare.js`)
is drawn with sprites, as real light sources would slow down every material.

### Effects

`src/view/effects.js` draws the simulation’s particle bursts as dust and sparks, and adds splashes. The
view uses `Math.random` for its own randomness, never `src/sim/random.js`.

### HUD, settings and cheats

These are HTML in `index.html`, styled by `style.css`. `src/view/hud.js` updates the instruments and
messages, `src/view/settings.js` handles the camera and sound panel, and `src/view/cheats.js` handles
the level, vehicle and cheats. The vehicle list is written by hand in `index.html`.

A game counts as customized (`G.customized`) if it didn’t start with the default level, vehicle, lives,
weapons and add-ons, or if one of them other than the level was changed while paused. Best times aren’t
saved for it.

### Saved in the browser

| `localStorage` key | Contents |
|---|---|
| `recklessDrivin3D.prefs` | The original’s preferences, including best times |
| `rd3d-camera`, `rd3d-sound`, `rd3d-cheats` | Settings, vehicle, level and cheats |
| `rd3d-garage-review`, `rd3d-props-review`, `rd3d-terrain-review` | Notes from the review pages |

## Sound

`src/sim/sound.js` plays the original samples with Web Audio. Effects share a few channels, by priority.
The engine and tyres are loops whose pitch and volume follow the car. Browsers only allow sound after a
key press or click.

## What differs from the 2D game’s code

`src/sim` was copied from the 2D game at the commit recorded in `test/reference.json`. Most files are
unchanged. These aren’t:

| File | Difference |
|---|---|
| `src/sim/game.js` | Replaces `gameframe.js` and `gameinitexit.js`, without drawing or waiting. It includes the end-of-level count, which the 2D game did while drawing. Adds changing the vehicle and add-ons during a game. |
| `src/sim/input.js` | Esc and the gamepad’s Back button pause instead of ending the game. A key that resumes the game doesn’t pause it again while held. |
| `src/sim/particlefx.js` | Drawing removed. Bursts now end in the tick rather than when drawn. |
| `src/sim/sprites.js` | Drawing removed. Dents are still calculated, because they use up random numbers that later events depend on. |
| `src/sim/textfx.js` | Drawing removed. Messages go into a queue for the HUD. |
| `src/sim/sound.js` | Picks between variants of a sound with `Math.random`, so that sound can’t affect the game’s random numbers. Can delay the splash. |
| `src/sim/preferences.js` | Has its own `localStorage` key. |

The 2D game’s software renderer, menus and dialogs weren’t copied. That’s why this version has no
high-score table and no screen for changing keys.

## Source files

| Path | Contents |
|---|---|
| `index.html`, `style.css` | The game’s page, HUD, menus and panels |
| `src/main.js` | Start-up, frame loop, modes |
| `src/sim/game.js` | Starting a game, one tick, dying, finishing a level |
| `src/sim/state.js` | `G`, the whole game state, and constants |
| `src/sim/objects.js` | Object list, spawning, movement, animation, weapons |
| `src/sim/objectPhysics.js`, `src/sim/objectCollision.js`, `src/sim/objectControl.js` | Driving physics; collisions, damage and pickups; traffic and police AI |
| `src/sim/input.js`, `src/sim/gamepad.js` | Keyboard and gamepad |
| `src/sim/sound.js` | Sound |
| `src/sim/particlefx.js`, `src/sim/textfx.js`, `src/sim/sprites.js` | Particle bursts, messages, sprite damage |
| `src/sim/resources.js`, `src/sim/packs.js`, `src/sim/lzrw.js`, `src/sim/data.js` | Reading, decrypting, unpacking and parsing `data/resources.dat` |
| `src/sim/preferences.js` | Preferences and best times |
| `src/sim/random.js`, `src/sim/trig.js`, `src/sim/vec2d.js` | Random numbers and maths, matching the original’s |
| `src/view/stage.js`, `src/view/units.js`, `src/view/assets.js` | Renderer and lights; unit conversion; loading data and making textures |
| `src/view/camera.js`, `src/view/terrain.js`, `src/view/road.js` | Camera, land, road |
| `src/view/objects.js`, `src/view/falls.js`, `src/view/effects.js` | Objects, falling into water, particles |
| `src/view/hud.js`, `src/view/settings.js`, `src/view/cheats.js` | HUD, settings panel, cheats |
| `src/models/vehicles.js` | List of vehicles, by object type |
| `src/models/cars.js`, `src/models/trucks.js`, `src/models/others.js` | Vehicle models |
| `src/models/scenery.js`, `src/models/props.js` | Scenery models; names for the props page |
| `src/models/kit.js`, `src/models/glare.js` | Modelling tools and materials; police light glare |
| `src/review/`, `garage/`, `props/`, `terrain/` | The review pages |
| `vendor/three/` | three.js 0.188.0, found through the import map in each page |
| `test/`, `tools/` | See [testing.md](testing.md) |
