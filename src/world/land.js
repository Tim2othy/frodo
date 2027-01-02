/**
 * The shape of the world, as functions of position. Units are metres; x is east, z is
 * south. The rough plan is in src/world/plan.js. `LAND` holds what grows from the seed, and
 * src/world/country.js fills it in. The same seed always gives the same land.
 */

import { clamp, course, lerp, smoothstep } from '../core/math.js';
import { fbm, hash2, valueNoise } from '../core/rng.js';
import { CITY_AT, planned } from './plan.js';
import { alongPiece } from './lines.js';
import { FOOT, crest, cutCleft, cutSaddle, inRange, lean, rangeRise } from './range.js';
import { caveHeight, underground } from './caves.js';

/** `salt` shifts all noise. `pads` are levelled spots: `{x, z, radius, y}`. */
export const LAND = { salt: 0, roads: null, rivers: null, sill: null, farms: null, pads: [] };

export const TOWN = { x: 0, z: 0, radius: 92, height: 12 };
export const CITY = { ...CITY_AT, radius: 128, height: 15 };
const SETTLED = [TOWN, CITY];
/** Ground that is trodden all over: around the well, and in the middle of the city. */
export const SQUARES = [{ x: TOWN.x, z: TOWN.z, radius: 11 }, { x: CITY.x, z: CITY.z, radius: 27 }];
export const BOUNDS = { west: -2950, east: 6600, north: -4200, south: 6800 };
export const CREEPWOOD = { x: 1180, z: -880, radius: 430 };
/** Where the Sill is shallow enough to wade. */
export const FORDS = [-2650, -430, 1180];

/**
 * The valley of the river Sill runs along x = riverX(z). The water loops about it, and runs
 * right on it at the crossings: `LAND.sill`. All other rivers are in `LAND.rivers`. It rises
 * on the northern moor, passes Puddlewick, and turns away south-west to the sea.
 */
const sillBend = (z, long, salt) => 2 * valueNoise(z / long, 0.5, salt) - 1;
export const SILL_SPRING = -2900;
export const riverX = course(
  [[-6000, 950], [SILL_SPRING, 950], [-2650, 620], [-2100, -80], [-1500, 680], [-700, 470], [0, 560], [900, 520], [1450, 950], [1950, 600], [2300, -350], [2750, -700], [3100, -1800], [3500, -3100], [8000, -3100]],
  // It bends less between the village and your friends.
  (z) => (0.35 + 0.65 * smoothstep(600, 1700, Math.abs(z - 200))) * (150 * sillBend(z, 640, 90) + 100 * sillBend(z, 330, 91)) + 75 * sillBend(z, 150, 92) + 30 * sillBend(z, 61, 93),
);
const riverSlope = (z) => (riverX(z + 1) - riverX(z - 1)) / 2;

/** The bridge and the ferry over the Sill. `yaw` points east along the crossing. */
export const BRIDGE = { x: 0, z: 0, yaw: 0, halfLength: 23, halfWidth: 2.3, rise: 2.4 };
/** All bridges: this one, and those over other rivers. `kind` is set on the ways over the Mickle. */
export const BRIDGES = [BRIDGE];
export const FERRY = { x: 0, z: 0, yaw: 0, halfLength: 41 };
/** The Sill is this many times as wide at the ferry. */
export const sillWidth = (z) => lerp(0.35, 1, smoothstep(SILL_SPRING, SILL_SPRING + 900, z)) + 1.6 * Math.exp(-(((z - FERRY.z) / 110) ** 2));
/** Metres to the middle of the Sill. Far from it, only roughly. */
function sillDistance(x, z) {
  let least = Infinity;
  for (const piece of LAND.sill?.index.at(x, z) ?? []) {
    least = Math.min(least, Math.hypot(piece.a.x + piece.dx * alongPiece(piece, x, z) - x, piece.a.z + piece.dz * alongPiece(piece, x, z) - z));
  }
  if (least < Infinity) return least;
  const rough = Math.abs(x - riverX(z)) / Math.hypot(1, riverSlope(z));
  return LAND.sill ? Math.max(190, rough) : rough;
}
/** The same, as if the Sill were equally wide everywhere. */
export const sillGap = (x, z) => sillDistance(x, z) / sillWidth(z);

