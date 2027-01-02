/**
 * The mine behind Tinker's Door. Its caves are a piece of land of their own, far outside the
 * map: a flat floor, with rock all round that rises where the caves end. So far there are two.
 */

import { lerp, smoothstep } from '../core/math.js';
import { valueNoise } from '../core/rng.js';

const AT = { x: 7700, z: 7600 };
export const CAVE_FLOOR = 12;
const HIGH = 7;

/** Rooms and passages: from, to, and half their width. East and south of `AT`. */
const HOLLOWS = [
  [-16, 0, -8, 0, 2.6], [0, 0, 0, 0, 10], [8, -1, 17, -6, 2.6], [17, -6, 24, -6, 2.4],
  [34, -8, 36, -8, 12.5], [45, -12, 55, -19, 2.4],
].map(([ax, az, bx, bz, half]) => ({ a: { x: AT.x + ax, z: AT.z + az }, b: { x: AT.x + bx, z: AT.z + bz }, half }));

/** Where you come in, and where the way out is. */
export const CAVE_ENTRY = { x: AT.x - 11, z: AT.z, yaw: Math.PI / 2 };
export const CAVE_EXIT = { x: AT.x - 16, z: AT.z };
/** Where the next passage is still choked with fallen rock. */
export const CAVE_RUBBLE = { x: AT.x + 55, z: AT.z - 19 };
/** Places for loose rocks. */
export const CAVE_ROCKS = [[-7, -8], [6, 7.5], [-5, 8], [25, -17], [43, 1], [27, 2]].map(([x, z]) => ({ x: AT.x + x, z: AT.z + z }));

export const underground = (x) => x > 7300;

export function caveHeight(x, z) {
  let out = Infinity;
  for (const { a, b, half } of HOLLOWS) {
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    out = Math.min(out, Math.hypot(a.x + dx * t - x, a.z + dz * t - z) - half);
  }
  const wall = smoothstep(0, 2.2, out + (valueNoise(x / 3, z / 3, 5) - 0.5) * 1.2);
  return lerp(CAVE_FLOOR, CAVE_FLOOR + HIGH + valueNoise(x / 4, z / 4, 6) * 3, wall);
}
