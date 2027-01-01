/** Builds flat-shaded models out of simple solids. */

import { TAU, clamp } from '../core/math.js';
import { hash2 } from '../core/rng.js';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/**
 * `sway` lets wind move a part. `glow` lights it at night; above 1 it always glows.
 * @typedef {{pitch?:number, yaw?:number, roll?:number, sway?:number, glow?:number, lump?:number}} PartOptions
 */
export class Shape {
  constructor() {
    /** Per vertex: position 3, normal 3, colour 3, sway, glow. */
    this.data = [];
  }

  triangle(a, b, c, color, glow = 0) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...n);
    if (length < 1e-9) return this;
    const shade = 0.94 + 0.12 * hash2(this.data.length, 3, 5);
    const tone = color.map((channel) => clamp(channel * shade, 0, 1));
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
