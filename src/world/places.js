/** Named places. Positions that depend on the road or river are worked out from them. */

import { BRIDGE, CREEPWOOD, FALLS, MINE_X, TOWN, roadZ } from './land.js';

const onRoad = (x, offset = 0) => ({ x, z: roadZ(x) + offset });

export const PLACES = [
  { id: 'town', name: 'Puddlewick', x: TOWN.x, z: TOWN.z, radius: TOWN.radius, icon: 'huts',
    text: 'Home. Eleven chimneys, one well, and an opinion about everything.' },
  { id: 'bridge', name: 'Sill Bridge', x: BRIDGE.x, z: BRIDGE.z, radius: 34, icon: 'bridge',
    text: 'The only dry way over the Sill. Straw riders do not like running water.' },
  { id: 'cottage', name: 'Kettle Cottage', ...onRoad(662, -38), radius: 26, icon: 'hut',
    text: "Brindle's place. One kettle, always on." },
  { id: 'sitters', name: 'The Five Sitters', x: 250, z: 560, radius: 26, icon: 'stones',
    text: 'Five rocks in a ring, leaning in as if one of them is telling a story.' },
  { id: 'falls', name: 'Tattercurtain Falls', x: FALLS.x + 10, z: FALLS.z, radius: 44, icon: 'falls',
    text: 'A stream that arrives all at once.' },
  { id: 'creepwood', name: 'The Creepwood', x: CREEPWOOD.x, z: CREEPWOOD.z, radius: CREEPWOOD.radius * 0.8, icon: 'wood',
    text: 'The trees here move when nobody is looking.' },
  { id: 'camp', name: "Ha'penny Camp", ...onRoad(1480, 15), radius: 22, icon: 'camp',
    text: 'Three bandits, one pot, no manners.' },
  { id: 'forge', name: 'Clinker Forge', x: 1100, z: 700, radius: 28, icon: 'hut',
    text: 'You can hear the hammer before you see the smoke.' },
  { id: 'halfway', name: 'Halfway Hut', ...onRoad(2450, -17), radius: 26, icon: 'hut',
    text: 'The last lit window before the mountains.' },
  { id: 'bench', name: 'Gull Bench', x: -1425, z: 130, radius: 24, icon: 'bench',
    text: 'The sea, and somewhere to sit and look at it.' },
  { id: 'mine', name: "Tinker's Door", x: MINE_X, z: roadZ(MINE_X), radius: 30, icon: 'mine',
    text: 'A small copper door in a very large mountain. The keyhole is shaped like a moth.' },
];

export const placeById = (id) => PLACES.find((p) => p.id === id);

export function placeAt(x, z) {
  return PLACES.find((p) => Math.hypot(x - p.x, z - p.z) < p.radius) ?? null;
}

/** Where your two friends wait for you, and where the ponies graze until then. */
const cottage = PLACES.find((p) => p.id === 'cottage');
export const WAITING = [
  { name: 'brindle', x: cottage.x + 2.2, z: cottage.z + 5.2, yaw: 0.5 },
  { name: 'fig', x: cottage.x + 4.4, z: cottage.z + 4.2, yaw: -0.9 },
];
export const PADDOCK = { x: cottage.x + 13, z: cottage.z + 7 };

/** Your house: a round hut with a door gap that faces the well. */
export const HOME = { x: -17, z: 12, radius: 3.5, wall: 1.5, door: Math.atan2(17, -12) };
/** Beside your bed, which stands at (-1.9, -1.3) in the house model. */
export const BED = {
  x: HOME.x + Math.cos(HOME.door) * -1.9 + Math.sin(HOME.door) * -1.3,
  z: HOME.z - Math.sin(HOME.door) * -1.9 + Math.cos(HOME.door) * -1.3,
};

/** Other huts in town: x, z, model, size. They face the well. */
export const TOWN_HUTS = [
  [-30, -8, 1, 1.05], [-17, -27, 2, 1], [8, -33, 0, 1.15], [33, -22, 1, 0.95],
  [31, 21, 2, 1.1], [7, 33, 0, 1], [-22, 36, 1, 0.9], [-44, 14, 2, 1], [-2, 54, 1, 0.85], [48, 4, 0, 0.9],
];
export const LAMPS = [[-8, 6], [9, -9], [21, 5], [-6, 24], [-20, -15], [40, -6]];