/** The closest river of all. The last point is remembered. */
const water = { x: NaN, z: NaN, rivers: null };
function nearWater(x, z) {
  const { rivers } = LAND;
  if (water.x === x && water.z === z && water.rivers === rivers && water.ferry === FERRY.z) return water;
  const [sill, wideSill] = [sillDistance(x, z), sillWidth(z)];
  const other = rivers?.near(x, z) ?? null;
  const closer = other && other.gap / other.wide < sill / wideSill;
  return Object.assign(water, { x, z, rivers, ferry: FERRY.z, sill, wideSill, other, gap: closer ? other.gap : sill, wide: closer ? other.wide : wideSill });
}

/** Metres to the middle of the closest river. */
export const riverDistance = (x, z) => nearWater(x, z).gap;
/** The same, as if all rivers were as wide as the Sill: below 12 there is water. */
export function riverGap(x, z) {
  const { gap, wide } = nearWater(x, z);
  return gap / wide;
}
/** True if somebody would get wet feet on the straight way from `a` to `b`. */
export function waterBetween(a, b) {
  const steps = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / 4);
  for (let i = 0; i <= steps; i++) if (riverGap(lerp(a.x, b.x, i / steps), lerp(a.z, b.z, i / steps)) < 9) return true;
  return false;
}

/**
 * A landing stage on each bank of the ferry, in metres from the middle of the river: it is
 * `low` from its tip to `foot`, and rises to `high` at `top`, where the bank begins.
 */
export const STAGE = { tip: 28, foot: 30, top: 38.5, end: 41.5, halfWidth: 1.7, low: 0.72, high: 1.6 };
/** The raft's deck. `along` is how far east of the middle it is. src/systems/ferry.js moves it. */
export const RAFT = { along: -24, y: 0.5, halfLength: 4, halfWidth: 2.1 };

/** A point on a crossing: metres east along it, and metres to its right. */
export function onCrossing({ x, z, yaw }, along, across = 0) {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  return { x: x + s * along - c * across, z: z + c * along + s * across };
}

/** The same the other way round: where a point lies as seen from the crossing. */
export function alongCrossing({ x: cx, z: cz, yaw }, { x, z }) {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  return { along: (x - cx) * s + (z - cz) * c, across: (z - cz) * s - (x - cx) * c };
}

/** Puts a crossing square over the river at `z`. */
export function spanRiver(crossing, z) {
  Object.assign(crossing, { x: riverX(z), z, yaw: Math.atan2(1, -riverSlope(z)) });
}

// ---- fields: how wild, wooded and wet a spot is, each from 0 to 1

/** What several fields need at the same point. The last point is remembered. */
const spot = { x: NaN, z: NaN, salt: NaN };
function look(x, z) {
  const { salt } = LAND;
  if (spot.x === x && spot.z === z && spot.salt === salt) return spot;
  // Bending the coordinates keeps hills and valleys from lining up.
  const wx = x + (valueNoise(x / 290, z / 290, salt + 1) - 0.5) * 170;
  const wz = z + (valueNoise(x / 290, z / 290, salt + 2) - 0.5) * 170;
  const fromTown = Math.hypot(x - TOWN.x, z - TOWN.z);
  const fromCity = Math.hypot(x - CITY.x, z - CITY.z);
  // The plan has soft borders that wander.
  const plan = planned(x + (valueNoise(x / 410, z / 410, salt + 33) - 0.5) * 340, z + (valueNoise(x / 410, z / 410, salt + 34) - 0.5) * 340);
  // Valleys follow the lines where a slow noise crosses its middle.
  const crossing = Math.abs(2 * valueNoise(wx / 620, wz / 620, salt + 3) - 1);
  return Object.assign(spot, {
    x, z, salt, wx, wz, fromTown, fromCity, plan,
    valley: (1 - smoothstep(0.04, 0.66, crossing)) * smoothstep(140, 320, fromTown) * smoothstep(200, 420, fromCity),
    wild: plan.wild * smoothstep(150, 500, fromTown),
  });
}

