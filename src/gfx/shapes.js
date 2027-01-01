/** Builds flat-shaded models out of simple solids. */

import { TAU, clamp, cross3, unit3 } from '../core/math.js';
import { hash2 } from '../core/rng.js';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** As `glow`: a part that keeps its own colour and takes only its brightness from the tint. */
export const OWN = -1;

/** The corners and faces of a solid with twenty equal sides. */
const GEM = [[0, 1, 0], [0, -1, 0]];
for (let i = 0; i < 10; i++) GEM.push([Math.sin((i * TAU) / 10) * 0.894, i % 2 ? -0.447 : 0.447, Math.cos((i * TAU) / 10) * 0.894]);
const GEM_FACES = Array.from({ length: 5 }, (_, i) => {
  const [a, b, c, d] = [0, 1, 2, 3].map((k) => 2 + ((i * 2 + k) % 10));
  return [[0, a, c], [a, b, c], [b, d, c], [1, d, b]];
}).flat();

/**
 * Instead of a colour, plants take a function that paints one face at a time.
 * @typedef {(middle:number[], up:number) => number[]} Paint `up` is 1 for a face that looks at the sky
 */

/**
 * `sway` lets wind move a part. `glow` lights it at night; above 1 it always glows.
 * @typedef {{pitch?:number, yaw?:number, roll?:number, sway?:number, glow?:number, lump?:number}} PartOptions
 */
export class Shape {
  constructor() {
    /** Per vertex: position 3, normal 3, colour 3, sway, glow. */
    this.data = [];
  }

