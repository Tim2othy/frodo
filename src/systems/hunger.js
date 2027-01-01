/** Hunger. Everyone shares it, and one meal feeds all. Three a day are plenty. Going without is slow, never deadly. */

import { clamp, lerp } from '../core/math.js';
import { GOODS } from './bag.js';

/** Hungry hours at which you could eat, at which it starts to show, and at which it can't get worse. */
const PECKISH = 2;
const HUNGRY = 14;
const FAMISHED = 20;
const STARVED = 25;
/** An hour asleep counts for this much. */
const ASLEEP = 0.3;
/** Starved, you keep this much of your speed, and get your breath back this fast. */
const FAINT = 0.85;
const BREATHLESS = 0.5;
/** By a fire, food goes further. */
const WARM_MEAL = 1.25;
/** When stomachs speak up, from and until, unless there was a bite in the last few hours. */
const MEALTIMES = { morning: [6, 10], midday: [12, 13.5], evening: [18, 19.5] };
const FEW_HOURS = 3;

const mealtime = (hour) => Object.keys(MEALTIMES).find((meal) => hour >= MEALTIMES[meal][0] && hour < MEALTIMES[meal][1]) ?? null;

export class Hunger {
  constructor({ empty = 1, since = 1, asked = null } = {}) {
    /** Hungry hours: how much everyone could eat. */
    this.empty = empty;
    /** Hours since the last bite. */
    this.since = since;
    /** The mealtime that somebody has already spoken up about. */
    this.asked = asked;
  }

  update(hours, hour) {
    this.empty = Math.min(STARVED, this.empty + hours);
    this.since += hours;
    if (!mealtime(hour)) this.asked = null;
  }

  sleep(hours) {
    this.empty = Math.min(STARVED, this.empty + hours * ASLEEP);
    this.since += hours;
    this.asked = null;
  }

  /** @param {boolean} warm true beside a fire */
  eat(item, warm) {
    this.empty = Math.max(0, this.empty - GOODS[item].food * (warm ? WARM_MEAL : 1));
    this.since = 0;
  }

  /** The most sensible thing at hand: the most filling one that isn't wasted, or else the smallest. */
  choose(bag) {
    const foods = Object.keys(GOODS).filter((item) => GOODS[item].food && bag.count(item)).sort((a, b) => GOODS[b].food - GOODS[a].food);
    return foods.find((item) => GOODS[item].food <= this.empty + 1) ?? foods.at(-1);
  }

  /** The meal that somebody misses now, if any. */
  missed(hour) {
    const meal = mealtime(hour);
    return meal !== this.asked && this.since > FEW_HOURS ? meal : null;
  }

  /** How much it shows, from 0 to 1. */
  get edge() {
    return clamp((this.empty - HUNGRY) / (STARVED - HUNGRY), 0, 1);
  }

  get vigour() {
    return lerp(1, FAINT, this.edge);
  }

  /** How fast you get your breath back. */
  get recovery() {
    return lerp(1, BREATHLESS, this.edge);
  }

  get peckish() {
    return this.empty >= PECKISH;
  }

  get famished() {
    return this.empty > FAMISHED;
  }

  get words() {
    return [[PECKISH, 'Nobody is hungry.'], [HUNGRY, 'Everyone could eat.'], [FAMISHED, 'Everyone is hungry.'], [Infinity, 'Everyone is very hungry.']].find(([until]) => this.empty < until)[1];
  }
}