/** 0 in the home country, 1 where nobody has ever cleared a field. */
export const wilds = (x, z) => look(x, z).wild;

/** 0 outside the Creepwood, 1 deep inside. */
export const creep = (x, z) =>
  1 - smoothstep(0.45, 1, Math.hypot(x - CREEPWOOD.x, z - CREEPWOOD.z) / CREEPWOOD.radius);

/** How boggy a spot is. Bogs lie on valley floors. */
export function bog(x, z) {
  const { valley, fromTown, fromCity, wild, plan } = look(x, z);
  const floor = lerp(0.5, 0.2, plan.wet);
  if (valley < floor || fromTown < 330 || fromCity < 330 || x > 3500 || plan.sea > 0.1) return 0;
  const dryer = lerp(0.19, -0.2, plan.wet) + 0.3 * smoothstep(3200, 3450, x);
  const wet = smoothstep(lerp(0.58, 0.47, wild) + dryer, lerp(0.72, 0.63, wild) + dryer, valueNoise(x / 330 + 40, z / 330, LAND.salt + 8));
  if (!wet) return 0;
  let dry = smoothstep(1.05, 1.4, Math.hypot(x - CREEPWOOD.x, z - CREEPWOOD.z) / CREEPWOOD.radius) * smoothstep(70, 170, riverDistance(x, z));
  for (const pad of LAND.pads) dry *= smoothstep(pad.radius * 1.5, pad.radius * 4, Math.hypot(x - pad.x, z - pad.z));
  return wet * smoothstep(floor, floor + 0.4, valley) * dry;
}

/** How wooded a spot is: 0 open, 0.3 scattered trees, 0.6 forest, 1 deep forest. */
export function woodland(x, z) {
  const { fromTown, fromCity, plan } = look(x, z);
  if (LAND.farms?.tilled(x, z)) return 0;
  const inCreepwood = 1 - smoothstep(0.8, 1.05, Math.hypot(x - CREEPWOOD.x, z - CREEPWOOD.z) / CREEPWOOD.radius);
  const edge = lerp(0.68, 0.14, plan.wood);
  const trees = smoothstep(edge, edge + 0.27, fbm(x / 330, z / 330, LAND.salt + 7, 3)) * smoothstep(110, 230, fromTown) * smoothstep(CITY.radius + 20, CITY.radius + 130, fromCity);
  return Math.max(trees * (1 - 0.8 * bog(x, z)), inCreepwood);
}

/** How deep in old, wild forest a spot is. Wolves live by this. */
export const deepWood = (x, z) => smoothstep(0.55, 0.95, woodland(x, z)) * lerp(0.3, 1, wilds(x, z)) * (1 - creep(x, z));

// ---- height

const ridge = (x, z, seed) => 1 - Math.abs(2 * valueNoise(x, z, seed) - 1);

/** Round hills, at most one in each square of a loose grid. */
function knoll(x, z, salt) {
  const size = 290;
  const cx = Math.floor(x / size);
  // Every second column is shifted, which hides the grid.
  const shifted = z + (cx & 1) * size * 0.5;
  const cz = Math.floor(shifted / size);
  const roll = hash2(cx, cz, salt + 41);
  if (roll < 0.38) return 0;
  const radius = 48 + hash2(cx, cz, salt + 42) * 72;
  const middle = (cell, seed) => cell * size + radius + hash2(cx, cz, salt + seed) * (size - 2 * radius);
  const gap = Math.hypot(x - middle(cx, 43), shifted - middle(cz, 44)) / radius;
  return gap < 1 ? (1 - gap * gap) ** 2 * radius * (0.13 + (roll - 0.38) * 0.24) : 0;
}

