/**
 * Every river except the Sill, which is a formula in src/world/land.js. The Mickle follows
 * the plan. Streams start at springs that the seed picks, and run down the lowest ground to
 * the sea or to a larger river.
 */

import { TAU, lerp, smoothstep } from '../core/math.js';
import { valueNoise } from '../core/rng.js';
import { LineIndex, Queue, SPACING, alongPiece, evenly, rounded } from './lines.js';
import { MICKLE, STREAM_NAMES } from './plan.js';

/** How far from its middle a river still shapes the land. */
const RIVER_REACH = 190;
/** Rivers go on this far past the edge of the world. */
const PAST_EDGE = 640;
/** Width at the spring and at the mouth, where the Sill is 1. */
const STREAM_WIDE = { spring: 0.3, mouth: 0.6 };
const STREAMS = { least: 1100, most: 3600, apart: 620 };
const DIG_CELL = 48;
/** The picture for the shaders says how far off the middle of a river is, up to this many metres. */
const PAINTED = 60;
const OPEN_SEA = 52;

export class Rivers {
  constructor({ west, east, north, south }) {
    this.bounds = { west, east, north, south };
    this.index = new LineIndex({ west, east, north: north - PAST_EDGE, south: south + PAST_EDGE }, RIVER_REACH);
    /** @type {{name:string, points:{x,z,wide:number}[]}[]} from spring to mouth */
    this.list = [];
  }

  add(name, points) {
    const river = { name, points };
    this.list.push(river);
    this.index.add(river, points);
    return river;
  }

  /** The closest of these rivers: metres to its middle, and its width there. Null if none is near. */
  near(x, z) {
    const pieces = this.index.at(x, z);
    if (!pieces) return null;
    let [gap, wide, river, at] = [RIVER_REACH, 0, null, 0];
    for (const piece of pieces) {
      const t = alongPiece(piece, x, z);
      const off = Math.hypot(piece.a.x + piece.dx * t - x, piece.a.z + piece.dz * t - z);
      if (off < gap) [gap, wide, river, at] = [off, lerp(piece.a.wide, piece.b.wide, t), piece.line, piece.i + t];
    }
    return river && { gap, wide, river, at };
  }
}

/** The Mickle, with bends of its own. */
export function digMickle(rivers, rng) {
  const bends = MICKLE.through.map(([x, z], i) => ({ x: x + (i && i < MICKLE.through.length - 1 ? rng.range(-120, 120) : 0), z }));
  const points = winding(evenly(rounded(bends)), 75, 230, 5);
  return rivers.add(MICKLE.name, points.map((point) => ({ ...point, wide: MICKLE.wide })));
}

/**
 * Lets streams run.
 * @param {(x:number, z:number) => number} level height of the dry land
 * @param {(x:number, z:number) => {x,z}|null} drain where the water has arrived: in the sea, or in a river
 * @param {(x:number, z:number) => boolean} keepOff spots no stream may cross
 */
export function digStreams(rivers, rng, { level, drain, keepOff }) {
  const { west, east, north, south } = rivers.bounds;
  const columns = Math.floor((east - west) / DIG_CELL);
  const rows = Math.floor((south - north) / DIG_CELL);
  const middle = (i) => [west + ((i % columns) + 0.5) * DIG_CELL, north + (Math.floor(i / columns) + 0.5) * DIG_CELL];
  const count = columns * rows;
  const toil = new Float32Array(count);
  const ends = new Array(count);
  for (let i = 0; i < count; i++) {
    const [x, z] = middle(i);
    ends[i] = drain(x, z);
    const high = Math.max(0, level(x, z) - 6) / 11;
    toil[i] = keepOff(x, z) ? Infinity : 0.4 + high * high + valueNoise(x / 130, z / 130, 77) * 2.4;
  }

  for (let tries = 0; rivers.list.length <= STREAM_NAMES.length && tries < 260; tries++) {
    const start = Math.floor(rng.next() * rows) * columns + Math.floor(rng.next() * columns);
    const [x, z] = middle(start);
    const high = level(x, z);
    if (toil[start] === Infinity || ends[start] || high < 7 || high > 34 || z < north + 250 || z > south - 250) continue;
    const way = runDown(start, { toil, ends, columns, count });
    if (!way || way.length * DIG_CELL < STREAMS.least || way.length * DIG_CELL > STREAMS.most) continue;
    const line = way.map((i) => ({ x: middle(i)[0], z: middle(i)[1] }));
    line.push(ends[way[way.length - 1]]);
    const points = winding(evenly(rounded(line)), 9, 90, tries);
    const last = points.length - 1;
    rivers.add(STREAM_NAMES[rivers.list.length - 1], points.map((point, i) => ({ ...point, wide: lerp(STREAM_WIDE.spring, STREAM_WIDE.mouth, smoothstep(0, 1, i / last)) })));
    // The next one keeps its distance.
    for (let i = 0; i < count; i++) {
      const [cx, cz] = middle(i);
      if (toil[i] !== Infinity && line.some((p) => Math.abs(p.x - cx) < STREAMS.apart && Math.abs(p.z - cz) < STREAMS.apart && Math.hypot(p.x - cx, p.z - cz) < STREAMS.apart)) toil[i] = Infinity;
    }
  }
}

/** The easiest way from a spring to the first place that ends a stream. */
function runDown(start, { toil, ends, columns, count }) {
  const cost = new Float32Array(count).fill(Infinity);
  const before = new Int32Array(count).fill(-1);
  const queue = new Queue();
  cost[start] = 0;
  queue.push(start, 0);
  while (queue.size) {
    const at = queue.pop();
    if (ends[at]) {
      const way = [];
      for (let i = at; i !== -1; i = before[i]) way.push(i);
      return way.reverse();
    }
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const next = at + dz * columns + dx;
        const column = (at % columns) + dx;
        if ((!dx && !dz) || column < 0 || column >= columns || next < 0 || next >= count) continue;
        const price = cost[at] + toil[next] * Math.hypot(dx, dz);
        if (price >= cost[next]) continue;
        cost[next] = price;
        before[next] = at;
        queue.push(next, price);
      }
    }
  }
  return null;
}

