# Reckless Drivin’ 3D

A 3D version of *Reckless Drivin’*, Jonas Echterhoff’s driving game for the Mac from 2000. It plays
the same as the original: the same ten levels, traffic, police and physics, now with a 3D view. It
runs in a web browser.

**[Play it online](https://wheelsandbytes.com/reckless-drivin-three-js/)**

![The player’s car on the road, seen from behind](docs/images/screenshot.jpg)

## Run it on your own computer

You need [Git](https://git-scm.com), [Node.js](https://nodejs.org) and Python 3. There’s nothing else
to install or build.

```sh
git clone https://github.com/wheelsandbytes/reckless-drivin-three-js.git
cd reckless-drivin-three-js
npm run serve
```

Then open <http://localhost:8081> and press **Drive**. (Without Node.js, use
`python3 -m http.server 8081` instead of `npm run serve`.)

It has been played in Safari, and is tested in Chrome.

## How it works

Reach the finish line before the time runs out: the time left becomes bonus points. If the time runs
out you can still finish, but your score goes down. You have three lives, and get another for every
5,000 points.

Crates on the road hold mines, missiles, points, an extra life or an add-on. You lose your weapons
and add-ons when you crash, unless you have the add-ons lock.

## Controls

| | Keyboard | Gamepad (Xbox / PlayStation) |
|---|---|---|
| Accelerate | ↑ | RT / R2 |
| Brake, then reverse | ↓ | LT / L2 |
| Steer | ← → | Left stick or D-pad |
| Kickdown (quick getaway) | Shift | A / Cross |
| Handbrake | Space | B / Circle |
| Drop a mine | Z | X / Square |
| Fire a missile | X | Y / Triangle |
| Pause | P or Esc | Start / Options |
| Change the camera | C | |

On the numeric keypad, 8, 5, 4 and 6 also drive. Enter or Space starts the game, and so does A on a
gamepad.

Gamepad support hasn’t been tried with a real gamepad in this version yet. If yours isn’t noticed,
press one of its buttons.

## Cameras

Press **C** or use the Settings panel:

- **Original**: straight down, like the 2D game.
- **Chase**: low behind the car. This is the one you start with.
- **Custom**: set the tilt and height with the sliders, or drag and scroll on the picture.

You can also choose whether the camera rises with speed, and whether it turns round when you reverse.

## Pausing and cheats

Pause to resume, start over, or change vehicle on the spot. The menu and the pause screen both have a
**Cheats** section with:

- the number of lives, mines and missiles
- add-ons that stay on: turbo engine, wheel spikes, police jammer (police leave you alone) and
  add-ons lock
- endless traffic: for every car that’s wrecked, a new one joins the road somewhere out of sight

You can pick a starting level and a vehicle there too. The river level is always driven in the
speedboat. **Reset all** puts everything back to normal.

## Best times

Your best time for each level is saved in your browser. It isn’t saved if you start at a later level,
choose another vehicle or use a cheat; the game tells you when that’s the case. Camera and sound
settings don’t matter. Total scores aren’t saved.

## Sound

The Settings panel has a slider for the police siren. It starts at half the original’s volume.

## Credits

*Reckless Drivin’* was made by Jonas Echterhoff, who later released its
[source code](https://github.com/jechter/RecklessDrivin). This version is based on the
[2D browser version](https://github.com/wheelsandbytes/reckless-drivin-js), which also used the
[Zig port](https://github.com/natecraddock/open-reckless-drivin). The 3D graphics use
[three.js](https://threejs.org).

The game is under the [MIT licence](LICENSE), and so is [three.js](vendor/three/LICENSE).

Want to change something? See [CONTRIBUTING.md](CONTRIBUTING.md).
