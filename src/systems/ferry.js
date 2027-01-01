/**
 * Dabble Ferry: a raft on a rope. You pull yourself across, and everyone with you comes
 * along: friends always, ponies if you ride them or if they stand near the raft. If it
 * lies on the other side, you can haul it over. Nothing made of straw sets foot on it.
 */

import { TAU, clamp, distance, jointed, lerp, placed, smoothstep } from '../core/math.js';
import { FERRY, RAFT, STAGE, alongCrossing, deepWater, height, onCrossing } from '../world/land.js';
import { ROPE, ROPE_POST } from '../world/raft.js';

const TRIP_SECONDS = { pull: 18, haul: 14 };
/** Where the raft lies at a stage, in metres from the middle of the river. */
const MOORED_AT = STAGE.tip - RAFT.halfLength;
const DECK = RAFT.y;
/** Seconds between two pulls on the rope. */
const HEAVE = 1.5;
/** The raft waits this long for friends and ponies who are still on their way. */
const PATIENCE = 3.5;
/** Ponies this close to you walk onto the raft by themselves. */
const PONIES_COME = 34;
const HASTE = 8.5;
/** Nobody comes closer than this to the ends of the raft while it moves. */
const MARGIN = { foot: 0.35, pony: 1.1 };

/** Where everyone stands: metres east and south of the middle of the raft. */
const AT_ROPE = [[1.35, -1.5], [-1.35, -1.5], [2.8, -1.45]];
const MOUNTED = [[-1.8, -1.2], [-1.8, 1.25], [1.9, 1.25]];
const PONIES = [[1.7, 0.3], [-1.9, 0.3], [1.7, 1.45], [-1.9, 1.45]];
/** Where ponies go when they leave the raft: metres from the middle of the river, and south. */
const PASTURE = [[45, -5], [47, -8.5], [49.5, -5], [51, -8]];
const LANTERN_LIGHT = [1.5, 0.95, 0.45];
const NORTHWARD = TAU / 4;

const isAboard = (spot) => {
  const { along, across } = alongCrossing(FERRY, spot);
  return Math.abs(along - RAFT.along) <= RAFT.halfLength + 0.05 && Math.abs(across) <= RAFT.halfWidth + 0.05;
};

/** The stage that someone stands on, or close to its end: -1 west, 1 east, 0 neither. */
function stageAt(spot, room = 0) {
  const { along, across } = alongCrossing(FERRY, spot);
  const out = Math.abs(along);
  return out >= STAGE.tip - 0.1 && out <= STAGE.end + room && Math.abs(across) <= STAGE.halfWidth + room ? Math.sign(along) : 0;
}

/** One metre of rope, stretched from `p` to `q`. */
function stretched(p, q) {
  const d = [0, 1, 2].map((i) => q[i] - p[i]);
  const flat = Math.hypot(d[0], d[2]) || 1;
  const long = Math.hypot(...d) || 1;
  const right = [d[2] / flat, 0, -d[0] / flat];
  const up = [(d[1] * right[2]) / long, (d[2] * right[0] - d[0] * right[2]) / long, (-d[1] * right[0]) / long];
  return [0, 1, 2].flatMap((i) => [right[i], up[i], d[i], p[i]]);
}

export class Ferry {
  /** moored, boarding, crossing (with you), coming (without you) */
  mood = 'moored';
  time = 0;
  /** Seconds since you gave the word, and how long this trip takes in all. */
  spent = 0;
  long = TRIP_SECONDS.pull;
  /** Where your friends should stand, while you are on the raft. */
  stations = null;
  leaving = new Set();

  /** @param {{along:number}} [left] where the raft was when the journey was saved */
  constructor({ along = -1 } = {}) {
    /** The bank where the raft lies, or where it is going: -1 west, 1 east. */
    this.side = along < 0 ? -1 : 1;
    Object.assign(RAFT, { along: this.side * MOORED_AT, y: DECK });
    this.ties = [-1, 1].map((side) => {
      const { x, z } = onCrossing(FERRY, side * ROPE_POST.along, -ROPE.aside);
      return [x, height(x, z) + ROPE_POST.up, z];
    });
  }

  get moving() {
    return this.mood === 'crossing' || this.mood === 'coming';
  }

