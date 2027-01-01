/** Sleepiness. It slows you from the evening on; a second night awake makes you crawl. */

import { clamp, lerp } from '../core/math.js';

/** Hours awake at which you start to slow, and at which it can't get worse. */
const SLEEPY = 13;
const DEAD_TIRED = 37;
const SLOWEST = 0.5;

export class Weariness {
  constructor(awake = 1) {
    /** Hours since you were fully rested. */
    this.awake = awake;
  }

  update(hours) {
    this.awake += hours;
  }

  /** @param {number} comfort 1 is a full rest. A cold night leaves you half tired. */
  sleep(comfort) {
    this.awake = Math.max(this.awake, 24) * (1 - comfort);
  }

  /** How fast you still walk, from 1 down to a half. */
  get vigour() {
    return lerp(1, SLOWEST, clamp((this.awake - SLEEPY) / (DEAD_TIRED - SLEEPY), 0, 1));
  }

  get sleepy() {
    return this.awake > SLEEPY + 0.5;
  }

  get exhausted() {
    return this.awake > 24;
  }
}
