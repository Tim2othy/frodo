/** Holding a sword or a stick up against blows. The arm behind it tires. */

import { damp } from '../core/math.js';

/** The first block always works. Each one after it makes the next less sure, by less and less, down to `least`. */
const SURE = { least: 0.7, tiring: 0.82 };
/** Seconds after which a block no longer weighs on your arm. */
const RESTED = 60;

export class Guard {
  up = false;
  /** How far up it is drawn, from 0 to 1. */
  shown = 0;
  #blocks = [];

  /** How likely the next block is to work. */
  get chance() {
    return SURE.least + (1 - SURE.least) * SURE.tiring ** this.#blocks.length;
  }

  update(dt) {
    this.shown = damp(this.shown, this.up ? 1 : 0, 18, dt);
    this.#blocks = this.#blocks.map((age) => age + dt).filter((age) => age < RESTED);
  }

  /** @param {number} weight how many blocks a blow counts for @returns {boolean} whether it was stopped */
  stops(weight = 1) {
    if (!this.up) return false;
    const stopped = Math.random() < this.chance;
    for (let i = 0; i < weight; i++) this.#blocks.push(0);
    return stopped;
  }
}
