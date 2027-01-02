/** The spots of the Test menu on the title screen: where you land, and what you look at. */

import { cityGate } from '../world/city.js';
import { CAVE_ENTRY, CAVE_RUBBLE } from '../world/caves.js';
import { CITY, CREEPWOOD, LAND } from '../world/land.js';
import { DENS, beside, placeById } from '../world/places.js';
import { DOOR_X, GAP_Z, STAIR, cleftZ, crest, gapZ } from '../world/range.js';

/** The closest point of a road, so that you never land in a river or up a rock. */
function onRoad({ x, z }) {
  const points = LAND.roads.list.flatMap((road) => road.points);
  return points.reduce((a, b) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b));
}

/** On the road `far` metres west of a place (or wherever `dx`, `dz` say), looking at it. */
const toward = (id, dx = -40, dz = 0) => () => {
  const look = placeById(id);
  return { at: onRoad({ x: look.x + dx, z: look.z + dz }), look };
};
const stair = (i) => () => ({ at: STAIR[i], look: STAIR[i + 1] });
const gapAt = (x) => ({ x, z: gapZ(x) });

export const TEST_SPOTS = [
  { id: 'creepwood', label: 'The Creepwood', go: () => ({ at: { x: CREEPWOOD.x - CREEPWOOD.radius - 10, z: CREEPWOOD.z }, look: CREEPWOOD }) },
  { id: 'forest', label: 'Deep southern forest', go: () => ({ at: onRoad({ x: 3100, z: 3300 }), look: placeById('withy') }) },
  { id: 'withy', label: 'Withy Cross', go: toward('withy', 0, -45) },
  { id: 'gap', label: 'The Gap (south pass)', go: () => ({ at: gapAt(crest(GAP_Z) - 270), look: gapAt(crest(GAP_Z)) }) },
  { id: 'goatherd', label: "Goatherd's cottage", go: () => ({ at: beside(placeById('goatherd'), 2, 16), look: placeById('goatherd') }) },
  { id: 'stair', label: 'Foot of the Cold Stair', go: stair(0) },
  { id: 'summit', label: 'Snow on the Cold Stair', go: stair(8) },
  { id: 'mine', label: "Tinker's Door (the mine)", go: () => ({ at: { x: DOOR_X - 14, z: cleftZ(DOOR_X - 14) }, look: placeById('mine') }) },
  { id: 'caves', label: 'Inside the caves', go: () => ({ at: CAVE_ENTRY, look: CAVE_RUBBLE }) },
  { id: 'beyond', label: 'The far side', go: toward('beyond', 30, 0) },
  { id: 'camp', label: 'Bandit camp', go: toward('camp', -30, 0) },
  { id: 'goblins', label: 'Goblin hollow', go: toward('goblins', -32, 0) },
  { id: 'gate', label: 'Mickle Gate', go: toward('gate', -60, 0) },
  { id: 'troll', label: 'A troll', go: () => ({ at: { x: DENS[0].x - 28, z: DENS[0].z }, look: DENS[0] }) },
  { id: 'cottage', label: 'Kettle Cottage', go: toward('cottage', -18, 0) },
  { id: 'city', label: 'Lanthorn, the city', go: () => ({ at: { x: cityGate('south').x, z: cityGate('south').z - 14 }, look: CITY }) },
];
