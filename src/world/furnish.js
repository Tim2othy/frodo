/** Puts the fixed things in the world: the town, the bridge, camps and landmarks. */

import { TAU, placed } from '../core/math.js';
import { Cityscape } from './cityfurnish.js';
import { HOLLOW_SHAPES, furnishHollow } from './hollow.js';
import { CAVE_EXIT, CAVE_ROCKS, CAVE_RUBBLE } from './caves.js';
import { furnishFarms } from './farmyard.js';
import { BRIDGES, FALLS, FERRY, STAGE, TOWN, height, onCrossing, roadEdge } from './land.js';
import { HOME, LAMPS, TOWN_HUTS, beside, placeById } from './places.js';
import { HUT_TURN, ROPE, ROPE_POST } from './raft.js';
import { furnishVillage } from './village.js';

const HUTS = ['hutA', 'hutB', 'hutC'];
/** The batches this file fills. */
const FURNITURE = [...HUTS, 'homeWalls', 'well', 'lamp', 'fence', 'bench', 'bridge', 'footbridge', 'logBridge', 'gatePosts', 'landingStage', 'ropePost', 'ferryHut', 'sitter', 'falls', 'campfire', 'tent', 'anvil', 'mineDoor', ...Object.keys(HOLLOW_SHAPES)];
const LAMP_LIGHT = [1.5, 0.95, 0.45];
const FIRE_LIGHT = [2.6, 1.2, 0.4];

/**
 * @returns {{solids: {x,z,solid}[], lights: object[], chimneys: object[], fires: object[], city: Cityscape}}
 *   lights with `night: true` only shine after dark
 */
