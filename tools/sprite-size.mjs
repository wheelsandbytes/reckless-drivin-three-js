// Size in metres of the visible part of a sprite, as the game draws it.
export function opaqueSize(s) {
  const k = (s.drawMode & 4 ? 0.5 : 1) / 9;
  let [x0, x1, y0, y1] = [s.xSize, -1, s.ySize, -1];
  for (let y = 0; y < s.ySize; y++) for (let x = 0; x < s.xSize; x++) {
    if (s.data[y * s.xSize + x] === s.data[0]) continue;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  return { width: (x1 - x0 + 1) * k, height: (y1 - y0 + 1) * k };
}
