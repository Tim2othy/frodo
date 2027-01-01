/** Builds Lanthorn when you come near, and keeps it out of the way while you are elsewhere. */

import { distance, jointed, placed } from '../core/math.js';
import { hash2 } from '../core/rng.js';
import { CITY_GATES, CITY_PLAN, CITY_WALL, HOUSE_KINDS, MAP_HOUSE, MAP_ROOM, WALL_PIECES, WALL_TOWERS, gapToHouse, inMapHouse } from './city.js';
import { CITY_SHAPES } from './citymodels.js';
import { CITY, height } from './land.js';

/** Houses and walls are there within so many metres of the middle, and small things only within the second. */
const IN_SIGHT = [2400, 420];
const SMALL = ['cityYard', 'cityLamp', 'cityFountain', 'cityFruitStall', 'cityClothStall', 'cityCheeseStall', 'cityCart', 'cityBarrels', 'cityWashing', 'cityGarden', 'cityPump', 'cityBench', 'cityBoard', 'mapWalls'];
const LARGE = Object.keys(CITY_SHAPES).filter((name) => !SMALL.includes(name) && !['greatLantern', 'mapRoof'].includes(name));
const STREET_LIGHT = [1.5, 0.95, 0.45];
/** Solid things are looked up in squares of this size. */
const BLOCK = 12;
/** Nobody is thicker than this. */
const GIRTH_MOST = 1;
/** The burning part of the Great Lantern, in metres over the square. */
const FLAME = 33.5;
/** From here on you no longer see the lamp itself but a point of light. */
const BEACON = [160, 420];

/** A model that is stretched to `long` metres along a wall. */
function alongWall(x, y, z, yaw, long) {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  return [c * long, 0, s, x, 0, 1, 0, y, -s * long, 0, c, z];
}

/** For the camera: the closest it comes to you, and how high above you it clears the roofs. */
const NEAR_VIEW = 3.8;
const ROOFS = 8;

export class Cityscape {
  /** What the fixtures of the country need to know: see `furnish`. */
  lights = [];
  chimneys = [];
  #blocks = new Map();

  constructor(batches) {
    this.batches = batches;
    this.level = height(CITY.x, CITY.z);
    for (const name of Object.keys(CITY_SHAPES)) batches[name].clear();
    batches.greatLantern.add(placed(CITY.x, this.level, CITY.z));
    this.shown = 0;
    this.#stand();
    this.#shine();
  }

  /** Call this every frame. It only does something when you cross one of the distances. */
  show(hero) {
    const gap = distance(hero, CITY);
    const shown = IN_SIGHT.filter((far) => gap < far).length;
    if (shown === this.shown) return;
    if ((shown > 0) !== (this.shown > 0)) this.#fill(LARGE, shown > 0);
    if ((shown > 1) !== (this.shown > 1)) this.#fill(SMALL, shown > 1);
    this.shown = shown;
  }

  /** Solid things around a point. */
  near(x, z) {
    return this.#blocks.get(`${Math.floor(x / BLOCK)},${Math.floor(z / BLOCK)}`) ?? [];
  }

  /** How far back a camera can go from a point in the city before a house is in its way, at most `far`. */
  roomBehind({ x, z }, yaw, pitch, far) {
    if (distance({ x, z }, CITY) > CITY.radius) return far;
    for (let back = NEAR_VIEW; back < far; back += 0.4) {
      const at = { x: x + Math.sin(yaw) * Math.cos(pitch) * back, z: z + Math.cos(yaw) * Math.cos(pitch) * back };
      if (Math.sin(pitch) * back > ROOFS) return far;
      if (CITY_PLAN.houses.some((house) => gapToHouse(house, at) < 0.6) || distance(MAP_HOUSE, at) < MAP_HOUSE.radius + 1) return Math.max(NEAR_VIEW, back - 0.4);
    }
    return far;
  }

  /** Moths around the street lamps, and the Great Lantern as a point of light from afar. */
  glimmer(dots, hero, time, night) {
    if (night < 0.25) return;
    const gap = distance(hero, CITY);
    const haze = Math.min(1, Math.max(0, (gap - BEACON[0]) / (BEACON[1] - BEACON[0]))) * night;
    if (haze > 0) {
      // Brighter the further off it is, or the mist would swallow it.
      const color = [1, 0.84, 0.5].map((v) => v * Math.min(3, Math.exp(gap / 3400)));
      for (const [size, strength] of [[0.009, 1], [0.018, 0.3]]) dots.add(CITY.x, this.level + FLAME, CITY.z, gap * size, ...color, haze * strength);
    }
    if (gap > CITY.radius + 120) return;
    for (let i = 0; i < 26; i++) this.#moth(dots, i, { x: CITY.x, y: this.level + FLAME, z: CITY.z }, 4.5, 0.16, time, night);
    CITY_PLAN.lamps.forEach((lamp, k) => {
      if (distance(lamp, hero) > 42) return;
      for (let i = 0; i < 5; i++) this.#moth(dots, k * 5 + i + 30, { ...lamp, y: this.level + 3.2 }, 0.75, 0.07, time, night);
    });
  }

