/** Goblins: thin, quick, all ears, in clothes that used to be other clothes. */

import { jointed, placed } from '../core/math.js';
import { Shape } from '../gfx/shapes.js';

const HIDE = '#7fa093';
const PUPIL = '#2a2024';

function ragged(coat, hem, patch, other) {
  const body = new Shape()
    .tube(0, 0.3, 0, 0.17, 0.1, 0.4, 7, coat)
    .tube(0, 0.24, 0, 0.21, 0.165, 0.12, 5, hem)
    .box(0.07, 0.42, 0.13, 0.11, 0.11, 0.04, patch, { roll: 0.3 }).box(-0.08, 0.55, 0.1, 0.09, 0.1, 0.04, other, { roll: -0.2 })
    .box(-0.03, 0.47, -0.14, 0.14, 0.13, 0.04, patch, { roll: 0.1 })
    .tube(0, 0.67, 0, 0.13, 0.1, 0.07, 6, other)
    .ball(0, 0.87, 0, 0.2, 0.155, 0.17, HIDE, { rows: 5, sides: 8 })
    .tube(0, 0.85, 0.13, 0.045, 0.012, 0.2, 5, '#8fae9f', { pitch: 1.8 })
    .tube(0.02, 0.99, -0.04, 0.06, 0, 0.16, 4, '#4a3a42', { pitch: -0.5 });
  for (const side of [-1, 1]) {
    body.tube(side * 0.14, 0.9, -0.02, 0.1, 0, 0.44, 4, HIDE, { roll: side * -1.2 })
      .tube(side * 0.17, 0.905, 0.025, 0.06, 0, 0.33, 4, '#c08f86', { roll: side * -1.2 })
      .ball(side * 0.085, 0.91, 0.14, 0.055, 0.06, 0.04, '#f0dc78', { rows: 3, sides: 6, glow: 0.8 })
      .box(side * 0.08, 0.91, 0.18, 0.025, 0.05, 0.02, PUPIL);
  }
  return {
    body,
    arm: new Shape().tube(0, -0.34, 0, 0.03, 0.05, 0.36, 5, coat).ball(0, -0.37, 0.01, 0.055, 0.06, 0.055, HIDE, { rows: 3, sides: 5 }),
    leg: new Shape().tube(0, -0.3, 0, 0.035, 0.05, 0.32, 5, hem).box(0, -0.3, 0.07, 0.1, 0.06, 0.27, HIDE),
    hip: 0.33, shoulder: [0.13, 0.65], stance: 0.075,
  };
}

export const GOBLINS = {
  goblinA: ragged('#a06a3c', '#5a5570', '#c9b04a', '#8a3f4a'),
  goblinB: ragged('#6a5a78', '#7a5c3a', '#b5653c', '#c9b98a'),
};

/** Asleep on one side, knees up. `breath` runs from -1 to 1. */
export function poseSleeper(batches, name, { x, y, z, yaw, size, breath }) {
  const { hip, shoulder, stance } = GOBLINS[name];
  const root = placed(x, y + 0.16 * size, z, yaw, size, size * (1 + breath * 0.07));
  const body = jointed(root, 0.45, 0, 0, 0.1, 1.5);
  batches[`${name}.body`].add(body);
  for (const side of [-1, 1]) {
    batches[`${name}.arm`].add(jointed(body, side * shoulder[0], shoulder[1], 0, -1.5 - side * 0.3));
    batches[`${name}.leg`].add(jointed(body, side * stance, hip, 0, -1.3 - side * 0.2));
  }
}
