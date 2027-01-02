/**
 * A fight, blow by blow. A blow is drawn back, and lands a moment later on whoever is still in
 * reach and has no guard up. You strike and block yourself. Everyone else picks a foe nobody
 * else has yet, and only one at a time goes for the same person.
 *
 * You and your friends are small. Whoever of you is hit falls over and needs a second to get up.
 * So hit once, while they are still reeling run, and come back.
 */

import { topple } from '../actors/tumble.js';
import { clamp, damp, distance } from '../core/math.js';
import { Guard } from './guard.js';

/**
 * `force` is what one blow takes from the `health` of whoever it hits, and `every` the seconds from
 * one to the next. `wind` is how long it is drawn back, `wary` how often they raise their guard
 * afterwards, and `weight` how many blocks it takes out of an arm. Nothing shakes the `sturdy`.
 */
const USUAL = { reach: 1.9, wind: 0.6, wary: 0.35, weight: 1, effort: 1, fickle: false, sturdy: false };
const FRIEND = { ...USUAL, force: 1.7, health: 15, every: 1.7, wind: 0.45 };
const BANDIT = { force: 3.4, health: 11.5, every: 1.3, wary: 0.5 };
const YOU = { ...FRIEND, force: 2.4, health: 10 };
/** Seconds your own blow takes, and the share of any blow that is over when it lands. */
export const SWING_TIME = 0.5;
export const LANDS = 0.62;
/** Seconds from one blow of yours to the next. Too long to stand there and wait. */
export const STRIKE_AGAIN = 1.2;
/** Seconds a foe reels after your blow, and after a friend's. */
const SHAKEN = { you: 1.1, friend: 0.3 };
/** Nobody hits you again until this long after you were knocked over. */
const SPARED = 1.4;
const FOLLOW_THROUGH = 0.3;
/** You can be this much further away when it lands than when it began. */
const STRETCH = 0.35;
/** Seconds a guard stays up, and how long a stopped blow throws off whoever struck it. */
const GUARD_SECONDS = { least: 0.6, more: 0.8 };
const THROWN_OFF = 0.6;
/** You take a wound each time this much of your health is gone. */
const WOUND = YOU.health / 3;
/** Radians between two who stand around the same foe. */
const ELBOW_ROOM = 0.75;

const noNews = () => ({ parried: false, struck: false, blocked: null, hitBy: null });

class Fighter {
  foe = null;
  winding = false;
  /** Seconds since the last blow landed. */
  since = 9;
  /** Every other blow comes from the side. */
  slash = false;
  /** From 1 to 0 after being hit. */
  flinch = 0;
  guarding = 0;
  /** Seconds of reeling left. */
  shaken = 0;
  /** Seconds during which nobody goes for them. */
  spared = 0;

  constructor(body, kind, guard = new Guard()) {
    Object.assign(this, { body, kind, guard, health: kind.health, next: kind.wind + Math.random() * kind.every });
  }

  get up() {
    return this.health > 0;
  }

  /** How far through a blow, from 0 to 1. 0 between blows. */
  get blow() {
    if (this.winding) return clamp(1 - this.next / this.kind.wind, 0.01, 1) * LANDS;
    return this.since < FOLLOW_THROUGH ? LANDS + (1 - LANDS) * (this.since / FOLLOW_THROUGH) : 0;
  }

  /** What `poseFigure` needs to draw all this. */
  get pose() {
    return { blow: this.up ? this.blow : 0, slash: this.slash, guard: this.up ? this.guard.shown : 0, flinch: this.flinch };
  }
}

export class Skirmish {
  #news = noNews();

  /**
   * @param {{x,z}[]} people you first, then your friends @param {{x,z}[]} gang @param {Guard} guard yours
   * @param {object} might what is different about each in the gang, see `USUAL`. `effort` is how much
   *   more your own blows count. One that is `fickle` turns on somebody else after every blow.
   */
  constructor(people, gang, guard, might = BANDIT) {
    this.might = { ...USUAL, ...might };
    this.people = people.map((body, i) => new Fighter(body, { ...(i ? FRIEND : YOU), reach: this.might.reach }, i ? undefined : guard));
    this.gang = gang.map((body) => new Fighter(body, this.might));
    this.wounds = 0;
  }

  get won() {
    return this.gang.every((one) => !one.up);
  }

  /** What happened since you last asked. `blocked` is who struck your guard, `hitBy` who hit you. */
  takeNews() {
    const news = this.#news;
    this.#news = noNews();
    return news;
  }

  /** Who this one fights. Foes that nobody is busy with come first, then close ones. */
  foeOf(one) {
    if (one.up && one.foe?.up) return one.foe;
    const [mates, foes] = this.#sides(one);
    const cost = (foe) => distance(foe.body, one.body) + 6 * mates.filter((mate) => mate !== one && mate.up && mate.foe === foe).length;
    one.foe = foes.filter((foe) => foe.up).sort((a, b) => cost(a) - cost(b))[0] ?? null;
    return one.foe;
  }