  /** @param {number[]|Paint} color */
  triangle(a, b, c, color, glow = 0) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...n);
    if (length < 1e-9) return this;
    const shade = 0.94 + 0.12 * hash2(this.data.length, 3, 5);
    const paint = typeof color === 'function' ? color([0, 1, 2].map((i) => (a[i] + b[i] + c[i]) / 3), n[1] / length) : color;
    const tone = paint.map((channel) => clamp(channel * shade, 0, 1));
    for (const p of [a, b, c]) {
      this.data.push(p[0], p[1], p[2], n[0] / length, n[1] / length, n[2] / length, ...tone, p[3] ?? 0, glow);
    }
    return this;
  }

  box(x, y, z, width, tall, deep, hex, options = {}) {
    const [a, b, c] = [width / 2, tall / 2, deep / 2];
    const corner = (i) => [i & 1 ? a : -a, i & 2 ? b : -b, i & 4 ? c : -c];
    const faces = [[4, 5, 7, 6], [1, 0, 2, 3], [5, 1, 3, 7], [0, 4, 6, 2], [6, 7, 3, 2], [0, 1, 5, 4]];
    return this.#faces(faces.map((face) => face.map(corner)), x, y, z, hex, options);
  }

  /** A tube or cone standing on (x, y, z). `bendX` and `bendZ` shift its top. */
  tube(x, y, z, bottom, top, tall, sides, hex, { bendX = 0, bendZ = 0, ...options } = {}) {
    const ring = (r, h, dx, dz) => Array.from({ length: sides }, (_, i) =>
      [Math.sin((i / sides) * TAU) * r + dx, h, Math.cos((i / sides) * TAU) * r + dz]);
    const low = ring(bottom, 0, 0, 0);
    const high = ring(top, tall, bendX, bendZ);
    const faces = [];
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      faces.push([low[i], low[j], high[j], high[i]]);
      if (bottom > 0) faces.push([low[j], low[i], [0, 0, 0]]);
      if (top > 0) faces.push([high[i], high[j], [bendX, tall, bendZ]]);
    }
    return this.#faces(faces, x, y, z, hex, options);
  }

  ball(x, y, z, rx, ry, rz, hex, options = {}) {
    const rows = options.rows ?? 4;
    const sides = options.sides ?? 7;
    const lump = options.lump ?? 0;
    const at = (row, side) => {
      const a = (row / rows) * Math.PI;
      const b = ((side % sides) / sides) * TAU;
      const r = 1 + lump * (hash2(row === 0 || row === rows ? 0 : side % sides, row, Math.round(x * 31 + y * 17 + z * 7)) - 0.5);
      return [Math.sin(a) * Math.sin(b) * rx * r, Math.cos(a) * ry * r, Math.sin(a) * Math.cos(b) * rz * r];
    };
    const faces = [];
    for (let row = 0; row < rows; row++) {
      for (let side = 0; side < sides; side++) {
        faces.push([at(row + 1, side), at(row + 1, side + 1), at(row, side + 1), at(row, side)]);
      }
    }
    return this.#faces(faces, x, y, z, hex, options);
  }

  /** A leaf or a blade: one triangle that shows both sides. */
  leaf(a, b, c, color, glow = 0) {
    return this.triangle(a, b, c, color, glow).triangle(b, a, c, color, glow);
  }

  /** A bent tube through points of [x, y, z, radius, sway]. Radius 0 makes a sharp end. */
  limb(points, sides, color, glow = 0) {
    const rings = [];
    let side = null;
    points.forEach((p, i) => {
      const [from, to] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
      const along = unit3([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
      // Carrying one side from ring to ring keeps the tube from twisting.
      const ahead = cross3(side ?? (Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]), along);
      side = cross3(along, unit3(ahead));
      const other = cross3(along, side);
      rings.push(Array.from({ length: sides }, (_, k) => {
        const [s, c] = [Math.sin((k / sides) * TAU) * p[3], Math.cos((k / sides) * TAU) * p[3]];
        return [p[0] + side[0] * c + other[0] * s, p[1] + side[1] * c + other[1] * s, p[2] + side[2] * c + other[2] * s, p[4] ?? 0];
      }));
    });
    for (let i = 1; i < rings.length; i++) {
      for (let k = 0; k < sides; k++) {
        const [a, b, c, d] = [rings[i - 1][k], rings[i - 1][(k + 1) % sides], rings[i][(k + 1) % sides], rings[i][k]];
        this.triangle(a, b, c, color, glow).triangle(a, c, d, color, glow);
      }
    }
    return this;
  }

  /** Something tiny and round, such as a berry. */
  bead([x, y, z], r, color, sway = 0) {
    const ring = [[r, 0], [0, -r], [-r, 0], [0, r]].map(([dx, dz]) => [x + dx, y, z + dz, sway]);
    const [top, bottom] = [[x, y + r, z, sway], [x, y - r, z, sway]];
    ring.forEach((p, i) => this.triangle(top, p, ring[(i + 1) % 4], color, OWN).triangle(bottom, ring[(i + 1) % 4], p, color, OWN));
    return this;
  }

  /**
   * A clump of leaves: a gem with uneven corners, and `frill` big leaves that lie on it like
   * loose shingles. Each is about `leaf` times as long as the clump is wide.
   */
  puff([x, y, z], [rx, ry, rz], seed, color, { rough = 0.35, frill = 0, leaf = 0.55, sway = 0, glow = 0 } = {}) {
    const turn = hash2(seed, 1, 88) * TAU;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const at = (p) => [x + p[0] * rx, y + p[1] * ry, z + p[2] * rz, sway];
    const corners = GEM.map(([gx, gy, gz], i) => {
      const r = 1 + rough * (hash2(seed, i, 89) - 0.5) * 2;
      return at([(gx * c + gz * s) * r, gy * r, (gz * c - gx * s) * r]);
    });
    for (const face of GEM_FACES) this.triangle(...face.map((k) => corners[k]), color, glow);
    for (let i = 0; i < frill; i++) {
      // Evenly from top to bottom, and round and round
      const up = 0.97 - (1.6 * (i + 0.5)) / frill;
      const a = i * 2.4 + turn;
      const flat = Math.sqrt(1 - up * up);
      const out = [Math.sin(a) * flat, up, Math.cos(a) * flat];
      const b = hash2(seed, i, 92) * TAU;
      const along = unit3(cross3(out, [Math.sin(b), Math.cos(b) * 0.6, Math.cos(b * 2)]));
      const side = cross3(along, out);
      const long = leaf * (0.75 + 0.6 * hash2(seed, i, 91));
      const spot = (forth, aside, lift) => at(out.map((v, k) => v * (0.93 + lift) + along[k] * forth * long + side[k] * aside * long));
      this.triangle(spot(-0.35, -0.42, 0), spot(-0.35, 0.42, 0), spot(0.85, 0, 0.5 * long), color, glow);
    }
    return this;
  }

  #faces(faces, x, y, z, hex, { pitch = 0, yaw = 0, roll = 0, sway = 0, glow = 0 }) {
    const color = rgb(hex);
    const [cp, sp, cy, sy, cr, sr] = [pitch, yaw, roll].flatMap((a) => [Math.cos(a), Math.sin(a)]);
    const turn = ([px, py, pz]) => {
      [px, py] = [px * cr - py * sr, px * sr + py * cr];
      [py, pz] = [py * cp - pz * sp, py * sp + pz * cp];
      [px, pz] = [px * cy + pz * sy, -px * sy + pz * cy];
      return [px + x, py + y, pz + z, sway];
    };
    for (const face of faces) {
      const points = face.map(turn);
      for (let i = 2; i < points.length; i++) this.triangle(points[0], points[i - 1], points[i], color, glow);
    }
    return this;
  }
}
