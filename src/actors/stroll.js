/** Walking for people who mind their own business. */

import { clamp, damp, dampAngle, distance } from '../core/math.js';
import { deepWater } from '../world/land.js';
import { STRIDE } from './figures.js';

const ELBOW = 0.3;

/** Somebody who can be given to `stroll`. */
export const walker = (x, z, yaw = 0) => ({ x, z, yaw, stride: 0, swing: 0 });

/**
 * Takes a step toward a point, round whatever is solid.
 * @param {(x:number, z:number) => Iterable<{x,z,solid}>} [solidsNear]
 * @returns {number} metres still to go
 */
export function stroll(who, to, pace, dt, solidsNear = null) {
  const gap = distance(who, to);
  const step = Math.min(pace * dt, gap);
  let moved = 0;
  if (gap > 0.03) {
    const next = { x: who.x + ((to.x - who.x) / gap) * step, z: who.z + ((to.z - who.z) / gap) * step };
    if (solidsNear) makeWay(who, next, solidsNear);
    if (!deepWater(next.x, next.z)) {
      moved = distance(who, next);
      if (moved > step * 0.2) who.yaw = dampAngle(who.yaw, Math.atan2(next.x - who.x, next.z - who.z), 8, dt);
      Object.assign(who, next);
    }
  }
  who.stride += moved / STRIDE.folk;
  who.swing = damp(who.swing, clamp(moved / Math.max(dt, 0.001) / 3.4, 0, 1.1), 9, dt);
  return gap - step;
}

/** Stands still, turned toward something. */
export function standFacing(who, { x, z }, dt) {
  who.yaw = dampAngle(who.yaw, Math.atan2(x - who.x, z - who.z), 6, dt);
  who.swing = damp(who.swing, 0, 9, dt);
}

function makeWay(who, next, solidsNear) {
  for (const { x, z, solid } of solidsNear(next.x, next.z)) {
    const room = solid + ELBOW;
    const gap = Math.hypot(next.x - x, next.z - z);
    // A gap of nothing at all is the walker's own place in the list.
    if (!solid || gap >= room || Math.hypot(who.x - x, who.z - z) < 0.01 || gap < 0.001) continue;
    next.x = x + ((next.x - x) / gap) * room;
    next.z = z + ((next.z - z) / gap) * room;
  }
}
