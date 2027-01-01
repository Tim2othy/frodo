/** The moth necklace. It hides you, and it calls moths. */

import { clamp, damp } from '../core/math.js';
import { hash2 } from '../core/rng.js';

const GATHER_SECONDS = 17;
const SCATTER_SECONDS = 22;
const SWARM = 70;

export class Necklace {
  worn = false;
  /** How many moths have gathered, from 0 to 1. */
  moths = 0;
  veil = 0;

  update(dt) {
    this.moths = clamp(this.moths + (this.worn ? dt / GATHER_SECONDS : -dt / SCATTER_SECONDS), 0, 1);
    this.veil = damp(this.veil, this.worn ? 1 : 0, 6, dt);
  }

  /** Hunters can follow the swarm. */
  get beckons() {
    return this.moths > 0.35;
  }

  /** So many moths that hiding no longer helps. */
  get betrays() {
    return this.moths > 0.8;
  }

  draw(dots, { x, y, z }, time) {
    const count = Math.round(this.moths * SWARM);
    for (let i = 0; i < count; i++) {
      const [a, b, c] = [hash2(i, 1), hash2(i, 2), hash2(i, 3)];
      const turn = time * (0.5 + a * 1.1) * (i % 2 ? 1 : -1) + b * 40;
      const reach = 0.7 + c * (1 + this.moths * 2.4) + Math.sin(time * 1.7 + a * 20) * 0.25;
      const up = 0.3 + b * (1.2 + this.moths * 2.4) + Math.sin(time * 2.3 + c * 30) * 0.3;
      const flap = Math.sin(time * 22 + a * 60) > 0 ? 0.11 : 0.06;
      dots.add(x + Math.sin(turn) * reach, y + up, z + Math.cos(turn) * reach, flap, 0.86 + a * 0.14, 0.9, 1 - b * 0.35);
    }
  }
}
