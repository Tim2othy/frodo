/** Four ponies. Each belongs to someone, stays where it is left, and drifts about. */

import { TAU, clamp, damp, dampAngle, distance } from '../core/math.js';
import { creep, deepWater, ground } from '../world/land.js';
import { inWall, wayThrough } from '../world/walls.js';
import { STRIDE, poseMount } from './figures.js';

const HERD = [
  { owner: 'pell', name: 'Button', look: 'ponyA' }, { owner: 'tansy', name: 'Duchess', look: 'ponyB' },
  { owner: 'brindle', name: 'Mister Oats', look: 'ponyC' }, { owner: 'fig', name: 'Gravy', look: 'ponyD' },
];
const AMBLE = 0.7;
const HURRY = 7.5;
const LED = 10;
/** How far away a pony still hears you call. */
const EARSHOT = 70;
const ARRIVED = 3.4;
const GIRTH = 0.5;
/** Turns to try on the way round something, in radians: first toward it, then away. */
const ROUND = [-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2, 1.6, 2, 2.4, 2.8];
/** After so many seconds it tries the straight way again. */
const ROUND_SECONDS = 9;

export class Herd {
  /** @param {(x:number, z:number) => Iterable<{x,z,solid}>} solidsNear */
  constructor(solidsNear) {
    this.solidsNear = solidsNear;
    // `led` is where a pony is being led right now, such as onto the ferry.
    this.ponies = HERD.map((pony) => ({ ...pony, x: 0, y: 0, z: 0, yaw: 0, stride: 0, swing: 0, goal: null, graze: 0, led: null, round: null }));
  }

  of(owner) {
    return this.ponies.find((pony) => pony.owner === owner);
  }

  put(owner, { x, z, yaw }) {
    Object.assign(this.of(owner), { x, z, y: ground(x, z), yaw, goal: null, graze: 3 + Math.random() * 6, swing: 0 });
  }

  /** Stands all four around a spot. */
  settle({ x, z }, far = 7) {
    this.ponies.forEach((pony, i) => this.put(pony.owner, { x: x + Math.sin(i * 0.9) * far, z: z + Math.cos(i * 0.9) * far, yaw: i * 1.7 }));
  }

  gapTo(spot) {
    return Math.min(...this.ponies.map((pony) => distance(pony, spot)));
  }

  /** Ponies of these owners that are too far away to hear you. */
  tooFar(owners, hero) {
    return owners.map((owner) => this.of(owner)).filter((pony) => distance(pony, hero) > EARSHOT);
  }

  /**
   * @param {{owners:string[], to:{x,z}}|null} call the ponies that should come, and where to
   * @returns {boolean} true once every called pony has come
   */
  update(dt, call) {
    let here = Boolean(call);
    for (const pony of this.ponies) {
      const called = call?.owners.includes(pony.owner);
      if (called) {
        pony.goal = distance(pony, call.to) > ARRIVED ? call.to : null;
        here &&= !pony.goal;
      } else if (pony.led) pony.goal = distance(pony, pony.led) > 0.4 ? pony.led : null;
      else this.#graze(pony, dt);
      this.#walk(pony, called ? HURRY : pony.led ? LED : AMBLE, dt);
    }
    return here;
  }

  /** Lets time go by while you sleep: a few aimless steps each hour. */
  drift(hours) {
    for (const pony of this.ponies) {
      for (let i = 0; i < hours * 6; i++) {
        const a = Math.random() * TAU;
        const [x, z] = [pony.x + Math.sin(a) * 3.5, pony.z + Math.cos(a) * 3.5];
        if (this.#isFree(x, z)) Object.assign(pony, { x, z, y: ground(x, z), goal: null });
      }
    }
  }

  draw(batches, hero, ridden) {
    for (const pony of this.ponies) {
      if (!ridden.includes(pony.owner) && distance(pony, hero) < 260) poseMount(batches, pony.look, { ...pony, size: 0.95 });
    }
  }

  /** A random walk: stand and eat for a while, then a few slow steps any way at all. */
  #graze(pony, dt) {
    pony.graze -= dt;
    if (pony.graze > 0) return;
    const a = Math.random() * TAU;
    const far = 2 + Math.random() * 5;
    pony.goal = { x: pony.x + Math.sin(a) * far, z: pony.z + Math.cos(a) * far };
    pony.graze = 9 + Math.random() * 16;
  }

  #walk(pony, pace, dt) {
    const before = { x: pony.x, z: pony.z };
    if (!pony.goal) pony.round = null;
    if (pony.goal) {
      const next = wayThrough(pony, pony.goal);
      const gap = distance(pony, next);
      const want = Math.atan2(next.x - pony.x, next.z - pony.z);
      pony.yaw = dampAngle(pony.yaw, want, pace > 2 ? 6 : 1.6, dt);
      const step = Math.min(pace * dt, gap);
      const way = this.#wayRound(pony, want, { gap, step, dt });
      if (way !== null) {
        pony.x += Math.sin(way) * step;
        pony.z += Math.cos(way) * step;
      }
      if (gap < 0.3 || (pace < 2 && distance(before, pony) < step * 0.5)) pony.goal = null;
    }
    const moved = distance(before, pony);
    pony.y = damp(pony.y, ground(pony.x, pony.z), 14, dt);
    pony.stride += moved / STRIDE.pony;
    pony.swing = damp(pony.swing, clamp(moved / Math.max(dt, 0.001) / 3, 0, 1), 8, dt);
  }

  /** Straight on, or along the edge of whatever is in the way until nothing blocks a shorter one. Null if it is shut in. */
  #wayRound(pony, want, { gap, step, dt }) {
    const ahead = (way) => [pony.x + Math.sin(way) * step, pony.z + Math.cos(way) * step];
    // Whoever got down beside a wall may have left a pony halfway inside it.
    if (!this.#isFree(pony.x, pony.z)) return deepWater(...ahead(want)) ? null : want;
    const free = (way) => this.#isFree(...ahead(way));
    const { round } = pony;
    if (round) round.left -= dt;
    if (round && (round.left < 0 || (gap < round.gap - 0.5 && free(want)))) pony.round = null;
    if (!pony.round) {
      if (free(want)) return want;
      const side = [0.8, 1.6, 2.4].flatMap((turn) => [turn, -turn]).find((turn) => free(want + turn)) < 0 ? -1 : 1;
      pony.round = { side, gap, left: ROUND_SECONDS, way: want + side * 1.2 };
    }
    const turn = ROUND.find((a) => free(pony.round.way + a * pony.round.side));
    if (turn === undefined) return null;
    pony.round.way += turn * pony.round.side;
    return pony.round.way;
  }

  #isFree(x, z) {
    if (deepWater(x, z) || ground(x, z) < 0.2 || creep(x, z) > 0.1 || inWall(x, z, GIRTH)) return false;
    for (const thing of this.solidsNear(x, z)) {
      if (thing.solid && Math.hypot(x - thing.x, z - thing.z) < thing.solid + GIRTH) return false;
    }
    return true;
  }
}
