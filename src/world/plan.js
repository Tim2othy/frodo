/**
 * The plan of the country, drawn by hand. This is the file to change if something should
 * be somewhere else. Everything finer, such as single hills, trees, streams and bends in
 * the road, grows from `SEED`, so the country is the same in every journey.
 */

import { lerp, smoothstep } from '../core/math.js';
import { crest } from './range.js';

/** Another number gives other hills, streams and roads on the same plan. Saved journeys then start again at home. */
export const SEED = 3;
/** Count this up when a change to the code moves rivers or roads. It has the same effect on saved journeys. */
export const EDITION = 6;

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
export const MICKLE = { name: 'the Mickle', wide: 0.95, through: [[-1000, -4700], [-150, -4050], [300, -3350], [1050, -2900], [1420, -2250], [2130, -1450], [2250, -900], [1950, -480], [2140, 130], [2030, 650], [2300, 1080], [2130, 1600], [1700, 2150], [1800, 2700], [2350, 3150], [2100, 3700], [1450, 4150], [1520, 4850], [950, 5400], [850, 6100], [300, 6900]] };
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
  { name: 'the Lull', into: 'Pennywater', through: [[-700, -2250], [-880, -1900], [-720, -1620], [-980, -1240]] },
  { name: 'Crookburn', into: 'sea', through: [[-230, 760], [-520, 1250], [-1080, 1380], [-1360, 1950], [-1900, 2050], [-2550, 2300]] },
  { name: 'Frogmouth', into: 'Crookburn', through: [[-620, 250], [-960, 720], [-1000, 1080]] },
  { name: 'the Wend', into: 'sea', through: [[-1000, -3650], [-1300, -3950], [-1900, -3750], [-2550, -3850]] },
  { name: 'Hollow Brook', into: 'sea', through: [[-100, 2900], [-520, 3220], [-800, 2980], [-1250, 3450], [-1750, 3300], [-2550, 3550]] },
  { name: 'the Sallow', into: 'sea', through: [[-450, 4750], [-750, 5080], [-1150, 5000], [-1600, 5500], [-2550, 5450]] },
  { name: 'Withywind', into: 'the Sallow', through: [[-850, 4150], [-950, 4600], [-1250, 4950]] },
  // Into the Sill.
  { name: 'Tansy Beck', into: 'the Sill', through: [[-900, -2750], [-520, -2300], [-250, -2380]] },
  { name: 'Otterwash', into: 'the Sill', through: [[1250, -2150], [900, -1900], [880, -1650], [720, -1500]] },
  { name: 'the Nettlebeck', into: 'the Sill', through: [[1400, 2600], [1180, 2200], [1150, 1850], [1000, 1650]] },
  { name: 'Dipper Gill', into: 'the Nettlebeck', through: [[1660, 1480], [1400, 1650], [1200, 1950]] },
  { name: 'Marl Water', into: 'the Sill', through: [[1150, 4500], [700, 4000], [550, 3450], [120, 3350]] },
  // Out of the mountains and into the Mickle.
  { name: 'Harebell', into: 'the Mickle', through: [[1150, -4050], [800, -3600], [450, -3650]] },
  { name: 'Greywater', into: 'the Mickle', through: [[null, -3100], [2350, -2850], [1750, -3050], [1300, -2700]] },
  { name: 'Coldbeck', into: 'the Mickle', through: [[null, -1650], [3250, -1350], [2900, -1600], [2620, -1150], [2350, -1100]] },
  { name: 'Ravensike', into: 'Coldbeck', through: [[null, -2300], [3000, -1900], [2880, -1620]] },
  { name: 'the Wend Water', into: 'the Mickle', through: [[null, 700], [3250, 930], [2980, 560], [2600, 780], [2400, 620]] },
  { name: 'Ashbeck', into: 'the Wend Water', through: [[null, 1500], [3050, 1330], [2980, 950]] },
  { name: 'Stair Beck', into: 'the Mickle', through: [[null, 1930], [3100, 1780], [2650, 1980], [2300, 1750]] },
  { name: 'Blackrun', into: 'the Mickle', through: [[null, 3650], [3300, 3850], [2900, 3520], [2450, 3600]] },
  { name: 'Nightgill', into: 'Blackrun', through: [[null, 2800], [3100, 3000], [2870, 3500]] },
  { name: 'Lowwater', into: 'the Mickle', through: [[null, 4700], [3100, 4850], [2600, 4500], [2050, 4850], [1700, 4600]] },
  { name: 'Darkwater', into: 'the Mickle', through: [[null, 6000], [2200, 5800], [1600, 6100], [1100, 5900]] },
  // Out of the western hills into the Mickle.
  { name: 'Larkbourne', into: 'the Mickle', through: [[650, 2750], [900, 3300], [1550, 3450]] },
];

const rowsOfSketch = SKETCH.map((row) => [...row].map((letter) => COUNTRYSIDE[letter]));
const cellOf = (column, row) => {
  const line = rowsOfSketch[Math.max(0, Math.min(rowsOfSketch.length - 1, row))];
  return line[Math.max(0, Math.min(line.length - 1, column))];
};

/** What the plan says about a point, blended from the four closest letters. */
export function planned(x, z) {
  // The sketch has the mountains running straight, at x = 4550. Near them, it moves with them.
  const top = crest(z);
  const column = (x - (top - 4550) * smoothstep(top - 2200, top - 1000, x)) / QUARTER + PUDDLEWICK.column;
  const row = z / QUARTER + PUDDLEWICK.row;
  const [c, r] = [Math.floor(column), Math.floor(row)];
  const [u, v] = [column - c, row - r].map((t) => t * t * (3 - 2 * t));
  const [a, b, d, e] = [cellOf(c, r), cellOf(c + 1, r), cellOf(c, r + 1), cellOf(c + 1, r + 1)];
  const [wood, wild, wet, sea] = a.map((_, i) => lerp(lerp(a[i], b[i], u), lerp(d[i], e[i], u), v));
  return { wood, wild, wet, sea };
}
