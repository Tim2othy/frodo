/** Lanthorn, the city: where its wall, gates, streets, houses and everything between them stand. */

import { TAU } from '../core/math.js';
import { createRng } from '../core/rng.js';
import { CITY } from './land.js';

/** Streets run from the square to three gates, and one goes round in a ring. Headings from the middle. */
const GATE_HEADINGS = { south: 0, east: TAU / 4, west: -TAU / 4 };
export const CITY_SQUARE = 24;
const RING_STREET = 62;
const OUTSIDE = CITY.radius + 34;

const fromMiddle = (heading, far) => ({ x: CITY.x + Math.sin(heading) * far, z: CITY.z + Math.cos(heading) * far });

/** Where the road outside a gate begins. */
export const cityGate = (way) => fromMiddle(GATE_HEADINGS[way], OUTSIDE);

export const CITY_STREETS = [
  ...Object.values(GATE_HEADINGS).map((heading) => ({ size: 'big', points: [CITY_SQUARE - 4, 60, 95, OUTSIDE].map((far) => fromMiddle(heading, far)) })),
  { size: 'small', points: Array.from({ length: 33 }, (_, i) => fromMiddle((i / 32) * TAU, RING_STREET)) },
];

/** The wall, in straight pieces. At each gate two of them are left out. `gate` is half the way through. */
export const CITY_WALL = { x: CITY.x, z: CITY.z, radius: 121, thick: 2.4, pieces: 96, gate: 3.1, gateTower: { side: 6.2, radius: 3.1 } };
export const GATE_YAWS = Object.values(GATE_HEADINGS);
const TOWER_EVERY = TAU / 12;

/** The mapmaker's house, on the north side of the square. You can go in. */
export const MAP_HOUSE = { ...fromMiddle(TAU / 2, 35), radius: 4.6, door: 0 };
/** In that house, metres to the side of its middle and toward the door: where she stands, and what is in the way. */
export const MAP_ROOM = { maker: [1.75, -1.2], table: [[-1, -1.1], [-0.2, -1.1], [0.5, -1.1]], stove: [-2.6, -2.6], globe: [-3, 0.9], racks: [[0.9, -3.7], [2, -3.3], [3.3, -1.6]] };

/** What stands on the ground, and the top of the chimney. Shapes are in src/world/citymodels.js. */
export const HOUSE_KINDS = {
  cityNarrow: { wide: 5.4, deep: 6.6, chimney: [1.9, 11.9, -1.6] },
  cityTwin: { wide: 10.4, deep: 6.4, chimney: [0, 10.4, -1.2] },
  cityCorner: { wide: 7.2, deep: 6.6, chimney: [-2.3, 9.8, -1.4] },
  cityShop: { wide: 7.4, deep: 6.4, chimney: [2.6, 10.3, -1.3] },
  cityStone: { wide: 6.2, deep: 7, chimney: [-2, 11.6, -1.5] },
  cityInn: { wide: 11.4, deep: 7, chimney: [3.9, 11.6, -1.6] },
};
/** Colours over a whole house, so that two of a kind still differ. */
const WASHES = [[1, 1, 1], [1, 0.92, 0.84], [0.88, 0.93, 0.98], [0.93, 0.97, 0.86], [1, 0.88, 0.88], [0.86, 0.85, 0.92], [1, 0.97, 0.8]];

const EIGHTH = TAU / 8;
/** Half the room that a big street and a lane leave between the houses. */
const STREET_ROOM = 4.7;
const LANE_ROOM = 2.3;
/**
 * Rows of houses, one list for each eighth of the circle, beginning at the south gate and going
 * east. `far` is the line that their fronts stand on, and `out` the way their doors look.
 */
