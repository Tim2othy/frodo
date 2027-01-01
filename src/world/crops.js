/** What grows in the fields, in rows, and the fences and hedges round them. Where fields lie is in farms.js. */

import { TAU, lerp } from '../core/math.js';
import { createRng, hash2 } from '../core/rng.js';
import { OWN, Shape } from '../gfx/shapes.js';
import { inFieldOf, isMown } from './farms.js';
import { LAND, height, roadEdge } from './land.js';
import { beside } from './places.js';

/** `sway` of grass: see `BLADE` in undergrowth.js. */
const STRAW = 2;
/** How far apart rows are, and how long a piece of a row is, in metres. */
export const FURROWS = { wheat: { apart: 0.9, long: 1.6 }, cabbage: { apart: 1.1, long: 2.55 }, beans: { apart: 2.1, long: 2.4 } };
/** Rows end this far from the edge of a field. */
const HEADLAND = 0.8;
const PANEL = 2.1;
/** How far outside the crops the fence stands, and half the width of the gap in the middle of each side. */
const FENCE_OUT = 1.3;
const GATEWAY = 2.7;
/** The ground is measured on a grid as fine as that of the land tiles, so that rows lie on what you see. */
const LATTICE = 2;

const WHEAT = [[0.88, 0.69, 0.32], [0.83, 0.62, 0.27], [0.92, 0.74, 0.38]];
const CABBAGE = [[0.52, 0.68, 0.46], [0.60, 0.72, 0.44], [0.62, 0.42, 0.56]];
const BEANS = [[0.46, 0.62, 0.30], [0.40, 0.58, 0.30]];
const HEDGE = [[0.38, 0.53, 0.28], [0.44, 0.57, 0.29], [0.34, 0.49, 0.30]];

// ---- shapes, each made along z and nearly white, for the tint

/** Stalks with heavy ears that lean the same way. */
function wheatRow() {
  const rng = createRng(301);
  const s = new Shape();
  for (let i = 0; i < 24; i++) {
    const [x, z] = [rng.range(-0.45, 0.45), (i / 24 - 0.5) * FURROWS.wheat.long + rng.range(-0.05, 0.05)];
    const high = rng.range(0.95, 1.22);
    const a = rng.range(0, TAU);
    const [dx, dz] = [Math.cos(a) * 0.03, Math.sin(a) * 0.03];
    const neck = [x + 0.08, high, z + 0.05, STRAW];
    const light = rng.range(0.56, 0.78);
    s.leaf([x - dx, -0.15, z - dz, 0], [x + dx, -0.15, z + dz, 0], neck, [light * 0.9, light, light * 0.8]);
    const bright = rng.range(0.88, 1);
    for (const turn of [a, a + TAU / 4]) {
      const [ex, ez] = [Math.cos(turn) * 0.055, Math.sin(turn) * 0.055];
      s.leaf([x + 0.06 - ex, high - 0.06, z + 0.03 - ez, STRAW], [x + 0.06 + ex, high - 0.06, z + 0.03 + ez, STRAW], [x + 0.18, high + 0.2, z + 0.1, STRAW], [bright, bright, bright * 0.92]);
    }
  }
  return s;
}

/** The same from further off: broad spikes. */
function wheatPlain() {
  const rng = createRng(302);
  const s = new Shape();
  for (let i = 0; i < 9; i++) {
    const [x, z] = [((i % 3) - 1) * 0.3, (i / 9 - 0.44) * FURROWS.wheat.long];
    const a = rng.range(0, TAU);
    const [dx, dz] = [Math.cos(a) * 0.17, Math.sin(a) * 0.17];
    s.leaf([x - dx, -0.15, z - dz, 0], [x + dx, -0.15, z + dz, 0], [x + 0.05, 0.9, z, STRAW], [0.7, 0.74, 0.6]);
    s.leaf([x - dx * 0.8, 0.62, z - dz * 0.8, STRAW], [x + dx * 0.8, 0.62, z + dz * 0.8, STRAW], [x + 0.1, rng.range(1.15, 1.35), z, STRAW], [0.96, 0.97, 0.9]);
  }
  return s;
}

