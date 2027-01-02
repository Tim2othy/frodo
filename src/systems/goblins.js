/**
 * The six goblins of Gnawbone Hollow, beside a bridge over the Mickle. They sleep by day, all in
 * a heap, and not deeply. Awake they are quick, nosy and weak: they want what is in your bag far
 * more than they want you, until you carry a sword: then they come with sticks. Fire puts them off,
 * and three things to eat make friends.
 */

import { TAU, clamp, dampAngle, distance } from '../core/math.js';
import { poseSleeper } from '../actors/goblin.js';
import { STRIDE, poseFigure } from '../actors/figures.js';
import { headingTo, strideTo } from '../actors/strides.js';
import { going } from '../world/going.js';
import { deepWater, ground } from '../world/land.js';
import { beside, placeById } from '../world/places.js';
import { Skirmish } from './skirmish.js';

const GOBLIN_COUNT = 6;
/** Metres per second. You run at 7.6, and only the quickest two catch you. */
const SCAMPER = [8.8, 8.3, 7.4, 7.1, 6.8, 6.5];
const GOBLIN_PACE = { stroll: 1.3, curious: 6, home: 4.4, flee: 8, hop: 5 };
/** Further off than this nothing happens in the hollow. */
const GOBLIN_FAR = 170;
/** What wakes them: running, riding or a sword this close to the fire, or steps this close to one of them. */
const RACKET = { reach: 20, seconds: 0.4 };
const FOOTFALL = { walk: { reach: 7, chance: 0.35 }, sneak: { reach: 2.5, chance: 0.04 } };
const ROUSE_SECONDS = 1.1;
const GOBLIN_SIGHT = { far: 26, still: 0.7, sneak: 0.55, thicket: 0.35 };
/** They don't go further from their fire than this. */
const TETHER = 80;
const CHASE_SECONDS = 45;
/** Seconds of looking about once you are hidden, and of peace after a chase. */
const PUZZLED_SECONDS = 4;
const PEACE_SECONDS = 15;
/** They keep this far from a camp's fire. Their own is another matter. */
const FIRE_FEAR = 8;
const GRAB = 1.05;
/** Seconds until the same one tries again, and until any of them does. */
const GRAB_EVERY = { one: 2.6, any: 0.9 };
/** With nothing to take, one pinch in so many really hurts. After so many in all they lose interest. */
const NASTY = 1 / 10;
const BORED = 9;
/** A sword swung this close makes them jump. */
const STARTLE = 3.6;
const GOBLIN_MIGHT = { force: 1.7, health: 4, every: 1.5, wind: 0.5, wary: 0.15 };
/** What they ask for the bridge. */
export const GOBLIN_PRICE = 3;

const wadeable = (x, z) => !deepWater(x, z);

export class Goblins {
  /** asleep, waking, idle, curious, talking, chasing, fighting, fled, leaving */
  mood = 'asleep';
  timer = 0;
  skirmish = null;

  /**
   * @param {(x:number, z:number) => Iterable<{x,z,solid}>} solidsNear
   * @param {{peace:string|null, hoard:object}} kept what `pack` gave. `peace` is how you came to terms:
   *   'traded' or 'beaten'. `hoard` is what they have of yours.
   */
  constructor(solidsNear, { peace = null, hoard = {} } = {}, campId = 'goblins') {
    Object.assign(this, { solidsNear, peace, campId, hoard: { ...hoard } });
    this.camp = placeById(campId);
    this.gang = Array.from({ length: GOBLIN_COUNT }, (_, i) => {
      const seat = { ...beside(this.camp, Math.sin((i / GOBLIN_COUNT) * TAU + 0.5) * 2.1, Math.cos((i / GOBLIN_COUNT) * TAU + 0.5) * 2.1) };
      return { seat, look: i % 2 ? 'goblinB' : 'goblinA', size: 0.92 + (i % 3) * 0.08, stride: i, swing: 0 };
    });
    this.#settle();
  }

