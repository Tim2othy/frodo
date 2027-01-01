/**
 * The Mickle and its four ways over: when you stand at the bank and have to choose one, and
 * the gate on the middle bridge. Its hinges creak, and straw riders know that sound.
 */

import { clamp, damp, distance, placed } from '../core/math.js';
import { AT_MICKLE, AT_MICKLE_AGAIN, ELSEWHERE, RIVER_WAYS } from '../content/river.js';
import { BRIDGES, LAND, deepWater, onCrossing } from '../world/land.js';
import { MICKLE } from '../world/plan.js';
import { placeById } from '../world/places.js';

/** The place at each kind of crossing. */
const PLACE_OF = { wood: 'fallen', bandits: 'camp', gate: 'gate', goblins: 'goblins' };
/** This close to the middle of the river you stand at the bank. */
const BANK = 34;
/** A crossing this close is in plain sight, so there is nothing to guess. */
const PLAIN_SIGHT = 120;
/** From this far your friends notice where they are going. */
const NOTICED = 210;

/** The gate opens in so many seconds, and falls shut again after a while. */
const GATE = { swing: 4.5, stays: 30, reach: 4.5, hinge: 2.05 };
/** How far off a rider hears the hinges. */
export const CREAK = 230;

const wayOver = (kind) => BRIDGES.find((bridge) => bridge.kind === kind);

export class Mickle {
  /** Stretches of the river where your friends have thought it over, and crossings they have noticed. */
  said = new Set();
  noticed = new Set();
  /** How far the gate is open, from 0 to 1. */
  open = 0;
  opening = false;
  left = 0;

  constructor(saved) {
    for (const [key, list] of Object.entries(saved ?? {})) this[key] = new Set(list);
  }

  pack() {
    return { said: [...this.said], noticed: [...this.noticed] };
  }

  /**
   * @param {Set<string>} found places you have been to
   * @param {boolean} calm whether your friends have eyes for the country just now
   * @returns {{near:string|null, stream:boolean, creak:boolean}} `near` is a crossing your friends
   *   notice now, `stream` is true at a stream that is too deep, `creak` once as the gate begins to move
   */
  update(dt, hero, found, calm) {
    const news = { near: null, stream: false, creak: false };
    const near = calm && BRIDGES.find((bridge) => bridge.kind && !this.noticed.has(bridge.kind)
      && Math.min(distance(bridge, hero), distance(placeById(PLACE_OF[bridge.kind]), hero)) < NOTICED);
    if (near) {
      this.noticed.add(near.kind);
      if (!found.has(PLACE_OF[near.kind])) news.near = near.kind;
    }
    const river = LAND.rivers.near(hero.x, hero.z);
    news.stream = Boolean(river) && river.river.name !== MICKLE.name && river.gap < 15 * river.wide + 3 && deepWater(...this.#middleOf(river))
      && BRIDGES.every((bridge) => distance(bridge, hero) > 70);
    this.#swing(dt, hero, news);
    return news;
  }

  #middleOf({ river, at }) {
    const { x, z } = river.points[Math.round(at)];
    return [x, z];
  }

  /**
   * What is said when you reach the bank, or null if there is nothing to decide here.
   * @param {Set<string>} found places you have been to
   */
  puzzle(hero, found) {
    const river = LAND.rivers.near(hero.x, hero.z);
    if (!river || river.river.name !== MICKLE.name || river.gap > BANK) return null;
    const ways = Object.keys(PLACE_OF).map(wayOver).sort((a, b) => a.z - b.z);
    if (ways.some((way) => distance(way, hero) < PLAIN_SIGHT)) return null;
    const stretch = ways.filter((way) => way.z < hero.z).length;
    if (this.said.has(stretch)) return null;
    const known = (way) => Boolean(way) && found.has(PLACE_OF[way.kind]);
    const [north, south] = [ways[stretch - 1], ways[stretch]];
    const first = !this.said.size;
    this.said.add(stretch);
    if (known(north) && known(south)) return null;
    const hints = [[north, 'north'], [south, 'south']].map(([way, side]) => {
      const { hint, known: seen, chosen } = RIVER_WAYS[way?.kind ?? 'none'];
      const [who, text] = known(way) ? seen : hint;
      return { line: [who, text.replace('{way}', side)], choice: { label: `Along the bank, to the ${side}`, lines: [chosen] } };
    });
    return { lines: [...(first ? AT_MICKLE : AT_MICKLE_AGAIN), ...hints.map(({ line }) => line)], choices: [...hints.map(({ choice }) => choice), ELSEWHERE] };
  }

  // ---- the gate

  /** True if you stand at the gate and it is shut. */
  atGate(hero) {
    return !this.opening && this.open < 0.05 && distance(placeById('gate'), hero) < GATE.reach;
  }

  push() {
    Object.assign(this, { opening: true, left: GATE.stays, creaks: true });
  }

  #swing(dt, hero, news) {
    if (this.creaks) {
      news.creak = true;
      this.creaks = false;
    }
    if (this.opening) {
      this.open = Math.min(1, this.open + dt / GATE.swing);
      this.left -= dt;
      // It never shuts on anybody.
      if (this.left < 0 && distance(placeById('gate'), hero) > 9) this.opening = false;
    } else this.open = clamp(damp(this.open, -0.05, 1.2, dt), 0, 1);
  }

  /** What stands in your way while the gate is shut. */
  get solids() {
    if (this.open > 0.6) return [];
    const gate = wayOver('gate');
    return [-1.5, 0, 1.5].map((across) => ({ ...onCrossing(gate, 0, across), solid: 0.75 }));
  }

  draw(batches) {
    const gate = wayOver('gate');
    const y = 1.3 + gate.rise;
    for (const side of [-1, 1]) {
      const { x, z } = onCrossing(gate, 0, side * GATE.hinge);
      const turn = this.open * 1.45;
      batches.gateLeaf.add(placed(x, y, z, gate.yaw + (side > 0 ? turn : Math.PI - turn)));
    }
  }
}
