/** Puddlewick by day: children who run about, somebody who fetches water, and hens there and on the farms. */

import { TAU, damp, dampAngle, distance } from '../core/math.js';
import { hash2 } from '../core/rng.js';
import { CHILDREN, NEIGHBOURS } from '../content/village.js';
import { poseChore } from '../actors/chores.js';
import { poseFigure, poseHen } from '../actors/figures.js';
import { standFacing, stroll, walker } from '../actors/stroll.js';
import { onFarm } from '../world/farmyard.js';
import { LAND, TOWN, ground } from '../world/land.js';
import { TOWN_HUTS } from '../world/places.js';

/** Further off than this nobody is kept going. */
const LIFE_FAR = { people: 190, hens: 75 };
const PLAYTIME = [7, 19.3];
/** Hens go to bed a little later than children. */
const HEN_HOURS = [5.5, 20];
const PLAYGROUND = 36;
const CHILD_PACE = { chase: 4.3, run: 3.9 };
const CHILD_STOPS = 3;
/** Water goes from the well to this hut. */
const THIRSTY_HUT = TOWN_HUTS[2];
const WATER_PACE = 1.5;
const DRAWING = 6;
const POURING = 4;
const HEN = { pace: 0.8, flight: 3.4, shy: 1.9, home: 7 };

export class VillageLife {
  /** Everyone you can talk to here now. */
  people = [];
  hensNear = [];

  /** @param {(x:number, z:number) => Iterable<{x,z,solid}>} solidsNear */
  constructor(solidsNear) {
    this.solidsNear = solidsNear;
    this.children = CHILDREN.map((child, i) => ({ ...child, ...walker(Math.sin(i * 2) * 14, Math.cos(i * 2) * 14), label: nameOf(child.id), size: 0.74 + i * 0.05, rest: i, goal: null, stopped: 0 }));
    const fetcher = NEIGHBOURS.find(({ id }) => id === 'corin');
    this.fetcher = { ...fetcher, ...walker(1.5, -1.3), label: nameOf('corin'), size: 1.05, errand: 'draw', timer: DRAWING, beat: 0 };
    this.hens = [[9, 12], [-33, -24], ...LAND.farms.list.filter((_, n) => n % 4 !== 3).map((farm) => { const { x, z } = onFarm(farm, 4, 8); return [x, z]; })]
      .flatMap(([x, z], flock) => Array.from({ length: 3 + Math.floor(hash2(flock, 1, 46) * 3) }, (_, i) => ({
        ...walker(x + Math.sin(i * 2.3) * 2.5, z + Math.cos(i * 2.3) * 2.5, i * 1.7), home: { x, z }, goal: null, rest: i, peck: 0, coat: Math.floor(hash2(flock, i, 47) * 3), size: 0.9 + hash2(flock, i, 48) * 0.25,
      })));
  }

  /** @param {{hour:number, talkingTo:string|null}} now */
  update(dt, hero, { hour, talkingTo }) {
    this.hensNear = hour > HEN_HOURS[0] && hour < HEN_HOURS[1] ? this.hens.filter((hen) => distance(hen, hero) < LIFE_FAR.hens) : [];
    for (const hen of this.hensNear) this.#scratch(hen, hero, dt);
    const day = hour > PLAYTIME[0] && hour < PLAYTIME[1];
    this.people = [];
    if (!day || Math.hypot(hero.x - TOWN.x, hero.z - TOWN.z) > LIFE_FAR.people) return;
    for (const child of this.children) this.#play(child, hero, dt, talkingTo === child.id);
    this.#fetch(hero, dt, talkingTo === 'corin');
    this.people = [...this.children, this.fetcher];
  }

  draw(batches) {
    for (const one of this.people) {
      const pose = { ...one, y: ground(one.x, one.z) };
      if (one === this.fetcher) poseChore(batches, one.look, { ...pose, bow: one.errand === 'draw' && !one.held ? 0.35 + Math.sin(one.beat * 3) * 0.12 : 0 }, { tool: 'bucket' });
      else poseFigure(batches, one.look, pose);
    }
    for (const hen of this.hensNear) poseHen(batches, { ...hen, y: ground(hen.x, hen.z) });
  }

