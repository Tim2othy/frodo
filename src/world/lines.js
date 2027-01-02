/** Long lines over the land, such as roads and rivers: shaping them, and finding the closest one. */

import { clamp, lerp, smoothstep } from '../core/math.js';
import { valueNoise } from '../core/rng.js';

const BUCKET = 48;
export const SPACING = 8;

/** Knows which pieces of which lines are close to a point. */
export class LineIndex {
  /** @param {{west:number, east:number, north:number, south:number}} bounds @param {number} reach how far off a line is still found */
  constructor(bounds, reach) {
    Object.assign(this, { bounds, reach, columns: Math.ceil((bounds.east - bounds.west) / BUCKET), buckets: [] });
  }

  #bucket(x, z) {
    const column = Math.floor((x - this.bounds.west) / BUCKET);
    const row = Math.floor((z - this.bounds.north) / BUCKET);
    return column < 0 || row < 0 || column >= this.columns ? -1 : row * this.columns + column;
  }

  add(line, points) {
    const { reach } = this;
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]];
      const piece = { line, i, a, b, dx: b.x - a.x, dz: b.z - a.z };
      piece.long = piece.dx ** 2 + piece.dz ** 2 || 1e-6;
      for (let x = Math.min(a.x, b.x) - reach; x < Math.max(a.x, b.x) + reach + BUCKET; x += BUCKET) {
        for (let z = Math.min(a.z, b.z) - reach; z < Math.max(a.z, b.z) + reach + BUCKET; z += BUCKET) {
          const at = this.#bucket(x, z);
          if (at >= 0) (this.buckets[at] ??= []).push(piece);
        }
      }
    }
  }

  remove(line) {
    this.buckets = this.buckets.map((pieces) => pieces.filter((piece) => piece.line !== line));
  }

  /** Every piece that may be within reach of a point. */
  at(x, z) {
    return this.buckets[this.#bucket(x, z)] ?? null;
  }
}

/** How far along a piece the closest point lies, from 0 to 1. */
export const alongPiece = ({ a, dx, dz, long }, x, z) => clamp(((x - a.x) * dx + (z - a.z) * dz) / long, 0, 1);

/** Takes the edge off corners. The ends stay where they are. */
export function rounded(points) {
  let line = points;
  for (let pass = 0; pass < 3; pass++) {
    line = line.map((p, i) => (i === 0 || i === line.length - 1 ? p : {
      x: (line[i - 1].x + 2 * p.x + line[i + 1].x) / 4, z: (line[i - 1].z + 2 * p.z + line[i + 1].z) / 4,
    }));
  }
  for (let pass = 0; pass < 2; pass++) {
    const cut = [line[0]];
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]];
      for (const t of [0.25, 0.75]) cut.push({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) });
    }
    line = [...cut, line[line.length - 1]];
  }
  return line;
}

/** The same line with its points `SPACING` metres apart. */
export function evenly(line) {
  const out = [{ ...line[0] }];
  let left = SPACING;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]];
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    let gone = 0;
    while (long - gone >= left) {
      gone += left;
      out.push({ x: lerp(a.x, b.x, gone / long), z: lerp(a.z, b.z, gone / long) });
      left = SPACING;
    }
    left -= long - gone;
  }
  const [end, last] = [line[line.length - 1], out[out.length - 1]];
  if (out.length > 1 && Math.hypot(last.x - end.x, last.z - end.z) < SPACING / 2) out.pop();
  out.push({ ...end });
  return out;
}

/**
 * Lets a line wander the way rivers do: wide sweeps, sharp kinks and quiet stretches, none
 * like the last. Several noises of unrelated lengths are laid over each other, so nothing
 * repeats. Its ends stay. The points are then no longer evenly spaced.
 * @param {{x,z}[]} points `SPACING` metres apart
 * @param {{far:number, long:number, seed:number, calm?:number, room?:(i:number) => number}} bends about
 *   how far and how long they are, over how many points they begin and end, and how much of
 *   them there is room for at a point, from 0 to 1
 */