const CITY_ROWS = [
  { far: 29.6, out: -1, eighths: [['cityCorner', 'cityNarrow'], ['cityInn'], ['cityStone', 'cityShop'], ['cityNarrow', 'cityCorner'], ['cityShop', 'cityNarrow'], ['cityNarrow', 'cityStone'], ['cityCorner', 'cityShop'], ['cityNarrow', 'cityCorner']] },
  { far: 56.6, out: 1, eighths: [['cityTwin', 'cityNarrow'], ['cityCorner', 'cityTwin'], ['cityNarrow', 'cityStone', 'cityCorner'], ['cityTwin', 'cityCorner'], ['cityStone', 'cityTwin'], ['cityCorner', 'cityNarrow', 'cityStone'], ['cityTwin', 'cityCorner'], ['cityNarrow', 'cityTwin']] },
  { far: 64.6, out: -1, eighths: [['cityStone', 'cityTwin', 'cityNarrow'], ['cityTwin', 'cityNarrow', 'cityCorner'], ['cityCorner', 'cityTwin', 'cityStone'], ['cityNarrow', 'cityTwin', 'cityShop'], ['cityTwin', 'cityStone', 'cityCorner'], ['cityStone', 'cityNarrow', 'cityTwin'], ['cityNarrow', 'cityCorner', 'cityTwin'], ['cityCorner', 'cityTwin', 'cityStone']] },
];
/** Houses along the streets to the gates, from the ring street outward, on both sides. */
const GATE_ROWS = [['cityNarrow', 'cityShop', 'cityStone'], ['cityTwin', 'cityNarrow'], ['cityCorner', 'cityTwin'], ['cityStone', 'cityNarrow', 'cityCorner'], ['cityShop', 'cityTwin'], ['cityNarrow', 'cityCorner', 'cityNarrow']];
const GATE_ROW = { from: 77, to: 110 };

const turnedFrom = ({ x, z, yaw }, side, out) => ({ x: x + Math.cos(yaw) * side + Math.sin(yaw) * out, z: z - Math.sin(yaw) * side + Math.cos(yaw) * out });

/** How much room is free around a point of a house's own plan: below 0 inside. */
export function gapToHouse({ x, z, yaw, wide, deep }, spot) {
  const [dx, dz] = [spot.x - x, spot.z - z];
  const side = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) - wide / 2;
  const out = Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw)) - deep / 2;
  return Math.max(side, out) < 0 ? Math.max(side, out) : Math.hypot(Math.max(side, 0), Math.max(out, 0));
}

/** Everything that stands in the city. It is the same in every country. */
class CityPlan {
  houses = [];
  /** Low walls between two houses: `long` metres from end to end. */
  yards = [];
  lamps = [];
  /** Trees, barrels, carts and so on: `{model, x, z, yaw, size, solid}`. */
  things = [];
  rng = createRng(77);

  constructor() {
    CITY_ROWS.forEach((row) => row.eighths.forEach((kinds, i) => this.#arc(row, kinds, i)));
    GATE_ROWS.forEach((kinds, i) => this.#alongStreet(GATE_YAWS[Math.floor(i / 2)], i % 2 ? 1 : -1, kinds));
    this.inn = this.houses.find(({ kind }) => kind === 'cityInn');
    this.#square();
    this.#streetLamps();
    this.#yardThings();
  }

  #build(kind, x, z, yaw) {
    const { rng } = this;
    const last = this.houses.at(-1);
    let wash = Math.floor(rng.next() * WASHES.length);
    if (wash === last?.wash) wash = (wash + 1) % WASHES.length;
    this.houses.push({ kind, x, z, yaw, ...HOUSE_KINDS[kind], wash, tint: WASHES[wash], tall: rng.range(0.94, 1.14), lean: [rng.range(-0.014, 0.022), rng.range(-0.026, 0.026)], smokes: rng.chance(0.14) });
  }

  /** Houses side by side round a part of the circle, with the same gap between all of them. */
  #arc({ far, out }, kinds, eighth) {
    const inner = Math.min(far, far - out * 6.6);
    const room = (edge) => {
      const at = edge % 8;
      if (at === 4) return far < 40 ? MAP_HOUSE.radius + 1.3 : 0.5;
      return [0, 2, 6].includes(at) ? STREET_ROOM : LANE_ROOM;
    };
    const from = eighth * EIGHTH + Math.asin(room(eighth) / inner);
    const to = (eighth + 1) * EIGHTH - Math.asin(room(eighth + 1) / inner);
    const shares = kinds.map((kind) => 2 * Math.atan(HOUSE_KINDS[kind].wide / 2 / inner));
    const gap = (to - from - shares.reduce((a, b) => a + b, 0)) / Math.max(kinds.length - 1, 1);
    let heading = kinds.length > 1 ? from : from + gap / 2;
    kinds.forEach((kind, i) => {
      const at = heading + shares[i] / 2;
      const back = far - out * (HOUSE_KINDS[kind].deep / 2 + this.rng.next() * 0.5);
      const { x, z } = fromMiddle(at, back);
      this.#build(kind, x, z, out > 0 ? at : at + TAU / 2);
      // A long wall goes round the bend in short pieces.
      const line = far - out * 1.2;
      const pieces = i && gap * line > 1.5 ? Math.ceil((gap * line) / 5) : 0;
      for (let k = 0; k < pieces; k++) {
        const bend = heading - (gap * (k + 0.5)) / pieces;
        this.yards.push({ ...fromMiddle(bend, line), yaw: bend, long: (gap * line) / pieces });
      }
      heading += shares[i] + gap;
    });
  }

  #alongStreet(heading, side, kinds) {
    const total = kinds.reduce((sum, kind) => sum + HOUSE_KINDS[kind].wide, 0);
    const gap = (GATE_ROW.to - GATE_ROW.from - total) / kinds.length;
    let far = GATE_ROW.from;
    kinds.forEach((kind, i) => {
      const { wide, deep } = HOUSE_KINDS[kind];
      const yaw = heading - side * (TAU / 4);
      const spot = (along, aside) => turnedFrom({ ...CITY, yaw: heading }, side * aside, along);
      const { x, z } = spot(far + wide / 2, STREET_ROOM + deep / 2 + this.rng.next() * 0.5);
      this.#build(kind, x, z, yaw);
      if (i && gap > 1.6) this.yards.push({ ...spot(far - gap / 2, STREET_ROOM + 1.2), yaw, long: gap - 0.3 });
      far += wide + gap;
    });
  }