  /** Everyone back in the heap. */
  #settle() {
    Object.assign(this, { mood: 'asleep', timer: 0, skirmish: null, rest: 0, racket: 0, lost: 0, pinches: 0, hands: 0, refused: false, seen: false, chatter: 2, breath: 0 });
    for (const goblin of this.gang) {
      const { x, z } = goblin.seat;
      Object.assign(goblin, { x, z, y: ground(x, z), yaw: headingTo(goblin.seat, this.camp) + 1.2, loaded: false, shy: 0, wait: 0, goal: null, pause: 0, swing: 0 });
    }
  }

  pack() {
    return { peace: this.peace, hoard: this.hoard };
  }

  /** True while they are after you. */
  get hunting() {
    return ['curious', 'chasing', 'fighting'].includes(this.mood) || (this.mood === 'waking' && this.roused);
  }

  /** How many of your things are in their heap. */
  get loot() {
    return Object.values(this.hoard).reduce((sum, n) => sum + n, 0);
  }

  /** True if nobody minds you at the heap. */
  get lenient() {
    return Boolean(this.peace) || this.mood === 'asleep';
  }

  /** One that you could talk to. */
  host(hero) {
    return this.peace && ['idle', 'leaving'].includes(this.mood) ? this.#nearest(hero) : null;
  }

  /** @param {(item:string, many:number) => number} pocket returns how many fitted @returns {number} how many you got back */
  takeBack(pocket) {
    let got = 0;
    for (const [item, many] of Object.entries(this.hoard)) {
      const fitted = pocket(item, many);
      this.hoard[item] -= fitted;
      got += fitted;
    }
    return got;
  }

  /**
   * @param {{night:boolean, hidden:boolean, pace:string, riding:boolean, thicket:boolean, vigour:number, things:string[], bites:number, fires:{x,z}[]}} sense
   *   `things` is all you carry, one by one, `bites` how much of it is food, and `fires` are those of your own camp
   * @returns {{cries:{kind:string,x,z,near:number}[], remark:string|null, hail:boolean, stole:string|null, pinch:object|null, hit:object|null,
   *   wounded:boolean, won:boolean}} `hail` is true when one of them wants a word with you
   */
  update(dt, hero, sense) {
    const news = { cries: [], remark: null, hail: false, stole: null, pinch: null, hit: null, wounded: false, won: false };
    const gap = distance(hero, this.camp);
    if (gap > GOBLIN_FAR) {
      if (this.mood !== 'asleep' || this.seen) this.#settle();
      return news;
    }
    this.timer += dt;
    this.breath += dt;
    this.rest = Math.max(0, this.rest - dt);
    this.hands = Math.max(0, this.hands - dt);
    this.fires = sense.fires;
    for (const goblin of this.gang) for (const key of ['shy', 'wait']) goblin[key] = Math.max(0, goblin[key] - dt);
    const acts = {
      asleep: this.#sleep, waking: this.#wake, idle: this.#idle, curious: this.#comeClose, chasing: this.#swarm, fighting: this.#fight, fled: this.#flee, leaving: this.#walkHome,
    };
    acts[this.mood]?.call(this, dt, hero, sense, news, gap);
    this.#babble(dt, hero, news);
    return news;
  }

  /** Noise that no goblin sleeps through. */
  rouse(hero) {
    if (this.mood === 'asleep' && !this.peace && distance(hero, this.camp) < RACKET.reach) this.#rise(true);
  }

  /** A sword goes by. Those close to you jump back. */
  startle(hero) {
    if (this.mood !== 'chasing' && this.mood !== 'curious') return;
    for (const goblin of this.gang) if (distance(goblin, hero) < STARTLE) Object.assign(goblin, { shy: 1.3, wait: GRAB_EVERY.one });
  }

  chase() {
    Object.assign(this, { mood: 'chasing', timer: 0, lost: 0, pinches: 0, refused: true });
  }

  /** @param {{x,z}[]} people you first, then your friends @param {Guard} guard yours */
  fight(people, guard) {
    Object.assign(this, { mood: 'fighting', timer: 0, skirmish: new Skirmish(people, this.gang, guard, GOBLIN_MIGHT) });
  }

  /** From now on you may pass. */
  befriend(how) {
    this.peace = how;
    this.#goHome();
  }

  /** You have vanished in front of their noses. */
  spook() {
    Object.assign(this, { mood: 'fled', timer: 0 });
  }

  /** Ends any chase or fight. */
  scatter() {
    this.#settle();
  }

  draw(batches, hero) {
    if (distance(hero, this.camp) > 240) return;
    this.gang.forEach((goblin, i) => {
      const { look, x, y, z, size } = goblin;
      if (this.mood === 'asleep') poseSleeper(batches, look, { ...goblin, breath: Math.sin(this.breath * 2.1 + i * 1.3) });
      else poseFigure(batches, look, {
        ...goblin, wave: this.mood === 'talking' && i === this.lead ? this.timer + 1 : 0,
        weapon: this.skirmish && 'stick', drawn: true, ...this.skirmish?.gang[i].pose,
      });
      if (goblin.loaded) batches.bundle.add([size, 0, 0, x, 0, size, 0, y + 1.02 * size, 0, 0, size, z]);
    });
  }

  // ---- one method for each mood

  #sleep(dt, hero, { night, pace, thicket }, news, gap) {
    if (gap < 30 && !this.seen && !thicket) {
      this.seen = true;
      news.remark = this.peace ? null : 'goblinsAsleep';
    }
    if (night) {
      this.#rise(false);
      return;
    }
    if (this.peace) return;
    const loud = ['run', 'trot', 'gallop'].includes(pace) && gap < RACKET.reach;
    this.racket = Math.max(0, this.racket + (loud ? dt : -dt * 0.3));
    const step = FOOTFALL[pace];
    const heard = step && distance(this.#nearest(hero), hero) < step.reach && Math.random() < step.chance * dt;
    if (this.racket < RACKET.seconds && !heard) return;
    this.#rise(true);
    news.remark = 'goblinsWoke';
  }

  #wake(dt, hero, sense, news) {
    if (this.timer < ROUSE_SECONDS) return;
    if (this.roused) this.#notice(sense, news, null);
    else Object.assign(this, { mood: 'idle', timer: 0 });
  }

  #idle(dt, hero, sense, news) {
    if (!sense.night) {
      this.#goHome();
      return;
    }
    for (const goblin of this.gang) {
      goblin.pause -= dt;
      if (goblin.pause < 0) {
        const a = Math.random() * TAU;
        const far = 2 + Math.random() * 7;
        Object.assign(goblin, { goal: { x: this.camp.x + Math.sin(a) * far, z: this.camp.z + Math.cos(a) * far }, pause: 4 + Math.random() * 9 });
      }
      this.#go(goblin, goblin.goal ?? goblin, GOBLIN_PACE.stroll, dt);
      if (distance(goblin, goblin.goal ?? goblin) < 0.5) goblin.yaw = dampAngle(goblin.yaw, headingTo(goblin, this.camp), 2, dt);
    }
    if (this.#notices(hero, sense)) this.#notice(sense, news, 'goblinsChase');
  }

  /** They come up to you, and one of them has a question. */
  #comeClose(dt, hero, { hidden, pace, riding }, news, gap) {
    if (riding || pace === 'run') {
      this.chase();
      news.remark = 'goblinsChase';
      return;
    }
    if (hidden || gap > TETHER) {
      this.#goHome();
      return;
    }
    this.lead = this.gang.indexOf(this.#nearest(hero));
    this.gang.forEach((goblin, i) => {
      const a = headingTo(hero, goblin) + (i - this.lead) * 0.05;
      const ring = i === this.lead ? 2 : 3.2 + (i % 3) * 0.6;
      const spot = { x: hero.x + Math.sin(a) * ring, z: hero.z + Math.cos(a) * ring };
      this.#go(goblin, spot, distance(goblin, hero) > ring ? GOBLIN_PACE.curious : 0, dt, hero);
    });
    if (distance(this.gang[this.lead], hero) > 2.6) return;
    Object.assign(this, { mood: 'talking', timer: 0 });
    news.hail = true;
  }

  #swarm(dt, hero, sense, news, gap) {
    this.lost = sense.hidden ? this.lost + dt : 0;
    const done = this.pinches >= BORED || this.gang.every((goblin) => goblin.loaded);
    if (gap > TETHER || this.timer > CHASE_SECONDS || this.lost > PUZZLED_SECONDS || done) {
      this.#goHome();
      news.remark = 'goblinsGone';
      return;
    }
    this.gang.forEach((goblin, i) => {
      if (goblin.loaded) {
        this.#go(goblin, goblin.seat, GOBLIN_PACE.home, dt);
        return;
      }
      if (goblin.shy || sense.hidden) {
        this.#go(goblin, this.#awayFrom(goblin, hero), goblin.shy > 0.7 ? GOBLIN_PACE.hop : 0, dt, hero);
        return;
      }
      // Each comes from its own side.
      const a = (i / GOBLIN_COUNT) * TAU;
      const near = distance(goblin, hero);
      const spread = goblin.wait ? 2.4 : Math.min(near * 0.2, 1.5);
      const goal = { x: hero.x + Math.sin(a) * spread, z: hero.z + Math.cos(a) * spread };
      this.#go(goblin, goal, SCAMPER[i] * clamp(sense.vigour, 0.4, 1), dt, hero);
      if (near < GRAB && !goblin.wait && !this.hands && hero.y - goblin.y < 0.9) this.#grab(goblin, sense, news);
    });
  }

  #fight(dt, hero, sense, news, gap) {
    const { skirmish } = this;
    Object.assign(news, skirmish.update(dt));
    for (const one of skirmish.gang) {
      const foe = skirmish.foeOf(one)?.body ?? hero;
      if (one.health <= 0) this.#go(one.body, this.#awayFrom(one.body, hero), GOBLIN_PACE.flee, dt);
      else {
        const spot = skirmish.footing(one, 1.1);
        this.#go(one.body, spot, distance(one.body, spot) > 0.3 ? SCAMPER[skirmish.gang.indexOf(one)] * 0.85 : 0, dt, foe);
      }
    }
    if (skirmish.won) {
      this.skirmish = null;
      this.peace = 'beaten';
      news.won = true;
      Object.assign(this, { mood: 'fled', timer: 0 });
    } else if (gap > TETHER) this.#goHome();
  }

  #flee(dt, hero, sense, news, gap) {
    for (const goblin of this.gang) {
      const near = distance(goblin, hero) < 22 && distance(goblin, this.camp) < TETHER;
      this.#go(goblin, this.#awayFrom(goblin, hero), near ? GOBLIN_PACE.flee : 0, dt, hero);
    }
    if (this.timer > 9 || gap > 50) this.#goHome();
  }

  #walkHome(dt, hero, sense, news) {
    for (const goblin of this.gang) {
      this.#go(goblin, goblin.seat, GOBLIN_PACE.home, dt);
      if (distance(goblin, goblin.seat) < 0.6) goblin.loaded = false;
    }
    if (this.#notices(hero, sense)) this.#notice(sense, news, 'goblinsChase');
    else if (this.timer > 4 && this.gang.every((goblin) => distance(goblin, goblin.seat) < 0.8)) {
      if (sense.night) Object.assign(this, { mood: 'idle', timer: 0 });
      else if (this.timer > 10) this.#settle();
    }
  }

  // ---- what they do with you

  #nearest(hero) {
    return this.gang.reduce((a, b) => (distance(a, hero) < distance(b, hero) ? a : b));
  }

  #rise(roused) {
    Object.assign(this, { mood: 'waking', timer: 0, roused, racket: 0 });
    for (const goblin of this.gang) goblin.pause = Math.random() * 3;
  }

  #notices(hero, { hidden, pace, thicket }) {
    if (hidden || this.peace || this.rest || distance(hero, this.camp) > TETHER) return false;
    const sight = GOBLIN_SIGHT.far * (GOBLIN_SIGHT[pace] ?? 1) * (thicket ? GOBLIN_SIGHT.thicket : 1);
    return distance(this.#nearest(hero), hero) < sight;
  }

  /** Somebody with food, who isn't in a hurry, is spoken to first. But only once. */
  #notice({ bites, pace, riding, hidden }, news, remark) {
    if (hidden) {
      this.#goHome();
      return;
    }
    news.remark = remark;
    if (bites >= GOBLIN_PRICE && !this.refused && !riding && pace !== 'run') Object.assign(this, { mood: 'curious', timer: 0 });
    else this.chase();
  }

  #goHome() {
    Object.assign(this, { mood: 'leaving', timer: 0, skirmish: null, rest: PEACE_SECONDS });
  }

  #grab(goblin, { things }, news) {
    this.hands = GRAB_EVERY.any;
    goblin.wait = GRAB_EVERY.one;
    if (things.length) {
      news.stole = things[Math.floor(Math.random() * things.length)];
      this.hoard[news.stole] = (this.hoard[news.stole] ?? 0) + 1;
      goblin.loaded = true;
      return;
    }
    this.pinches++;
    goblin.shy = 1;
    news[Math.random() < NASTY ? 'hit' : 'pinch'] = goblin;
  }

  // ---- how they move and sound

  #awayFrom(goblin, { x, z }) {
    return { x: goblin.x * 2 - x + 0.01, z: goblin.z * 2 - z };
  }

  /** @param {{x,z}} [watch] what it looks at while it stands */
  #go(goblin, goal, speed, dt, watch = null) {
    const before = { x: goblin.x, z: goblin.z };
    const allows = (x, z) => wadeable(x, z) && this.fires.every((fire) => Math.hypot(x - fire.x, z - fire.z) > FIRE_FEAR || distance(goblin, fire) < FIRE_FEAR);
    strideTo(goblin, goal, speed * going(goblin.x, goblin.z, 'foot'), dt, { allows, solidsNear: this.solidsNear, girth: 0.22, stride: STRIDE.folk });
    if (watch && distance(before, goblin) < 0.4 * dt) goblin.yaw = dampAngle(goblin.yaw, headingTo(goblin, watch), 8, dt);
  }

  #babble(dt, hero, news) {
    this.chatter -= dt;
    if (this.chatter > 0 || this.mood === 'asleep') return;
    this.chatter = this.hunting ? 0.7 + Math.random() * 1.4 : 4 + Math.random() * 6;
    const { x, z } = this.gang[Math.floor(Math.random() * GOBLIN_COUNT)];
    const near = 1 - distance({ x, z }, hero) / 55;
    if (near > 0) news.cries.push({ kind: 'chatter', x, z, near });
  }
}
