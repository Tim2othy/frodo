/** Round walls that stop you, except where they have a gap: two houses you can enter, and the city. */

import { distance } from '../core/math.js';
import { CITY_WALL, GATE_YAWS, MAP_HOUSE } from './city.js';
import { HOME } from './places.js';

/** Houses you can go into. The roof is a model of its own, and hidden while you are inside. */
export const ROOMS = [{ ...HOME, roof: 'homeRoof' }, { ...MAP_HOUSE, roof: 'mapRoof' }];
const DOORWAY = 1.1;
/** `gaps` are headings from the middle, with half their width in metres. */
const RINGS = [
  ...ROOMS.map(({ x, z, radius, door }) => ({ x, z, radius, thick: 0.24, gaps: [{ at: door, half: DOORWAY }] })),
  { ...CITY_WALL, gaps: GATE_YAWS.map((at) => ({ at, half: CITY_WALL.gate })) },
];

/** The house that a point is in, if any. */
export const roomAt = (spot) => ROOMS.find((room) => distance(spot, room) < room.radius) ?? null;
/** Metres to the closest such house; below 0 inside. */
export const roomGap = (spot) => Math.min(...ROOMS.map((room) => distance(spot, room) - room.radius));

/** How deep somebody of radius `body` stands in a wall, and how far to the side of its closest gap. Null if they don't. */
function stuckIn(ring, { x, z }, body) {
  const far = distance(ring, { x, z });
  const deep = ring.thick / 2 + body - Math.abs(far - ring.radius);
  if (deep <= 0) return null;
  const heading = Math.atan2(x - ring.x, z - ring.z);
  const offs = ring.gaps.map(({ at, half }) => {
    const off = Math.atan2(Math.sin(heading - at), Math.cos(heading - at)) * far;
    return { at, side: Math.sign(off), free: half - body, past: Math.abs(off) - (half - body) };
  });
  const gap = offs.reduce((a, b) => (a.past < b.past ? a : b));
  return gap.past > 0 ? { far, deep, heading, gap } : null;
}

export const inWall = (x, z, body) => RINGS.some((ring) => stuckIn(ring, { x, z }, body));

/** Moves `next` out of any wall: back to the side that `from` is on, or along the wall into its gap. */
export function offWalls(next, from, body) {
  for (const ring of RINGS) {
    const stuck = stuckIn(ring, next, body);
    if (!stuck) continue;
    let { far, heading } = stuck;
    const { gap, deep } = stuck;
    if (gap.past < deep) heading = gap.at + (gap.side * gap.free) / far;
    else far = ring.radius + (ring.thick / 2 + body) * (distance(from, ring) < ring.radius ? -1 : 1);
    next.x = ring.x + Math.sin(heading) * far;
    next.z = ring.z + Math.cos(heading) * far;
  }
}

/** Where to go first on the way to `to`: if a wall is in between, to its best gap and then through it. */
export function wayThrough(from, to) {
  for (const ring of RINGS) {
    const [here, there] = [from, to].map((spot) => distance(spot, ring) - ring.radius);
    if (here * there >= 0) continue;
    const at = (gap, out) => ({ x: ring.x + Math.sin(gap.at) * (ring.radius + out), z: ring.z + Math.cos(gap.at) * (ring.radius + out) });
    const detour = (gap) => distance(from, at(gap, 0)) + distance(at(gap, 0), to);
    const gap = ring.gaps.reduce((a, b) => (detour(a) < detour(b) ? a : b));
    const aside = Math.abs((from.x - ring.x) * Math.cos(gap.at) - (from.z - ring.z) * Math.sin(gap.at));
    const clear = ring.thick + 3;
    return aside < gap.half - 1 ? at(gap, Math.sign(there) * clear) : at(gap, Math.sign(here) * clear);
  }
  return to;
}