/** A plain block with a roof, lit like grass: what a stretch of crop looks like from a hill. */
function swath(wide, tall, long, top, side, peak = 1) {
  const s = new Shape();
  const [w, l] = [wide / 2, long / 2];
  const at = (x, y, z) => [x, y, z, STRAW];
  for (const e of [-1, 1]) {
    const [a, b, c, d] = [at(w * e, -0.2, -l * e), at(w * e, -0.2, l * e), at(w * e * peak, tall, l * e), at(w * e * peak, tall, -l * e)];
    s.triangle(a, c, b, side).triangle(a, d, c, side);
    const [p, q, r, t] = [at(-w * e, -0.2, l * e), at(w * e, -0.2, l * e), at(w * e * peak, tall, l * e), at(-w * e * peak, tall, l * e)];
    s.triangle(p, q, r, side).triangle(p, r, t, side);
  }
  if (peak > 0) s.triangle(at(-w * peak, tall, -l), at(w * peak, tall, l), at(w * peak, tall, -l), top).triangle(at(-w * peak, tall, -l), at(-w * peak, tall, l), at(w * peak, tall, l), top);
  return s;
}

/** Short stalks left by the scythe. */
function stubble() {
  const rng = createRng(303);
  const s = new Shape();
  for (let i = 0; i < 12; i++) {
    const [x, z] = [((i % 2) - 0.5) * 0.45 + rng.range(-0.06, 0.06), (i / 12 - 0.46) * FURROWS.wheat.long];
    s.leaf([x - 0.05, -0.1, z, 0], [x + 0.05, -0.1, z, 0], [x + rng.range(-0.04, 0.04), rng.range(0.14, 0.24), z, STRAW], [0.9, 0.88, 0.76]);
  }
  return s;
}

/** Sheaves that lean together to dry. */
function stook() {
  const s = new Shape();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const [dx, dz] = [Math.sin(a), Math.cos(a)];
    s.limb([[dx * 0.55, -0.1, dz * 0.55, 0.22], [dx * 0.24, 0.62, dz * 0.24, 0.13], [dx * 0.2, 0.98, dz * 0.2, 0.25], [dx * 0.16, 1.16, dz * 0.16, 0]], 5, ([, y]) => (y > 0.75 ? [1, 1, 0.9] : [0.86, 0.84, 0.74]));
  }
  return s.limb([[0, 0.56, 0, 0.36], [0, 0.66, 0, 0.36]], 6, [0.55, 0.38, 0.24], OWN);
}