  #thing(model, { x, z }, yaw, solid = 0, size = 1) {
    this.things.push({ model, x, z, yaw, solid, size });
  }

  #square() {
    const on = (degrees, far) => fromMiddle((degrees * TAU) / 360, far);
    const facing = (degrees) => (degrees * TAU) / 360 + TAU / 2;
    this.#thing('cityFountain', on(180, 15), 0, 2.2);
    [[38, 17, 0], [64, 18.5, 1], [-38, 17, 2], [-64, 18.5, 0], [122, 18, 2], [-122, 18, 1]].forEach(([at, far, goods]) => {
      const stall = { ...on(at, far), yaw: facing(at) };
      this.#thing(['cityFruitStall', 'cityClothStall', 'cityCheeseStall'][goods], stall, stall.yaw);
      for (const side of [-1, 0, 1]) this.things.push({ model: null, ...turnedFrom(stall, side, 0), solid: 0.7 });
    });
    this.#thing('cityBoard', on(15, 25), 0, 0.5);
    for (const at of [104, -104, 153, -153]) this.#thing('cityTree', on(at, 23.5), at, 0.4, 0.85);
    for (const at of [166, -166]) this.#thing('cityBench', on(at, 20), facing(at), 0.7);
    for (const at of [22, 52, 78, 113, 142, -22, -52, -78, -113, -142]) this.lamps.push(on(at, 26));
    this.#thing('cityCart', on(51, 21), 2.2, 1.1);
  }

  #streetLamps() {
    GATE_YAWS.forEach((heading, street) => {
      [34, 47, 71, 83, 95, 107].forEach((far, i) => this.#lamp(turnedFrom({ ...CITY, yaw: heading }, (i + street) % 2 ? 3.7 : -3.7, far)));
    });
    for (let i = 0; i < 16; i++) this.#lamp(fromMiddle(((i + 0.5) / 16) * TAU, i % 2 ? 57.3 : 63.8));
    for (const eighth of [1, 3, 5, 7]) this.#lamp(fromMiddle(eighth * EIGHTH + 0.02, 78));
  }

  #lamp(spot) {
    const inTheWay = this.houses.some((house) => {
      const step = turnedFrom(house, 0, house.deep / 2 + 1);
      return gapToHouse(house, spot) < 0.35 || Math.hypot(step.x - spot.x, step.z - spot.z) < 1.5;
    });
    if (!inTheWay) this.lamps.push(spot);
  }

  /** True if nothing stands within `room` metres, and no street or lane runs there. */
  #isOpen(spot, room) {
    const [dx, dz] = [spot.x - CITY.x, spot.z - CITY.z];
    const far = Math.hypot(dx, dz);
    if (far < 38 || (far > 54 && far < 68) || far > CITY_WALL.radius - 2 - room) return false;
    for (let eighth = 0; eighth < 8; eighth++) {
      const along = dx * Math.sin(eighth * EIGHTH) + dz * Math.cos(eighth * EIGHTH);
      const aside = Math.abs(dx * Math.cos(eighth * EIGHTH) - dz * Math.sin(eighth * EIGHTH));
      if (along > 0 && aside < room + (eighth % 2 || eighth === 4 ? 1.6 : 4.5)) return false;
    }
    return this.houses.every((house) => gapToHouse(house, spot) > room) && Math.hypot(spot.x - MAP_HOUSE.x, spot.z - MAP_HOUSE.z) > MAP_HOUSE.radius + room
      && this.things.every((thing) => Math.hypot(thing.x - spot.x, thing.z - spot.z) > room + (thing.room ?? thing.solid));
  }

  /** Gardens behind the houses, and the green under the wall. */
  #yardThings() {
    const { rng } = this;
    const sow = (model, many, room, solid, size, range = [38, 118]) => {
      for (let tries = 0, left = many; tries < 400 && left; tries++) {
        const heading = rng.next() * TAU;
        const spot = fromMiddle(heading, Math.sqrt(rng.range(range[0] ** 2, range[1] ** 2)));
        if (!this.#isOpen(spot, room)) continue;
        this.things.push({ model, ...spot, yaw: heading + (rng.chance(0.5) ? 0 : TAU / 4), solid, size: size * rng.range(0.85, 1.15), room });
        left--;
      }
    };
    sow('cityWashing', 7, 3.2, 0, 1);
    sow('cityPump', 3, 2.2, 0.6, 1, [78, 112]);
    sow('cityTree', 9, 2.4, 0.4, 0.9, [38, 50]);
    sow('cityTree', 30, 3.2, 0.45, 1.15, [76, 118]);
    sow('cityGarden', 14, 2.9, 0, 1, [76, 118]);
    sow('cityCart', 3, 2.2, 1.1, 1, [76, 114]);
    // Barrels and crates stand against the houses.
    for (const house of this.houses) {
      if (!rng.chance(0.32)) continue;
      const spot = turnedFrom(house, (rng.chance(0.5) ? 1 : -1) * (house.wide / 2 - 0.7), house.deep / 2 + 0.55);
      if (this.lamps.every((lamp) => Math.hypot(lamp.x - spot.x, lamp.z - spot.z) > 1.3)) this.#thing('cityBarrels', spot, house.yaw + rng.range(-0.3, 0.3), 0.55, rng.range(0.85, 1.1));
    }
  }
}

