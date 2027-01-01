/**
 * Lays out the country of one journey from its seed: where the river is crossed, how the
 * roads run, and where people live along them.
 *
 * Four roads leave Puddlewick. The main one crosses the bridge and swings north and south
 * on its way to the mountains. Smaller ones link up with it or just end somewhere.
 */

import { TAU, lerp, smoothstep } from '../core/math.js';
import { createRng, valueNoise } from '../core/rng.js';
import {
  BOUNDS, BRIDGE, CREEPWOOD, FALLS, FERRY, FORDS, LAND, MINE_X, TOWN, bog, height, inland,
  onCrossing, passZ, riverDistance, riverWidth, riverX, spanRiver, woodland,
} from './land.js';
import { PADDOCK, WAITING, beside, placeById, settle } from './places.js';
import { Roads, Surveyor } from './roads.js';

/** For a road that should go on rather than turn back along itself. */
const ONWARD = 1.6;

/** The first steps out of Puddlewick, between the houses. */
const GATES = {
  east: [[12, 0], [30, -2], [48, -4], [66, -4], [92, -4]],
  north: [[0, -12], [-4, -30], [-5, -62], [-5, -92]],
  west: [[-12, 0], [-30, 3], [-46, 4], [-66, 4], [-92, 4]],
  south: [[1, 12], [-1, 26], [-6, 40], [-10, 54], [-10, 66], [-10, 92]],
};

const mineAt = () => ({ x: MINE_X, z: passZ(MINE_X) });