  #moth(dots, i, { x, y, z }, wide, size, time, night) {
    const a = time * (1.1 + hash2(i, 61)) * (i % 2 ? 1 : -1) + i * 2.4;
    const out = wide * (0.5 + 0.5 * Math.abs(Math.sin(time * 1.7 + i * 3)));
    const flap = 0.5 + 0.5 * Math.sin(time * 19 + i * 5);
    dots.add(x + Math.sin(a) * out, y + Math.sin(time * 2.3 + i * 1.9) * wide * 0.5, z + Math.cos(a) * out, size * (0.6 + 0.6 * flap), 0.96, 0.92, 0.8, night);
  }

  #fill(names, visible) {
    for (const name of names) this.batches[name].clear();
    if (!visible) return;
    const put = (name, matrix, tint = [1, 1, 1]) => names.includes(name) && this.batches[name].add(matrix, ...tint);
    const y = this.level;
    for (const { kind, x, z, yaw, tall, lean, tint } of CITY_PLAN.houses) put(kind, jointed(placed(x, y, z, yaw, 1, tall), 0, 0, 0, ...lean), tint);
    for (const { x, z, yaw } of WALL_PIECES) put('cityWallPiece', placed(x, y, z, yaw), Array(3).fill(0.93 + 0.1 * hash2(x, z, 3)));
    for (const { x, z, yaw } of WALL_TOWERS) put('cityWallTower', placed(x, y, z, yaw));
    for (const { x, z, yaw } of CITY_GATES) put('cityGatehouse', placed(x, y, z, yaw));
    for (const { x, z, yaw, long } of CITY_PLAN.yards) put('cityYard', alongWall(x, y, z, yaw, long));
    for (const { x, z } of CITY_PLAN.lamps) put('cityLamp', placed(x, y, z, x));
    for (const { model, x, z, yaw, size } of CITY_PLAN.things) if (model) put(model, placed(x, y, z, yaw, size));
    put('mapWalls', placed(MAP_HOUSE.x, y, MAP_HOUSE.z, MAP_HOUSE.door));
  }

  /** What nobody can walk through. The round walls are in src/world/walls.js. */
  #stand() {
    const add = (x, z, solid) => {
      const reach = solid + GIRTH_MOST;
      for (let bx = Math.floor((x - reach) / BLOCK); bx <= Math.floor((x + reach) / BLOCK); bx++) {
        for (let bz = Math.floor((z - reach) / BLOCK); bz <= Math.floor((z + reach) / BLOCK); bz++) {
          const key = `${bx},${bz}`;
          if (!this.#blocks.has(key)) this.#blocks.set(key, []);
          this.#blocks.get(key).push({ x, z, solid });
        }
      }
    };
    add(CITY.x, CITY.z, 3.9);
    /** Lines a box with circles that reach its faces and nearly its corners. */
    const box = ({ x, z, yaw }, wide, deep, r) => {
      const [nx, nz] = [wide, deep].map((long) => Math.max(1, Math.ceil((long - 2 * r) / (r * 0.85)) + 1));
      for (let i = 0; i < nx; i++) {
        for (let k = 0; k < nz; k++) {
          if (i > 0 && i < nx - 1 && k > 0 && k < nz - 1) continue;
          const side = nx > 1 ? (i / (nx - 1) - 0.5) * (wide - 2 * r) : 0;
          const out = nz > 1 ? (k / (nz - 1) - 0.5) * (deep - 2 * r) : 0;
          add(x + Math.cos(yaw) * side + Math.sin(yaw) * out, z - Math.sin(yaw) * side + Math.cos(yaw) * out, r);
        }
      }
    };
    for (const house of CITY_PLAN.houses) box(house, house.wide, house.deep, 1);
    for (const yard of CITY_PLAN.yards) box(yard, yard.long, 0.5, 0.45);
    for (const { x, z } of WALL_TOWERS) add(x, z, 2.9);
    for (const { x, z, yaw } of CITY_GATES) for (const side of [-1, 1]) add(x + Math.cos(yaw) * side * CITY_WALL.gateTower.side, z - Math.sin(yaw) * side * CITY_WALL.gateTower.side, CITY_WALL.gateTower.radius);
    for (const { x, z } of CITY_PLAN.lamps) add(x, z, 0.2);
    for (const { x, z, solid } of CITY_PLAN.things) if (solid) add(x, z, solid);
    for (const [spots, solid] of [[MAP_ROOM.table, 0.7], [MAP_ROOM.racks, 0.55], [[MAP_ROOM.stove], 0.7], [[MAP_ROOM.globe], 0.45]]) {
      for (const spot of spots) {
        const { x, z } = inMapHouse(spot);
        add(x, z, solid);
      }
    }
  }

  #shine() {
    const light = ({ x, z }, up, reach, color, night = true) => this.lights.push({ x, z, y: this.level + up, reach, color, night });
    for (const lamp of CITY_PLAN.lamps) light(lamp, 3.1, 12, STREET_LIGHT);
    for (const { x, z, yaw } of CITY_GATES) for (const out of [-4, 4]) light({ x: x + Math.sin(yaw) * out, z: z + Math.cos(yaw) * out }, 3.4, 12, STREET_LIGHT);
    light(CITY, 13, 42, [1.5, 1.02, 0.52]);
    light(inMapHouse([0.4, -0.6]), 2, 8, [1.3, 0.9, 0.5], false);
    for (const { kind, x, z, yaw, tall, smokes } of CITY_PLAN.houses) {
      if (!smokes) continue;
      const [side, up, out] = HOUSE_KINDS[kind].chimney;
      this.chimneys.push({ x: x + Math.cos(yaw) * side + Math.sin(yaw) * out, y: this.level + up * tall, z: z - Math.sin(yaw) * side + Math.cos(yaw) * out });
    }
  }
}