export const CITY_PLAN = new CityPlan();

/** Towers on the wall, between the gates. */
export const WALL_TOWERS = Array.from({ length: 12 }, (_, i) => i * TOWER_EVERY).filter((_, i) => ![0, 3, 9].includes(i)).map((heading) => ({ ...fromMiddle(heading, CITY_WALL.radius), yaw: heading }));
/** Straight pieces of the wall. */
export const WALL_PIECES = Array.from({ length: CITY_WALL.pieces }, (_, i) => ((i + 0.5) / CITY_WALL.pieces) * TAU)
  .filter((heading) => GATE_YAWS.every((gate) => Math.cos(heading - gate) < Math.cos(TAU / CITY_WALL.pieces))).map((heading) => ({ ...fromMiddle(heading, CITY_WALL.radius), yaw: heading }));
export const CITY_GATES = GATE_YAWS.map((yaw) => ({ ...fromMiddle(yaw, CITY_WALL.radius), yaw }));

/** In front of the door of the inn. */
export const INN_DOOR = { ...turnedFrom(CITY_PLAN.inn, 0, CITY_PLAN.inn.deep / 2 + 1.1), yaw: CITY_PLAN.inn.yaw };

/** Cobbles lie round the houses and along the streets. Under the wall it is green. The land shader has the same numbers. */
export function isPaved(x, z) {
  const [dx, dz] = [x - CITY.x, z - CITY.z];
  return Math.hypot(dx, dz) < 77 || (Math.abs(dx) < 12 && dz > 0) || Math.abs(dz) < 12;
}

/** A point in the city, by compass: degrees from south by way of east, and metres from the middle. */
export const inCity = (degrees, far) => fromMiddle((degrees * TAU) / 360, far);
/** A point in the mapmaker's house. */
export const inMapHouse = ([side, out]) => turnedFrom({ ...MAP_HOUSE, yaw: MAP_HOUSE.door }, side, out);