export function createCountry(seed) {
  const rng = createRng(Math.imul(seed, 7919) + 13);
  Object.assign(LAND, { salt: seed * 101, roads: null, pads: [], pass: { z: rng.range(-420, 420), phase: rng.range(0, TAU) } });
  spanRiver(BRIDGE, rng.range(-130, 130));
  spanRiver(FERRY, rng.range(500, 640));

  const roads = new Roads(BOUNDS);
  const surveyor = new Surveyor(roads, surveyed);
  const level = (x, z) => inland(x, z);
  const lay = (points, size) => surveyor.lay(points, size, level);
  const connect = (from, to, size, share) => surveyor.connect(from, to, size, level, share);
  const near = (x, z, reach = 90) => levelSpot({ x, z }, reach, rng);
  /** A spot for a house. No road may run over it or round its back. */
  const site = (x, z) => {
    const place = near(x, z, 115);
    surveyor.close(place, 46);
    return place;
  };
  /** A track that ends at the door of such a house. */
  const approach = (from, place, door) => {
    place.yaw = Math.atan2(from.x - place.x, from.z - place.z);
    const end = beside(place, 0, 52);
    lay([beside(place, 0, door), end], 'small');
    connect(from, end, 'small');
  };
  /** Where a crossing meets the road on its west (-1) or east (1) side. */
  const landing = (crossing, side) => onCrossing(crossing, side * crossing.landing);

  // Out of the village, and over the river
  const gate = {};
  for (const [way, points] of Object.entries(GATES)) {
    const corners = points.map(([x, z]) => ({ x, z }));
    lay(corners, way === 'east' || way === 'south' ? 'big' : 'small');
    gate[way] = corners[corners.length - 1];
  }
  surveyor.close(TOWN, TOWN.radius + 14);
  BRIDGE.landing = 56;
  FERRY.landing = 78;
  const ford = { x: riverX(FORDS[0]), z: FORDS[0], yaw: TAU / 4, landing: 56 };
  lay([landing(BRIDGE, -1), onCrossing(BRIDGE, 0), landing(BRIDGE, 1)], 'big');
  for (const side of [-1, 1]) {
    lay([landing(FERRY, side), onCrossing(FERRY, side * FERRY.halfLength)], 'big');
    lay([landing(ford, side), onCrossing(ford, side * 20)], 'small');
  }

  // This side of the river: everything here is on the map from the start
  const east = near(rng.range(260, 340), rng.range(-70, 90), 50);
  const north = near(rng.range(-60, 130), rng.range(-460, -380));
  const south = near(rng.range(90, 230), rng.range(360, 440));
  const west = near(rng.range(-680, -520), rng.range(-170, 190));
  const sitters = site(rng.range(60, 300), rng.range(600, 720));
  connect(gate.east, east, 'big');
  connect(east, landing(BRIDGE, -1), 'big');
  connect(gate.south, south, 'big');
  connect(south, landing(FERRY, -1), 'big');
  connect(gate.north, north, 'small');
  connect(north, landing(ford, -1), 'small');
  connect(gate.west, west, 'small');
  connect(west, { x: -1408, z: 130 }, 'small');
  approach(south, sitters, 11);
  connect(east, rng.chance(0.5) ? south : north, 'small');
  connect(west, rng.chance(0.5) ? south : north, 'small');
  connect(north, near(rng.range(-500, 100), rng.range(-1500, -1150), 200), 'small');
  connect(north, { x: FALLS.x - 50, z: FALLS.z + 40 }, 'small');

  // Over the river: the main road swings from side to side on its way to the mountains
  const first = near(rng.range(790, 850), BRIDGE.z + rng.range(-70, 70), 60);
  const turn = rng.chance(0.5) ? 1 : -1;
  const swing = [[1290, 260, 400], [1860, 320, 760], [2460, 340, 800], [3060, 260, 620]];
  const stops = swing.map(([x, least, most], i) => near(x + rng.range(-90, 90), turn * (i % 2 ? -1 : 1) * rng.range(least, most)));
  const mouth = { x: 3580, z: passZ(3580) };
  const main = [landing(BRIDGE, 1), first, ...stops, mouth];
  for (let i = 0; i + 1 < main.length; i++) connect(main[i], main[i + 1], 'big', ONWARD);
  lay(Array.from({ length: 57 }, (_, i) => ({ x: lerp(mouth.x, MINE_X - 2, i / 56), z: passZ(lerp(mouth.x, MINE_X - 2, i / 56)) })), 'small');

  // From the ferry: a quieter way, further south
  const forge = site(rng.range(1010, 1230), rng.range(660, 820));
  const ferryside = near(rng.range(830, 930), FERRY.z + rng.range(-60, 60), 60);
  const lower = [[1560, 800, 1050], [2250, 800, 1250], [2900, 750, 1150]].map(([x, a, b]) => near(x + rng.range(-110, 110), rng.range(a, b)));
  connect(landing(FERRY, 1), ferryside, 'big');
  connect(ferryside, first, 'big');
  connect(ferryside, lower[0], 'small');
  connect(lower[0], lower[1], 'small');
  connect(lower[1], lower[2], 'small');
  connect(lower[2], stops[3], 'small');
  approach(ferryside, forge, 15);

  // And one in the north, round the Creepwood
  const upper = [[1800, -1250, -950], [2450, -1300, -850], [3000, -1150, -700]].map(([x, a, b]) => near(x + rng.range(-110, 110), rng.range(a, b)));
  connect(landing(ford, 1), first, 'small');
  connect(stops[1], upper[0], 'small');
  connect(upper[0], upper[1], 'small');
  connect(upper[1], upper[2], 'small');
  connect(upper[2], stops[3], 'small');
  for (const [a, b] of [[stops[0], lower[0]], [stops[2], lower[1]], [stops[2], upper[1]], [stops[1], lower[0]]]) if (rng.chance(0.6)) connect(a, b, 'small');
  // Tracks that lead nowhere in particular
  for (let i = 0; i < 4; i++) {
    const from = rng.pick([...stops, ...lower, ...upper]);
    connect(from, near(from.x + rng.range(-420, 420), from.z + rng.range(-420, 420), 120), 'small');
  }
  LAND.roads = roads;

  // People, and what they built
  const pad = (at, radius) => LAND.pads.push({ x: at.x, z: at.z, radius, y: Math.max(3, height(at.x, at.z)) });
  const cottage = roadside(rng, main[0], first, 0.35, 0.9, 30);
  const camp = roadside(rng, stops[0], stops[1], 0.25, 0.7, 15);
  const halfway = roadside(rng, stops[2], stops[3], 0.3, 0.8, 18);
  settle('bridge', BRIDGE);
  settle('ferry', onCrossing(FERRY, -FERRY.halfLength - 6));
  settle('mine', mineAt());
  settle('sitters', sitters);
  settle('forge', forge);
  settle('cottage', cottage);
  settle('camp', camp);
  settle('halfway', halfway);
  for (const [at, radius] of [[sitters, 11], [forge, 12], [cottage, 12], [camp, 9], [halfway, 11]]) pad(at, radius);

  Object.assign(WAITING[0], beside(cottage, 2.2, 5.2), { yaw: cottage.yaw + 0.5 });
  Object.assign(WAITING[1], beside(cottage, 4.4, 4.2), { yaw: cottage.yaw - 0.9 });
  Object.assign(PADDOCK, beside(cottage, 14, 4));
}