/** The land before roads, levelled spots and the river. */
export function inland(x, z) {
  const { salt } = LAND;
  const { wx, wz, wild, valley } = look(x, z);
  const swell = 9 + valueNoise(wx / 950, wz / 950, salt + 4) * 30;
  const downs = smoothstep(0.3, 0.95, valueNoise(wx / 210, wz / 210, salt + 5)) * lerp(19, 40, wild);
  let h = swell + downs + knoll(wx, wz, salt) * (1 - 0.6 * valley) + (fbm(x / 62, z / 62, salt + 6, 2) - 0.5) * lerp(3, 8, wild);
  h = lerp(h, 5 + swell * 0.22, valley * 0.88);

  // Out in the wilds some slopes break into ledges.
  const broken = wild * smoothstep(0.56, 0.7, valueNoise(x / 260, z / 260, salt + 9)) * (1 - valley);
  if (broken > 0.01) {
    const t = h / 8;
    h = lerp(h, (Math.floor(t) + smoothstep(0.3, 0.7, t - Math.floor(t))) * 8, broken * 0.8);
  }

  const wet = bog(x, z);
  if (wet > 0) h = lerp(h, 0.42 + (fbm(x / 11, z / 11, salt + 10, 2) - 0.5) * 2.4, smoothstep(0.15, 0.7, wet));
  for (const place of SETTLED) h = lerp(place.height, h, smoothstep(place.radius, place.radius * 2.6, Math.hypot(x - place.x, z - place.z)));

  if (inRange(x, z)) {
    const peaks = 190 + 640 * ridge(x / 820, z / 820, salt + 21) ** 1.4 + 240 * ridge(x / 250, z / 250, salt + 22) + 60 * ridge(x / 90, z / 90, salt + 23);
    h = cutSaddle(x, z, h + rangeRise(x, z, peaks));
  }
  return h;
}

// ---- the waterfall: a cliff beside the river

export const FALLS = { z: -700, x: riverX(-700) - 46, drop: 24 };

function cliff(x, z) {
  const dx = FALLS.x - x;
  const spread = Math.hypot(dx * 0.55, z - FALLS.z);
  if (spread > 130) return 0;
  return smoothstep(-3, 3, dx + (valueNoise(x / 7, z / 7, 9) - 0.5) * 5) * (1 - smoothstep(50, 130, spread)) * FALLS.drop;
}

/** Height of the bare land, without bridges. Water lies at 0. */
export function height(x, z) {
  if (underground(x)) return caveHeight(x, z);
  let h = cutCleft(x, z, inland(x, z), inland);
  const way = LAND.roads?.near(x, z);
  if (way) h = lerp(way.y, h, smoothstep(way.road.half + 0.8, way.road.half + (way.road.shoulder ?? 24), way.gap));
  for (const pad of LAND.pads) {
    if (Math.abs(x - pad.x) > pad.radius * 2.2) continue;
    const gap = Math.hypot(x - pad.x, z - pad.z);
    if (gap < pad.radius * 2.2) h = lerp(pad.y, h, smoothstep(pad.radius, pad.radius * 2.2, gap));
  }

  // Every river lies in a valley.
  const { sill, wideSill, other } = nearWater(x, z);
  let valley = smoothstep(2 + 15 * wideSill, 150 + 15 * (wideSill - 1), sill);
  // High in the mountains a river has no valley, only a gorge.
  const gorge = 1 - 0.9 * (1 - smoothstep(0.45, 0.85, Math.abs(x - crest(z)) / (FOOT * lean(z))));
  if (other) valley *= smoothstep(2 + 15 * other.wide, 2 + 15 * other.wide + 145 * Math.min(1, other.wide * 1.2) * gorge, other.gap);
  h = lerp(1.5, h, valley) + cliff(x, z);
  const ford = Math.min(...FORDS.map((f) => Math.abs(z - f)));
  h = lerp(lerp(-0.3, -3, smoothstep(5, 12, ford)), h, smoothstep(9 * wideSill, 15 * wideSill, sill));
  // Close to its spring you can wade through a stream.
  if (other) h = lerp(lerp(-0.45, -2.6, smoothstep(0.36, 0.5, other.wide)), h, smoothstep(9 * other.wide, 15 * other.wide, other.gap));

  // The stream that runs from the foot of the falls to the river.
  if (x > FALLS.x + 1 && x < riverX(z) && Math.abs(z - FALLS.z) < 16) {
    const pool = Math.hypot(x - FALLS.x - 9, z - FALLS.z) - 6;
    h = lerp(-0.6, h, smoothstep(2.2, 6, Math.min(Math.abs(z - FALLS.z), Math.max(pool, 0))));
  }

  const { sea } = look(x, z).plan;
  if (!sea) return h;
  const coast = (0.5 - sea) * 400 + (fbm(x / 240, z / 240, 12, 2) - 0.5) * 300 * Math.min(1, sea * 5);
  return lerp(-9, h, smoothstep(-130, 160, coast));
}

