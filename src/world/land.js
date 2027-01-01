/**
 * The shape of the world, as pure functions of position. Nothing is stored: the
 * same point always gives the same land. Units are metres; x is east, z is south.
 */

import { clamp, lerp, smoothstep } from '../core/math.js';
import { fbm, valueNoise } from '../core/rng.js';

export const TOWN = { x: 0, z: 0, radius: 62, height: 12 };
export const BOUNDS = { west: -1750, east: 5250, north: -2400, south: 2400 };
export const CREEPWOOD = { x: 1180, z: -880, radius: 430 };
export const MINE_X = 4700;
const FORDS = [-430, 470];

/** The road east runs along z = roadZ(x). The shaders use the same formula. */
export const roadZ = (x) =>
  smoothstep(20, 260, x) * (46 * Math.sin(x / 210 + 0.6) + 130 * Math.sin(x / 870));
/** The lane north and south runs along x = laneX(z). */
export const laneX = (z) => smoothstep(20, 220, Math.abs(z)) * (70 * Math.sin(z / 260) + 40 * Math.sin(z / 97 + 1));
/** The river Sill runs along x = riverX(z). */
export const riverX = (z) => 560 + 85 * Math.sin(z / 330) + 34 * Math.sin(z / 118 + 2);

const slopeOf = (f, v) => Math.hypot(1, (f(v + 1) - f(v - 1)) / 2);

export const riverDistance = (x, z) => Math.abs(x - riverX(z)) / slopeOf(riverX, z);

export function roadDistance(x, z) {
  const road = x < 18 || x > MINE_X + 6 ? Infinity : Math.abs(z - roadZ(x)) / slopeOf(roadZ, x);
  const lane = Math.abs(z) < 18 || Math.abs(z) > 1500 ? Infinity : Math.abs(x - laneX(z)) / slopeOf(laneX, z);
  return Math.min(road, lane);
}

export const riverBank = (x, z) => (x < riverX(z) ? 'west' : 'east');

/** 0 in the home country, 1 in the bare lands. */
export const desolation = (x, z) =>
  smoothstep(520, 2000, Math.hypot(x, z) + (valueNoise(x / 300, z / 300, 31) - 0.5) * 300);

/** 0 outside the Creepwood, 1 deep inside. */
export const creep = (x, z) =>
  1 - smoothstep(0.45, 1, Math.hypot(x - CREEPWOOD.x, z - CREEPWOOD.z) / CREEPWOOD.radius);

/** How wooded a spot is, from 0 to 1. */
export function woodland(x, z) {
  const noise = smoothstep(0.53, 0.66, fbm(x / 270, z / 270, 7, 2));
  const wild = noise * (1 - 0.8 * desolation(x, z)) * smoothstep(90, 190, Math.hypot(x, z));
  const inCreepwood = 1 - smoothstep(0.8, 1.05, Math.hypot(x - CREEPWOOD.x, z - CREEPWOOD.z) / CREEPWOOD.radius);
  return Math.max(wild, inCreepwood);
}

const ridge = (x, z, seed) => 1 - Math.abs(2 * valueNoise(x, z, seed) - 1);

// ---- the waterfall: a cliff beside the river

export const FALLS = { z: -700, x: riverX(-700) - 46, drop: 24 };

function cliff(x, z) {
  const dx = FALLS.x - x;
  const spread = Math.hypot(dx * 0.55, z - FALLS.z);
  return smoothstep(-3, 3, dx + (valueNoise(x / 7, z / 7, 9) - 0.5) * 5) * (1 - smoothstep(50, 130, spread)) * FALLS.drop;
}

/** Height of the bare land, without bridges. Water lies at 0. */
export function height(x, z) {
  const fromRoad = roadDistance(x, z);
  const rough = lerp(0.35, 1, smoothstep(4, 34, fromRoad));
  let h = 4 + fbm(x / 1000 + 9, z / 1000 + 9, 2, 2) * 42 + fbm(x / 170, z / 170, 1, 3) * 20 * rough;

  h = lerp(TOWN.height, h, smoothstep(TOWN.radius, TOWN.radius * 3, Math.hypot(x - TOWN.x, z - TOWN.z)));

  if (x > 3500) {
    const rise = smoothstep(3600, 5000, x);
    const peaks = 210 + 760 * ridge(x / 820, z / 820, 21) ** 1.4 + 240 * ridge(x / 250, z / 250, 22) + 60 * ridge(x / 90, z / 90, 23);
    h += rise * peaks * lerp(0.2, 1, smoothstep(14, 460, Math.abs(z - roadZ(Math.min(x, MINE_X + 20)))));
    if (x > MINE_X + 6) h += smoothstep(MINE_X + 6, MINE_X + 60, x) * 90;
  }

  const fromRiver = riverDistance(x, z);
  h = lerp(1.5, h, smoothstep(17, 150, fromRiver)) + cliff(x, z);
  const ford = Math.min(...FORDS.map((f) => Math.abs(z - f)));
  h = lerp(lerp(-0.3, -3, smoothstep(5, 12, ford)), h, smoothstep(9, 15, fromRiver));

  // The stream that runs from the foot of the falls to the river.
  if (x > FALLS.x + 1 && x < riverX(z) && Math.abs(z - FALLS.z) < 16) {
    const pool = Math.hypot(x - FALLS.x - 9, z - FALLS.z) - 6;
    h = lerp(-0.6, h, smoothstep(2.2, 6, Math.min(Math.abs(z - FALLS.z), Math.max(pool, 0))));
  }

  const coast = x + 1500 + (fbm(x / 240, z / 240, 12, 2) - 0.5) * 420;
  return lerp(-9, h, smoothstep(-130, 160, coast));
}

// ---- the bridge: where the road meets the river

const bridgeX = (() => {
  let x = 560;
  for (let i = 0; i < 40; i++) x = riverX(roadZ(x));
  return x;
})();
const bridgeSlope = (roadZ(bridgeX + 2) - roadZ(bridgeX - 2)) / 4;
/** `yaw` turns a model that is built along +z to lie along the road. */
export const BRIDGE = {
  x: bridgeX, z: roadZ(bridgeX), yaw: Math.atan2(1, bridgeSlope), halfLength: 23, halfWidth: 2.3,
};

function bridgeDeck(x, z) {
  const dx = x - BRIDGE.x;
  const dz = z - BRIDGE.z;
  const along = dx * Math.sin(BRIDGE.yaw) + dz * Math.cos(BRIDGE.yaw);
  const across = dx * Math.cos(BRIDGE.yaw) - dz * Math.sin(BRIDGE.yaw);
  if (Math.abs(along) > BRIDGE.halfLength || Math.abs(across) > BRIDGE.halfWidth) return -Infinity;
  return 1.3 + 2.4 * (1 - (along / BRIDGE.halfLength) ** 2);
}

/** Height that someone stands at. */
export const ground = (x, z) => Math.max(height(x, z), bridgeDeck(x, z));
export const onBridge = (x, z) => bridgeDeck(x, z) > -Infinity;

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
