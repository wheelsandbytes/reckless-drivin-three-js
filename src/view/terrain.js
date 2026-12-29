// Height of the land around the road. The simulation is flat and knows nothing about this: it only
// moves what's drawn up and down.
//
// The road is at height 0. Cross-sections of the land are taken along the level, each a row of
// points from far left to far right; the meshes (road.js) and heightAt() both use these points, so
// things stand exactly on what's drawn.
//
// x, y and d are in simulation units (9 to a metre), heights in metres.

export const kEdgeWidth = 16; // the painted road edge
const kMaxX = 9000; // level 4 has edges tens of thousands of units away
const kMaxRows = 8; // rows (2 units each) between cross-sections, at most...
const kMaxError = 1; // ...and how far the road's edges may be off in between
const kBeyond = 4000; // the land goes on this far before the start and after the end
const kBeyondStep = 250;
export const kDeckEdge = 0.12; // height of a bridge's walkway

// By road info ID. median, verge: height of the land just beside the road. hills: how high, how far
// from the road they start, over what distance they reach full height, and how wide they are.
export const themes = {
  128: { name: 'Countryside', median: 0.6, verge: 0.18, hills: { height: 9, start: 90, reach: 700, size: 520 } },
  129: { name: 'Desert', median: 0.6, verge: 0.3, hills: { height: 15, start: 80, reach: 800, size: 640 } },
  130: { name: 'Bridge', water: -9, bridge: true },
  131: { name: 'Snow', median: 0.7, verge: 0.5, hills: { height: 14, start: 70, reach: 700, size: 480 } },
  133: { name: 'River', median: 0.9, verge: 0.9, hills: { height: 9, start: 60, reach: 600, size: 520 } },
  134: { name: 'Mountains', median: 0.7, verge: 0.4, hills: { height: 34, start: 60, reach: 800, size: 420 } },
  135: { name: 'Beach', water: -0.55, slope: -1.5 },
  136: { name: 'Jungle', median: 0.6, verge: 0.3, hills: { height: 11, start: 80, reach: 650, size: 420 } },
};

const landColumns = [0, 4, 10, kEdgeWidth, 40, 70, 110, 170, 260, 400, 620, 1000, 1700, 3700];
const bridgeColumns = [0, 1.5, kEdgeWidth];
const beachColumns = [0, 5, 10, kEdgeWidth, 28];
const kMiddle = [0.12, 0.3, 0.5, 0.7, 0.88]; // across wide medians

const clampX = (x) => Math.max(-kMaxX, Math.min(kMaxX, x));
export const isSplit = (r) => r[2] > r[1];
const ease = (t) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};
const lerp = (a, b, t) => a + (b - a) * t;

// Smooth noise, 0 to 1.
function hash(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, y) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = ease(x - i);
  const v = ease(y - j);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}

// Road edges for the stretch between rows i and i + 1, at both ends, as the original's renderer
// interpolated them: where one row is split and the other isn't, the unsplit one counts.
export function stretch(road, i) {
  const a = Array.from(road.subarray(i * 4, i * 4 + 4), clampX);
  const b = Array.from(road.subarray(i * 4 + 4, i * 4 + 8), clampX);
  if (isSplit(a) !== isSplit(b)) return isSplit(a) ? [b, b] : [a, a];
  if (isSplit(a) && (b[3] < a[2] || b[2] > a[3])) return [a, a];
  return [a, b];
}

// Parts of a cross-section that are road or walkway, as [from, to]: one, or two around a wide gap.
export function decks([r0, r1, r2, r3]) {
  if (r2 - r1 <= 2 * kEdgeWidth) return [[r0 - kEdgeWidth, r3 + kEdgeWidth]];
  return [[r0, r1], [r2, r3]].filter(([a, b]) => b - a >= 4).map(([a, b]) => [a - kEdgeWidth, b + kEdgeWidth]);
}

export class Terrain {
  // flatSpots: { x, y, halfWidth, halfLength } of things that need level ground, such as houses.
  constructor(level, roadInfo, flatSpots = []) {
    this.theme = themes[roadInfo.id];
    this.water = this.theme.water ?? null;
    this.columns = this.theme.bridge ? bridgeColumns : this.theme.slope ? beachColumns : landColumns;
    this.buildRuns(level.roadData, level.roadLength);
    if (this.theme.hills) this.placeFlatSpots(flatSpots);
    for (const run of this.runs) for (const s of run.sections) this.shape(run, s);
  }

  // Runs of rows that are all split or all unsplit. Each has cross-sections { y, r }.
  buildRuns(road, length) {
    this.runs = [];
    let run = null;
    let i = 0;
    while (i < length - 1) {
      const [a, first] = stretch(road, i);
      const last = run?.sections.at(-1).r;
      if (!run || isSplit(a) !== run.split || a.some((x, k) => x !== last[k])) {
        run = { split: isSplit(a), sections: [{ y: i * 2, r: a }] };
        this.runs.push(run);
      }
      const rows = [first];
      let j = i + 1;
      while (j < length - 1 && j - i < kMaxRows) {
        const [c, d] = stretch(road, j);
        if (c.some((x, k) => x !== rows.at(-1)[k]) || isSplit(c) !== run.split) break;
        const n = j + 1 - i;
        if (rows.some((r, m) => r.some((x, k) => Math.abs(lerp(a[k], d[k], (m + 1) / n) - x) > kMaxError))) break;
        rows.push(d);
        j++;
      }
      run.sections.push({ y: j * 2, r: rows.at(-1) });
      i = j;
    }
    const start = this.runs[0].sections;
    const end = this.runs.at(-1).sections;
    const before = [];
    for (let y = -kBeyond; y < 0; y += kBeyondStep) before.push({ y, r: start[0].r });
    start.unshift(...before);
    const { y: lastY, r: lastR } = end.at(-1);
    for (let y = kBeyondStep; y <= kBeyond; y += kBeyondStep) end.push({ y: lastY + y, r: lastR });
    for (const r of this.runs) {
      r.from = r.sections[0].y;
      r.to = r.sections.at(-1).y;
    }
  }