  /** Where to stand, `length` away from the foe and not in front of anybody else. */
  footing(one, length) {
    const foe = this.foeOf(one);
    if (!foe || one.shaken) return one.body;
    const around = (who) => Math.atan2(who.body.x - foe.body.x, who.body.z - foe.body.z);
    let a = around(one);
    for (const mate of this.#sides(one)[0]) {
      if (mate === one || !mate.up || mate.foe !== foe) continue;
      const apart = Math.atan2(Math.sin(a - around(mate)), Math.cos(a - around(mate)));
      if (Math.abs(apart) < ELBOW_ROOM) a += (apart < 0 ? -1 : 1) * (ELBOW_ROOM - Math.abs(apart)) * 0.5;
    }
    return { x: foe.body.x + Math.sin(a) * length, z: foe.body.z + Math.cos(a) * length };
  }

  /** Whom you turn to: whoever is about to hit you, or else the closest. */
  facing() {
    const [you] = this.people;
    const close = this.gang.filter((one) => one.up).sort((a, b) => distance(a.body, you.body) - distance(b.body, you.body));
    return (close.find((one) => one.winding && one.foe === you) ?? close[0])?.body ?? null;
  }

  /** You strike. It lands in a moment. */
  strike() {
    Object.assign(this.people[0], { winding: true, next: SWING_TIME * LANDS });
  }

  /** @returns {{wounded:boolean}} */
  update(dt) {
    const [you] = this.people;
    for (const one of [...this.people, ...this.gang]) {
      one.since += dt;
      one.flinch = damp(one.flinch, 0, 6, dt);
      one.shaken = Math.max(0, one.shaken - dt);
      one.spared = Math.max(0, one.spared - dt);
      // Yours is looked after in src/game.js: you can hold it up without a fight.
      if (one !== you) {
        one.guarding = Math.max(0, one.guarding - dt);
        one.guard.up = one.up && one.guarding > 0;
        one.guard.update(dt);
      }
      if (!one.up || one.body.down || one.shaken) one.winding = false;
      else if (one === you ? one.winding : one.winding || this.#begins(one, dt)) {
        one.next -= dt;
        if (one.next <= 0) this.#land(one);
      }
    }
    const wounds = Math.floor((YOU.health - you.health) / WOUND + 0.001);
    const wounded = wounds > this.wounds;
    this.wounds = wounds;
    return { wounded };
  }

  /** True once this one draws back for a blow: rested, in reach, and nobody else is at it. */
  #begins(one, dt) {
    const foe = this.foeOf(one);
    one.next = Math.max(one.next - dt, one.kind.wind);
    if (!foe || foe.spared || one.next > one.kind.wind || one.guarding || distance(foe.body, one.body) > one.kind.reach) return false;
    if (this.#sides(one)[0].some((mate) => mate.winding && mate.foe === foe && mate !== this.people[0])) return false;
    Object.assign(one, { winding: true, slash: Math.random() < 0.5 });
    return true;
  }

  #land(one) {
    const { kind } = one;
    const [you] = this.people;
    // You hit whoever is closest.
    if (one === you) one.foe = this.gang.filter((foe) => foe.up).sort((a, b) => distance(a.body, one.body) - distance(b.body, one.body))[0] ?? null;
    const { foe } = one;
    Object.assign(one, { winding: false, since: 0, next: kind.every * (0.8 + Math.random() * 0.4) });
    if (one !== you && Math.random() < kind.wary) one.guarding = GUARD_SECONDS.least + Math.random() * GUARD_SECONDS.more;
    if (kind.fickle) one.foe = this.#anyone(foe);
    if (!foe?.up || foe.spared || distance(foe.body, one.body) > kind.reach + STRETCH) return;
    if (foe.guard.stops(kind.weight)) {
      one.next += THROWN_OFF;
      this.#news.parried = true;
      if (foe === you) this.#news.blocked = one.body;
      return;
    }
    foe.health -= kind.force * (one === you ? this.might.effort : 1);
    foe.flinch = 1;
    if (this.people.includes(foe)) {
      foe.spared = SPARED;
      topple(foe.body);
    } else if (!foe.kind.sturdy) foe.shaken = one === you ? SHAKEN.you : SHAKEN.friend;
    this.#news.struck = true;
    if (foe === you) this.#news.hitBy = one.body;
  }

  #sides(one) {
    return this.people.includes(one) ? [this.people, this.gang] : [this.gang, this.people];
  }

  /** Somebody else who still stands, if there is anybody. */
  #anyone(last) {
    const up = this.people.filter((one) => one.up);
    const others = up.filter((one) => one !== last);
    return others[Math.floor(Math.random() * others.length)] ?? up[0] ?? null;
  }
}
