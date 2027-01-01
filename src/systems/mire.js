/**
 * The soft ground of a bog. Green humps carry you; the dark, wet places between them do
 * not. You sink slowly, faster if you stand still, until your friends have to pull you out.
 */

import { TAU, clamp, damp, smoothstep } from '../core/math.js';
import { bog, deepWater, height, roadEdge } from '../world/land.js';

/** Seconds from firm ground to being stuck: standing, walking, and on a pony. */
const SINK_SECONDS = { still: 8, moving: 15, pony: 9 };
const CLIMB_SECONDS = 2.2;
/** How far down you go, in metres, and how much of your speed is left just before the end. */
const DEPTH = 0.55;
const DRAG = 0.65;

/** How little the ground carries here: 0 firm, 1 none at all. The land is darker there. */
export function softness(x, z) {
  const wet = smoothstep(0.35, 0.6, bog(x, z));
  return wet && roadEdge(x, z) > 1 ? wet * (1 - smoothstep(0.1, 0.45, height(x, z))) : 0;
}

/** The closest place that carries you. */
export function firmGround({ x, z }) {
  for (let far = 1; far < 60; far += 1) {
    for (let i = 0; i < 12; i++) {
      const at = { x: x + Math.sin((i / 12) * TAU) * far, z: z + Math.cos((i / 12) * TAU) * far };
      if (softness(at.x, at.z) < 0.1 && !deepWater(at.x, at.z)) return at;
    }
  }
  return { x, z };
}

export class Mire {
  /** 0 on top, 1 stuck. */
  sunk = 0;

  /** @returns {null|'soft'|'sinking'|'stuck'} what just began */
  update(dt, hero, riding) {
    const soft = hero.grounded ? softness(hero.x, hero.z) : 0;
    const before = this.sunk;
    if (soft < 0.3) this.sunk = Math.max(0, this.sunk - dt / CLIMB_SECONDS);
    else {
      const seconds = riding ? SINK_SECONDS.pony : hero.pace === 'still' ? SINK_SECONDS.still : SINK_SECONDS.moving;
      this.sunk = clamp(this.sunk + (dt * soft) / seconds, 0, 1);
    }
    hero.sunk = damp(hero.sunk ?? 0, this.sunk * DEPTH, 8, dt);
    if (this.sunk >= 1) {
      this.sunk = 0;
      return 'stuck';
    }
    if (before < 0.5 && this.sunk >= 0.5) return 'sinking';
    return before === 0 && this.sunk > 0 ? 'soft' : null;
  }

  /** What is left of your speed. */
  get ease() {
    return 1 - DRAG * this.sunk;
  }
}