/** Lets a line swing from side to side, `far` metres at most. Its ends stay. */
function winding(points, far, long, seed) {
  const last = points.length - 1;
  return points.map((point, i) => {
    const [a, b] = [points[Math.max(0, i - 2)], points[Math.min(last, i + 2)]];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const calm = smoothstep(0, 12, Math.min(i, last - i));
    const off = (valueNoise((i * SPACING) / long, seed, 78) * 2 - 1) * far * calm;
    return { x: point.x - ((b.z - a.z) / length) * off, z: point.z + ((b.x - a.x) / length) * off };
  });
}

/**
 * All water and all fields as one picture for the shaders. Red is the distance to the middle
 * of the closest river, as if every river were as wide as the Sill; the sea has a value of
 * its own. Green and blue are the way the water flows. Alpha marks fields: see src/world/farms.js.
 * @param {number} metres per pixel
 * @param {{sill:(x:number, z:number) => number, sillX:(z:number) => number, sea:(x:number, z:number) => boolean, fields:object[], fieldAt:Function}} land
 */
export function paintWater(rivers, metres, { sill, sillX, sea, fields, fieldAt }) {
  const { west, east, north, south } = rivers.bounds;
  const width = Math.ceil((east - west) / metres);
  const height = Math.ceil((south - north) / metres);
  const data = new Uint8Array(width * height * 4);
  const wet = new Uint32Array(data.buffer);
  const [land, ocean] = [[255, 128, 128, 0], [Math.round((OPEN_SEA / PAINTED) * 255), 190, 150, 0]].map((bytes) => new Uint32Array(new Uint8Array(bytes).buffer)[0]);
  const coarse = 8;
  for (let row = 0; row < height; row += coarse) {
    for (let column = 0; column < width; column += coarse) {
      const color = sea(west + (column + coarse / 2) * metres, north + (row + coarse / 2) * metres) ? ocean : land;
      for (let r = row; r < Math.min(height, row + coarse); r++) wet.fill(color, r * width + column, r * width + Math.min(width, column + coarse));
    }
  }
  const mark = (column, row, gap, fx, fz) => {
    const pixel = (row * width + column) * 4;
    const red = (gap / PAINTED) * 255;
    if (gap > OPEN_SEA - 2 || red >= data[pixel]) return;
    data[pixel] = red;
    data[pixel + 1] = 128 + fx * 127;
    data[pixel + 2] = 128 + fz * 127;
  };
  for (let row = 0; row < height; row++) {
    const z = north + (row + 0.5) * metres;
    const from = Math.max(0, Math.floor((sillX(z) - 190 - west) / metres));
    for (let column = from; column < from + 380 / metres; column++) mark(column, row, sill(west + (column + 0.5) * metres, z), 0, 1);
  }
  const span = (a, b, edge, start, most) => [Math.max(0, Math.floor((Math.min(a, b) - edge - start) / metres)), Math.min(most - 1, Math.ceil((Math.max(a, b) + edge - start) / metres))];
  for (const { points } of rivers.list) {
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]];
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const piece = { a, dx, dz, long: dx * dx + dz * dz || 1e-6 };
      const length = Math.sqrt(piece.long);
      const edge = PAINTED * Math.max(a.wide, b.wide);
      const [left, right] = span(a.x, b.x, edge, west, width);
      const [top, bottom] = span(a.z, b.z, edge, north, height);
      for (let row = top; row <= bottom; row++) {
        for (let column = left; column <= right; column++) {
          const [x, z] = [west + (column + 0.5) * metres, north + (row + 0.5) * metres];
          const t = alongPiece(piece, x, z);
          mark(column, row, Math.hypot(a.x + dx * t - x, a.z + dz * t - z) / lerp(a.wide, b.wide, t), dx / length, dz / length);
        }
      }
    }
  }
  for (const field of fields) {
    const [left, right] = span(field.x, field.x, field.far, west, width);
    const [top, bottom] = span(field.z, field.z, field.far, north, height);
    for (let row = top; row <= bottom; row++) {
      for (let column = left; column <= right; column++) {
        if (fieldAt(west + (column + 0.5) * metres, north + (row + 0.5) * metres) === field) data[(row * width + column) * 4 + 3] = field.crop === 'wheat' ? 255 : 128;
      }
    }
  }
  return { data, width, height };
}

/** Good spots for a bridge or a ford along a river: gentle banks, and some way apart. */
export function crossingsOf(river, { every, landing, rough }) {
  const found = [];
  const { points } = river;
  const window = Math.round(every / SPACING);
  for (let from = 10; from + 10 < points.length - 14; from += window) {
    let [best, least] = [null, Infinity];
    for (let i = from; i < Math.min(from + window * 0.7, points.length - 14); i += 2) {
      const spot = acrossRiver(points, i);
      const bad = rough(spot, landing);
      if (bad < least) [best, least] = [spot, bad];
    }
    if (best && least < 14) found.push(best);
  }
  return found;
}

/** A crossing at point `i`, with `yaw` square to the water. */
export function acrossRiver(points, i) {
  const [a, b] = [points[Math.max(0, i - 2)], points[Math.min(points.length - 1, i + 2)]];
  return { x: points[i].x, z: points[i].z, wide: points[i].wide, at: i, yaw: Math.atan2(b.x - a.x, b.z - a.z) + TAU / 4 };
}
