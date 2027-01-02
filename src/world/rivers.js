/**
 * Every river except the Sill, which has its course in src/world/land.js. The Mickle and the
 * streams follow the plan, and wander on the way.
 */

import { TAU, lerp, smoothstep } from '../core/math.js';
import { LineIndex, SPACING, alongPiece, evenly, meander, rounded } from './lines.js';
import { MICKLE, STREAMS } from './plan.js';

/** How far from its middle a river still shapes the land. */
const RIVER_REACH = 190;
/** Rivers go on this far past the edge of the world. */
const PAST_EDGE = 640;
/** Width at the spring and at the mouth, where the Sill is 1. */
const STREAM_WIDE = { spring: 0.3, mouth: 0.6 };
/** The picture for the shaders says how far off the middle of a river is, up to this many metres. */
const PAINTED = 60;
const OPEN_SEA = 52;

export class Rivers {
  constructor({ west, east, north, south }) {
    this.bounds = { west, east, north, south };
    this.index = new LineIndex({ west, east, north: north - PAST_EDGE, south: south + PAST_EDGE }, RIVER_REACH);
    /** @type {{name:string, points:{x,z,wide:number}[], arm?:true}[]} from spring to mouth. An `arm` is a side channel. */
    this.list = [];
  }

  add(name, points) {
    const river = { name, points };
    this.list.push(river);
    this.index.add(river, points);
    return river;
  }

  /** The closest of these rivers, by its bank: metres to its middle, and its width there. Null if none is near. */
  near(x, z) {
    const pieces = this.index.at(x, z);
    if (!pieces) return null;
    let [gap, wide, river, at, least] = [0, 0, null, 0, Infinity];
    for (const piece of pieces) {
      const t = alongPiece(piece, x, z);
      const off = Math.hypot(piece.a.x + piece.dx * t - x, piece.a.z + piece.dz * t - z);
      if (off > RIVER_REACH) continue;
      const broad = lerp(piece.a.wide, piece.b.wide, t);
      if (off / broad < least) [gap, wide, river, at, least] = [off, broad, piece.line, piece.i + t, off / broad];
    }
    return river && { gap, wide, river, at };
  }
}

/**
 * The Mickle, with wide swings and smaller bends on them.
 * @param {(z:number) => number} room how freely it may swing wide at `z`, from 0 to 1
 */
export function digMickle(rivers, room) {
  const through = evenly(rounded(MICKLE.through.map(([x, z]) => ({ x, z }))));
  const swung = evenly(meander(through, { far: 190, long: 1300, seed: 17, calm: 40, room: (i) => room(through[i].z) }));
  const points = evenly(meander(swung, { far: 135, long: 440, seed: 5 }));
  return rivers.add(MICKLE.name, points.map((point) => ({ ...point, wide: MICKLE.wide })));
}

/**
 * Lets the streams of the plan run. A river grows where another one joins it.
 * @param {{sill:(z:number) => number, spring:(z:number) => number, room:(x:number, z:number) => number}} land
 *   where the Sill is, how far east a spring in the mountains lies, and how freely a stream may
 *   wander at a spot, from 0 to 1
 */
export function digStreams(rivers, { sill, spring, room }) {
  STREAMS.forEach(({ name, into, through }, n) => {
    const corners = through.map(([x, z]) => ({ x: x ?? spring(z), z }));
    const end = corners[corners.length - 1];
    const parent = rivers.list.find((river) => river.name === into);
    let joined = 0;
    if (parent) {
      const off = (p) => Math.hypot(p.x - end.x, p.z - end.z);
      joined = parent.points.reduce((best, p, i) => (off(p) < off(parent.points[best]) ? i : best), 0);
      corners.push({ x: parent.points[joined].x, z: parent.points[joined].z });
    } else if (into === 'the Sill') {
      corners.push({ x: sill(end.z + 40), z: end.z + 40 });
    }
    const line = evenly(rounded(corners));
    const points = evenly(meander(line, { far: 105, long: 360, seed: n + 11, calm: 9, room: (i) => room(line[i].x, line[i].z) }));
    const last = points.length - 1;
    rivers.add(name, points.map((point, i) => ({ ...point, wide: lerp(STREAM_WIDE.spring, STREAM_WIDE.mouth, smoothstep(0, 0.9, i / last)) })));
    if (parent && parent.name !== MICKLE.name) for (const point of parent.points.slice(joined)) point.wide += 0.07;
  });
}

/**
 * Side channels: a river splits round an island and comes together again. Most cut across a bend.
 * @param {{x,z,wide:number}[]} points the river that splits
 * @param {{name:string, many:number, thin:number, free:(x:number, z:number) => boolean}} how many
 *   at most, how wide next to the river itself, and where there may be any
 */
export function splitRiver(rivers, rng, points, { name, many, thin, free }) {
  const taken = [];
  for (let tries = 0; tries < many * 60 && taken.length < many; tries++) {
    const wide = points[0].wide;
    const long = Math.round(rng.range(26, 48) * (0.55 + 0.5 * wide));
    const from = Math.floor(rng.range(14, points.length - long - 14));
    if (from < 14 || taken.some((other) => Math.abs(other - from) < long * 2)) continue;
    const [a, b] = [points[from], points[from + long]];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const aside = rng.pick([0, 0, -0.3, 0.3, 0.5, -0.5]);
    const way = [0, 0.3, 0.7, 1].map((t) => ({ x: a.x + dx * t - dz * aside * Number(t % 1 > 0), z: a.z + dz * t + dx * aside * Number(t % 1 > 0) }));
    const arm = evenly(meander(evenly(rounded(way)), { far: 16 * wide, long: 150, seed: tries, calm: 8 }));
    if (arm.length < 14 || !arm.every(({ x, z }) => free(x, z))) continue;
    // There has to be an island, and not a sandbank.
    const island = arm.slice(Math.round(arm.length * 0.35), Math.round(arm.length * 0.65) + 1);
    const nearby = points.slice(Math.max(0, from - 40), from + long + 40);
    if (!island.every(({ x, z }) => nearby.every((p) => Math.hypot(p.x - x, p.z - z) > 26 + 30 * wide))) continue;
    taken.push(from);
    rivers.add(name, arm.map((point, i) => ({ ...point, wide: lerp(a.wide, b.wide, i / (arm.length - 1)) * thin }))).arm = true;
  }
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
