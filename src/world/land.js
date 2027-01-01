/**
 * The shape of the world, as functions of position. Units are metres; x is east, z is
 * south. Every journey has its own country: `LAND` holds what makes it different, and
 * src/world/country.js fills it in. For one country the same point always gives the same land.
 */

import { clamp, lerp, smoothstep } from '../core/math.js';
import { fbm, hash2, valueNoise } from '../core/rng.js';

/** `salt` shifts all noise. `pads` are levelled spots: `{x, z, radius, y}`. */
export const LAND = { salt: 0, roads: null, pads: [], pass: { z: 0, phase: 0 } };

export const TOWN = { x: 0, z: 0, radius: 62, height: 12 };
export const BOUNDS = { west: -1750, east: 5250, north: -2400, south: 2400 };
export const CREEPWOOD = { x: 1180, z: -880, radius: 430 };
export const MINE_X = 4700;
/** Where the river is shallow enough to wade. */
export const FORDS = [-430, 1180];

/** The river Sill runs along x = riverX(z). The shaders use the same formula. */
export const riverX = (z) => 560 + 85 * Math.sin(z / 330) + 34 * Math.sin(z / 118 + 2);
const riverSlope = (z) => (riverX(z + 1) - riverX(z - 1)) / 2;
export const riverDistance = (x, z) => Math.abs(x - riverX(z)) / Math.hypot(1, riverSlope(z));
export const riverBank = (x, z) => (x < riverX(z) ? 'west' : 'east');

/** The bridge and the ferry. `yaw` points east along the crossing. */
export const BRIDGE = { x: 0, z: 0, yaw: 0, halfLength: 23, halfWidth: 2.3 };
export const FERRY = { x: 0, z: 0, yaw: 0, halfLength: 41 };
/** The river is this many times as wide at the ferry. The shaders use the same formula. */
export const riverWidth = (z) => 1 + 1.6 * Math.exp(-(((z - FERRY.z) / 110) ** 2));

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

/** The valley that leads into the mountains runs along z = passZ(x). */
export const passZ = (x) => LAND.pass.z + 120 * Math.sin(x / 270 + LAND.pass.phase) + 45 * Math.sin(x / 110 + LAND.pass.phase * 2);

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
  // Valleys follow the lines where a slow noise crosses its middle.
  const crossing = Math.abs(2 * valueNoise(wx / 620, wz / 620, salt + 3) - 1);
  return Object.assign(spot, {
    x, z, salt, wx, wz, fromTown,
    valley: (1 - smoothstep(0.04, 0.66, crossing)) * smoothstep(140, 320, fromTown),
    wild: smoothstep(420, 2300, fromTown + (valueNoise(x / 300, z / 300, salt + 31) - 0.5) * 340),
  });
}

/** 0 in the home country, 1 where nobody has ever cleared a field. */
export const wilds = (x, z) => look(x, z).wild;

/** 0 outside the Creepwood, 1 deep inside. */
export const creep = (x, z) =>
  1 - smoothstep(0.45, 1, Math.hypot(x - CREEPWOOD.x, z - CREEPWOOD.z) / CREEPWOOD.radius);

/** How boggy a spot is. Bogs lie on valley floors. */
export function bog(x, z) {
  const { valley, fromTown, wild } = look(x, z);
  if (valley < 0.5 || fromTown < 330 || x > 3500 || x < -1150) return 0;
  const wet = smoothstep(lerp(0.58, 0.47, wild), lerp(0.72, 0.63, wild), valueNoise(x / 330 + 40, z / 330, LAND.salt + 8));
  if (!wet) return 0;
  let dry = smoothstep(1.05, 1.4, Math.hypot(x - CREEPWOOD.x, z - CREEPWOOD.z) / CREEPWOOD.radius) * smoothstep(70, 170, riverDistance(x, z));
  for (const pad of LAND.pads) dry *= smoothstep(pad.radius * 1.5, pad.radius * 4, Math.hypot(x - pad.x, z - pad.z));
  return wet * smoothstep(0.5, 0.9, valley) * dry;
}

/**
 * How wooded a spot is: 0 open, 0.3 scattered trees, 0.6 forest, 1 deep forest. Toward
 * the mountains woods grow larger and deeper.
 */
