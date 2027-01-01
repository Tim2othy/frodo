/** A troll: a hill that got up. Curled up asleep it is one more mossy boulder. */

import { jointed, lerp, placed } from '../core/math.js';
import { Shape } from '../gfx/shapes.js';

const STONE = '#85808a';
const SHADE = '#6e6972';
const LIMB = '#7b767e';
/** Moss grows on a troll where fur would. */
const PELT = [0.42, 0.52, 0.26];
const DARK_PELT = [0.33, 0.44, 0.24];

/** Each part is built around the joint it hangs on. They are the colours of the rocks around it. */
export const TROLL = {
  // Hips, a round back with moss on it, and a small tree that took root there
  body: new Shape()
    .ball(0, 0.08, 0, 0.66, 0.5, 0.56, SHADE, { lump: 0.25, rows: 4, sides: 8 })
    .tube(0, -0.28, 0.02, 0.72, 0.62, 0.42, 8, '#6a5c48')
    .ball(0, 1.02, -0.1, 1.02, 1.08, 0.88, STONE, { lump: 0.35, rows: 6, sides: 9 })
    .ball(0, 0.72, 0.4, 0.68, 0.62, 0.48, '#aaa298', { lump: 0.2, rows: 4, sides: 8 })
    .puff([0, 1.95, -0.3], [0.8, 0.24, 0.62], 3, PELT, { rough: 0.4 })
    .puff([-0.5, 1.55, -0.68], [0.5, 0.42, 0.3], 8, DARK_PELT, { rough: 0.4 })
    .puff([0.55, 1.1, -0.82], [0.42, 0.4, 0.2], 11, PELT, { rough: 0.4 })
    .limb([[0.3, 1.95, -0.5, 0.06], [0.36, 2.35, -0.66, 0.04], [0.28, 2.6, -0.78, 0.02]], 4, [0.38, 0.3, 0.24])
    .puff([0.28, 2.66, -0.8], [0.3, 0.24, 0.3], 5, [0.5, 0.62, 0.3], { rough: 0.45 }),
  head: new Shape()
    .ball(0, 0.16, 0.1, 0.5, 0.4, 0.46, STONE, { lump: 0.22, rows: 5, sides: 8 })
    .ball(0, -0.1, 0.24, 0.46, 0.24, 0.42, LIMB, { lump: 0.15, rows: 4, sides: 8 })
    .ball(0, 0.06, 0.64, 0.2, 0.23, 0.22, '#bd9488', { rows: 4, sides: 6 })
    .puff([0, 0.38, 0.34], [0.46, 0.12, 0.26], 6, DARK_PELT, { rough: 0.3 })
    .puff([0.05, 0.55, -0.05], [0.34, 0.2, 0.36], 9, PELT, { rough: 0.45 })
    .box(-0.23, 0.2, 0.53, 0.09, 0.08, 0.08, '#ffe08a', { glow: 1.3 }).box(0.23, 0.2, 0.53, 0.09, 0.08, 0.08, '#ffe08a', { glow: 1.3 })
    .box(-0.24, 0.02, 0.6, 0.08, 0.15, 0.08, '#e6dcc2', { roll: 0.15 }).box(0.24, 0, 0.6, 0.08, 0.11, 0.08, '#e6dcc2', { roll: -0.15 })
    .ball(-0.52, 0.14, 0, 0.1, 0.2, 0.15, LIMB, { rows: 3, sides: 6 }).ball(0.52, 0.14, 0, 0.1, 0.2, 0.15, LIMB, { rows: 3, sides: 6 }),
  arm: new Shape()
    .ball(0, -0.05, 0, 0.36, 0.38, 0.36, STONE, { lump: 0.3, rows: 4, sides: 7 })
    .tube(0, -1.05, 0, 0.2, 0.28, 1, 7, LIMB)
    .tube(0, -1.95, 0.08, 0.25, 0.2, 0.96, 7, STONE, { pitch: -0.08 })
    .ball(0, -2, 0.1, 0.38, 0.34, 0.39, SHADE, { lump: 0.25, rows: 4, sides: 7 })
    .puff([0, 0.22, -0.05], [0.34, 0.14, 0.34], 4, PELT, { rough: 0.4 }),
  leg: new Shape()
    .tube(0, -0.86, 0, 0.31, 0.36, 0.95, 7, LIMB)
    .ball(0, -0.86, 0.16, 0.38, 0.18, 0.5, SHADE, { lump: 0.2, rows: 3, sides: 7 }),
};
const HIP = { standing: 0.98, folded: 0.34 };
const SHOULDER = [0.98, 1.42];
const NECK = [1.72, 0.58];

/**
 * @param {{x,y,z,yaw,stride,swing,size,curl,sit,raise,bent,munch,breath}} pose each from 0 to 1 unless said otherwise:
 *   `curl` is asleep in a ball, `sit` on the ground, `raise` both fists up before a blow, `bent` how deep it
 *   stoops after one, `munch` a hand at the mouth. `breath` runs from -1 to 1.
 */
export function poseTroll(batches, { x, y, z, yaw, stride, swing, size, curl, sit, raise, bent, munch, breath }) {
  const step = Math.sin(stride) * swing;
  // Curled up it would lie in front of its own feet.
  const back = -0.85 * curl * size;
  const root = placed(x + Math.sin(yaw) * back, y + Math.abs(step) * 0.1, z + Math.cos(yaw) * back, yaw, size, size * (1 + breath * 0.045 * curl));
  const folded = Math.max(curl, sit);
  const hip = lerp(HIP.standing, HIP.folded, folded);
  const lean = lerp(0.16 + swing * 0.12 - raise * 0.42 + bent * 0.75, 1.12, curl);
  const body = jointed(root, 0, hip, 0, lean, step * 0.07);
  batches['troll.body'].add(body);
  batches['troll.head'].add(jointed(body, 0, ...NECK, lerp(-lean * 0.8, 0.75, curl), munch * 0.12));
  for (const side of [-1, 1]) {
    const hang = lerp(-side * step * 0.6 - lean * 0.6, 0.13, curl);
    const busy = side > 0 ? munch : 0;
    const arm = jointed(body, side * SHOULDER[0], SHOULDER[1], 0, lerp(lerp(hang, -2.9, raise), -1.75, busy), side * lerp(0.14, -0.3, raise * 0.7) - busy * 0.75);
    // There is no elbow. An arm that goes to the mouth is drawn shorter instead.
    for (const i of [1, 5, 9]) arm[i] *= 1 - 0.5 * busy;
    batches['troll.arm'].add(arm);
    batches['troll.leg'].add(jointed(root, side * 0.42, hip, 0, lerp(side * step * 0.75, -1.45, folded), side * sit * 0.3));
  }
}
