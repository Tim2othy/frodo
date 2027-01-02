/** Thickets: undergrowth tall enough to hide in. Also pure functions of position. */

import { TAU, lerp, smoothstep } from '../core/math.js';
import { valueNoise } from '../core/rng.js';
import { CITY, CREEPWOOD, LAND, TOWN, bog, height, riverGap, roadEdge, wilds, woodland } from './land.js';
import { underground } from './caves.js';
import { DENS, DEN_CLEARING, PLACES } from './places.js';

/** Around the village and the city everything is trimmed this far out. */
const TRIMMED = 30;
/** Ripe wheat hides you like a thicket does. */
const STANDING_WHEAT = 0.85;
const open = PLACES.filter((p) => !['creepwood', 'town', 'city'].includes(p.id));

/** How thick the undergrowth is, from 0 to 1. It lines the roads and fills woods and bogs. */
export function thicket(x, z) {
  if (underground(x)) return 0;
  if ([TOWN, CITY].some((place) => Math.hypot(x - place.x, z - place.z) < place.radius + TRIMMED) || riverGap(x, z) < 20) return 0;
  if (LAND.farms?.tilled(x, z)) return LAND.farms.ripe(x, z) ? STANDING_WHEAT : 0;
  const road = roadEdge(x, z);
  const clear = smoothstep(2.4, 5, road);
  const verge = clear * (1 - smoothstep(30, 40, road));
  const wet = bog(x, z);
  const woods = Math.max(smoothstep(0.3, 0.65, woodland(x, z)), smoothstep(0.2, 0.5, wet) * 0.9) * clear;
  if (verge < 0.05 && woods < 0.05) return 0;
  if (Math.hypot(x - CREEPWOOD.x, z - CREEPWOOD.z) < CREEPWOOD.radius * 1.05) return 0;
  if (open.some((p) => Math.hypot(x - p.x, z - p.z) < p.radius * 0.8)) return 0;
  if (DENS.some((den) => Math.hypot(x - den.x, z - den.z) < DEN_CLEARING)) return 0;
  const patch = valueNoise(x / 27, z / 27, 41);
  const gap = lerp(0.36, 0.46, wilds(x, z));
  return Math.max(verge, woods) * smoothstep(gap - 0.05, gap + 0.05, patch);
}

/** True where someone on foot can't be seen from a few steps away. */
export const inThicket = (x, z) => thicket(x, z) > 0.5;

/** True where bushes, trees or rising ground keep the wind off. */
export function windbreak(x, z) {
  const here = height(x, z);
  let shelter = 0;
  for (let i = 0; i < 8; i++) {
    const at = (far) => [x + Math.sin((i / 8) * TAU) * far, z + Math.cos((i / 8) * TAU) * far];
    const green = [5, 10].some((far) => Math.max(thicket(...at(far)), woodland(...at(far))) > 0.5);
    if (green || height(...at(16)) > here + 3) shelter++;
  }
  return shelter >= 3;
}

/** How much greenery stands between two points, from 0 to 1. */
export function screen(from, to) {
  let sum = 0;
  for (const t of [0.2, 0.4, 0.6, 0.8]) {
    const [x, z] = [lerp(from.x, to.x, t), lerp(from.z, to.z, t)];
    sum += Math.max(thicket(x, z), woodland(x, z) * 0.6);
  }
  return sum / 4;
}
