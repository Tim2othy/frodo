/** What stands on a farm: the house, the barn, and things in the yard that differ from farm to farm. */

import { TAU, placed } from '../core/math.js';
import { createRng } from '../core/rng.js';
import { Shape } from '../gfx/shapes.js';
import { LAND, height } from './land.js';
import { beside } from './places.js';

const WOOD = '#8d6a4a';
const DARK_WOOD = '#6b4c36';
const HAY = '#d9b25a';
const THATCH = '#a8884a';

/** Half its width, its depth behind and before the middle, the height of its walls and of its ridge. */
const BARN_SIZE = { half: 3.5, deep: 4, wall: 2.5, ridge: 6.1, door: 1.5 };

/** A barn with a big thatched roof and its doors wide open. Faces +z. */
function barn() {
  const { half, deep, wall, ridge, door } = BARN_SIZE;
  const boards = '#a8674a';
  const s = new Shape().box(0, -0.3, 0, half * 2, 0.8, deep * 2, '#a08258')
    .box(0, wall / 2, -deep, half * 2, wall, 0.2, boards).box(-half, wall / 2, 0, 0.2, wall, deep * 2, boards).box(half, wall / 2, 0, 0.2, wall, deep * 2, boards);
  for (const side of [-1, 1]) {
    s.box(side * (half + door) / 2, wall / 2, deep, half - door, wall, 0.2, boards);
    // The doors stand open against the wall.
    s.box(side * (door + 0.85), 1.15, deep + 0.2, 1.5, 2.1, 0.1, '#7c4a38').box(side * (door + 0.85), 1.15, deep + 0.27, 1.8, 0.14, 0.05, '#e6d3cb', { roll: side * 0.9 });
    for (const z of [-deep, 0, deep]) s.box(side * half, wall / 2 + 0.05, z, 0.34, wall + 0.1, 0.34, DARK_WOOD);
  }
  s.box(0, wall - 0.15, deep, half * 2, 0.34, 0.3, DARK_WOOD);
  const gable = [0.62, 0.39, 0.28];
  for (const z of [-deep, deep]) {
    const [a, b, c] = [[-half, wall, z], [half, wall, z], [0, ridge - 0.4, z]];
    s.triangle(a, b, c, gable).triangle(b, a, c, gable);
  }
  s.box(0, 3.7, deep + 0.05, 0.9, 1, 0.12, '#3a2c2c').box(0, 4.3, deep + 0.5, 0.14, 0.14, 1.2, DARK_WOOD);
  // The roof has a kink, steep above and flat below, and a soft ridge.
  for (const side of [-1, 1]) {
    for (const [x0, y0, x1, y1, thick] of [[4.5, 1.9, 2.5, 3.9, 0.42], [2.65, 3.7, 0, ridge, 0.36]]) {
      const [dx, dy] = [x0 - x1, y1 - y0];
      s.box((side * (x0 + x1)) / 2, (y0 + y1) / 2, 0, Math.hypot(dx, dy) + 0.15, thick, deep * 2 + 1.5, side > 0 ? THATCH : '#9f8046', { roll: side * -Math.atan2(dy, dx) });
    }
  }
  s.tube(0, ridge, -deep - 0.85, 0.28, 0.28, deep * 2 + 1.7, 6, '#8f7340', { pitch: Math.PI / 2 });
  // Hay inside, and a lantern over the door
  s.ball(-1.6, 0.5, -2.2, 1.7, 1.5, 1.5, HAY, { lump: 0.25 }).ball(1.5, 0.4, -2.6, 1.6, 1, 1.2, HAY, { lump: 0.25 });
  return s.box(0, 2.85, deep + 0.3, 0.24, 0.3, 0.24, '#ffd98a', { glow: 1 }).box(0, 3.05, deep + 0.3, 0.3, 0.08, 0.3, DARK_WOOD);
}

function haystack() {
  return new Shape().tube(0, -0.3, 0, 1.5, 1.7, 1.1, 9, HAY).tube(0, 0.75, 0, 1.78, 0.9, 1.1, 9, '#e2bf6c').tube(0, 1.8, 0, 0.95, 0.08, 0.8, 8, '#c9a24c', { bendX: 0.15 })
    .tube(0.14, 2.2, 0, 0.05, 0.04, 0.8, 4, DARK_WOOD).tube(1.5, -0.1, 0.9, 0.035, 0.03, 1.7, 4, DARK_WOOD, { bendX: -0.5 });
}

