/**
 * People who work on the farms from early morning until the evening. They hoe along the rows,
 * mow the standing wheat and carry baskets to the barn. When you come by, they look up. After
 * dark everyone is indoors. Only farms near you are kept going.
 */

import { dampAngle, distance } from '../core/math.js';
import { hash2 } from '../core/rng.js';
import { FARM_GIFTS, FARM_TALK, HANDS } from '../content/farm.js';
import { poseChore } from '../actors/chores.js';
import { standFacing, stroll, walker } from '../actors/stroll.js';
import { FURROWS } from '../world/crops.js';
import { CARRYING_WAYS, atBarn, onFarm } from '../world/farmyard.js';
import { LAND, ground } from '../world/land.js';
import { beside } from '../world/places.js';
import { isFitting, spoken } from './hearsay.js';

const WORKING_HOURS = [6.3, 19.6];
/** Farms further off than this stand still, and people further off than this are not drawn. */
const FARM_FAR = 220;
const HAND_SEEN = 190;
const LOOKS_OF_HANDS = ['farmerA', 'farmerB', 'farmerC', 'farmerD'];
/** Metres per second, and blows or strokes in radians per second. */
const FARM_PACE = { hoe: 0.2, mow: 0.28, walk: 1.5, loaded: 1.15 };
const BEAT = { hoe: 2.9, mow: 2.5, carry: 4 };
/** They look up when you come this close, for so many seconds. Right beside them they wait. */
const LOOKS_UP = { near: 12, seconds: 5, beside: 3.6, forgets: 24 };
/** Seconds to fill a basket and to empty it. */
const FILLING = 7;
const EMPTYING = 3;
/** One in so many gives you something, once a day. */
const GENEROUS = 4;

export class Farmhands {
  /** Everyone who is out of doors and near. */
  people = [];

  constructor() {
    this.everyone = LAND.farms.list.flatMap((farm, n) => jobsOn(farm, n).map(({ job, field }, i) => ({ farm, n, i, job, field })))
      .map((hand, i) => ({
        ...hand, ...walker(hand.farm.x, hand.farm.z), id: `hand${i % HANDS.length}`, label: HANDS[i % HANDS.length], look: LOOKS_OF_HANDS[(i * 3 + hand.n) % LOOKS_OF_HANDS.length],
        size: 1.02 + hash2(i, 3, 41) * 0.14, beat: i, talk: true, next: (context) => this.#speak(this.everyone[i], context), at: i * 5, given: 0, placed: false,
      }));
  }

  /** @param {{hour:number, talkingTo:string|null}} now */
  update(dt, hero, { hour, talkingTo }) {
    const working = hour > WORKING_HOURS[0] && hour < WORKING_HOURS[1];
    this.people = [];
    for (const hand of this.everyone) {
      const far = distance(hand.farm, hero);
      if (far > FARM_FAR) {
        hand.placed = false;
        continue;
      }
      if (!hand.placed) this.#place(hand, working);
      if (hand.task === 'indoors') {
        if (!working) continue;
        this.#send(hand, routeOf(hand).reverse(), 'begin');
      } else if (!working && hand.after !== 'indoors') this.#send(hand, routeOf(hand), 'indoors');
      this.#live(hand, hero, dt, talkingTo === hand.id);
      if (hand.task !== 'indoors') this.people.push(hand);
    }
  }

  draw(batches, hero) {
    for (const hand of this.people) {
      if (distance(hand, hero) > HAND_SEEN) continue;
      const tool = { hoe: 'hoe', mow: 'scythe', carry: 'basket' }[hand.job];
      poseChore(batches, hand.look, { ...hand, y: ground(hand.x, hand.z) }, { tool, task: hand.pause ? 'rest' : hand.task, beat: hand.beat, full: hand.full });
    }
  }

  /** Where somebody is when you first come near. */
  #place(hand, working) {
    Object.assign(hand, { placed: true, pause: 0, looked: false, full: false, after: null });
    if (!working) {
      hand.task = 'indoors';
      Object.assign(hand, doorOf(hand.farm));
      return;
    }
    this.#begin(hand);
    if (hand.job !== 'carry') Object.assign(hand, this.#rowSpot(hand));
    else Object.assign(hand, pickingSpot(hand));
  }

