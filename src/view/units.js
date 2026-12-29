// World units. The simulation uses 9 units per metre, x to the right and y along the road; three.js
// uses metres with Y up, and forward is -Z.
export const kUnit = 1 / 9;
export const X = (x) => x * kUnit;
export const Z = (y) => -y * kUnit;
// Jump heights only scaled the sprites in the original, so how many metres they are is our choice.
export const kJump = 0.45;