  /** One of them chases, the others run away, and now and then everybody is out of breath. */
  #play(child, hero, dt, talking) {
    const gap = distance(child, hero);
    child.stopped = talking ? 1.5 : Math.max(0, child.stopped - dt);
    if (gap > CHILD_STOPS * 3) child.greeted = false;
    if (gap < CHILD_STOPS && !child.greeted) Object.assign(child, { greeted: true, stopped: 5 });
    child.rest -= dt;
    if (child.stopped || child.rest > 0) {
      standFacing(child, child.stopped ? hero : child.goal ?? hero, dt);
      return;
    }
    const chases = child.id === 'otto';
    if (chases) child.goal = this.children.find(({ id }) => id !== 'otto' && id !== this.caught) ?? child.goal;
    else child.goal ??= somewhereIn(PLAYGROUND);
    child.busy = (child.busy ?? 0) + dt;
    const left = stroll(child, child.goal, chases ? CHILD_PACE.chase : CHILD_PACE.run, dt, this.solidsNear);
    if (left > (chases ? 0.9 : 0.5) && child.busy < 12) return;
    if (chases) this.caught = child.goal.id;
    Object.assign(child, { goal: null, busy: 0, rest: 0.5 + Math.random() * 2.5 });
  }

  /** From the well to a neighbour's door and back, all day long. */
  #fetch(hero, dt, talking) {
    const one = this.fetcher;
    one.held = talking || (distance(one, hero) < 2.6 && (one.waits = Math.max(0, (one.waits ?? 5) - dt)) > 0);
    if (distance(one, hero) > 8) one.waits = 5;
    if (one.held) {
      standFacing(one, hero, dt);
      return;
    }
    one.beat += dt;
    const [hx, hz, , size] = THIRSTY_HUT;
    const far = Math.hypot(hx, hz);
    const door = { x: hx - (hx / far) * 3.5 * size, z: hz - (hz / far) * 3.5 * size };
    const well = { x: (hx / far) * 1.75, z: (hz / far) * 1.75 };
    if (one.errand === 'draw' || one.errand === 'pour') {
      standFacing(one, one.errand === 'draw' ? TOWN : { x: hx, z: hz }, dt);
      one.timer -= dt;
      if (one.timer < 0) one.errand = one.errand === 'draw' ? 'carry' : 'return';
      return;
    }
    const full = one.errand === 'carry';
    if (stroll(one, full ? door : well, WATER_PACE, dt, this.solidsNear) > 0.35) return;
    Object.assign(one, full ? { errand: 'pour', timer: POURING } : { errand: 'draw', timer: DRAWING });
  }

  #scratch(hen, hero, dt) {
    const gap = distance(hen, hero);
    if (gap < HEN.shy) {
      const away = Math.atan2(hen.x - hero.x, hen.z - hero.z);
      Object.assign(hen, { goal: { x: hen.x + Math.sin(away) * 3, z: hen.z + Math.cos(away) * 3 }, rest: 0, hurry: 1 });
    }
    hen.hurry = Math.max(0, (hen.hurry ?? 0) - dt);
    hen.rest -= dt;
    if (hen.goal && hen.rest <= 0) {
      hen.peck = damp(hen.peck, 0, 10, dt);
      if (stroll(hen, hen.goal, hen.hurry ? HEN.flight : HEN.pace, dt, this.solidsNear) > 0.15 && (hen.going = (hen.going ?? 0) + dt) < 8) return;
      Object.assign(hen, { goal: null, going: 0, rest: 1.5 + Math.random() * 5, scratching: Math.random() < 0.75 });
      return;
    }
    hen.swing = damp(hen.swing, 0, 9, dt);
    hen.peck = damp(hen.peck, hen.scratching && Math.sin(hen.rest * 5) > 0 ? 1 : 0, 16, dt);
    if (hen.rest > 0) return;
    const a = Math.random() * TAU;
    const far = Math.random() * HEN.home;
    hen.goal = { x: hen.home.x + Math.sin(a) * far, z: hen.home.z + Math.cos(a) * far };
    hen.yaw = dampAngle(hen.yaw, a, 2, dt);
  }
}

const nameOf = (id) => id[0].toUpperCase() + id.slice(1);

function somewhereIn(far) {
  const a = Math.random() * TAU;
  const out = 5 + Math.random() * (far - 5);
  return { x: Math.sin(a) * out, z: Math.cos(a) * out };
}