  gapTo(spot) {
    return distance(spot, onCrossing(FERRY, RAFT.along));
  }

  /** What you can do where you stand. @returns {null|'pull'|'haul'} */
  offer(hero) {
    if (this.mood !== 'moored') return null;
    return isAboard(hero) ? 'pull' : stageAt(hero, 2) === -this.side ? 'haul' : null;
  }

  /** You cast off as soon as everyone is aboard. */
  pull() {
    Object.assign(this, { mood: 'boarding', spent: 0 });
  }

  haul() {
    Object.assign(this, { mood: 'coming', spent: 0, long: TRIP_SECONDS.haul, side: -this.side });
  }

  /** @returns {{left:boolean, landed:boolean, heaved:boolean}} what happened in this step */
  update(dt, party) {
    const news = { left: false, landed: false, heaved: false };
    const { hero, friends, herd } = party;
    this.time += dt;
    this.spent += dt;
    if (!isAboard(hero)) this.mood = { boarding: 'moored', crossing: 'coming' }[this.mood] ?? this.mood;
    else if (this.mood === 'boarding' && (this.spent > PATIENCE || this.#allAboard(party))) {
      this.#seatTheLate(party);
      Object.assign(this, { mood: 'crossing', spent: 0, long: TRIP_SECONDS.pull, side: -this.side });
      news.left = true;
    }

    const aboard = [hero, ...friends, ...herd.ponies].filter(isAboard);
    const before = RAFT.along;
    RAFT.y = DECK + Math.sin(this.time * 1.25) * 0.03;
    if (this.moving) {
      const share = this.spent / this.long;
      RAFT.along = lerp(-this.side, this.side, smoothstep(0, 1, share)) * MOORED_AT;
      news.heaved = share < 0.92 && Math.floor(this.spent / HEAVE) !== Math.floor((this.spent - dt) / HEAVE);
      for (const one of aboard) this.#carry(one, RAFT.along - before, party.riding || herd.ponies.includes(one));
      if (this.mood === 'crossing') {
        // What you leave behind you stays on the raft too, or friends would walk back along it.
        for (const crumb of party.trail) this.#carry(crumb, RAFT.along - before, false);
        if (!party.riding) for (const friend of friends) Object.assign(friend, { swing: 0.55, stride: friend.stride + dt * 3.2 });
      }
      if (share >= 1) {
        news.landed = this.mood === 'crossing';
        this.mood = 'moored';
      }
    }
    this.#muster(party);
    return news;
  }

  /** Moves someone with the raft, and keeps them on it. */
  #carry(one, by, mounted) {
    const { along, across } = alongCrossing(FERRY, one);
    const room = RAFT.halfLength - MARGIN[mounted ? 'pony' : 'foot'] * Math.min(1, this.spent);
    const [to, aside] = [clamp(along + by, RAFT.along - room, RAFT.along + room), clamp(across, -RAFT.halfWidth, RAFT.halfWidth)];
    Object.assign(one, onCrossing(FERRY, to, aside));
  }

  /** Sends friends and ponies to their places, on the raft or off it. */
  #muster({ hero, friends, herd, riding }) {
    const here = isAboard(hero);
    const elbow = riding ? 1.5 : 0.8;
    this.stations = here ? friends.map((friend, i) => {
      const spot = this.#berth((riding ? MOUNTED : AT_ROPE)[i]);
      // They make room for you.
      const gap = distance(spot, hero);
      if (gap < elbow) spot.x += Math.sin(FERRY.yaw) * (elbow - gap);
      if (gap < elbow) spot.z += Math.cos(FERRY.yaw) * (elbow - gap);
      return { ...this.#way(friend, spot), yaw: FERRY.yaw + (riding ? (this.side < 0 ? TAU / 2 : 0) : NORTHWARD - this.side * 0.5), pace: HASTE };
    }) : null;
    if (here) this.leaving.clear();
    const ashore = !here && !stageAt(hero);
    herd.ponies.forEach((pony, i) => {
      pony.led = null;
      if (riding) return;
      const on = isAboard(pony);
      if (here && (on || (!this.moving && distance(pony, hero) < PONIES_COME))) pony.led = this.#way(pony, this.#berth(PONIES[i]));
      if (on && ashore && !this.moving) this.leaving.add(pony);
      if (!this.leaving.has(pony)) return;
      const [out, south] = PASTURE[i];
      const grass = onCrossing(FERRY, this.side * out, south);
      pony.led = this.#way(pony, grass);
      if (distance(pony, grass) < 1) this.leaving.delete(pony);
    });
  }

