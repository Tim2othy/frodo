/**
 * A fight, settled by numbers. Everyone picks a foe nobody else has yet, and wears them
 * down. One bandit is a little stronger than one of you, so alone you lose, and four of
 * you beat three. Other gangs bring their own strength.
 */

import { distance } from '../core/math.js';

/** Damage per second, and how much someone can take. */
const OURS = { force: 1, health: 10 };
const THEIRS = { force: 1.15, health: 11.5 };
const ARMS_LENGTH = 1.9;
const SWING_SECONDS = 0.5;
/** How much harder you hit while you swing your sword yourself, and how long one press counts. */
const EFFORT = 1.5;
const EFFORT_SECONDS = 0.8;
/** You take a wound each time this much of your health is gone. */
const WOUND = OURS.health / 3;

/** What a gang may do differently: how far they reach, how often they strike, and how much your own effort tells on them. */
const USUAL = { reach: ARMS_LENGTH, every: SWING_SECONDS, effort: EFFORT, fickle: false };

const fighter = (body, { health }, i) => ({ body, health, foe: null, swing: 0, next: i * 0.17 });

export class Skirmish {
  /**
   * @param {{x,z}[]} people you first, then your friends @param {{x,z}[]} gang
   * @param {{force:number, health:number, reach?:number, every?:number, effort?:number, fickle?:boolean}} might
   *   of each in the gang. One that is `fickle` turns on somebody else after every blow.
   */
  constructor(people, gang, might = THEIRS) {
    this.might = { ...USUAL, ...might };
    this.people = people.map((body, i) => fighter(body, OURS, i));
    this.gang = gang.map((body, i) => fighter(body, might, i));
    this.wounds = 0;
    this.effort = 0;
  }

  get won() {
    return this.gang.every((one) => one.health <= 0);
  }

  /** Who this one fights. Foes that nobody is busy with come first, then close ones. */
  foeOf(one) {
    if (one.health > 0 && one.foe?.health > 0) return one.foe;
    const [mates, foes] = this.people.includes(one) ? [this.people, this.gang] : [this.gang, this.people];
    const cost = (foe) => distance(foe.body, one.body) + 6 * mates.filter((mate) => mate !== one && mate.health > 0 && mate.foe === foe).length;
    one.foe = foes.filter((foe) => foe.health > 0).sort((a, b) => cost(a) - cost(b))[0] ?? null;
    return one.foe;
  }

  /** You put your back into it. */
  strike() {
    this.effort = EFFORT_SECONDS;
  }

  /** @returns {{clash:boolean, wounded:boolean}} */
  update(dt) {
    const news = { clash: false, wounded: false };
    this.effort = Math.max(0, this.effort - dt);
    for (const one of [...this.people, ...this.gang]) {
      one.swing = Math.max(0, one.swing - dt / SWING_SECONDS);
      if (one.health <= 0) continue;
      one.next -= dt;
      if (one.next > 0) continue;
      const theirs = this.gang.includes(one);
      one.next = theirs ? this.might.every : SWING_SECONDS;
      const landed = this.#land(one, (theirs ? this.might.force : OURS.force) * one.next);
      if (theirs && this.might.fickle) one.foe = this.#anyone(one.foe);
      if (!landed) continue;
      one.swing = 1;
      news.clash = true;
    }
    const wounds = Math.floor((OURS.health - this.people[0].health) / WOUND + 0.001);
    news.wounded = wounds > this.wounds;
    this.wounds = wounds;
    return news;
  }

  /** Somebody else who still stands, if there is anybody. */
  #anyone(last) {
    const up = this.people.filter((one) => one.health > 0);
    const others = up.filter((one) => one !== last);
    return others[Math.floor(Math.random() * others.length)] ?? up[0] ?? null;
  }

  #land(one, harm) {
    // You choose your foe by where you stand.
    if (one === this.people[0]) one.foe = this.gang.filter((foe) => foe.health > 0).sort((a, b) => distance(a.body, one.body) - distance(b.body, one.body))[0] ?? null;
    const foe = this.foeOf(one);
    if (!foe || distance(foe.body, one.body) > this.might.reach) return false;
    foe.health -= harm * (one === this.people[0] && this.effort ? this.might.effort : 1);
    return true;
  }
}