/** True in the open sea, and false in a river or a bog. */
export const isSea = (x, z) => look(x, z).plan.sea > 0.35 && height(x, z) < 0;

/** Metres to the middle of the closest road, or Infinity if none is within about 40. */
export const roadDistance = (x, z) => LAND.roads?.near(x, z)?.gap ?? Infinity;

/** Metres to the edge of the closest road; below 0 on it, Infinity if none is near. */
export function roadEdge(x, z) {
  const way = LAND.roads?.near(x, z);
  return way ? way.gap - way.road.half : Infinity;
}

function bridgeDeck(x, z) {
  for (const bridge of BRIDGES) {
    const [dx, dz] = [x - bridge.x, z - bridge.z];
    if (Math.abs(dx) > bridge.halfLength + 3 || Math.abs(dz) > bridge.halfLength + 3) continue;
    const { along, across } = alongCrossing(bridge, { x, z });
    if (Math.abs(along) > bridge.halfLength || Math.abs(across) > bridge.halfWidth) continue;
    return 1.3 + bridge.rise * (1 - (along / bridge.halfLength) ** 2);
  }
  return -Infinity;
}

/** The landing stages and the raft, wherever it is now. */
function ferryDeck(x, z) {
  if (Math.abs(z - FERRY.z) > STAGE.end || Math.abs(x - FERRY.x) > STAGE.end) return -Infinity;
  const { along, across } = alongCrossing(FERRY, { x, z });
  const out = Math.abs(along);
  if (Math.abs(across) <= STAGE.halfWidth && out >= STAGE.tip && out <= STAGE.end) {
    return lerp(STAGE.low, STAGE.high, clamp((out - STAGE.foot) / (STAGE.top - STAGE.foot), 0, 1));
  }
  return Math.abs(across) <= RAFT.halfWidth && Math.abs(along - RAFT.along) <= RAFT.halfLength + 0.01 ? RAFT.y : -Infinity;
}

const deck = (x, z) => Math.max(bridgeDeck(x, z), ferryDeck(x, z));

/** Height that someone stands at. */
export const ground = (x, z) => Math.max(height(x, z), deck(x, z));
/** True on a bridge, and on the ferry's stages and raft: nothing made of straw goes there. */
export const onBridge = (x, z) => deck(x, z) > -Infinity;

/** True where the water is too deep to wade. */
export const deepWater = (x, z) => ground(x, z) < -0.7;

/**
 * True where the rock, in the mountains or in the caves, is too steep to climb any higher:
 * `limit` is metres up per metre along. Going down or along it is another matter.
 */
export function tooSteep(x, z, limit) {
  if (!underground(x) && !inRange(x, z)) return false;
  if (deck(x, z) > -Infinity) return false;
  return Math.hypot(height(x + 0.7, z) - height(x - 0.7, z), height(x, z + 0.7) - height(x, z - 0.7)) / 1.4 > limit;
}

/** Keeps a walker inside the world. Returns true if it had to. */
export function keepInside(p) {
  if (underground(p.x)) return false;
  const x = clamp(p.x, BOUNDS.west, BOUNDS.east);
  const z = clamp(p.z, BOUNDS.north, BOUNDS.south);
  const moved = x !== p.x || z !== p.z;
  p.x = x;
  p.z = z;
  return moved;
}
