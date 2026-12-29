# Contributing

This is a 3D view of an existing game. The game itself (physics, traffic, scoring) is copied from the
[2D JavaScript version](https://github.com/wheelsandbytes/reckless-drivin-js) and stays as it is; most
work here is on what you see. More detail:

- [docs/architecture.md](docs/architecture.md): how the code fits together, and where things are
- [docs/testing.md](docs/testing.md): the tests and tools
- [AGENTS.md](AGENTS.md): short instructions for AI coding agents

## Setup

You need Python 3 for the local server, and Node.js 20.6 or newer plus Google Chrome for the tests.

```sh
npm run serve    # http://localhost:8081
```

There’s no build step: edit a file and reload the page. three.js is included in `vendor/three`, so
playing and editing need no install. Only the browser tests do:

```sh
npm install      # Playwright, the only development dependency
npm test
```

Playwright uses the Chrome you already have, so you don’t need to download its browsers.

Add `?level=3` to the address to have a level selected on the menu.

## Tests

`npm test` runs three files, which also work on their own:

| Command | Checks | Needs |
|---|---|---|
| `node --test test/reference.test.js` | The game plays exactly like the 2D game, on all ten levels | Node.js |
| `node --test test/view.test.js` | Camera, terrain, models, saved settings, the vehicle list | Node.js |
| `node --test test/browser.test.js` | The real pages: all levels, driving, pausing, cheats, review pages | `npm install` and Chrome |

The browser tests start their own server, so yours can keep running. Run all three before you send a
change.

## Ground rules

- **Gameplay stays identical.** Don’t change how `src/sim` plays. If you find a gameplay bug, check
  whether the 2D game has it too; it belongs there first.
- **The view only looks.** Code in `src/view` and `src/models` reads the game’s state and never
  changes it, not even its random numbers.
- **Don’t re-record `test/reference.json` to make a test pass.** See
  [when that’s right](docs/testing.md#the-reference).
- **No build step and no new runtime dependencies.** Plain JavaScript modules that a static web server
  can serve.
- **Keep flashing slow.** Each colour of a police light flashes twice a second. Keep it under three:
  faster flashing can trigger seizures.
- **Judge it by eye as well.** Tests can’t tell whether a car looks right. Look at it on a review page
  and in the game, with both the Original and Chase cameras.

## Review pages

These pages show the game’s parts on their own. They’re linked from the menu.

| Page | Shows | Arrow keys |
|---|---|---|
| `/garage/` | Every vehicle, with switches for lights, turning wheels, spikes and wreck | ↑ ↓ vehicle, ← → colour |
| `/props/` | Scenery, buildings, signs, pickups and debris | ↑ ↓ item, ← → version |
| `/terrain/` | The land along each level, with buttons for interesting places | ↑ ↓ level, ← → along the road (Shift for bigger steps) |

Drag to turn and scroll to zoom. The garage and props pages show the original sprite next to the
model, and can draw the collision box around it. The address follows what you’re looking at, so you
can link to it: `/garage/#156` is the police car, and `/terrain/#2/9000` is level 2, 1,000 m along.

On each page you can mark an item **Looks right** or **Needs changes** and write notes about it. On the
terrain page, **Add this place to the notes** puts in the current distance. **Copy all notes** copies
everything as text, ready to paste into an issue. Notes are only kept in your own browser.

## Common changes

### Adjust a vehicle

The models are built in code: cars and vans in `src/models/cars.js`, trucks and army vehicles in
`src/models/trucks.js`, and bikes, helicopters and boats in `src/models/others.js`. Change the
function, then compare it with the sprite in the garage.

Models face -Z and stand on the ground, centred on the origin, with 1 unit to the metre. The building
blocks (boxes, cylinders, lofts, wheels) are in `src/models/kit.js`. Name the parts by material, such
as `paint`, `glass`, `brake` or `sirenA`: that’s how the lights find them.

### Add a vehicle model

Vehicles are object types in the game’s data, so a new model is a new look for an existing type.

1. Write a function that returns a `Kit`, in one of the files above.
2. Add an entry to `src/models/vehicles.js` with the type’s ID. It needs one variant for each of the
   type’s sprites, in the same order. The comment at the top explains the other fields.
3. If the player can drive it, add it to the vehicle list in `index.html`. That list is written by hand
   on purpose, so that its names, groups and order can be chosen.
4. Check it in the garage and run `node --test test/view.test.js`, which checks its
   length and number of variants. It can’t tell front from back.

### Add or adjust a prop

Props are in `src/models/scenery.js`. Depending on the kind of thing, use its `kits` table (modelled
from scratch), `signs` (the sprite on a post) or `buildings` (the sprite as ground, with raised
roofs). A type in none of them is shown as its flat sprite.

List it in `src/models/props.js` as well, so that it appears on the props page. If it’s wide and needs
level ground, add its type to `wideTypes` in `src/view/objects.js`.

### Change the terrain

`themes` in `src/view/terrain.js` sets the height of verges, medians, hills and water for each kind of
landscape. The land is only for show: the simulation is flat, so the road itself has to stay at height
0. Check every level that uses the theme on the terrain page.

## Style

Follow the code around you: small modules, two-space indents, and comments that explain why. Names
like `MoveObjects` and `kScale` in `src/sim` come from the original C source; keep them, so the two can
be compared.