/** Round heads in a ring of big leaves. */
function cabbageRow() {
  const rng = createRng(304);
  const s = new Shape();
  for (const z of [-0.85, 0, 0.85]) {
    const r = rng.range(0.17, 0.22);
    s.puff([0, r * 0.95, z], [r, r * 0.95, r], Math.round(z * 10) + 20, (_, up) => [0.84, 0.9, 0.8].map((v) => v + up * 0.13), { rough: 0.12 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + z;
      const on = (turn, far, y) => [Math.sin(a + turn) * far, y, z + Math.cos(a + turn) * far];
      const light = i % 2 ? 0.72 : 0.84;
      const [l, rr, tip] = [on(-0.5, 0.34, 0.2), on(0.5, 0.34, 0.2), on(0, 0.47, 0.13)];
      s.leaf(on(0, 0.08, 0.02), l, rr, [light, light * 1.05, light]).leaf(l, tip, rr, [light * 0.88, light * 0.94, light * 0.88]);
    }
  }
  return s;
}

function cabbagePlain() {
  const s = new Shape();
  for (const z of [-0.85, 0, 0.85]) s.limb([[0, -0.05, z, 0.2], [0, 0.2, z, 0.38], [0, 0.34, z, 0]], 5, ([, y]) => (y > 0.18 ? [0.92, 0.95, 0.88] : [0.62, 0.68, 0.62]));
  return s;
}

/** Poles that lean against each other, with a bar along the top and beans all the way up. */
function beanRow() {
  const rng = createRng(305);
  const s = new Shape();
  const pole = [0.56, 0.42, 0.30];
  s.limb([[0, 1.62, -1.2, 0.03], [0, 1.66, 0, 0.03], [0, 1.62, 1.2, 0.03]], 4, pole, OWN);
  for (const z of [-0.6, 0.6]) {
    for (const side of [-1, 1]) {
      s.limb([[side * 0.5, -0.2, z, 0.035], [side * -0.09, 1.95, z + 0.05, 0.02]], 4, pole, OWN);
      const on = (t) => [side * lerp(0.5, -0.02, t), t * 1.72];
      for (let i = 0; i < 4; i++) {
        const t = (i + 0.55) / 4;
        const [x, y] = on(t);
        const r = rng.range(0.24, 0.33) * (1.15 - t * 0.35);
        s.puff([x, y, z + rng.range(-0.1, 0.1)], [r, r * 1.05, r * 1.15], i * 7 + side + z * 10, (_, up) => [0.66, 0.66, 0.58].map((v) => v + t * 0.2 + up * 0.14), { rough: 0.45, sway: 0.3 });
        s.bead([x + side * r * 0.85, y + 0.06, z + rng.range(-0.2, 0.2)], 0.06, i % 2 ? [0.86, 0.30, 0.22] : [0.95, 0.90, 0.80], 0.3);
      }
      for (let i = 0; i < 6; i++) {
        const t = (i + 0.5) / 6;
        const a = i * 2.3 + z * 3;
        const [x, y] = on(t);
        const leaf = (turn, far, drop) => [x + Math.sin(a + turn) * far, y + 0.12 - drop, z + Math.cos(a + turn) * far, 0.5];
        const light = 0.72 + t * 0.26;
        s.leaf(leaf(-0.5, 0.26, 0), leaf(0.5, 0.26, 0), leaf(0, 0.5, 0.16), [light, light, light * 0.86]);
      }
    }
  }
  return s;
}

function beanPlain() {
  const s = new Shape();
  for (const z of [-0.8, 0, 0.8]) s.puff([0, 0.72, z], [0.48, 0.95, 0.46], Math.round(z * 10) + 40, ([, y], up) => [0.62, 0.62, 0.56].map((v) => v + y * 0.16 + up * 0.1), { rough: 0.3 });
  return s;
}

/** A piece of fence, along x. The post has room to stand lower than the ground beside it. */
function rail() {
  const s = new Shape().box(-PANEL / 2, 0.3, 0, 0.15, 1.3, 0.15, '#7c5c40');
  for (const [y, hex] of [[0.72, '#9a7650'], [0.38, '#8d6a4a']]) s.box(0, y, 0.02, PANEL + 0.1, 0.12, 0.07, hex, { roll: y === 0.38 ? 0.03 : -0.02 });
  return s;
}

const leafy = ([, y], up) => [1, 1, 0.92].map((v) => v * Math.min(1, 0.55 + y * 0.28 + up * 0.12));

export const CROP_SHAPES = {
  wheat: wheatRow(), wheatPlain: wheatPlain(), wheatFar: swath(1.85, 1.08, 3.3, [0.97, 0.97, 0.9], [0.68, 0.68, 0.56]),
  stubble: stubble(), stook: stook(), stookFar: new Shape().limb([[0, -0.1, 0, 0.7], [0, 1.1, 0, 0.2]], 5, [0.92, 0.9, 0.78]),
  cabbage: cabbageRow(), cabbagePlain: cabbagePlain(), cabbageFar: swath(1.2, 0.3, 2.6, [0.86, 0.9, 0.82], [0.66, 0.72, 0.66], 0.4),
  beans: beanRow(), beansPlain: beanPlain(), beansFar: swath(1.1, 1.65, 2.5, [0.9, 0.9, 0.84], [0.72, 0.74, 0.66], 0.25),
  rail: rail(), railFar: new Shape().box(0, 0.6, 0, PANEL + 0.1, 0.36, 0.06, '#8d6a4a'),
  hedge: new Shape().puff([-0.55, 0.42, 0], [0.72, 0.6, 0.55], 51, leafy, { frill: 16 }).puff([0.5, 0.46, 0.05], [0.72, 0.64, 0.52], 52, leafy, { frill: 16 }),
  hedgePlain: new Shape().puff([0, 0.44, 0], [1.25, 0.62, 0.52], 53, leafy, { frill: 6 }), hedgeFar: new Shape().puff([0, 0.44, 0], [1.3, 0.62, 0.55], 54, leafy),
};
/** Grass-like things cast no shadow. */
export const CROPS_WITHOUT_SHADOW = ['wheat', 'wheatPlain', 'stubble', 'cabbage', 'cabbagePlain'];
/** See `WARP` in models.js. Crops are sown in rows and should stay in them. */
export const CROP_WARP = { wheat: 1.2, wheatPlain: 1.2, beans: 0.8, beansPlain: 0.8, hedge: 2.5, hedgePlain: 2.5 };

// ---- sowing

/** Heights of the land on a grid of its own, and smooth between. */
function lattice() {
  const known = new Map();
  const corner = (column, row) => {
    const key = column * 65536 + row;
    if (!known.has(key)) known.set(key, height(column * LATTICE, row * LATTICE));
    return known.get(key);
  };
  return (x, z) => {
    const [c, r] = [Math.floor(x / LATTICE), Math.floor(z / LATTICE)];
    const [u, v] = [x / LATTICE - c, z / LATTICE - r];
    return lerp(lerp(corner(c, r), corner(c + 1, r), u), lerp(corner(c, r + 1), corner(c + 1, r + 1), u), v);
  };
}

/** Like `placed`, but sheared, so that a long thing lies along a slope. */
function draped(level, x, z, yaw, size, tall = size) {
  const [c, s] = [Math.cos(yaw) * size, Math.sin(yaw) * size];
  const [gx, gz] = [(level(x + 1, z) - level(x - 1, z)) / 2, (level(x, z + 1) - level(x, z - 1)) / 2];
  return [c, 0, s, x, gx * c - gz * s, tall, gx * s + gz * c, level(x, z), -s, 0, c, z];
}

const chosen = (list, roll) => list[Math.floor(roll * list.length)];
const dimmed = (color, light) => color.map((v) => v * light);

/** Adds the crops and fences of one square of land, `size` metres wide, to what grows there. */
export function growFields(cx, cz, size, out) {
  const [left, top] = [cx * size, cz * size];
  const here = LAND.farms.fields.filter(({ x, z, far }) => x + far + 3 > left && x - far - 3 < left + size && z + far + 3 > top && z - far - 3 < top + size);
  if (!here.length) return;
  const level = lattice();
  const inside = ({ x, z }) => x >= left && x < left + size && z >= top && z < top + size;
  for (const field of here) {
    sow(field, level, inside, out);
    enclose(field, level, inside, out);
  }
}

function sow(field, level, inside, out) {
  const { crop, halfWide, halfDeep, yaw } = field;
  const { apart, long } = FURROWS[crop];
  const rows = Math.floor(((halfWide - HEADLAND) * 2) / apart);
  const steps = Math.floor(((halfDeep - HEADLAND) * 2) / long);
  for (let row = 0; row < rows; row++) {
    const side = (row - (rows - 1) / 2) * apart;
    const mown = isMown(field, side);
    for (let step = 0; step < steps; step++) {
      const at = beside(field, side, (step - (steps - 1) / 2) * long);
      if (!inside(at)) continue;
      const { x, z } = at;
      const [roll, other] = [hash2(Math.round(x * 8), Math.round(z * 8), 311), hash2(Math.round(x * 8), Math.round(z * 8), 312)];
      const light = 0.92 + roll * 0.14;
      if (mown) {
        if (row % 5 === 2 && step % 5 === 2) {
          const matrix = draped(level, x, z, yaw + roll * TAU, 0.95 + roll * 0.2);
          out.push({ names: ['stook', 'stook', 'stookFar'], x, z, matrix, farMatrix: matrix, tint: dimmed(WHEAT[1], light), solid: 0.5 });
        } else out.push({ names: ['stubble', 'stubble', null], x, z, matrix: draped(level, x, z, yaw, 1), farMatrix: null, tint: dimmed(WHEAT[1], light) });
        continue;
      }
      // Some patches stand a little lower. Far away, one piece stands for four.
      const size = crop === 'cabbage' ? 0.9 + roll * 0.25 : 1;
      const tall = size * (crop === 'cabbage' ? 1 : 0.92 + other * 0.14);
      const four = crop === 'wheat' ? row % 2 === 0 && step % 2 === 0 : true;
      const middle = crop === 'wheat' ? beside(field, side + apart / 2, (step - (steps - 1) / 2 + 0.5) * long) : at;
      const red = crop === 'cabbage' && hash2(row, Math.round(field.x), 313) < 0.14;
      const tint = crop === 'wheat' ? chosen(WHEAT, roll) : crop === 'beans' ? chosen(BEANS, roll) : red ? CABBAGE[2] : chosen(CABBAGE.slice(0, 2), roll);
      out.push({
        names: [crop, `${crop}Plain`, `${crop}Far`], x, z, matrix: draped(level, x, z, yaw + (crop === 'beans' || roll < 0.5 ? 0 : TAU / 2), size, tall),
        farMatrix: four ? draped(level, middle.x, middle.z, yaw, 1) : null, tint: dimmed(tint, light), ...(crop === 'beans' ? { soft: 0.5 } : {}),
      });
    }
  }
}

/** A fence or a low hedge, with a gap in the middle of each side and a few panels that fell down. */
function enclose(field, level, inside, out) {
  const { halfWide, halfDeep, yaw, x: fx, z: fz } = field;
  const hedged = hash2(Math.round(fx), Math.round(fz), 314) < 0.4;
  const [wide, deep] = [halfWide + FENCE_OUT, halfDeep + FENCE_OUT];
  for (const [half, across, turn, sign] of [[wide, deep, 0, 1], [wide, deep, 0, -1], [deep, wide, TAU / 4, 1], [deep, wide, TAU / 4, -1]]) {
    const count = Math.round((half * 2) / PANEL);
    for (let i = 0; i < count; i++) {
      const along = (i + 0.5) * ((half * 2) / count) - half;
      if (Math.abs(along) < GATEWAY) continue;
      const at = turn ? beside(field, sign * across, along) : beside(field, along, sign * across);
      const roll = hash2(Math.round(at.x * 8), Math.round(at.z * 8), 315);
      if (!inside(at) || roll < 0.07 || roadEdge(at.x, at.z) < 1 || LAND.farms.fields.some((other) => other !== field && isWithin(other, at))) continue;
      const matrix = draped(level, at.x, at.z, yaw + turn, hedged ? 0.95 + roll * 0.2 : 1, hedged ? 0.9 + roll * 0.25 : 1);
      if (hedged) out.push({ names: ['hedge', 'hedgePlain', 'hedgeFar'], ...at, matrix, farMatrix: matrix, tint: chosen(HEDGE, roll), soft: 0.75 });
      else {
        const end = (t) => ({ x: at.x + Math.cos(yaw + turn) * t, z: at.z - Math.sin(yaw + turn) * t, solid: 0.3, low: true });
        out.push({ names: ['rail', 'rail', 'railFar'], ...at, matrix, farMatrix: matrix, tint: [1, 1, 1], solid: 0.3, low: true, parts: [end(-0.7), end(0.7)] });
      }
    }
  }
}

function isWithin(field, { x, z }) {
  const { side, out } = inFieldOf(field, x, z);
  return Math.abs(side) < field.halfWide + 0.5 && Math.abs(out) < field.halfDeep + 0.5;
}
