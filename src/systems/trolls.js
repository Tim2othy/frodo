/**
 * Trolls. By day each lies curled up at its den and is easily taken for a boulder. At night
 * they wander. They see badly and hear well, they are slower than somebody who runs, and they
 * never go far from home. One can't be beaten alone. All of them would do a lot for cheese.
 */

import { TAU, clamp, damp, dampAngle, distance, smoothstep } from '../core/math.js';
import { hash2 } from '../core/rng.js';
import { headingTo, strideTo } from '../actors/strides.js';
import { poseTroll } from '../actors/troll.js';
import { going } from '../world/going.js';
import { creep, deepWater, ground, onBridge } from '../world/land.js';
import { DENS } from '../world/places.js';
import { Skirmish } from './skirmish.js';

/** Metres per second. You walk at 4.6 and run at 7.6, both less when you are weary. */
const TROLL_PACE = { wander: 1.7, home: 2.6, hunt: 5.7, fight: 3.6 };
/** Trolls further off than this lie in their dens, and nobody is the wiser. */
const TROLL_FAR = 240;
/** How far from its den a troll wanders, and how far it follows anybody. */
const ROAM = 90;
const LEASH = 130;
/** What wakes one: this close, and after so many seconds. Treading softly never does. */
const WAKERS = { loud: { reach: 16, seconds: 0.5 }, walk: { reach: 5, seconds: 1.4 } };
const TROLL_EARSHOT = 42;
const SNORE_SECONDS = 4.4;
/** You see what it is from here. */
const KNOWN_AT = 20;
/** Metres at which one sees you, how much is left of that, and at which it hears you. */
const TROLL_SIGHT = { far: 28, still: 0.5, sneak: 0.65, thicket: 0.35 };
const TROLL_HEARING = { run: 38, trot: 32, gallop: 45 };
/** Seconds until it is up, and until it forgets you once it has lost you. */
const RISE_SECONDS = 1.7;
const FORGET_SECONDS = 5;
/**
 * A blow starts this close and lands after `raise` seconds, on whoever is still in reach and in front
 * of it. Until it is `aimed` the troll keeps coming, so walking is not enough to get away: run.
 */
const BLOW = { start: 2.4, reach: 3.4, wide: 0.7, raise: 0.95, aimed: 0.66, rest: 1.5, pleased: 2.8 };
/** Seconds of peace after it has given up, and how long a cheese lasts. */
const LET_BE = 12;
const MEAL_SECONDS = 14;
const FULL_HOURS = 24;
/** You can hand it something from this far. */
const TOSS = 8;
const PONY_FRIGHT = 12;
/** In a fight. Four of you win it if you help. Its fists shake your arm more than a stick does. */
const TROLL_MIGHT = { force: 4, health: 95, reach: 3, every: 1.6, wind: BLOW.raise, wary: 0, weight: 3, effort: 2, fickle: true, sturdy: true };
const FIGHT_LOST = 45;
const TROLL_GIRTH = 0.75;
const TROLL_STRIDE = 0.8;

const allowed = (x, z) => !deepWater(x, z) && !onBridge(x, z) && creep(x, z) < 0.1;
const nothing = () => [];

export class Trolls {
  /** The troll and the people in a fight, if there is one. */
  skirmish = null;

  /**
   * @param {(x:number, z:number) => Iterable<{x,z,solid}>} solidsNear
   * @param {{full:number, beaten:boolean}[]} kept what `pack` gave, one for each den
   */
  constructor(solidsNear, kept = []) {
    this.solidsNear = solidsNear;
    /** `full` is the hour until which a fed one leaves you alone. A beaten one does so for good. */
    this.trolls = DENS.map((den, i) => ({
      den, full: 0, beaten: false, ...kept[i], seen: false, size: 0.95 + hash2(i, 3, 71) * 0.1, ...this.#abed(den),
    }));
  }

