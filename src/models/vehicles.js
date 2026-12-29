// Every vehicle in the game: which object type it is, what it's called, and how to build it.
// A type with several sprites (colours) has one variant per sprite, in the same order.
// scale fits a model to its sprite's size; topples: falls over when it's wrecked.

import { ModelTemplate } from './kit.js';
import {
  sedan, playerCar, coupe, hatchback, beetle, roadster, finned, pickup, wagon, policeCar, ambulance,
} from './cars.js';
import {
  semi, bobtail, boxTruck, schoolBus, tankerTruck, tankTrailer, armyTruck, armyPickup, gunJeep, battleTank, bulldozer, dumpTruck,
} from './trucks.js';
import {
  motorbike, chopper, quadBike, helicopter, speedboat, policeBoat, woodenBoat, motorYacht, trawler, barge,
} from './others.js';

const v = (label, build) => ({ label, build });
const sirens = { frames: 'siren' }; // its other sprites are flashing lights, not colours

export const vehicles = [
  { id: 128, name: 'Player’s car', group: 'Player', variants: [v('White', () => playerCar())] },
  { id: 201, scale: 0.67, name: 'Player’s speedboat', group: 'Player', variants: [v('Purple', () => speedboat())] },

  { id: 131, name: 'Sedan', group: 'Cars', variants: [v('Blue', () => sedan(0x3f82c4)), v('Grey', () => sedan(0x85878b)), v('White', () => sedan(0xf0f1f3))] },
  { id: 139, name: 'Compact', group: 'Cars', variants: [v('Green', () => sedan(0x7fc04a, { W: 1.42, L: 2.5, compact: true })), v('Orange', () => sedan(0xff7a10, { W: 1.42, L: 2.5, compact: true }))] },
  { id: 135, name: 'Hatchback', group: 'Cars', variants: [v('Blue', () => hatchback(0x3a34d0)), v('Red', () => hatchback(0xea1a1a))] },
  { id: 132, name: 'Beetle', group: 'Cars', variants: [v('Green', () => beetle(0x1fcf2e)), v('Red', () => beetle(0xc81430)), v('Yellow', () => beetle(0xf4e81a))] },
  { id: 138, name: 'Sports coupe', group: 'Cars', variants: [v('Black', () => coupe(0x1a1b20))] },
  { id: 133, name: 'Roadster', group: 'Cars', variants: [v('Cyan', () => roadster(0x14cfe0)), v('Yellow', () => roadster(0xf2e21a))] },
  { id: 130, name: 'Fifties convertible', group: 'Cars', variants: [v('Pink', () => finned(0xff7af0))] },
  { id: 134, name: 'Station wagon', group: 'Cars', variants: [v('Grey and wood', () => wagon(0x96989c, { lower: 0x8a6238, wood: true, W: 1.48, L: 2.85, y1: 1.88, sunroof: [0.4, 0.6], style: 'steel' }))] },
  { id: 136, name: 'Minivan', group: 'Cars', variants: [v('White and green', () => wagon(0xf4f5f6, { lower: 0x4f8a52, W: 1.6, L: 2.85, y1: 2.2, snub: true, sunroof: [-0.35, 0.5], side: [[0.03, 0.26], [0.3, 0.62], [0.66, 0.96]] }))] },
  { id: 137, name: 'Off-roader', group: 'Cars', variants: [v('Red', () => wagon(0xe81818, { W: 1.62, L: 2.7, y1: 2.0, lift: 0.22, spare: true, rails: true, sunroof: [0.1, 0.5] })), v('Yellow', () => wagon(0xffc814, { W: 1.62, L: 2.7, y1: 2.0, lift: 0.22, spare: true, rails: true, sunroof: [0.1, 0.5] }))] },
  { id: 129, name: 'Pickup', group: 'Cars', variants: [v('Orange', () => pickup(0xc85a0c)), v('Red', () => pickup(0xc01414))] },

  { id: 140, topples: true, scale: 1.18, name: 'Motorbike', group: 'Bikes', variants: [v('Blue rider', () => motorbike({ c: 0x26282e, jacket: 0x2338c8, helmet: 0x2a44e0 })), v('Red rider', () => motorbike({ c: 0x26282e, jacket: 0xc01c34, helmet: 0xd8203c }))] },
  { id: 148, topples: true, scale: 1.18, name: 'Trail bike', group: 'Bikes', variants: [v('Green rider', () => motorbike({ c: 0xb06aa4, jacket: 0x1f5a3a, helmet: 0x24704a, trail: true }))] },
  { id: 141, topples: true, scale: 1.08, name: 'Chopper', group: 'Bikes', variants: [v('Brown', () => chopper())] },
  { id: 147, name: 'Quad bike', group: 'Bikes', variants: [v('Blue', () => quadBike(0x2440d8, 0x2338c8)), v('Green', () => quadBike(0x1a9a3c, 0x1f7a3a)), v('Red', () => quadBike(0xd81c1c, 0xc01c24))] },

  { id: 142, name: 'Semi-trailer', group: 'Trucks', variants: [v('Blue', () => semi())] },
  { id: 143, name: 'Semi tractor', group: 'Trucks', variants: [v('Purple', () => bobtail(0xb030b4)), v('Red', () => bobtail(0xe01c30))] },
  { id: 144, name: 'Box truck', group: 'Trucks', variants: [v('White', () => boxTruck())] },
  { id: 248, name: 'Tanker', group: 'Trucks', variants: [v('Green cab', () => tankerTruck())] },
  { id: 145, name: 'School bus', group: 'Trucks', variants: [v('Yellow', () => schoolBus())] },
  { id: 180, name: 'Dump truck', group: 'Trucks', variants: [v('Yellow', () => dumpTruck())] },
  { id: 179, name: 'Bulldozer', group: 'Trucks', variants: [v('Yellow', () => bulldozer())] },
  { id: 181, scale: 0.95, name: 'Tank trailer', group: 'Trucks', variants: [v('Grey', () => tankTrailer())] },

  { id: 156, name: 'Police car', group: 'Emergency', also: [208], ...sirens, variants: [v('Black and white', () => policeCar())] },
  { id: 155, topples: true, scale: 1.18, name: 'Police motorbike', group: 'Emergency', ...sirens, variants: [v('White', () => motorbike({ c: 0xf4f5f8, jacket: 0x1f2f66, helmet: 0xf4f5f8, police: true }))] },
  { id: 157, scale: 0.85, name: 'Police helicopter', group: 'Emergency', frames: 'rotor', variants: [v('White', () => helicopter({ c: 0xf4f5f8, accent: 0x1f2f8a }))] },
  { id: 212, scale: 0.9, name: 'Police boat', group: 'Emergency', ...sirens, variants: [v('Black and white', () => policeBoat())] },
  { id: 230, name: 'Ambulance', group: 'Emergency', variants: [v('White', () => ambulance())] },

  { id: 151, name: 'Army pickup', group: 'Army', variants: [v('Canvas', () => armyPickup())] },
  { id: 153, name: 'Army gun truck', group: 'Army', variants: [v('Green', () => gunJeep())] },
  { id: 249, name: 'Parked army vehicles', group: 'Army', variants: [v('Pickup', () => armyPickup()), v('Gun truck', () => gunJeep())] },
  { id: 154, name: 'Army lorry', group: 'Army', variants: [v('Canvas', () => armyTruck()), v('Missiles', () => armyTruck({ missiles: true }))] },
  { id: 182, name: 'Tank', group: 'Army', also: [217], variants: [v('Green', () => battleTank())] },
  { id: 218, scale: 0.85, name: 'Army helicopter', group: 'Army', frames: 'rotor', variants: [v('Green', () => helicopter({ c: 0x4c7a34, accent: 0x2c4a1e, army: true }))] },

  { id: 211, name: 'Small speedboat', group: 'Boats', variants: [v('White', () => speedboat({ c: 0xf0eaf4, c2: 0xd8d0e0, scoop: false, L: 2.6, W: 1.12, seats: 0x5a3420 }))] },
  { id: 209, name: 'Wooden cruiser', group: 'Boats', variants: [v('Varnished', () => woodenBoat())] },
  { id: 210, name: 'Motor yacht', group: 'Boats', variants: [v('White', () => motorYacht())] },
  { id: 203, name: 'Trawler', group: 'Boats', also: [225], variants: [v('Rusty', () => trawler())] },
  { id: 204, name: 'Barge', group: 'Boats', also: [224], variants: [v('Coal', () => barge()), v('Covered', () => barge({ coal: false }))] },
];

const byType = new Map();
for (const e of vehicles) for (const id of [e.id, ...(e.also ?? [])]) byType.set(id, e);

export const vehicleFor = (typeId) => byType.get(typeId);

const templates = new Map();

export function vehicleTemplate(entry, variant = 0) {
  const n = variant >= 0 && variant < entry.variants.length ? variant : 0;
  const key = `${entry.id}/${n}`;
  let t = templates.get(key);
  if (!t) {
    t = new ModelTemplate(entry.variants[n].build(), entry.scale);
    templates.set(key, t);
  }
  return t;
}

// Builds everything ahead of time, so that a vehicle's first appearance doesn't cause a hitch.
export function buildAllVehicles() {
  for (const entry of vehicles) entry.variants.forEach((_, i) => vehicleTemplate(entry, i));
}