  // Hills start beyond anything that needs level ground.
  placeFlatSpots(spots) {
    const { start } = this.theme.hills;
    for (const run of this.runs) for (const s of run.sections) Object.assign(s, { left: start, right: start, middle: 1 });
    for (const p of spots) {
      const at = this.sectionsAt(p.y);
      const { r } = at.a;
      const where = p.x < r[0] ? 'left' : p.x > r[3] ? 'right' : at.run.split && p.x > r[1] && p.x < r[2] ? 'middle' : null;
      if (!where) continue;
      const need = (where === 'left' ? r[0] - p.x : p.x - r[3]) + p.halfWidth + 60;
      for (const run of this.runs) {
        if (run.to < p.y - 900 || run.from > p.y + 900) continue;
        for (const s of run.sections) {
          const w = 1 - ease((Math.abs(s.y - p.y) - p.halfLength - 60) / 400);
          if (where === 'middle') s.middle = Math.min(s.middle, 1 - w);
          else s[where] = Math.max(s[where], start + (need - start) * w);
        }
      }
    }
  }

  // Height at a distance d from the road; end is the distance to where a median begins or ends.
  land(x, y, d, base, start, strength = 1, end = Infinity) {
    const { height, reach, size } = this.theme.hills;
    let h = base * ease(d / 7) * ease(end / 24);
    const near = Math.min(d, end) - start;
    if (near > 0 && strength > 0) {
      const n = noise(x / size, y / size) * 0.7 + noise(x / size * 2.7 + 9, y / size * 2.7) * 0.3;
      h += height * strength * ease(near / reach) * (0.15 + 0.85 * n);
    }
    return h;
  }

  // Fills in a cross-section's points: xs from left to right and hs, their heights.
  shape(run, s) {
    const { theme, columns } = this;
    const [r0, r1, r2, r3] = s.r;
    const n = columns.length;
    const xs = [];
    const hs = [];
    const put = (x, h) => {
      xs.push(x);
      hs.push(h);
    };
    const side = (d) => (theme.bridge ? (d ? kDeckEdge : 0) : theme.slope * ease(d / columns[n - 1]));
    for (let i = n - 1; i >= 0; i--) {
      const x = r0 - columns[i];
      put(x, theme.hills ? this.land(x, s.y, columns[i], theme.verge, s.left) : side(columns[i]));
    }
    if (run.split) {
      const gap = r2 - r1;
      const end = Math.min(s.y - run.from, run.to - s.y);
      if (theme.hills) {
        const w = Math.min(kEdgeWidth, gap / 2);
        const middle = (d) => put(r1 + d, this.land(r1 + d, s.y, Math.min(d, gap - d), theme.median * ease(gap / 16), theme.hills.start, s.middle, end));
        for (const k of [0, 0.25, 0.625, 1]) middle(w * k);
        for (const k of kMiddle) middle(w + (gap - 2 * w) * k);
        for (const k of [1, 0.625, 0.25, 0]) middle(gap - w * k);
      } else {
        for (const d of columns) put(r1 + Math.min(d, gap / 2), side(Math.min(d, gap / 2)));
        for (const d of [...columns].reverse()) put(r2 - Math.min(d, gap / 2), side(Math.min(d, gap / 2)));
      }
    }
    for (const d of columns) put(r3 + d, theme.hills ? this.land(r3 + d, s.y, d, theme.verge, s.right) : side(d));
    s.xs = Float32Array.from(xs);
    s.hs = Float32Array.from(hs);
  }

  // The cross-sections before and after y, and how far it is between them.
  sectionsAt(y) {
    const { runs } = this;
    let lo = 0;
    let hi = runs.length - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (runs[m].to < y) lo = m + 1;
      else hi = m;
    }
    const run = runs[lo];
    const s = run.sections;
    lo = 0;
    hi = s.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (s[m].y <= y) lo = m;
      else hi = m;
    }
    const t = Math.min(1, Math.max(0, (y - s[lo].y) / (s[hi].y - s[lo].y || 1)));
    return { run, a: s[lo], b: s[hi], t };
  }

  heightIn({ xs, hs }, x) {
    let lo = 0;
    let hi = xs.length - 1;
    if (x <= xs[0]) return hs[0];
    if (x >= xs[hi]) return hs[hi];
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (xs[m] <= x) lo = m;
      else hi = m;
    }
    return lerp(hs[lo], hs[hi], (x - xs[lo]) / (xs[hi] - xs[lo] || 1));
  }

  // Height of the surface things drive or stand on.
  heightAt(x, y) {
    const { a, b, t } = this.sectionsAt(y);
    if (this.water !== null && !decks(t < 0.5 ? a.r : b.r).some(([l, r]) => x >= l && x <= r)) return this.water;
    const h = lerp(this.heightIn(a, x), this.heightIn(b, x), t);
    return this.water === null ? h : Math.max(h, this.water);
  }

  // Slopes at a point, as [forward, right]: rise over run in the direction dir.
  slopeAt(x, y, dir, length = 14, width = 8) {
    if (this.theme.bridge) return [0, 0];
    const s = Math.sin(dir);
    const c = Math.cos(dir);
    const f = this.heightAt(x + s * length, y + c * length) - this.heightAt(x - s * length, y - c * length);
    const r = this.heightAt(x + c * width, y - s * width) - this.heightAt(x - c * width, y + s * width);
    return [(f * 9) / (2 * length), (r * 9) / (2 * width)];
  }
}