export function furnish(batches) {
  for (const name of FURNITURE) batches[name].clear();
  const solids = [];
  const lights = [];
  const chimneys = [];
  const fires = [];
  const put = (name, x, z, yaw = 0, size = 1, solid = 0, tall = size) => {
    batches[name].add(placed(x, height(x, z), z, yaw, size, tall));
    if (solid) solids.push({ x, z, solid });
  };
  const light = (x, z, up, reach, color, night = true) => lights.push({ x, y: height(x, z) + up, z, reach, color, night });
  const fire = (x, z) => {
    put('campfire', x, z, 0, 1, 0.7);
    light(x, z, 0.9, 13, FIRE_LIGHT, false);
    fires.push({ x, y: height(x, z) + 0.5, z });
  };
  const hut = (x, z, kind, size, yaw) => {
    put(HUTS[kind], x, z, yaw, size, 2.95 * size);
    const c = Math.cos(yaw) * size;
    const s = Math.sin(yaw) * size;
    chimneys.push({ x: x - 1.5 * c - 0.7 * s, y: height(x, z) + 4.5 * size, z: z + 1.5 * s - 0.7 * c });
    light(x + Math.sin(yaw) * 3.6 * size, z + Math.cos(yaw) * 3.6 * size, 1.2, 7, LAMP_LIGHT);
  };

  // Puddlewick
  for (const [x, z, kind, size] of TOWN_HUTS) hut(x, z, kind, size, Math.atan2(-x, -z));
  put('homeWalls', HOME.x, HOME.z, HOME.door);
  light(HOME.x, HOME.z, 1.3, 8, LAMP_LIGHT, false);
  put('well', 0, 0, 0.5, 1, 1.15);
  for (const [x, z] of LAMPS) {
    put('lamp', x, z, x, 1, 0.2);
    light(x, z, 2.2, 11, LAMP_LIGHT);
  }
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * TAU;
    const [x, z] = [Math.sin(a) * (TOWN.radius - 2), Math.cos(a) * (TOWN.radius - 2)];
    if (roadEdge(x, z) < 2.2) continue;
    put('fence', x, z, a, 1.9);
  }
  put('bench', 5, -5, 2.4, 1, 0.8);
  furnishVillage(batches, solids);
  furnishFarms(batches, { light, chimneys });

  for (const { model = 'bridge', kind, x, z, yaw, rise } of BRIDGES) {
    batches[model].add(placed(x, 0, z, yaw));
    if (kind !== 'gate') continue;
    batches.gatePosts.add(placed(x, 1.3 + rise, z, yaw));
    lights.push({ x, y: 1.3 + rise + 2.5, z, reach: 14, color: LAMP_LIGHT, night: true });
  }

  // The ferry: a stage on each bank, and a shelter on this side
  for (const side of [-1, 1]) {
    const tip = onCrossing(FERRY, side * STAGE.tip);
    batches.landingStage.add(placed(tip.x, 0, tip.z, FERRY.yaw + (side > 0 ? TAU / 2 : 0)));
    const tie = onCrossing(FERRY, side * ROPE_POST.along, -ROPE.aside);
    put('ropePost', tie.x, tie.z, FERRY.yaw + (side > 0 ? TAU / 2 : 0), 1, 0.3);
    light(tie.x, tie.z, ROPE_POST.lamp, 12, LAMP_LIGHT);
  }
  const wait = { ...onCrossing(FERRY, -47.5, 6.2), yaw: FERRY.yaw + HUT_TURN };
  put('ferryHut', wait.x, wait.z, wait.yaw);
  for (const [side, out, solid] of [[-1.3, -0.8, 0.4], [-0.45, -0.8, 0.4], [0.45, -0.8, 0.4], [1.3, -0.8, 0.4], [-1.5, 0, 0.3], [-1.5, 0.7, 0.15], [1.5, 0.7, 0.15], [1.95, -0.3, 0.35], [2.7, 1.5, 0.15]]) {
    solids.push({ ...beside(wait, side, out), solid });
  }

  // Kettle Cottage, with its door to the road
  const cottage = placeById('cottage');
  hut(cottage.x, cottage.z, 2, 1, cottage.yaw);
  const post = beside(cottage, 4.6, 9);
  put('lamp', post.x, post.z, 1, 1, 0.2);
  light(post.x, post.z, 2.2, 11, LAMP_LIGHT);

  // Five leaning rocks
  const sitters = placeById('sitters');
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    put('sitter', sitters.x + Math.sin(a) * 7, sitters.z + Math.cos(a) * 7, a + Math.PI, 1 + (i % 3) * 0.2, 1);
  }

  // The falls
  const foot = -0.2;
  const top = height(FALLS.x - 5, FALLS.z);
  batches.falls.add(placed(FALLS.x + 1.5, foot, FALLS.z, 0, 1, (top - foot) / 24.5));

  // Ha'penny Camp
  const camp = placeById('camp');
  fire(camp.x, camp.z);
  put('tent', camp.x - 4.5, camp.z + 2, 1.9, 1.1, 1.3);
  put('tent', camp.x + 1, camp.z + 5, 3.1, 1.1, 1.3);

  furnishHollow(put, fire);
  furnishHollow(put, fire, 'gapcamp');

  // Withy Cross, on both sides of the south road
  const withy = placeById('withy');
  for (const [dx, dz, kind, size] of [[-20, -22, 0, 1], [19, -25, 1, 0.95], [-27, 2, 2, 1.1], [26, -2, 0, 0.9], [-19, 25, 1, 1], [21, 22, 2, 1], [34, 24, 1, 0.85]]) {
    hut(withy.x + dx, withy.z + dz, kind, size, Math.atan2(-dx, -dz));
  }
  put('well', withy.x + 10, withy.z + 2, 0.4, 0.9, 1.05);
  for (const [dx, dz] of [[-4, -14], [4, 16], [-12, 6]]) {
    put('lamp', withy.x + dx, withy.z + dz, dx, 1, 0.2);
    light(withy.x + dx, withy.z + dz, 2.2, 11, LAMP_LIGHT);
  }
  const goatherd = placeById('goatherd');
  hut(goatherd.x, goatherd.z, 2, 0.9, goatherd.yaw);

  // The caves: daylight at the way out, loose rocks, and the fall that stops you
  put('mineDoor', CAVE_EXIT.x - 0.5, CAVE_EXIT.z, Math.PI / 2, 0.8);
  light(CAVE_EXIT.x + 2, CAVE_EXIT.z, 2, 11, [0.7, 0.8, 1], false);
  CAVE_ROCKS.forEach(({ x, z }, i) => put('sitter', x, z, i * 2.3, 0.35 + (i % 3) * 0.12, 0.5));
  for (const [dx, dz, size] of [[-1, -1.2, 0.8], [0, 0.6, 1], [-0.4, 2, 0.6], [-2, 0.2, 0.4]]) put('sitter', CAVE_RUBBLE.x + dx, CAVE_RUBBLE.z + dz, dx * 3 + dz, size, 1.1);

  // Clinker Forge
  const forge = placeById('forge');
  hut(forge.x, forge.z, 0, 1.1, forge.yaw);
  const [anvil, hearth] = [beside(forge, 2.8, 5.1), beside(forge, 5, 4.5)];
  put('anvil', anvil.x, anvil.z, forge.yaw + 0.5, 1, 0.5);
  fire(hearth.x, hearth.z);

  // Halfway Hut
  const halfway = placeById('halfway');
  hut(halfway.x, halfway.z, 1, 1, halfway.yaw);
  const stump = beside(halfway, 4.6, 5);
  fire(stump.x, stump.z);

  // Gull Bench looks west, over the sea
  const bench = placeById('bench');
  put('bench', bench.x, bench.z, -Math.PI / 2, 1, 0.8);

  // Tinker's Door looks west, down the valley
  const mine = placeById('mine');
  put('mineDoor', mine.x + 4, mine.z, -Math.PI / 2, 1.2);
  solids.push({ x: mine.x + 7.6, z: mine.z, solid: 4.2 }, { x: mine.x + 5.3, z: mine.z - 3.8, solid: 2 }, { x: mine.x + 5.3, z: mine.z + 3.8, solid: 2 });
  light(mine.x + 2, mine.z, 2.2, 12, LAMP_LIGHT, false);

  const city = new Cityscape(batches);
  return { solids, lights: [...lights, ...city.lights], chimneys: [...chimneys, ...city.chimneys], fires, city };
}
