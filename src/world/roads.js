/**
 * Roads, big and small. A `Surveyor` looks for the easiest way between two points of the
 * bare land, so roads wind round hills and keep out of bogs. `Roads` holds the result.
 */

import { clamp, lerp } from '../core/math.js';

/** How far from its middle a road is known to `near`. */
const ROAD_REACH = 44;
const BUCKET = 48;
const SPACING = 8;
/** Roads through a bog run on a low bank. */
const DRY = 1.3;
/** Half the width of a road, in metres. */
export const ROAD_HALF = { big: 2.7, small: 1.25 };

export class Roads {
  /** @param {{west:number, east:number, north:number, south:number}} bounds */
  constructor(bounds) {
    this.bounds = bounds;
    this.columns = Math.ceil((bounds.east - bounds.west) / BUCKET);
    this.buckets = [];
    /** @type {{size:'big'|'small', half:number, points:{x,z,y}[]}[]} */
    this.list = [];
  }

  #bucket(x, z) {
    const column = Math.floor((x - this.bounds.west) / BUCKET);
    const row = Math.floor((z - this.bounds.north) / BUCKET);
    return column < 0 || row < 0 || column >= this.columns ? -1 : row * this.columns + column;
  }

  /** @param {{x,z,y}[]} points about `SPACING` metres apart */
  add(points, size) {
    const road = { size, half: ROAD_HALF[size], points };
    this.list.push(road);
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]];
      const piece = { road, i, a, b, dx: b.x - a.x, dz: b.z - a.z };
      piece.long = piece.dx ** 2 + piece.dz ** 2 || 1e-6;
      for (let x = Math.min(a.x, b.x) - ROAD_REACH; x < Math.max(a.x, b.x) + ROAD_REACH + BUCKET; x += BUCKET) {
        for (let z = Math.min(a.z, b.z) - ROAD_REACH; z < Math.max(a.z, b.z) + ROAD_REACH + BUCKET; z += BUCKET) {
          const at = this.#bucket(x, z);
          if (at >= 0) (this.buckets[at] ??= []).push(piece);
        }
      }
    }
    return road;
  }

  /**
   * The closest road, if one is within reach.
   * @returns {{gap:number, y:number, road:object, at:number}|null} `gap` is the distance to its
   *   middle, `y` the height of the roads around here, `at` the position along `road.points`
   */
  near(x, z) {
    const pieces = this.buckets[this.#bucket(x, z)];
    if (!pieces) return null;
    let [best, gap, at, road] = [Infinity, 0, 0, null];
    let [sum, weight] = [0, 0];
    for (const piece of pieces) {
      const { a, b, dx, dz } = piece;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / piece.long, 0, 1);
      const off = Math.hypot(a.x + dx * t - x, a.z + dz * t - z);
      if (off > ROAD_REACH) continue;
      // Where roads meet, their heights blend, or there would be a step between them.
      const w = 1 / (0.6 + off * off) ** 2;
      sum += w * lerp(a.y, b.y, t);
      weight += w;
      if (off - piece.road.half >= best) continue;
      [best, gap, at, road] = [off - piece.road.half, off, piece.i + t, piece.road];
    }
    return road && { gap, y: sum / weight, road, at };
  }

  /** Other roads that touch this point: `{road, at}` for each. */
  meeting(road, { x, z }) {
    const found = new Map();
    for (const { road: other, i, a, b } of this.buckets[this.#bucket(x, z)] ?? []) {
      if (other === road || found.has(other)) continue;
      const end = [a, b].findIndex((p) => Math.hypot(p.x - x, p.z - z) < SPACING * 0.75);
      if (end >= 0) found.set(other, { road: other, at: i + end });
    }
    return [...found.values()];
  }

  /** True if two roads meet close to these points on them. */
  touching(one, other) {
    if (one.road === other.road) return true;
    const from = Math.max(0, Math.round(one.at) - 6);
    return one.road.points.slice(from, from + 13).some((point) => this.meeting(one.road, point).some(({ road }) => road === other.road));
  }

  /** The point at position `at` along a road. */
  pointOn(road, at) {
    const i = clamp(Math.floor(at), 0, road.points.length - 2);
    const t = clamp(at - i, 0, 1);
    const [a, b] = [road.points[i], road.points[i + 1]];
    return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) };
  }

  /**
   * Draws all roads into one picture for the land shader, `metres` per pixel.
   * Red is the distance to the middle of the road (up to 12 m), green its half width (up to 4 m).
   */
  paint(metres) {
    const { west, east, north, south } = this.bounds;
    const width = Math.ceil((east - west) / metres);
    const height = Math.ceil((south - north) / metres);
    const data = new Uint8Array(width * height * 2);
    for (let i = 0; i < data.length; i += 2) data[i] = 255;
    const edge = 12;
    for (const { points, half } of this.list) {
      for (let i = 0; i + 1 < points.length; i++) {
        const [a, b] = [points[i], points[i + 1]];
        const [dx, dz] = [b.x - a.x, b.z - a.z];
        const long = dx * dx + dz * dz || 1e-6;
        const span = (from, to, start) => [Math.max(0, Math.floor((Math.min(from, to) - edge - start) / metres)), Math.ceil((Math.max(from, to) + edge - start) / metres)];
        const [left, right] = span(a.x, b.x, west);
        const [top, bottom] = span(a.z, b.z, north);
        for (let row = top; row <= Math.min(bottom, height - 1); row++) {
          for (let column = left; column <= Math.min(right, width - 1); column++) {
            const [x, z] = [west + (column + 0.5) * metres, north + (row + 0.5) * metres];
            const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / long, 0, 1);
            const gap = Math.hypot(a.x + dx * t - x, a.z + dz * t - z);
            const pixel = (row * width + column) * 2;
            if (gap > edge || gap - half >= (data[pixel] / 255) * edge - (data[pixel + 1] / 255) * 4) continue;
            data[pixel] = Math.round((gap / edge) * 255);
            data[pixel + 1] = Math.round((half / 4) * 255);
          }
        }
      }
    }
    return { data, width, height, west, north, metres };
  }
}