const nearCreepwood = (x, z) => Math.hypot(x - CREEPWOOD.x, z - CREEPWOOD.z) < CREEPWOOD.radius + 40;

/** What the surveyor asks about a spot. */
function surveyed(x, z) {
  const y = height(x, z);
  const blocked = riverDistance(x, z) < 15 * riverWidth(z) + 24 || y < -1.5 || y > 300 || nearCreepwood(x, z);
  // A little whim, so that no road is quite the shortest.
  const whim = valueNoise(x / 190, z / 190, LAND.salt + 61) * 1.6;
  return { y, toil: blocked ? Infinity : 1 + whim + bog(x, z) * 14 + woodland(x, z) * 1.2 };
}

/** How uneven the land is around a spot, in metres. */
function unevenness(x, z, reach = 10) {
  const around = [[reach, 0], [-reach, 0], [0, reach], [0, -reach]].map(([dx, dz]) => height(x + dx, z + dz));
  return Math.max(...around) - Math.min(...around);
}

/** A flat, dry spot close to a point. */
function levelSpot({ x, z }, reach, rng) {
  let [best, least] = [{ x, z }, Infinity];
  // If nothing near is any good, look further afield.
  for (let i = 0; i < 26 || (least > 14 && i < 140); i++) {
    const a = rng.range(0, TAU);
    const far = Math.sqrt(rng.next()) * reach * (1 + Math.floor(i / 26) * 0.5);
    const at = { x: x + Math.sin(a) * far, z: z + Math.cos(a) * far };
    const bad = unevenness(at.x, at.z) + bog(at.x, at.z) * 40 + (height(at.x, at.z) < 2 ? 40 : 0) + woodland(at.x, at.z) * 2
      + 60 * (1 - smoothstep(60, 110, riverDistance(at.x, at.z))) + (nearCreepwood(at.x, at.z) ? 60 : 0);
    if (bad < least) [best, least] = [at, bad];
  }
  return best;
}

/** A spot beside the big road between two of its stops, with `yaw` toward the road. */
function roadside(rng, from, to, least, most, off) {
  let [best, lowest] = [null, Infinity];
  for (let i = 0; i < 60; i++) {
    const t = rng.range(least, most);
    const aim = { x: lerp(from.x, to.x, t), z: lerp(from.z, to.z, t) };
    // The road bends, so look for it around the straight line.
    const points = LAND.roads.list.filter((road) => road.size === 'big').flatMap((road) => road.points);
    const at = points.reduce((a, b) => (Math.hypot(a.x - aim.x, a.z - aim.z) < Math.hypot(b.x - aim.x, b.z - aim.z) ? a : b));
    const a = rng.range(0, TAU);
    const spot = { x: at.x + Math.sin(a) * off, z: at.z + Math.cos(a) * off, yaw: a + TAU / 2 };
    const way = LAND.roads.near(spot.x, spot.z);
    if (!way || way.gap < off * 0.85) continue;
    const bad = unevenness(spot.x, spot.z, 8) + bog(spot.x, spot.z) * 40 + (riverDistance(spot.x, spot.z) < 75 ? 30 : 0) + woodland(spot.x, spot.z) * 3;
    if (bad < lowest) [best, lowest] = [spot, bad];
  }
  return best ?? { ...to, yaw: 0 };
}
