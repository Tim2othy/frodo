/**
 * The plan of the country, drawn by hand. This is the file to change if something should
 * be somewhere else. Everything finer, such as single hills, trees, streams and bends in
 * the road, grows from `SEED`, so the country is the same in every journey.
 */

import { lerp } from '../core/math.js';

/** Another number gives other hills, streams and roads on the same plan. Saved journeys then start again at home. */
export const SEED = 3;
/** Count this up when a change to the code moves rivers or roads. It has the same effect on saved journeys. */
export const EDITION = 4;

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
export const MICKLE = { name: 'the Mickle', wide: 0.95, through: [[2420, -4700], [2140, -3950], [2470, -3350], [2330, -2500], [1930, -2120], [2150, -1420], [2230, -900], [1930, -480], [2140, 130], [2030, 650], [2250, 1080], [2120, 1600], [1830, 2150], [2060, 2700], [2390, 3100], [2150, 3900], [1870, 4350], [2120, 5000], [2420, 5650], [2150, 6300], [2200, 6900]] };
/**
 * The only ways over the Mickle, from north to south, by what waits there. Your friends guess
 * at it from the bank: see `RIVER_WAYS` in src/content/talk.js. `z` is roughly where.
 */
export const MICKLE_WAYS = [
  { kind: 'wood', z: -1420 }, { kind: 'bandits', z: -620 }, { kind: 'gate', z: 130 }, { kind: 'goblins', z: 1080 },
];

/**
 * Smaller rivers and streams, drawn roughly from spring to mouth; the seed adds the fine
 * bends. Each runs `into` the sea, the Sill, or a river listed above it. A spring given as
 * `[null, z]` comes out of the mountains.
 */
export const STREAMS = [
  // West of the Sill, from the hills down to the sea.
  { name: 'Pennywater', into: 'sea', through: [[-180, -1650], [-620, -1380], [-820, -950], [-1330, -1020], [-1700, -620], [-2550, -780]] },
  { name: 'the Lull', into: 'Pennywater', through: [[-420, -2350], [-780, -2000], [-720, -1620], [-980, -1240]] },
  { name: 'Crookburn', into: 'sea', through: [[-230, 760], [-520, 1250], [-1080, 1380], [-1360, 1950], [-1900, 2050], [-2550, 2300]] },
  { name: 'Frogmouth', into: 'Crookburn', through: [[-620, 250], [-960, 720], [-1000, 1080]] },
  { name: 'the Wend', into: 'sea', through: [[320, -3350], [-180, -3720], [-780, -3650], [-1350, -3950], [-2550, -3800]] },
  { name: 'Hollow Brook', into: 'sea', through: [[230, 2900], [-280, 3220], [-520, 2980], [-1150, 3450], [-1750, 3300], [-2550, 3550]] },
  { name: 'the Sallow', into: 'sea', through: [[300, 4700], [-250, 5080], [-900, 5000], [-1500, 5500], [-2550, 5450]] },
  { name: 'Withywind', into: 'the Sallow', through: [[-620, 4150], [-800, 4600], [-1050, 4950]] },
  // Into the Sill.
  { name: 'Tansy Beck', into: 'the Sill', through: [[-80, -2520], [200, -2180], [370, -2320]] },
  { name: 'Otterwash', into: 'the Sill', through: [[1450, -2750], [1180, -2300], [950, -2080], [880, -1650], [700, -1500]] },
  { name: 'the Nettlebeck', into: 'the Sill', through: [[1480, 2500], [1120, 2200], [1060, 1800], [780, 1620]] },
  { name: 'Dipper Gill', into: 'the Nettlebeck', through: [[1660, 1480], [1350, 1620], [1180, 1880]] },
  // Out of the mountains and into the Mickle.
  { name: 'Greywater', into: 'the Mickle', through: [[null, -3050], [3150, -2780], [2850, -3050], [2550, -2750]] },
  { name: 'Coldbeck', into: 'the Mickle', through: [[null, -1650], [3250, -1350], [2900, -1600], [2620, -1150], [2350, -1100]] },
  { name: 'Ravensike', into: 'Coldbeck', through: [[null, -2150], [3150, -1900], [2880, -1620]] },
  { name: 'the Wend Water', into: 'the Mickle', through: [[null, 700], [3250, 930], [2980, 560], [2600, 780], [2350, 620]] },
  { name: 'Ashbeck', into: 'the Wend Water', through: [[null, 1500], [3050, 1330], [2980, 950]] },
  { name: 'Stair Beck', into: 'the Mickle', through: [[null, 1930], [3100, 1780], [2750, 1980], [2450, 1600]] },
  { name: 'Blackrun', into: 'the Mickle', through: [[null, 3650], [3300, 3850], [2900, 3520], [2500, 3650]] },
  { name: 'Nightgill', into: 'Blackrun', through: [[null, 2800], [3100, 3000], [2870, 3500]] },
  { name: 'Lowwater', into: 'the Mickle', through: [[null, 4700], [3300, 4850], [2900, 4550], [2450, 4750]] },
  // Out of the western hills into the Mickle.
  { name: 'Larkbourne', into: 'the Mickle', through: [[1380, 3650], [1500, 4050], [1820, 3950]] },
  { name: 'Harebell', into: 'the Mickle', through: [[1300, -3700], [1650, -3500], [1900, -3750]] },
];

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
