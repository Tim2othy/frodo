/** Named places. Most are put where they belong by src/world/country.js. */

import { CITY, CREEPWOOD, FALLS, TOWN } from './land.js';

/** `yaw` is the way the front door looks. */
export const PLACES = [
  { id: 'town', name: 'Puddlewick', x: TOWN.x, z: TOWN.z, radius: TOWN.radius, icon: 'huts',
    text: 'Home. Twenty-seven chimneys, one well, and an opinion about everything.' },
  { id: 'city', name: 'Lanthorn', x: CITY.x, z: CITY.z, radius: CITY.radius, icon: 'city',
    text: 'The city. Four hundred lamps, three gates, and a queue at each of them.' },
  { id: 'bridge', name: 'Sill Bridge', radius: 34, icon: 'bridge',
    text: 'The quick dry way over the Sill. Straw riders do not like running water.' },
  { id: 'ferry', name: 'Dabble Ferry', radius: 30, icon: 'ferry',
    text: 'A raft, a rope, and no ferryman. You pull yourself across.' },
  { id: 'cottage', name: 'Kettle Cottage', radius: 26, icon: 'hut',
    text: "Brindle's place. One kettle, always on." },
  { id: 'sitters', name: 'The Five Sitters', radius: 26, icon: 'stones',
    text: 'Five rocks in a ring, leaning in as if one of them is telling a story.' },
  { id: 'falls', name: 'Tattercurtain Falls', x: FALLS.x + 10, z: FALLS.z, radius: 44, icon: 'falls',
    text: 'A stream that arrives all at once.' },
  { id: 'creepwood', name: 'The Creepwood', x: CREEPWOOD.x, z: CREEPWOOD.z, radius: CREEPWOOD.radius * 0.8, icon: 'wood',
    text: 'The trees here move when nobody is looking.' },
  { id: 'camp', name: "Ha'penny Camp", radius: 22, icon: 'camp',
    text: 'Three bandits, one pot, no manners, and a bridge they say is theirs.' },
  { id: 'gate', name: 'Mickle Gate', radius: 34, icon: 'gate',
    text: 'The only proper bridge over the Mickle, with a gate on it. Everybody comes through here. Everybody.' },
  { id: 'goblins', name: 'Gnawbone Hollow', radius: 26, icon: 'camp',
    text: 'Goblins. They sleep all day, and they do not sleep deeply.' },
  { id: 'fallen', name: 'The Long Oak', radius: 26, icon: 'log',
    text: 'The tree was taller than the river is wide. That was lucky for somebody.' },
  { id: 'forge', name: 'Clinker Forge', radius: 28, icon: 'hut',
    text: 'You can hear the hammer before you see the smoke.' },
  { id: 'halfway', name: 'Halfway Hut', radius: 26, icon: 'hut',
    text: 'The last lit window before the mountains.' },
  { id: 'bench', name: 'Gull Bench', radius: 24, icon: 'bench',
    text: 'The sea, and somewhere to sit and look at it.' },
  { id: 'mine', name: "Tinker's Door", radius: 30, icon: 'mine',
    text: 'A small copper door in a very large mountain. The keyhole is shaped like a moth.' },
  { id: 'withy', name: 'Withy Cross', radius: 58, icon: 'huts',
    text: 'Seven roofs and one well in the middle of the forest. Doors are shut by dark.' },
  { id: 'gap', name: "The Gap", radius: 60, icon: 'stones',
    text: 'Where the mountains sink for a little, before they think better of it.' },
  { id: 'gapcamp', name: 'Rattlepot Camp', radius: 24, icon: 'camp',
    text: 'More goblins. It is their pass, they say. They found it.' },
  { id: 'goatherd', name: 'Scree Cottage', radius: 26, icon: 'hut',
    text: 'A goatherd without many goats lives at the foot of the mountains.' },
  { id: 'coldstair', name: 'The Cold Stair', radius: 45, icon: 'stones',
    text: 'Snow, wind, and a very long way down on both sides.' },
  { id: 'beyond', name: 'The Far Side', radius: 60, icon: 'stones',
    text: 'The other side of the mountains. It looks a lot like this side. Do not tell anyone.' },
].map((place) => ({ x: 0, z: 0, yaw: 0, ...place }));

export const placeById = (id) => PLACES.find((p) => p.id === id);

export function placeAt(x, z) {
  return PLACES.find((p) => Math.hypot(x - p.x, z - p.z) < p.radius) ?? null;
}

/** Moves a place. Everything that holds it sees the change. */
export function settle(id, { x, z, yaw = 0 }) {
  Object.assign(placeById(id), { x, z, yaw });
}

/** A point near a place, as seen from its front door: metres to one side, and metres out. */
export function beside({ x, z, yaw }, side, out) {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  return { x: x + c * side + s * out, z: z - s * side + c * out };
}

/** Where your two friends wait for you, and where the ponies graze until then. */
export const WAITING = [{ name: 'brindle', x: 0, z: 0, yaw: 0 }, { name: 'fig', x: 0, z: 0, yaw: 0 }];
export const PADDOCK = { x: 0, z: 0 };
/** Where trolls sleep. Nothing grows this close to one. */
export const DENS = [];
export const DEN_CLEARING = 6;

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
  [31, 21, 2, 1.1], [7, 33, 0, 1], [-22, 36, 1, 0.9], [-44, 14, 2, 1], [3, 53, 1, 0.85], [48, 8, 0, 0.9],
  [-53, -14, 0, 0.95], [-40, -40, 2, 1.05], [-22, -52, 1, 0.9], [14, -58, 2, 1], [36, -48, 0, 0.9], [58, -24, 2, 1.05], [68, 12, 1, 1], [54, 32, 2, 0.9],
  [34, 50, 0, 1.05], [12, 66, 2, 0.95], [-28, 62, 0, 1], [-50, 42, 1, 1.05], [-70, 18, 0, 0.9], [-72, -18, 1, 1], [3, 80, 0, 0.8], [18, -80, 1, 0.85],
];
export const LAMPS = [[-8, 6], [9, -9], [21, 5], [-6, 24], [-20, -15], [40, -6], [-10, -46], [64, -8], [-58, 8], [-15, 68], [24, 36], [-38, -24]];