  #berth([along, across]) {
    return onCrossing(FERRY, RAFT.along + along, across);
  }

  /** The next steps toward a spot, by way of the stage and never through the water. */
  #way(one, spot) {
    const [from, to] = [alongCrossing(FERRY, one), alongCrossing(FERRY, spot)];
    const on = isAboard(one);
    const inward = isAboard(spot);
    if (on === inward && (on || !stageAt(one))) return spot;
    const lane = clamp(to.across, -0.8, 0.8);
    const far = Math.abs(from.along);
    let out = on ? STAGE.tip + 1 : STAGE.end + 1;
    if (inward) out = stageAt(one) && far < STAGE.end - 2 ? STAGE.tip - 1 : STAGE.end - 3;
    // The shelter is in the way from the south. Go round it, by the road.
    if (inward && this.side < 0 && from.across > 2.2 && far > STAGE.end) out = Math.max(far, 51);
    return onCrossing(FERRY, this.side * out, lane);
  }

  #allAboard({ friends, herd }) {
    return friends.every(isAboard) && herd.ponies.every((pony) => !pony.led || isAboard(pony));
  }

  /** Nobody is left behind, however slow they were. */
  #seatTheLate({ friends, herd, riding }) {
    friends.forEach((friend, i) => isAboard(friend) || Object.assign(friend, this.#berth((riding ? MOUNTED : AT_ROPE)[i])));
    herd.ponies.forEach((pony, i) => !pony.led || isAboard(pony) || Object.assign(pony, this.#berth(PONIES[i])));
  }

  /** After loading: a journey that was saved in the middle of the river goes on at the nearest bank. */
  bringAshore(party) {
    const { hero, friends, herd } = party;
    if (deepWater(hero.x, hero.z)) {
      const { x, z } = onCrossing(FERRY, this.side * (STAGE.end - 1));
      party.moveTo(x, z, FERRY.yaw + (this.side < 0 ? TAU / 2 : 0));
    }
    for (const friend of friends) if (deepWater(friend.x, friend.z)) Object.assign(friend, { x: hero.x, z: hero.z });
    herd.ponies.forEach((pony, i) => {
      const [out, south] = PASTURE[i];
      if (deepWater(pony.x, pony.z)) herd.put(pony.owner, { ...onCrossing(FERRY, this.side * out, south), yaw: pony.yaw });
    });
  }

  pack() {
    return { along: Math.round(RAFT.along) };
  }

  draw(batches, lights, night) {
    const pull = this.moving ? Math.sin((this.spent / HEAVE) * TAU) * 0.012 : 0;
    const { x, z } = onCrossing(FERRY, RAFT.along);
    batches.raft.add(jointed(placed(x, RAFT.y, z, FERRY.yaw), 0, 0, 0, Math.sin(this.time * 0.9) * 0.006 + pull, Math.sin(this.time * 1.1) * 0.009));
    const lamp = onCrossing(FERRY, RAFT.along, -1.6);
    if (night > 0.3) lights.push({ ...lamp, y: RAFT.y + 1.8, reach: 9, color: LANTERN_LIGHT.map((c) => c * night) });

    const held = [-1, 0, 1].map((end) => {
      const at = onCrossing(FERRY, RAFT.along + end * ROPE.guides, -ROPE.aside);
      return [at.x, RAFT.y + ROPE.up, at.z];
    });
    const knots = [this.ties[0], ...held, this.ties[1]];
    for (let i = 0; i + 1 < knots.length; i++) this.#hang(batches.rope, knots[i], knots[i + 1]);
  }

  /** A length of rope that sags by its own weight. */
  #hang(batch, from, to) {
    const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
    const pieces = Math.max(1, Math.round(long / 4));
    const at = (t) => from.map((v, i) => lerp(v, to[i], t) - (i === 1 ? long * long * 0.0011 * t * (1 - t) : 0));
    for (let i = 0; i < pieces; i++) batch.add(stretched(at(i / pieces), at((i + 1) / pieces)));
  }
}
