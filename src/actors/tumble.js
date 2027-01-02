/** Being knocked to the ground, and getting up again. */

import { clamp } from '../core/math.js';

const DOWN_SECONDS = 1.1;
const FALL_SECONDS = 0.16;
const STAND_UP_SECONDS = 0.4;

/** Knocks somebody over. Whoever lies there already isn't kept down. */
export function topple(body) {
  if (!body.down) body.down = DOWN_SECONDS;
}

export function getUp(body, dt) {
  body.down = Math.max(0, (body.down ?? 0) - dt);
}

/** How flat somebody lies, from 0 to 1. */
export function flatness({ down = 0 }) {
  return down ? clamp(Math.min((DOWN_SECONDS - down) / FALL_SECONDS, down / STAND_UP_SECONDS), 0, 1) : 0;
}