export function woodland(x, z) {
  const { wild, fromTown } = look(x, z);
  const inCreepwood = 1 - smoothstep(0.8, 1.05, Math.hypot(x - CREEPWOOD.x, z - CREEPWOOD.z) / CREEPWOOD.radius);
  const edge = lerp(0.52, 0.36, wild);
  const trees = smoothstep(edge, edge + 0.27, fbm(x / 330, z / 330, LAND.salt + 7, 3)) * smoothstep(90, 200, fromTown);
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
  const { wx, wz, wild, valley, fromTown } = look(x, z);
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
  h = lerp(TOWN.height, h, smoothstep(TOWN.radius, TOWN.radius * 3.2, fromTown));

  if (x > 3500) {
    const rise = smoothstep(3600, 5000, x);
    const peaks = 190 + 640 * ridge(x / 820, z / 820, salt + 21) ** 1.4 + 240 * ridge(x / 250, z / 250, salt + 22) + 60 * ridge(x / 90, z / 90, salt + 23);
    h += rise * peaks * lerp(0.2, 1, smoothstep(14, 460, Math.abs(z - passZ(Math.min(x, MINE_X + 20)))));
    if (x > MINE_X + 6) h += smoothstep(MINE_X + 6, MINE_X + 60, x) * 90;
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
  let h = inland(x, z);
  const way = LAND.roads?.near(x, z);
  if (way) h = lerp(way.y, h, smoothstep(way.road.half + 0.8, way.road.half + 24, way.gap));
  for (const pad of LAND.pads) {
    const gap = Math.hypot(x - pad.x, z - pad.z);
    if (gap < pad.radius * 2.2) h = lerp(pad.y, h, smoothstep(pad.radius, pad.radius * 2.2, gap));
  }

  const fromRiver = riverDistance(x, z);
  const wide = riverWidth(z);
  h = lerp(1.5, h, smoothstep(2 + 15 * wide, 150 + 15 * (wide - 1), fromRiver)) + cliff(x, z);
  const ford = Math.min(...FORDS.map((f) => Math.abs(z - f)));
  h = lerp(lerp(-0.3, -3, smoothstep(5, 12, ford)), h, smoothstep(9 * wide, 15 * wide, fromRiver));

  // The stream that runs from the foot of the falls to the river.
  if (x > FALLS.x + 1 && x < riverX(z) && Math.abs(z - FALLS.z) < 16) {
    const pool = Math.hypot(x - FALLS.x - 9, z - FALLS.z) - 6;
    h = lerp(-0.6, h, smoothstep(2.2, 6, Math.min(Math.abs(z - FALLS.z), Math.max(pool, 0))));
  }

  const coast = x + 1500 + (fbm(x / 240, z / 240, 12, 2) - 0.5) * 420;
  return lerp(-9, h, smoothstep(-130, 160, coast));
}

/** Metres to the middle of the closest road, or Infinity if none is within about 40. */
export const roadDistance = (x, z) => LAND.roads?.near(x, z)?.gap ?? Infinity;

/** Metres to the edge of the closest road; below 0 on it, Infinity if none is near. */
export function roadEdge(x, z) {
  const way = LAND.roads?.near(x, z);
  return way ? way.gap - way.road.half : Infinity;
}

function bridgeDeck(x, z) {
  const dx = x - BRIDGE.x;
  const dz = z - BRIDGE.z;
  if (Math.abs(dx) > BRIDGE.halfLength + 3 || Math.abs(dz) > BRIDGE.halfLength + 3) return -Infinity;
  const along = dx * Math.sin(BRIDGE.yaw) + dz * Math.cos(BRIDGE.yaw);
  const across = dx * Math.cos(BRIDGE.yaw) - dz * Math.sin(BRIDGE.yaw);
  if (Math.abs(along) > BRIDGE.halfLength || Math.abs(across) > BRIDGE.halfWidth) return -Infinity;
  return 1.3 + 2.4 * (1 - (along / BRIDGE.halfLength) ** 2);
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
/** True on the bridge, and on the ferry's stages and raft: nothing made of straw goes there. */
export const onBridge = (x, z) => deck(x, z) > -Infinity;

/** True where the water is too deep to wade. */
export const deepWater = (x, z) => ground(x, z) < -0.7;

/** Keeps a walker inside the world. Returns true if it had to. */
export function keepInside(p) {
  const x = clamp(p.x, BOUNDS.west, BOUNDS.east);
  const z = clamp(p.z, BOUNDS.north, BOUNDS.south);
  const moved = x !== p.x || z !== p.z;
  p.x = x;
  p.z = z;
  return moved;
}
