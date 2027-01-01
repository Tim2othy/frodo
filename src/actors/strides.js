/** How trolls and goblins get about: round trunks, and never where they don't want to go. */

import { clamp, damp, dampAngle, distance } from '../core/math.js';
import { ground } from '../world/land.js';

const WAYS_ROUND = [0, 0.5, -0.5, 1, -1, 1.7, -1.7];

export const headingTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

/**
 * One step toward `goal`. Stands still if `speed` is 0.
 * @param {{allows:(x:number, z:number) => boolean, solidsNear:(x:number, z:number) => Iterable<{x,z,solid}>, girth:number, stride:number}} build
 *   `stride` is the distance covered by one radian of the walk
 */
export function strideTo(who, goal, speed, dt, { allows, solidsNear, girth, stride }) {
  const before = { x: who.x, z: who.z };
  const step = Math.min(speed * dt, distance(who, goal));
  const way = headingTo(who, goal);
  for (const turn of step > 0.0001 ? WAYS_ROUND : []) {
    const next = { x: who.x + Math.sin(way + turn) * step, z: who.z + Math.cos(way + turn) * step };
    for (const { x, z, solid } of solidsNear(next.x, next.z)) {
      const gap = Math.hypot(next.x - x, next.z - z);
      if (!solid || gap >= solid + girth || gap < 0.001) continue;
      next.x = x + ((next.x - x) / gap) * (solid + girth);
      next.z = z + ((next.z - z) / gap) * (solid + girth);
    }
    if (!allows(next.x, next.z)) continue;
    Object.assign(who, next);
    break;
  }
  const moved = distance(before, who);
  if (moved > 0.4 * dt) who.yaw = dampAngle(who.yaw, headingTo(before, who), 8, dt);
  who.y = damp(who.y, ground(who.x, who.z), 14, dt);
  who.stride += moved / stride;
  who.swing = damp(who.swing, clamp(moved / Math.max(dt, 0.001) / 3.5, 0, 1), 9, dt);
}