  #abed({ x, z, yaw }) {
    return {
      x, z, y: ground(x, z), yaw, mood: 'asleep', timer: 0, stir: 0, rest: 0, breath: Math.random() * SNORE_SECONDS, stride: 0, swing: 0,
      curl: 1, sit: 0, raise: 0, bent: 0, munch: 0, blow: null, aim: null, lost: 0, angry: false, goal: null, chat: 0, trod: 0,
    };
  }

  /** What is worth saving. Where they wander is not. */
  pack() {
    return this.trolls.map(({ full, beaten }) => ({ full, beaten }));
  }

  /** True while one is after you. */
  get hunting() {
    return this.trolls.some((troll) => troll.mood === 'hunting' || troll.mood === 'fighting' || (troll.mood === 'waking' && troll.angry));
  }

  /** True if one that is up, and not in a good mood, is this close. */
  about(hero, reach) {
    return this.trolls.some((troll) => troll.mood !== 'asleep' && !this.#peaceful(troll) && distance(troll, hero) < reach);
  }

  /** True where ponies won't go. */
  scares(hero) {
    return this.about(hero, PONY_FRIGHT);
  }

  /**
   * @param {{night:boolean, hidden:boolean, pace:string, now:number, thicket:boolean, vigour:number}} sense
   *   `now` counts hours since the first day. `vigour` is how much of your speed you have left.
   * @returns {{cries:{kind:string,x,z,near:number}[], remark:string|null, hit:object|null, clash:boolean, wounded:boolean, won:boolean}}
   *   `hit` is the troll whose blow landed on you.
   */
  update(dt, hero, sense) {
    const news = { cries: [], remark: null, hit: null, clash: false, wounded: false, won: false };
    this.now = sense.now;
    for (const troll of this.trolls) {
      const gap = distance(troll, hero);
      if (gap > TROLL_FAR) {
        if (troll.mood !== 'asleep') Object.assign(troll, this.#abed(troll.den));
        continue;
      }
      troll.timer += dt;
      troll.rest = Math.max(0, troll.rest - dt);
      this.#act(troll, gap, dt, hero, sense, news);
      this.#pose(troll, dt, gap, news);
    }
    return news;
  }

  /** A sword swings: that is a noise no troll sleeps through. */
  rouse(hero) {
    for (const troll of this.trolls) if (troll.mood === 'asleep' && !this.#peaceful(troll) && distance(troll, hero) < WAKERS.loud.reach) troll.stir = 2;
  }

  /** One that would take a cheese from you now. */
  beggar(hero) {
    return this.trolls.find((troll) => troll.mood !== 'asleep' && !this.#peaceful(troll) && distance(troll, hero) < TOSS) ?? null;
  }

  feed(troll) {
    if (troll.mood === 'fighting') this.skirmish = null;
    Object.assign(troll, { mood: 'eating', timer: 0, blow: null, angry: false, full: this.now + FULL_HOURS });
  }

  /** The one that is after you and close enough to hit back at. */
  foe(hero) {
    return this.trolls.find((troll) => troll.mood === 'hunting' && distance(troll, hero) < 7) ?? null;
  }

  /** @param {{x,z}[]} people you first, then your friends @param {Guard} guard yours */
  fight(troll, people, guard) {
    Object.assign(troll, { mood: 'fighting', timer: 0, blow: null });
    this.skirmish = new Skirmish(people, [troll], guard, TROLL_MIGHT);
  }

  /** Ends any chase or fight, and sends all of them to bed. */
  scatter() {
    this.skirmish = null;
    for (const troll of this.trolls) Object.assign(troll, this.#abed(troll.den));
  }

  /** You can't walk through one. */
  *solids() {
    for (const { x, z, mood, size } of this.trolls) yield { x, z, solid: (mood === 'asleep' ? 1.45 : 0.8) * size };
  }

  draw(batches, hero) {
    for (const troll of this.trolls) {
      if (distance(troll, hero) > 260) continue;
      poseTroll(batches, { ...troll, breath: Math.sin((troll.breath / SNORE_SECONDS) * TAU) });
    }
  }

  // ---- what one is up to

  #peaceful(troll) {
    return troll.beaten || troll.full > this.now;
  }

  #senses({ angry }, gap, { hidden, thicket, pace }) {
    const sight = hidden ? 0 : TROLL_SIGHT.far * (TROLL_SIGHT[pace] ?? 1) * (thicket ? TROLL_SIGHT.thicket : 1) * (angry ? 1.25 : 1);
    return gap < Math.max(sight, TROLL_HEARING[pace] ?? 0);
  }

  #act(troll, gap, dt, hero, sense, news) {
    if (troll.mood === 'asleep') this.#sleep(troll, gap, dt, hero, sense, news);
    else if (troll.mood === 'waking') this.#wake(troll, gap, dt, hero, sense, news);
    else if (troll.mood === 'hunting') this.#hunt(troll, gap, dt, hero, sense, news);
    else if (troll.mood === 'fighting') this.#fight(troll, gap, dt, hero, news);
    else if (troll.mood === 'eating') this.#eat(troll, gap, dt, hero, news);
    else if (this.#notices(troll, gap, hero, sense)) this.#chase(troll, hero, news, 'trollChase');
    else if (troll.mood === 'roaming') this.#roam(troll, gap, dt, hero, sense, news);
    else this.#goHome(troll, dt, sense);
  }

  #notices(troll, gap, hero, sense) {
    return !troll.rest && !this.#peaceful(troll) && distance(hero, troll.den) < LEASH && this.#senses(troll, gap, sense);
  }

  #sleep(troll, gap, dt, hero, { night, pace, thicket }, news) {
    troll.yaw = dampAngle(troll.yaw, troll.den.yaw, 2, dt);
    if (gap < KNOWN_AT && !troll.seen && !thicket) {
      troll.seen = true;
      news.remark = 'trollAsleep';
    }
    if (troll.beaten) return;
    if (!this.#peaceful(troll)) {
      const loud = pace === 'run' || pace === 'trot' || pace === 'gallop';
      const noise = loud ? WAKERS.loud : pace === 'walk' ? WAKERS.walk : null;
      const before = troll.stir;
      troll.stir = Math.max(0, troll.stir + (noise && gap < noise.reach ? dt / noise.seconds : -dt * 0.25));
      // Your knee in its ribs
      if (pace !== 'still' && gap < 1.45 * troll.size + 0.55) troll.stir = 1;
      if (before < 0.4 && troll.stir >= 0.4) this.#cry(news, 'grunt', troll, gap);
      if (troll.stir >= 1) {
        Object.assign(troll, { mood: 'waking', timer: 0, angry: true, stir: 0 });
        this.#cry(news, 'roar', troll, gap);
        news.remark = 'trollWoke';
        return;
      }
    }
    if (night) Object.assign(troll, { mood: 'waking', timer: 0, angry: false });
  }

  #wake(troll, gap, dt, hero, sense, news) {
    if (troll.angry) troll.yaw = dampAngle(troll.yaw, headingTo(troll, hero), 3, dt);
    if (troll.timer < RISE_SECONDS) return;
    if (troll.angry && this.#senses(troll, gap, sense)) this.#chase(troll, hero, news);
    else this.#leave(troll, sense.night ? 0 : 3);
  }

  #chase(troll, hero, news, remark = null) {
    Object.assign(troll, { mood: 'hunting', timer: 0, angry: true, lost: 0, blow: null, aim: { x: hero.x, z: hero.z } });
    if (!remark) return;
    news.remark = remark;
    this.#cry(news, 'roar', troll, distance(troll, hero));
  }

  /** Back to the den, or to wandering. */
  #leave(troll, rest = LET_BE) {
    Object.assign(troll, { mood: 'leaving', timer: 0, angry: false, blow: null, rest, goal: null });
  }

  #hunt(troll, gap, dt, hero, sense, news) {
    const sensed = this.#senses(troll, gap, sense);
    if (sensed) Object.assign(troll, { lost: 0, aim: { x: hero.x, z: hero.z } });
    else troll.lost += dt;
    if (troll.blow) {
      this.#strike(troll, gap, dt, hero, sense, news);
      return;
    }
    if (troll.lost > FORGET_SECONDS || distance(troll, troll.den) > LEASH || distance(hero, troll.den) > LEASH + 25) {
      news.remark = 'trollGone';
      this.#leave(troll);
      return;
    }
    if (sensed && gap < BLOW.start && Math.abs(hero.y - troll.y) < 2.5) {
      Object.assign(troll, { blow: 'raise', timer: 0 });
      this.#cry(news, 'grunt', troll, gap);
      return;
    }
    this.#go(troll, troll.aim, TROLL_PACE.hunt * clamp(sense.vigour, 0.4, 1), dt);
  }

  /** Both fists go up, hang there, and come down where you were a moment ago. */
  #strike(troll, gap, dt, hero, { vigour }, news) {
    const toHero = headingTo(troll, hero);
    const coming = troll.blow === 'raise' && troll.timer < BLOW.aimed && gap > 1.7;
    this.#go(troll, hero, coming ? TROLL_PACE.hunt * clamp(vigour, 0.4, 1) : 0, dt);
    if (troll.blow === 'rest') {
      if (troll.timer > troll.pause) Object.assign(troll, { blow: null, timer: 0 });
      return;
    }
    if (troll.timer < BLOW.aimed) troll.yaw = dampAngle(troll.yaw, toHero, 6, dt);
    if (troll.timer < BLOW.raise) return;
    const off = Math.abs(Math.atan2(Math.sin(toHero - troll.yaw), Math.cos(toHero - troll.yaw)));
    const hit = gap < BLOW.reach && off < BLOW.wide;
    Object.assign(troll, { blow: 'rest', timer: 0, raise: 0, bent: 1, pause: hit ? BLOW.pleased : BLOW.rest });
    this.#cry(news, 'stomp', troll, gap, 1.6);
    if (hit) news.hit = troll;
  }

  #fight(troll, gap, dt, hero, news) {
    const { skirmish } = this;
    const [me] = skirmish.gang;
    const foe = skirmish.foeOf(me)?.body ?? hero;
    Object.assign(news, skirmish.update(dt));
    if (me.since === 0) {
      Object.assign(troll, { raise: 0, bent: 1 });
      this.#cry(news, 'stomp', troll, gap, 1.6);
    }
    const close = distance(troll, foe) < TROLL_MIGHT.reach - 0.5;
    this.#go(troll, foe, close ? 0 : TROLL_PACE.fight, dt);
    if (close) troll.yaw = dampAngle(troll.yaw, headingTo(troll, foe), 6, dt);
    if (skirmish.won) {
      this.skirmish = null;
      troll.beaten = true;
      news.won = true;
      this.#cry(news, 'grunt', troll, gap);
      this.#leave(troll);
    } else if (gap > FIGHT_LOST) {
      this.skirmish = null;
      news.remark = 'trollGone';
      this.#leave(troll);
    }
  }

  #eat(troll, gap, dt, hero, news) {
    this.#go(troll, troll, 0, dt);
    troll.yaw = dampAngle(troll.yaw, headingTo(troll, hero), 1.5, dt);
    troll.chat -= dt;
    if (troll.chat < 0) {
      troll.chat = 3.5;
      this.#cry(news, 'purr', troll, gap);
    }
    if (troll.timer > MEAL_SECONDS) this.#leave(troll);
  }

  #roam(troll, gap, dt, hero, { night }, news) {
    if (!night) {
      this.#leave(troll, 0);
      return;
    }
    if (this.#peaceful(troll) && gap < 12 && !troll.greeted) this.#cry(news, 'purr', troll, gap);
    troll.greeted = gap < (troll.greeted ? 25 : 12);
    if (!troll.goal || distance(troll, troll.goal) < 1 || troll.timer > 30) {
      const [a, far] = [Math.random() * TAU, Math.sqrt(Math.random()) * ROAM];
      const goal = { x: troll.den.x + Math.sin(a) * far, z: troll.den.z + Math.cos(a) * far };
      // Now and then it stands, and looks at nothing.
      Object.assign(troll, { goal: allowed(goal.x, goal.z) ? goal : troll.den, timer: 0, chat: Math.random() * 7 });
    }
    this.#go(troll, troll.goal, troll.timer < troll.chat ? 0 : TROLL_PACE.wander, dt);
  }

  #goHome(troll, dt, { night }) {
    const home = distance(troll, troll.den);
    // A beaten one goes to bed, whatever the hour.
    if (night && !troll.beaten && !troll.rest && home < ROAM) Object.assign(troll, { mood: 'roaming', timer: 0, goal: null });
    else if (home < 0.6) Object.assign(troll, { mood: 'asleep', timer: 0, stir: 0 });
    else this.#go(troll, troll.den, TROLL_PACE.home, dt);
  }

  // ---- how it moves and sounds

  #go(troll, goal, speed, dt) {
    const solidsNear = speed ? this.solidsNear : nothing;
    const before = { x: troll.x, z: troll.z };
    strideTo(troll, goal, speed * going(troll.x, troll.z, 'foot'), dt, { allows: allowed, solidsNear, girth: TROLL_GIRTH, stride: TROLL_STRIDE });
    troll.trod += distance(before, troll);
  }

  #pose(troll, dt, gap, news) {
    const { mood, timer } = troll;
    troll.breath += dt;
    if (mood === 'asleep' && troll.breath > SNORE_SECONDS) this.#cry(news, 'snore', troll, gap);
    troll.breath %= SNORE_SECONDS;
    if (troll.trod > TROLL_STRIDE * Math.PI) {
      troll.trod = 0;
      this.#cry(news, 'stomp', troll, gap, mood === 'hunting' ? 0.9 : 0.5);
    }
    troll.curl = damp(troll.curl, mood === 'asleep' ? 1 : 0, mood === 'asleep' ? 1.6 : 2.6, dt);
    troll.sit = damp(troll.sit, mood === 'eating' ? 1 : 0, 3, dt);
    troll.munch = damp(troll.munch, mood === 'eating' && timer > 1 ? 0.75 + 0.25 * Math.sin(timer * 5) : 0, 8, dt);
    troll.bent = damp(troll.bent, 0, 2.2, dt);
    if (mood === 'asleep') troll.swing = 0;
    const next = mood === 'fighting' ? (this.skirmish?.gang[0].winding ? this.skirmish.gang[0].next : 9) : troll.blow === 'raise' ? BLOW.raise - timer : 9;
    troll.raise = next < BLOW.raise ? smoothstep(0, 0.5, 1 - next / BLOW.raise) : damp(troll.raise, 0, 20, dt);
  }

  #cry(news, kind, { x, z }, gap, loud = 1) {
    const near = clamp((1 - gap / TROLL_EARSHOT) * loud, 0, 1);
    if (near > 0) news.cries.push({ kind, x, z, near });
  }
}