/** Two wheels, a shaft to either side, and something in it. */
function cart() {
  const s = new Shape().box(0, 0.72, 0, 1.3, 0.14, 2, WOOD).box(0, 0.62, 0, 1.7, 0.12, 0.12, DARK_WOOD);
  for (const side of [-1, 1]) {
    s.box(side * 0.66, 0.98, 0, 0.09, 0.42, 2, '#9a7650').tube(side * 0.5, 0.66, 0.9, 0.05, 0.04, 1.7, 4, DARK_WOOD, { pitch: 1.85 });
    s.tube(side * 0.76, 0.55, 0, 0.56, 0.56, 0.12, 10, DARK_WOOD, { roll: -Math.PI / 2 * side }).tube(side * 0.85, 0.55, 0, 0.42, 0.42, 0.08, 10, '#b08d60', { roll: -Math.PI / 2 * side });
  }
  return s.box(0, 0.98, -0.98, 1.3, 0.42, 0.09, '#9a7650').ball(0, 1.05, -0.15, 0.58, 0.4, 0.8, HAY, { lump: 0.3 }).ball(0.25, 1.35, 0.4, 0.2, 0.18, 0.2, '#7fa05a', { rows: 4, sides: 6 });
}

function woodpile() {
  const s = new Shape();
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 6 - row; i++) s.tube((i - (5 - row) / 2) * 0.34, 0.14 + row * 0.27, -0.5, 0.165, 0.165, 1, 6, (i + row) % 3 ? '#7c5c40' : '#8d6a4a', { pitch: Math.PI / 2 }).tube((i - (5 - row) / 2) * 0.34, 0.14 + row * 0.27, 0.49, 0.12, 0.12, 0.03, 6, '#c9a877', { pitch: Math.PI / 2 });
  }
  return s.tube(1.5, -0.2, 0.3, 0.32, 0.3, 0.7, 7, DARK_WOOD).box(1.5, 0.78, 0.3, 0.07, 0.07, 0.75, '#9a7650', { pitch: -0.6 }).box(1.5, 0.58, 0.02, 0.06, 0.2, 0.26, '#8a8f94', { pitch: -0.6 });
}

function trough() {
  return new Shape().box(0, 0.28, 0, 2, 0.5, 0.8, '#7f7a78').box(0, 0.5, 0, 1.76, 0.1, 0.56, '#4f8a98').box(-1.15, 0.5, -0.5, 0.16, 1.5, 0.16, DARK_WOOD).box(-0.95, 1.12, -0.35, 0.1, 0.1, 0.6, DARK_WOOD, { yaw: 0.5 });
}