  #begin(hand) {
    hand.task = 'work';
    hand.after = null;
    hand.timer = FILLING;
    if (hand.job === 'carry') return;
    const { apart } = FURROWS[hand.field.crop];
    hand.rows = Math.max(2, Math.floor((hand.field.halfWide * 2 - 3) / apart));
    hand.row ??= 1 + Math.floor(hash2(hand.n, hand.i, 42) * (hand.rows - 2));
    hand.along ??= (hash2(hand.n, hand.i, 43) * 1.6 - 0.8) * (hand.field.halfDeep - 2);
    hand.way ??= 1;
  }

  /** Between two rows, or just before the wheat that still stands. */
  #rowSpot({ job, field, row, rows, along }) {
    const side = job === 'mow' ? field.mown - field.halfWide - 0.25 : (row - (rows - 1) / 2) * FURROWS[field.crop].apart;
    return beside(field, side, along);
  }

  #send(hand, route, after) {
    Object.assign(hand, { task: 'walk', route, after });
  }

  #live(hand, hero, dt, talking) {
    const gap = distance(hand, hero);
    if (gap > LOOKS_UP.forgets) hand.looked = false;
    if (gap < LOOKS_UP.near && !hand.looked && hand.after !== 'indoors') Object.assign(hand, { looked: true, pause: LOOKS_UP.seconds });
    if (talking || (gap < LOOKS_UP.beside && hand.pause > 0)) hand.pause = Math.max(hand.pause, 1.5);
    if (hand.pause > 0) {
      hand.pause = Math.max(0, hand.pause - dt);
      standFacing(hand, hero, dt);
      return;
    }
    hand.beat += dt * BEAT[hand.job];
    if (hand.task === 'walk') this.#walkOn(hand, dt);
    else if (hand.job === 'carry') this.#fill(hand, dt);
    else this.#workRow(hand, dt);
  }

  #walkOn(hand, dt) {
    const [to] = hand.route;
    if (to && stroll(hand, to, hand.full ? FARM_PACE.loaded : FARM_PACE.walk, dt) > 0.25) return;
    hand.route.shift();
    if (hand.route.length) return;
    if (hand.after === 'indoors') hand.task = 'indoors';
    else if (hand.after === 'empty') {
      hand.timer = (hand.timer ?? EMPTYING) - dt;
      hand.route = [{ x: hand.x, z: hand.z }];
      if (hand.timer > 0) return;
      hand.full = false;
      this.#send(hand, [...barnRoute(hand)].reverse(), 'begin');
    } else this.#begin(hand);
  }

  #fill(hand, dt) {
    hand.swing *= 0.9;
    hand.yaw = dampAngle(hand.yaw, Math.atan2(hand.field.x - hand.x, hand.field.z - hand.z) + 0.6, 3, dt);
    hand.timer -= dt;
    if (hand.timer > 0) return;
    hand.full = true;
    hand.timer = EMPTYING;
    this.#send(hand, barnRoute(hand), 'empty');
  }

  /** One step at a time along the row, and back along the next one. A mower walks back to start again. */
  #workRow(hand, dt) {
    const edge = hand.field.halfDeep - 1.5;
    hand.along += hand.way * FARM_PACE[hand.job] * dt;
    stroll(hand, this.#rowSpot(hand), FARM_PACE.walk, dt);
    hand.yaw = dampAngle(hand.yaw, hand.field.yaw + (hand.way > 0 ? 0 : Math.PI), 8, dt);
    if (Math.abs(hand.along) < edge) return;
    if (hand.job === 'mow') {
      hand.along = -edge * hand.way;
      this.#send(hand, [this.#rowSpot(hand)], 'begin');
      return;
    }
    hand.along = edge * hand.way;
    hand.way *= -1;
    hand.row = (hand.row + 1) % hand.rows;
  }

  #speak(hand, context) {
    if (hash2(hand.n, hand.i, 44) < 1 / GENEROUS && hand.given !== context.day) {
      hand.given = context.day;
      return spokenBy(hand, FARM_GIFTS[(hand.at + context.day) % FARM_GIFTS.length], context);
    }
    const crop = LAND.farms.at(hand.x, hand.z)?.crop ?? hand.field.crop;
    const pool = FARM_TALK.filter((script) => (!script.crop || script.crop === crop) && isFitting(script, context));
    hand.at += 1 + (hand.n % 3);
    return spokenBy(hand, pool[hand.at % pool.length], context);
  }
}

const spokenBy = (hand, script, context) => spoken(script, context, 'hand', hand.id);

/** One to three jobs on each farm, on fields that need them. */
function jobsOn(farm, n) {
  const wheat = farm.fields.find((field) => field.mown);
  const rows = farm.fields.find((field) => field.crop !== 'wheat');
  const jobs = [];
  if (wheat) jobs.push({ job: 'mow', field: wheat });
  if (rows) jobs.push({ job: 'hoe', field: rows }, { job: 'carry', field: rows });
  const first = n % Math.max(1, jobs.length);
  return [...jobs.slice(first), ...jobs.slice(0, first)].slice(0, 1 + Math.floor(hash2(n, 7, 45) * 2.99));
}

const doorOf = (farm) => beside(farm, 0, 3.2);

/** Just inside the gap in the fence that looks toward the house. */
function pickingSpot({ farm, field }) {
  const { halfWide, halfDeep, place } = field;
  return place ? beside(field, farm.side * (halfWide - 1.5), 0) : beside(field, 0, halfDeep - 1.5);
}

function barnRoute(hand) {
  return [pickingSpot(hand), ...CARRYING_WAYS[hand.field.place].map((spot) => onFarm(hand.farm, ...spot)), atBarn(hand.farm, 5.6), atBarn(hand.farm, 1)];
}

/** From the field to the front door. */
function routeOf(hand) {
  return [pickingSpot(hand), ...CARRYING_WAYS[hand.field.place].map((spot) => onFarm(hand.farm, ...spot)), onFarm(hand.farm, 4, 5.4), doorOf(hand.farm)];
}
