/** A camp takes time: one mat after another is laid out, and then perhaps a fire. */

import { distance } from '../core/math.js';
import { windbreak } from '../world/cover.js';

const MAKE_SECONDS = 30;
export const FIREWOOD = 3;
/** Work goes on while you stay this close. */
export const CAMP_REACH = 9;
/** Where the mats lie around the fire: angle from the front, in radians. Yours is first. */
const MATS = [0.55, -0.55, 1.65, -1.65];
const MAT_FAR = 2.5;

export class Camp {
  constructor({ x, z, yaw, done = 0, lit = false }) {
    Object.assign(this, { x, z, yaw, done, lit });
    this.sheltered = windbreak(x, z);
  }

  /** @returns {boolean} true in the moment the last mat is down */
  update(dt, hero) {
    if (this.ready || distance(hero, this) > CAMP_REACH) return false;
    this.done = Math.min(1, this.done + dt / MAKE_SECONDS);
    return this.ready;
  }

  get ready() {
    return this.done >= 1;
  }

  /** How much of a full rest you get: all of it with a fire and out of the wind. */
  get comfort() {
    return (this.lit ? 1 : 0.5) * (this.sheltered ? 1 : 0.8);
  }

  mat(i) {
    const a = this.yaw + MATS[i];
    return { x: this.x + Math.sin(a) * MAT_FAR, z: this.z + Math.cos(a) * MAT_FAR, yaw: a + Math.PI };
  }

  /** Mats that are down so far. */
  mats(people) {
    return Array.from({ length: Math.floor(this.done * people + 0.001) }, (_, i) => this.mat(i));
  }

  pack() {
    const { x, z, yaw, done, lit } = this;
    return { x, z, yaw, done, lit };
  }
}