/** A scarecrow to like: patched coat, pumpkin smile, flowers in the hat, and a small bird on one arm. */
function scarecrow() {
  const s = new Shape().tube(0, -0.5, 0, 0.06, 0.05, 2.1, 5, DARK_WOOD).tube(-0.95, 1.22, 0, 0.045, 0.045, 1.9, 5, DARK_WOOD, { roll: -Math.PI / 2 })
    .tube(0, 0.6, 0, 0.36, 0.2, 0.75, 8, '#4f8aa0').box(0.1, 0.85, 0.3, 0.2, 0.2, 0.04, '#e0b84a', { pitch: -0.2 }).tube(0, 1.3, 0, 0.24, 0.18, 0.1, 8, '#d8583f')
    .ball(0, 1.62, 0, 0.27, 0.25, 0.25, '#f0d9a8', { rows: 5, sides: 8 }).ball(-0.1, 1.67, 0.23, 0.035, 0.045, 0.03, '#3a2c2c', { rows: 3, sides: 5 }).ball(0.1, 1.67, 0.23, 0.035, 0.045, 0.03, '#3a2c2c', { rows: 3, sides: 5 })
    .box(0, 1.53, 0.235, 0.16, 0.03, 0.03, '#a5543c').box(-0.095, 1.555, 0.225, 0.05, 0.03, 0.03, '#a5543c', { roll: -0.7 }).box(0.095, 1.555, 0.225, 0.05, 0.03, 0.03, '#a5543c', { roll: 0.7 })
    .tube(0, 1.8, 0, 0.46, 0.42, 0.04, 9, '#e6c56a').tube(0, 1.83, 0, 0.25, 0.17, 0.24, 8, '#e6c56a').tube(0, 1.84, 0, 0.265, 0.255, 0.07, 8, '#d8583f');
  for (const side of [-1, 1]) s.tube(side * 0.52, 1.22, 0, 0.13, 0.1, 0.5, 6, '#4f8aa0', { roll: side * 1.5, pitch: 0 }).tube(side * 0.9, 1.2, 0, 0.1, 0.03, 0.22, 5, HAY, { roll: -side * 1.7 });
  for (let i = 0; i < 3; i++) s.ball(0.2 - i * 0.12, 1.95, 0.2 + i * 0.02, 0.06, 0.06, 0.05, ['#f4f0e0', '#e88aa0', '#f4f0e0'][i], { rows: 3, sides: 5 });
  return s.ball(-0.78, 1.36, 0, 0.1, 0.09, 0.14, '#6a5a8c', { rows: 4, sides: 6 }).ball(-0.78, 1.47, 0.1, 0.07, 0.07, 0.07, '#6a5a8c', { rows: 3, sides: 6 }).tube(-0.78, 1.46, 0.15, 0.025, 0, 0.08, 4, '#e0b84a', { pitch: 1.5 });
}

/** Three straw hives on a bench. */
function hives() {
  const s = new Shape().box(0, 0.4, 0, 2.5, 0.1, 0.7, WOOD).box(-1, 0.15, 0, 0.14, 0.6, 0.5, DARK_WOOD).box(1, 0.15, 0, 0.14, 0.6, 0.5, DARK_WOOD);
  for (const x of [-0.8, 0, 0.8]) {
    for (const [y, r, top] of [[0.45, 0.3, 0.33], [0.63, 0.32, 0.27], [0.81, 0.26, 0.08]]) s.tube(x, y, 0, r, top, 0.18, 8, y === 0.63 ? '#c9a24c' : '#dcb866');
    s.box(x, 0.52, 0.31, 0.12, 0.08, 0.04, '#3a2c2c');
  }
  return s;
}

/** Shirts and a sheet on a line, along x. */
function washing() {
  const s = new Shape().tube(-2, -0.4, 0, 0.06, 0.05, 2.4, 5, DARK_WOOD).tube(2, -0.4, 0, 0.06, 0.05, 2.4, 5, DARK_WOOD).box(0, 1.9, 0, 4, 0.03, 0.03, '#d9c7a8');
  [['#f2ead8', -1.3, 0.9, 1], ['#4f7f86', -0.35, 0.6, 0.7], ['#d8806a', 0.45, 0.6, 0.62], ['#e8d4a8', 1.3, 0.75, 0.85]].forEach(([hex, x, wide, tall], i) => {
    s.box(x, 1.88 - tall / 2, 0, wide, tall, 0.05, hex, { sway: 1.1 });
    if (i === 1 || i === 2) s.box(x, 1.72, 0, wide + 0.5, 0.2, 0.05, hex, { sway: 1 });
  });
  return s;
}

/** Flat stones from the road to the door, along z. */
const steppingStone = () => new Shape().tube(0, -0.25, 0, 0.5, 0.42, 0.33, 7, '#96918c');

export const FARM_SHAPES = { barn: barn(), haystack: haystack(), cart: cart(), woodpile: woodpile(), trough: trough(), scarecrow: scarecrow(), hives: hives(), washing: washing(), steppingStone: steppingStone() };

/** What may stand in a yard, and how far off it keeps you. */
const YARD_THINGS = { haystack: 1.75, cart: 1.15, woodpile: 1.05, trough: 1, hives: 0.95, washing: 0 };
/**
 * Where such things stand, as seen from the front door: metres toward the barn, and metres out.
 * People carry baskets along `CARRYING_WAYS`, so nothing stands there.
 */
const YARD_SPOTS = [[-8.5, 4.5], [-14.5, 0.5], [-11.5, 10.5], [18.5, 8], [-7, -4.5], [3.6, 11.5]];
const HOUSES = ['hutA', 'hutB', 'hutC'];

