/**
 * The plan of the country, drawn by hand. This is the file to change if something should
 * be somewhere else. Everything finer, such as single hills, trees, streams and bends in
 * the road, grows from `SEED`, so the country is the same in every journey.
 */

import { lerp } from '../core/math.js';

/** Another number gives other hills, streams and roads on the same plan. Saved journeys then start again at home. */
export const SEED = 3;
/** Count this up when a change to the code moves rivers or roads. It has the same effect on saved journeys. */
export const EDITION = 3;

const MILE = 1609;
const QUARTER = MILE / 4;

/**
 * One letter is a quarter of a mile. Puddlewick is under the `P` and the city under the `C`.
 *   ~ sea    f farmland   g grass and copses   w woods   F old forest   m moor   b bog   ^ mountains
 */
const SKETCH = [
  '~~~gwwFFFwmmFFFFm^^^^',
  '~~ggfwwFFwmmmFFFm^^^^',
  '~~gCffgwwFFwmmFFFm^^^',
  '~~gfffggwFFFwmmFFm^^^',
  '~~gffgwwwwFFFmmmFm^^^',
  '~~ggfgwFFwwFFwmmmm^^^',
  '~~~ggfwFFwbwFFFmmm^^^',
  '~~~gwffgwwwwFFFbmm^^^',
  '~~ggwgffgwwwwFFFmm^^^',
  '~~gggfffffgwwgFFmm^^^',
  '~~ggwgfPffffgwmFFm^^^',
  '~~gwwgffffffgmmFFm^^^',
  '~~gwggfffffgwwmmFm^^^',
  '~~ggwwgffggwwbmmFF^^^',
  '~~~gwwggwgwFFwmbFm^^^',
  '~~~ggwwggwFFFFwmmm^^^',
  '~~~~ggwwgwwFFFwwmm^^^',
  '~~~~ggwwggFFFFFwwm^^^',
  '~~~~ggwwgwFFFbFFwm^^^',
  '~~~~ggwwwFFFFFFFww^^^',
  '~~~~ggwwwFFFbFFFFw^^^',
  '~~~~ggwwFFFFFFFFFF^^^',
  '~~~~ggwwFFFFwwFFFF^^^',
  '~~~~ggwwFFFgggwFFF^^^',
  '~~~~ggwwFFFgggFFFF^^^',
  '~~~~ggwwFFFFFFFFbF^^^',
  '~~~~ggwwwFFFFFFFFm^^^',
  '~~~~ggwwwFFFFFFFwm^^^',
  '~~~~ggwwwwFFFFFwmm^^^',
].map((row) => row + 'gg');
/** East of the mountains the land goes on, and the last letters of each row count for it. */
const PUDDLEWICK = { column: 7, row: 10 };

/** From 0 to 1: how wooded, how wild, how wet, and how much sea. */
const COUNTRYSIDE = {
  '~': [0.1, 0.3, 0, 1], f: [0, 0, 0, 0], g: [0.33, 0.25, 0.1, 0], w: [0.6, 0.45, 0.1, 0],
  F: [0.95, 0.85, 0.15, 0], m: [0.25, 0.9, 0.3, 0], b: [0.3, 0.7, 1, 0], '^': [0.3, 1, 0, 0],
};
COUNTRYSIDE.P = COUNTRYSIDE.C = COUNTRYSIDE.f;

/** A spot so many miles from the well in Puddlewick. */
const milesFromHome = ({ north, west }) => ({ x: -west * MILE, z: -north * MILE });

export const CITY_AT = milesFromHome({ north: 2, west: 1 });

/**
 * The Mickle: a second great river, too deep to wade, between you and the mountains. It runs
 * from the north edge of the world to the south edge, roughly through these points.
 */
export const MICKLE = { name: 'the Mickle', wide: 0.95, through: [[2420, -4700], [2230, -3500], [2330, -2500], [2060, -1700], [2150, -900], [1990, -200], [2130, 500], [2020, 1200], [2170, 1900], [2090, 2900], [2210, 3900], [2080, 5000], [2260, 6000], [2150, 6900]] };
/**
 * The only ways over the Mickle, from north to south, by what waits there. Your friends guess
 * at it from the bank: see `RIVER_WAYS` in src/content/talk.js. `z` is roughly where.
 */
export const MICKLE_WAYS = [
  { kind: 'wood', z: -1420 }, { kind: 'bandits', z: -620 }, { kind: 'gate', z: 130 }, { kind: 'goblins', z: 1080 },
];

/** Smaller rivers and streams. The seed decides where they run. */
export const STREAM_NAMES = ['Otterwash', 'the Nettlebeck', 'Pennywater', 'the Lull', 'Crookburn', 'the Wend', 'Frogmouth'];

const rowsOfSketch = SKETCH.map((row) => [...row].map((letter) => COUNTRYSIDE[letter]));
const cellOf = (column, row) => {
  const line = rowsOfSketch[Math.max(0, Math.min(rowsOfSketch.length - 1, row))];
  return line[Math.max(0, Math.min(line.length - 1, column))];
};

/** What the plan says about a point, blended from the four closest letters. */
export function planned(x, z) {
  const column = x / QUARTER + PUDDLEWICK.column;
  const row = z / QUARTER + PUDDLEWICK.row;
  const [c, r] = [Math.floor(column), Math.floor(row)];
  const [u, v] = [column - c, row - r].map((t) => t * t * (3 - 2 * t));
  const [a, b, d, e] = [cellOf(c, r), cellOf(c + 1, r), cellOf(c, r + 1), cellOf(c + 1, r + 1)];
  const [wood, wild, wet, sea] = a.map((_, i) => lerp(lerp(a[i], b[i], u), lerp(d[i], e[i], u), v));
  return { wood, wild, wet, sea };
}