export function meander(points, { far, long, seed, calm = 12, room = () => 1 }) {
  const last = points.length - 1;
  return points.map((point, i) => {
    const [a, b] = [points[Math.max(0, i - 5)], points[Math.min(last, i + 5)]];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const [ax, az] = [(b.x - a.x) / length, (b.z - a.z) / length];
    const s = (i * SPACING) / long;
    const swing = (often, salt) => 2 * valueNoise(s * often, seed, salt) - 1;
    // Some stretches run almost straight, others twist.
    const size = far * (0.3 + 1.5 * valueNoise(s * 0.45, seed, 79)) * smoothstep(0, calm, Math.min(i, last - i)) * room(i);
    const across = size * (0.95 * swing(1.3, 78) + 0.55 * swing(3.1, 80) + 0.22 * swing(7.3, 81));
    const along = size * (0.45 * swing(2.1, 82) + 0.22 * swing(4.7, 83));
    return { x: point.x + ax * along - az * across, z: point.z + az * along + ax * across };
  });
}

/**
 * Lets a river loop over its plain. The heading swings to and fro, past square to the way it
 * is going, so that it doubles back in horseshoes. No two bends are the same length or depth.
 * @param {{x,z}[]} base the course of the valley, `SPACING` metres apart
 * @param {{long:number, swing:number, seed:number, room?:(i:number) => number}} bends about how
 *   many metres of water a bend and the next one take, how far the heading swings in radians,
 *   and how much of this there is room for at a point of `base`, from 0 to 1
 * @returns {{x,z}[]} not evenly spaced
 */
export function twist(base, { long, swing, seed, room = () => 1 }) {
  const n = base.length - 1;
  const total = n * SPACING;
  const step = 4;
  const out = [{ ...base[0] }];
  let [u, v, phase] = [0, 0, seed];
  for (let s = 0; u < total && s < total * 6; s += step) {
    const noise = (often, salt) => valueNoise((s / long) * often, seed, salt);
    const k = clamp(Math.floor(u / SPACING), 0, n - 1);
    const free = room(k) * smoothstep(0, 160, Math.min(u, total - u));
    phase += (TAU * step) / (long * (0.3 + 1.6 * noise(0.9, 84)));
    const heading = clamp(free * (swing * (0.05 + 1.5 * noise(0.6, 85)) * Math.sin(phase) + 1.3 * (noise(3.4, 86) - 0.5)), -2.1, 2.1);
    u += Math.cos(heading) * step;
    // It keeps coming back to the middle of its valley.
    v = (v + Math.sin(heading) * step) * (1 - step / (long * 0.7));
    const at = clamp(u / SPACING - k, -40, 1);
    const [a, b, c, d] = [base[k], base[k + 1], base[Math.max(0, k - 24)], base[Math.min(n, k + 24)]];
    const length = Math.hypot(d.x - c.x, d.z - c.z) || 1;
    const aside = v * Math.min(1, free * 2.5);
    out.push({ x: lerp(a.x, b.x, at) - ((d.z - c.z) / length) * aside, z: lerp(a.z, b.z, at) + ((d.x - c.x) / length) * aside });
  }
  out.push({ ...base[n] });
  return out;
}

/** A queue that hands out the cheapest thing first. */
export class Queue {
  items = [];

  get size() {
    return this.items.length;
  }

  push(item, cost) {
    const { items } = this;
    let i = items.push([item, cost]) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (items[up][1] <= items[i][1]) break;
      [items[up], items[i]] = [items[i], items[up]];
      i = up;
    }
  }

  pop() {
    const { items } = this;
    const [first] = items[0];
    const last = items.pop();
    if (!items.length) return first;
    items[0] = last;
    for (let i = 0; ;) {
      let low = i;
      for (const down of [2 * i + 1, 2 * i + 2]) if (down < items.length && items[down][1] < items[low][1]) low = down;
      if (low === i) return first;
      [items[low], items[i]] = [items[i], items[low]];
      i = low;
    }
  }
}