/** Finds ways over the land on a coarse grid. */
export class Surveyor {
  /**
   * @param {Roads} roads what is laid so far; new ways like to join it
   * @param {(x:number, z:number) => {y:number, toil:number}} survey height, and how hard a spot is
   *   to build on: 1 is easy, Infinity impossible
   */
  constructor(roads, survey, cell = 32) {
    const { west, east, north, south } = roads.bounds;
    Object.assign(this, { roads, cell, west, north });
    this.columns = Math.floor((east - west) / cell);
    this.rows = Math.floor((south - north) / cell);
    const count = this.columns * this.rows;
    this.y = new Float32Array(count);
    this.toil = new Float32Array(count);
    this.laid = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      const spot = survey(...this.#middle(i));
      this.y[i] = spot.y;
      this.toil[i] = spot.toil;
    }
  }

  #middle(i) {
    return [this.west + ((i % this.columns) + 0.5) * this.cell, this.north + (Math.floor(i / this.columns) + 0.5) * this.cell];
  }

  #index({ x, z }) {
    const column = clamp(Math.floor((x - this.west) / this.cell), 0, this.columns - 1);
    return clamp(Math.floor((z - this.north) / this.cell), 0, this.rows - 1) * this.columns + column;
  }

  /**
   * Builds a road between two points, sharing what is already there.
   * @param {(x:number, z:number) => number} levelAt height of the land
   * @param {number} share what a step along an existing road costs; low values join roads early
   * @returns {boolean} false if there is no way
   */
  connect(from, to, size, levelAt, share = 0.45) {
    const cells = this.#search(this.#index(from), this.#index(to), share);
    if (!cells) return false;
    let run = [];
    let before = null;
    const flush = (last) => {
      if (run.length > 1 || (run.length && last)) this.lay([...run, ...(last ? [last] : [])], size, levelAt);
      run = [];
    };
    cells.forEach((cell, i) => {
      const [x, z] = i === 0 ? [from.x, from.z] : i === cells.length - 1 ? [to.x, to.z] : this.#middle(cell);
      const joint = this.laid[cell] ? this.roads.near(x, z) : null;
      if (!joint) {
        run.push({ x, z });
        before = null;
        return;
      }
      const point = this.roads.pointOn(joint.road, Math.round(joint.at));
      if (run.length) flush(point);
      // Two roads can pass close by without touching. Then a few steps of new road join them.
      else if (before && !this.roads.touching(before.joint, joint)) this.lay([before.point, point], size, levelAt);
      before = { joint, point };
      // If the next square is new ground, the new road starts here.
      run = this.laid[cells[i + 1]] ? [] : [point];
    });
    flush(null);
    return true;
  }

  /** Lets no new road through a round area, whatever is there already. */
  close({ x, z }, radius) {
    for (let i = 0; i < this.toil.length; i++) {
      const [cx, cz] = this.#middle(i);
      if (Math.hypot(cx - x, cz - z) < radius) this.toil[i] = Infinity;
    }
  }

  /** Builds a road along given points, rounded off and levelled. */
  lay(corners, size, levelAt) {
    const points = evenly(rounded(corners));
    if (points.length < 2) return;
    for (const point of points) point.y = Math.max(DRY, levelAt(point.x, point.z));
    const ends = [points[0], points[points.length - 1]].map((end) => this.roads.near(end.x, end.z)).map((joint) => (joint && joint.gap < 2 ? joint.y : null));
    for (let pass = 0; pass < 14; pass++) {
      const old = points.map((point) => point.y);
      points.forEach((point, i) => {
        point.y = (old[Math.max(0, i - 1)] + 2 * old[i] + old[Math.min(old.length - 1, i + 1)]) / 4;
      });
    }
    points.forEach((point, i) => {
      if (ends[0] !== null) point.y = lerp(ends[0], point.y, clamp(i / 10, 0, 1));
      if (ends[1] !== null) point.y = lerp(ends[1], point.y, clamp((points.length - 1 - i) / 10, 0, 1));
      this.laid[this.#index(point)] = 1;
    });
    this.roads.add(points, size);
  }

  /** A* over the grid. Steep steps cost a lot, and walking an existing road very little. */
  #search(start, goal, share) {
    const { columns, cell, y, toil, laid } = this;
    const cost = new Float32Array(this.y.length).fill(Infinity);
    const before = new Int32Array(this.y.length).fill(-1);
    const done = new Uint8Array(this.y.length);
    const [gx, gz] = [goal % columns, Math.floor(goal / columns)];
    const queue = new Queue();
    cost[start] = 0;
    queue.push(start, 0);
    while (queue.size) {
      const at = queue.pop();
      if (done[at]) continue;
      done[at] = 1;
      if (at === goal) {
        const way = [];
        for (let i = goal; i !== -1; i = before[i]) way.push(i);
        return way.reverse();
      }
      const column = at % columns;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const next = at + dz * columns + dx;
          if ((!dx && !dz) || column + dx < 0 || column + dx >= columns || next < 0 || next >= y.length) continue;
          const hard = next === goal ? 1 : toil[next];
          if (hard === Infinity) continue;
          const long = Math.hypot(dx, dz);
          const slope = (y[next] - y[at]) / (long * cell);
          const step = long * (laid[next] ? share : hard + slope * slope * 120);
          if (cost[at] + step >= cost[next]) continue;
          cost[next] = cost[at] + step;
          before[next] = at;
          queue.push(next, cost[next] + Math.hypot((next % columns) - gx, Math.floor(next / columns) - gz) * Math.min(1, share));
        }
      }
    }
    return null;
  }
}

/** Takes the edge off corners. The ends stay where they are. */
function rounded(points) {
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
function evenly(line) {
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

/** A queue that hands out the cheapest thing first. */
class Queue {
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