/** From the gap in the fence round a field to the barn door. The first list is for the field behind the house. */
export const CARRYING_WAYS = [[[2, -14], [7, -9], [7, 1]], [[-25, -12], [-8, -9.5], [1, -8.5], [7, -7], [7, 1]]];

/** A point on a farm, seen from its front door: metres toward the barn, and metres out. */
export const onFarm = (farm, toBarn, out) => beside(farm, toBarn * farm.side, out);

/** Where a farm's barn looks, and a point in front of its door or inside it. */
export const barnYaw = (farm) => {
  const yard = onFarm(farm, 3, 10);
  return Math.atan2(yard.x - farm.barn.x, yard.z - farm.barn.z);
};
export const atBarn = (farm, out) => beside({ ...farm.barn, yaw: barnYaw(farm) }, 0, out);

/**
 * Builds every farm.
 * @param {Record<string, import('../gfx/gl.js').Batch>} batches
 * @param {{light:Function, chimneys:object[]}} tools see `furnish`
 */
export function furnishFarms(batches, { light, chimneys }) {
  for (const name of Object.keys(FARM_SHAPES)) batches[name].clear();
  LAND.farms.list.forEach((farm, n) => {
    const rng = createRng(n * 97 + 5);
    farm.solids.length = 0;
    const put = (name, { x, z }, yaw, solid = 0, size = 1) => {
      batches[name].add(placed(x, height(x, z), z, yaw, size));
      if (solid) farm.solids.push({ x, z, solid });
    };
    const size = 0.95 + rng.next() * 0.2;
    put(HOUSES[n % 3], farm, farm.yaw, 2.95 * size, size);
    const chimney = beside(farm, -1.5 * size, -0.7 * size);
    if (n % 3 !== 1) chimneys.push({ ...chimney, y: height(farm.x, farm.z) + 4.5 * size });
    const door = beside(farm, 0, 3.6 * size);
    light(door.x, door.z, 1.2, 7, [1.5, 0.95, 0.45]);
    for (let i = 0; i < 7; i++) put('steppingStone', beside(farm, Math.sin(i * 2.2) * 0.3, 3.8 + i * 1.45), farm.yaw + i);

    put('barn', farm.barn, barnYaw(farm));
    for (const [side, out] of barnWalls()) farm.solids.push({ ...beside({ ...farm.barn, yaw: barnYaw(farm) }, side, out), solid: 0.42 });
    const lantern = atBarn(farm, BARN_SIZE.deep + 0.8);
    light(lantern.x, lantern.z, 2.6, 9, [1.3, 0.8, 0.35]);

    const things = Object.keys(YARD_THINGS).map((name) => [rng.next(), name]).sort((a, b) => a[0] - b[0]).map(([, name]) => name);
    const spots = YARD_SPOTS.map((spot) => [rng.next(), spot]).sort((a, b) => a[0] - b[0]).map(([, spot]) => spot);
    const many = 3 + Math.floor(rng.next() * 3);
    for (let i = 0; i < many; i++) put(things[i], onFarm(farm, ...spots[i]), farm.yaw + rng.range(-0.5, 0.5), YARD_THINGS[things[i]]);
    const watched = farm.fields.find(({ crop }) => crop !== 'wheat') ?? farm.fields[0];
    if (watched && n % 5 !== 4) put('scarecrow', beside(watched, watched.halfWide * rng.range(-0.5, 0.5), watched.halfDeep * rng.range(0.1, 0.5)), farm.yaw + rng.range(-0.4, 0.4), 0.3);
  });
}

/** Spots close together along the walls, with the doorway left open. */
function barnWalls() {
  const { half, deep, door } = BARN_SIZE;
  const spots = [];
  for (let z = -deep; z <= deep; z += 0.8) spots.push([-half, z], [half, z]);
  for (let x = -half + 0.7; x < half; x += 0.7) spots.push([x, -deep]);
  for (const side of [-1, 1]) spots.push([side * (door + 0.5), deep], [side * (door + 1.3), deep]);
  return [...spots, [-1.6, -2.2], [1.5, -2.6], [0, -2.8]];
}
