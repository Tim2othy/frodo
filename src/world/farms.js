/** Farms: a house by the road, a barn, and a field or two. This file says where everything lies. */

import { beside } from './places.js';

const DRAWER = 64;
const CROPS = ['wheat', 'cabbage', 'wheat', 'beans'];
/** Where a farm's parts are, as seen from its front door: metres to one side, and metres out. */
const BARN = { side: 15, out: -3 };
const PLANS = [
  { side: 2, out: -33, halfWide: 24, halfDeep: 16 },
  { side: -42, out: -12, halfWide: 15, halfDeep: 21 },
];
/** Nothing but the farm grows this close to its house and barn. */
const YARD = 15;

export class Farms {
  /** @type {{x,z,yaw, side:1|-1, barn:{x,z}, fields:object[]}[]} */
  list = [];
  fields = [];
  squares = new Map();

  /** @returns {object|null} a farm with its front door at a spot, if the ground suits it */
  plan(at, side, suits) {
    const barn = beside(at, side * BARN.side, BARN.out);
    if (!suits(barn.x, barn.z)) return null;
    const fields = PLANS.map((plan) => ({
      ...beside(at, side * plan.side, plan.out), yaw: at.yaw, halfWide: plan.halfWide, halfDeep: plan.halfDeep,
      far: Math.hypot(plan.halfWide, plan.halfDeep),
    })).filter((field) => cornersOf(field).every(({ x, z }) => suits(x, z) && !this.at(x, z)));
    return fields.length ? { ...at, side, barn, fields } : null;
  }

  add(farm) {
    for (const field of farm.fields) {
      field.crop = CROPS[this.fields.length % CROPS.length];
      this.fields.push(field);
      this.#note(field, field.far, field);
    }
    this.list.push(farm);
    this.#note(farm, YARD * 2, farm);
  }

  #note({ x, z }, far, thing) {
    for (let column = Math.floor((x - far) / DRAWER); column <= (x + far) / DRAWER; column++) {
      for (let row = Math.floor((z - far) / DRAWER); row <= (z + far) / DRAWER; row++) {
        const key = column * 4096 + row;
        if (!this.squares.has(key)) this.squares.set(key, []);
        this.squares.get(key).push(thing);
      }
    }
  }

  #here(x, z) {
    return this.squares.get(Math.floor(x / DRAWER) * 4096 + Math.floor(z / DRAWER)) ?? [];
  }

  /** The field at a point, or null. */
  at(x, z) {
    return this.#here(x, z).find((thing) => thing.crop && isInField(thing, x, z)) ?? null;
  }

  /** True in a field or a farmyard: no tree and no bush grows there. */
  tilled(x, z) {
    return this.#here(x, z).some((thing) => (thing.crop ? isInField(thing, x, z, 2.5)
      : Math.hypot(x - thing.x, z - thing.z) < YARD || Math.hypot(x - thing.barn.x, z - thing.barn.z) < YARD * 0.7));
  }
}

/** Where a point lies in a field: metres along its width and its depth from the middle. */
export function inFieldOf({ x: fx, z: fz, yaw }, x, z) {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  return { side: (x - fx) * c - (z - fz) * s, out: (x - fx) * s + (z - fz) * c };
}

function isInField(field, x, z, margin = 0) {
  const { side, out } = inFieldOf(field, x, z);
  return Math.abs(side) < field.halfWide + margin && Math.abs(out) < field.halfDeep + margin;
}

/** Nine points spread over a field, its corners among them. */
function cornersOf(field) {
  return [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => beside(field, a * field.halfWide, b * field.halfDeep)));
}
