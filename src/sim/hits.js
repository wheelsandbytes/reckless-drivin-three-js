// A log of hits and wrecks for the view. The original has nothing like it: the simulation only adds to
// it and never reads it, and it uses no random numbers, so it can't affect the game.

const kMost = 256; // nobody empties it when the simulation runs on its own

let log = [];

// { kind: 'hit', o, zone, strength, x, y }: a car was hit. (x, y) points from the hit into the car.
//   strength is the damage as a part of what the car can take.
// { kind: 'part', o, zone }: the hit threw a part off
// { kind: 'kill', o, cause }: about to be destroyed; cause is 'blast', 'crash' or 'offroad'
export function LogHit(entry) {
  if (log.length < kMost) log.push(entry);
}

// Returns what was added since the last call.
export function takeHits() {
  const l = log;
  log = [];
  return l;
}
