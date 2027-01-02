/** People and creatures: a body plus swinging arms and legs, posed by code. */

import { jointed, lerp, placed, smoothstep } from '../core/math.js';
import { Shape } from '../gfx/shapes.js';
import { cityFolk } from './cityfolk.js';
import { GOBLINS } from './goblin.js';
import { TROLL } from './troll.js';
import { LOOKS, dressed } from './looks.js';

const EYE = '#2a2024';

/** Small folk. `hat` is acorn, petals, toadstool, kerchief, straw or none. */
function smallFolk({ coat, trim, skin, hair, hat, hatColor, pack }) {
  const s = new Shape()
    .tube(0, 0.27, 0, 0.27, 0.15, 0.46, 8, coat)
    .tube(0, 0.27, 0, 0.285, 0.275, 0.06, 8, trim)
    .tube(0, 0.68, 0, 0.17, 0.14, 0.09, 8, trim)
    .ball(0, 0.93, 0, 0.2, 0.19, 0.185, skin, { rows: 5, sides: 8 })
    .ball(0, 0.97, -0.05, 0.215, 0.2, 0.19, hair, { rows: 5, sides: 8 })
    .ball(0, 0.9, 0.19, 0.04, 0.035, 0.04, skin, { rows: 3, sides: 5 })
    .box(-0.075, 0.95, 0.175, 0.035, 0.055, 0.03, EYE)
    .box(0.075, 0.95, 0.175, 0.035, 0.055, 0.03, EYE);
  if (hat === 'acorn') {
    s.ball(0, 1.05, -0.01, 0.27, 0.17, 0.26, hatColor, { rows: 4, sides: 9 }).tube(0, 1.19, 0, 0.035, 0.025, 0.13, 5, '#5b4436', { bendX: 0.05 });
  } else if (hat === 'petals') {
    for (let i = 0; i < 8; i++) s.ball(Math.sin(i * 0.785) * 0.2, 1.08, Math.cos(i * 0.785) * 0.2 - 0.03, 0.11, 0.05, 0.11, hatColor, { rows: 3, sides: 5 });
    s.ball(0, 1.12, -0.03, 0.13, 0.08, 0.13, '#e0b84a', { rows: 3, sides: 7 });
  } else if (hat === 'toadstool') {
    s.tube(0, 1.03, -0.01, 0.36, 0.05, 0.26, 9, hatColor);
    for (let i = 0; i < 5; i++) s.ball(Math.sin(i * 1.3) * 0.2, 1.14, Math.cos(i * 1.3) * 0.2, 0.05, 0.035, 0.05, '#f6ecd8', { rows: 3, sides: 5 });
  } else if (hat === 'kerchief') {
    s.ball(0, 1.02, -0.03, 0.235, 0.16, 0.225, hatColor, { rows: 4, sides: 8 }).tube(0, 0.95, -0.2, 0.08, 0, 0.22, 4, hatColor, { pitch: -2.4 });
  } else if (hat === 'straw') {
    s.tube(0, 1.03, 0, 0.4, 0.38, 0.03, 9, hatColor).tube(0, 1.05, 0, 0.2, 0.15, 0.16, 8, hatColor);
  }
  if (pack) s.box(0, 0.58, -0.25, 0.32, 0.36, 0.2, pack).box(0, 0.79, -0.25, 0.38, 0.11, 0.12, '#d9c7a8').ball(0.2, 0.5, -0.26, 0.08, 0.1, 0.08, '#8a8f94', { rows: 3, sides: 6 });
  return {
    body: s,
    arm: new Shape().tube(0, -0.28, 0, 0.055, 0.075, 0.3, 6, coat).ball(0, -0.3, 0, 0.07, 0.07, 0.07, trim, { rows: 3, sides: 6 }),
    leg: new Shape().tube(0, -0.28, 0, 0.065, 0.075, 0.3, 6, '#6b5a4c').box(0, -0.29, 0.04, 0.13, 0.1, 0.23, '#4a3a32'),
    hip: 0.31, shoulder: [0.2, 0.67], stance: 0.09,
  };
}

/** Marrable the Pruner: tall, dressed in leaves, with shears as long as a door. */
function pruner() {
  const s = new Shape()
    .tube(0, 0.2, 0, 0.5, 0.2, 1.5, 9, '#5d7a44')
    .tube(0, 0.2, 0, 0.54, 0.42, 0.4, 9, '#a5543c')
    .ball(0, 1.95, 0, 0.2, 0.24, 0.19, '#9c6b4c', { rows: 5, sides: 8 })
    .ball(0, 2.02, -0.05, 0.23, 0.24, 0.21, '#e9e2d0', { rows: 4, sides: 8 })
    .box(-0.07, 1.98, 0.18, 0.035, 0.05, 0.03, EYE).box(0.07, 1.98, 0.18, 0.035, 0.05, 0.03, EYE)
    .tube(0, 2.1, 0, 0.5, 0.42, 0.14, 9, '#3f5d38').ball(0, 2.45, 0, 0.3, 0.26, 0.3, '#5d7a44', { lump: 0.3 })
    .ball(0, 2.85, 0, 0.2, 0.18, 0.2, '#6e8a4c', { lump: 0.3 }).ball(0.02, 3.1, 0, 0.1, 0.1, 0.1, '#e0b84a', { rows: 3, sides: 6 })
    .ball(0.35, 0.95, 0.3, 0.13, 0.17, 0.13, '#ffd98a', { glow: 1.3, rows: 3, sides: 6 });
  return {
    body: s,
    arm: new Shape().tube(0, -0.62, 0, 0.07, 0.11, 0.66, 6, '#6e8a4c').ball(0, -0.64, 0, 0.08, 0.08, 0.08, '#9c6b4c', { rows: 3, sides: 6 })
      .box(0, -0.7, 0.55, 0.05, 0.14, 1.1, '#b8bec4', { pitch: 0.1 }),
    leg: new Shape().tube(0, -0.3, 0, 0.07, 0.08, 0.35, 5, '#4a3a32'),
    hip: 0.34, shoulder: [0.28, 1.58], stance: 0.13,
  };
}

function pony(coat, mane) {
  const s = new Shape()
    .ball(0, 0.78, -0.05, 0.34, 0.33, 0.62, coat, { rows: 5, sides: 8 })
    .tube(0, 0.85, 0.38, 0.2, 0.14, 0.5, 7, coat, { pitch: 0.55 })
    .ball(0, 1.34, 0.74, 0.14, 0.15, 0.27, coat, { rows: 4, sides: 7, pitch: 0.35 })
    .ball(0, 1.25, 0.95, 0.1, 0.09, 0.1, '#d9c7a8', { rows: 3, sides: 6 })
    .ball(0, 1.42, 0.56, 0.1, 0.17, 0.2, mane, { lump: 0.3 }).ball(0, 1.15, 0.42, 0.1, 0.25, 0.14, mane, { lump: 0.3 })
    .ball(0, 0.72, -0.72, 0.12, 0.32, 0.12, mane, { lump: 0.3 })
    .tube(-0.09, 1.44, 0.66, 0.05, 0, 0.14, 4, coat).tube(0.09, 1.44, 0.66, 0.05, 0, 0.14, 4, coat)
    .box(0, 1.08, -0.02, 0.42, 0.09, 0.46, '#a5543c')
    .box(-0.13, 1.37, 0.85, 0.03, 0.05, 0.05, EYE).box(0.13, 1.37, 0.85, 0.03, 0.05, 0.05, EYE);
  return { body: s, leg: new Shape().tube(0, -0.5, 0, 0.075, 0.1, 0.55, 6, coat).tube(0, -0.56, 0, 0.1, 0.085, 0.1, 6, '#4a3a32') };
}

/** A Thresher: a scarecrow on a horse of bound straw, with a hay rake. */
function thresher() {
  const straw = '#c9a24c';
  const twine = '#7c4a30';
  const s = new Shape()
    .tube(0, 1.35, -0.95, 0.4, 0.46, 1.9, 8, straw, { pitch: Math.PI / 2 })
    .tube(0, 1.5, 0.75, 0.34, 0.2, 1.05, 7, straw, { pitch: 0.7 })
    .tube(0, 2.3, 1.3, 0.2, 0.11, 0.75, 6, straw, { pitch: 1.95 })
    .tube(0, 1.5, -0.95, 0.2, 0.02, 0.95, 5, '#dcb866', { pitch: -2.3, sway: 1.2 })
    .tube(0, 2.05, 1.05, 0.22, 0.05, 0.5, 5, '#dcb866', { pitch: -0.6, sway: 1 });
  for (const z of [-0.6, 0, 0.6]) s.tube(0, 1.35, z, 0.475, 0.475, 0.08, 8, twine, { pitch: Math.PI / 2 });
  s.tube(0, 1.7, -0.1, 0.34, 0.2, 0.95, 7, '#5a4a5c').tube(0, 1.68, -0.1, 0.46, 0.36, 0.3, 7, '#463a4a', { sway: 0.6 })
    .box(0, 2.5, -0.1, 1.5, 0.13, 0.13, '#6b4c36').tube(-0.72, 2.2, -0.1, 0.17, 0.05, 0.34, 5, straw).tube(0.72, 2.2, -0.1, 0.17, 0.05, 0.34, 5, straw)
    .ball(0, 2.9, -0.05, 0.25, 0.29, 0.25, '#cbb48a', { lump: 0.25, rows: 5, sides: 7 }).tube(0, 2.62, -0.07, 0.19, 0.17, 0.07, 7, twine)
    .box(-0.1, 2.94, 0.19, 0.09, 0.04, 0.06, '#ff8a2c', { glow: 1.6, roll: -0.35 }).box(0.1, 2.94, 0.19, 0.09, 0.04, 0.06, '#ff8a2c', { glow: 1.6, roll: 0.35 })
    .tube(0, 3.05, -0.07, 0.62, 0.55, 0.05, 9, '#4a3c34').tube(0, 3.1, -0.07, 0.27, 0.13, 0.42, 7, '#4a3c34', { bendX: 0.15 })
    .tube(0.72, 1.2, 0.1, 0.035, 0.035, 2.6, 4, '#6b4c36', { pitch: 0.25 }).box(0.72, 3.72, 0.74, 0.9, 0.07, 0.07, '#6b4c36');
  for (let i = -3; i <= 3; i++) s.tube(0.72 + i * 0.13, 3.7, 0.76, 0.02, 0.02, 0.28, 3, '#b8bec4', { pitch: 1.5 });
  return { body: s, leg: new Shape().tube(0, -1.05, 0, 0.08, 0.15, 1.1, 5, straw).tube(0, -0.6, 0, 0.13, 0.13, 0.07, 5, twine).tube(0, -1.15, 0, 0.17, 0.09, 0.16, 5, '#dcb866') };
}

/** A grubkin: a potato with opinions. */
function grubkin() {
  return {
    body: new Shape().ball(0, 0.36, 0, 0.27, 0.32, 0.24, '#a07a52', { lump: 0.3, rows: 5, sides: 7 })
      .ball(-0.1, 0.46, 0.2, 0.07, 0.08, 0.05, '#f2e6b0', { rows: 3, sides: 6, glow: 0.9 }).ball(0.1, 0.48, 0.2, 0.055, 0.065, 0.05, '#f2e6b0', { rows: 3, sides: 6, glow: 0.9 })
      .box(-0.1, 0.46, 0.25, 0.03, 0.05, 0.02, EYE).box(0.1, 0.48, 0.25, 0.03, 0.04, 0.02, EYE)
      .tube(0, 0.64, 0, 0.03, 0.01, 0.18, 4, '#7aa04c', { bendX: 0.06 }).ball(0.1, 0.84, 0, 0.1, 0.03, 0.05, '#7aa04c', { rows: 3, sides: 5 }),
    arm: new Shape().tube(0, -0.2, 0, 0.03, 0.045, 0.22, 4, '#8a6644'), leg: new Shape().tube(0, -0.12, 0, 0.05, 0.05, 0.13, 4, '#8a6644'),
    hip: 0.12, shoulder: [0.25, 0.42], stance: 0.1,
  };
}

/** A wolf: lean, high in the shoulder, with a ragged tail. The head is a part of its own, so that it can stare. */
function wolf() {
  const [coat, dark, pale] = ['#8f8b8a', '#605c60', '#c8c0b2'];
  const body = new Shape()
    .tube(0, 0.63, -0.5, 0.135, 0.18, 0.72, 7, coat, { pitch: Math.PI / 2 })
    .ball(0, 0.63, 0.25, 0.175, 0.24, 0.3, coat, { rows: 5, sides: 7 })
    .ball(0, 0.51, 0.27, 0.125, 0.17, 0.24, pale, { rows: 4, sides: 6 })
    .ball(0, 0.8, 0.25, 0.165, 0.14, 0.27, dark, { lump: 0.5, rows: 4, sides: 7 })
    .ball(0, 0.74, -0.16, 0.12, 0.08, 0.44, dark, { lump: 0.3, rows: 4, sides: 6 })
    .ball(0, 0.62, -0.45, 0.145, 0.185, 0.2, coat, { rows: 4, sides: 7 })
    .tube(0, 0.7, -0.56, 0.055, 0.1, 0.28, 5, coat, { pitch: -2.35 })
    .tube(0, 0.51, -0.75, 0.115, 0.01, 0.4, 5, dark, { pitch: -2.75, sway: 0.5 });
  for (const side of [-1, 1]) body.ball(side * 0.11, 0.55, 0.3, 0.06, 0.18, 0.12, coat, { rows: 4, sides: 6 }).ball(side * 0.1, 0.53, -0.44, 0.065, 0.18, 0.15, coat, { rows: 4, sides: 6 });
  const head = new Shape()
    .tube(0, -0.1, -0.12, 0.18, 0.12, 0.34, 7, coat, { pitch: 1 })
    .ball(0, 0.03, -0.02, 0.17, 0.17, 0.17, dark, { lump: 0.5, rows: 4, sides: 7 })
    .ball(0, 0.13, 0.19, 0.118, 0.1, 0.135, coat, { rows: 4, sides: 7 })
    .tube(0, 0.115, 0.25, 0.076, 0.042, 0.22, 5, coat, { pitch: 1.74 })
    .tube(0, 0.075, 0.24, 0.056, 0.026, 0.19, 5, pale, { pitch: 1.74 })
    .ball(0, 0.085, 0.475, 0.03, 0.026, 0.026, EYE, { rows: 3, sides: 5 });
  for (const side of [-1, 1]) {
    head.tube(side * 0.07, 0.19, 0.13, 0.055, 0, 0.17, 4, dark, { roll: -side * 0.22 })
      .ball(side * 0.1, 0.07, 0.13, 0.055, 0.09, 0.08, pale, { rows: 3, sides: 5 })
      .box(side * 0.068, 0.16, 0.29, 0.042, 0.026, 0.03, '#e6d27a', { glow: 0.7, roll: side * 0.3 });
  }
  return {
    body, head,
    arm: new Shape().tube(0, -0.5, 0.01, 0.036, 0.06, 0.52, 5, coat).box(0, -0.49, 0.04, 0.08, 0.05, 0.13, dark),
    leg: new Shape().tube(0, -0.24, 0.05, 0.05, 0.09, 0.27, 5, coat, { pitch: -0.2 }).tube(0, -0.34, -0.09, 0.038, 0.05, 0.2, 5, coat, { pitch: 0.8 })
      .tube(0, -0.5, -0.05, 0.034, 0.04, 0.2, 5, coat, { pitch: -0.2 }).box(0, -0.49, -0.02, 0.08, 0.05, 0.13, dark),
  };
}

/** A hen. Made white, for its coat. */
function hen() {
  return {
    body: new Shape().ball(0, 0.27, 0, 0.13, 0.13, 0.19, '#ffffff', { rows: 4, sides: 7 }).tube(0, 0.29, -0.13, 0.1, 0.03, 0.2, 5, '#e2dcd2', { pitch: -0.75 })
      .ball(0.12, 0.28, -0.02, 0.03, 0.08, 0.12, '#e2dcd2', { rows: 3, sides: 5 }).ball(-0.12, 0.28, -0.02, 0.03, 0.08, 0.12, '#e2dcd2', { rows: 3, sides: 5 })
      .tube(0, 0.3, 0.13, 0.075, 0.05, 0.17, 6, '#ffffff', { pitch: 0.35 }).ball(0, 0.5, 0.2, 0.06, 0.065, 0.065, '#ffffff', { rows: 4, sides: 6 }),
    head: new Shape().box(0, 0.575, 0.2, 0.025, 0.07, 0.09, '#d8402f').tube(0, 0.5, 0.25, 0.022, 0, 0.07, 4, '#e0a03a', { pitch: 1.57 }).box(0, 0.445, 0.25, 0.03, 0.05, 0.025, '#d8402f')
      .box(0.055, 0.515, 0.225, 0.012, 0.022, 0.022, EYE).box(-0.055, 0.515, 0.225, 0.012, 0.022, 0.022, EYE),
    leg: new Shape().tube(0, -0.17, 0, 0.014, 0.014, 0.18, 4, '#e0a03a').box(0, -0.165, 0.03, 0.07, 0.015, 0.09, '#e0a03a'),
  };
}

const HEN_COATS = [[0.96, 0.92, 0.84], [0.72, 0.42, 0.24], [0.42, 0.36, 0.36]];

const WOLF_COATS = [[1, 1, 1], [0.74, 0.62, 0.55]];

const folk = (coat, trim, skin, hair, hat, hatColor, pack) => smallFolk({ coat, trim, skin, hair, hat, hatColor, pack });

export const FIGURES = {
  pell: folk('#3f7f78', '#e8c987', '#d9a27a', '#6b4030', 'acorn', '#8a5a3c'),
  tansy: folk('#d9923c', '#f2ead8', '#8f5f44', '#2f2328', 'petals', '#f4f0e0'),
  brindle: folk('#6a5a8c', '#c9b8a0', '#e8bd98', '#c98a4a', 'none', null, '#8a5a3c'),
  fig: folk('#7a9a4c', '#4a5a34', '#c98f68', '#e0c070', 'toadstool', '#c2452f'),
  villagerA: folk('#a5543c', '#e8d4a8', '#dca882', '#8f8a86', 'kerchief', '#4f7f86'),
  villagerB: folk('#4f6f8f', '#d9c7a8', '#7d5240', '#2f2328', 'straw', '#dcb866'),
  villagerC: folk('#b8879a', '#f2ead8', '#e3b48e', '#a5543c', 'kerchief', '#e0b84a'),
  bandit: folk('#4a4448', '#7c3a30', '#c9966e', '#3a2c2c', 'kerchief', '#7c3a30'),
  smith: folk('#5b4a42', '#a5543c', '#b98058', '#3a2c2c', 'kerchief', '#7c3a30'),
  ...cityFolk(folk),
  marrable: pruner(),
  grubkin: grubkin(),
  ponyA: pony('#a8784c', '#e8d4a8'), ponyB: pony('#8a8f94', '#4a4448'), ponyC: pony('#d9c09a', '#8a5a3c'), ponyD: pony('#5f4438', '#d9923c'),
  thresher: thresher(), wolf: wolf(),
  ...GOBLINS, troll: TROLL,
  hen: hen(),
  ...Object.fromEntries(Object.entries(LOOKS).map(([name, look]) => [name, dressed(smallFolk(look), look)])),
};

/**
 * One blow with the right hand, `p` from 0 to 1: drawn back, through at about 0.6, and home again.
 * From above, or from the side if it is a `slash`. The whole upper body turns with it.
 */
function blowAt(p, slash) {
  const back = smoothstep(0, 0.45, p) * (1 - smoothstep(0.5, 0.66, p));
  const through = smoothstep(0.5, 0.66, p) * (1 - smoothstep(0.76, 1, p));
  if (slash) return { lift: -1 - 0.55 * back - 0.5 * through, out: 0.22 + 1.1 * back - 0.8 * through, twist: 0.85 * back - 0.95 * through, bow: 0.12 * through };
  return { lift: -1 - 1.9 * back + 0.55 * through, out: 0.22, twist: 0.45 * back - 0.4 * through, bow: -0.14 * back + 0.3 * through };
}

/**
 * Adds a walking figure to its batches.
 * @param {{x,y,z,yaw,stride?,swing?,size?,alpha?,seated?,wave?}} pose `stride` is the phase of the
 *   walk, `swing` how far limbs move. `weapon` is a batch name; it hangs on the back until it is `drawn`.
 *   `blow` runs from 0 to 1 during one blow, which comes from the side if it is a `slash`. `guard` is how far the
 *   weapon is held up across the body, `flinch` how much a hit still shows, each from 0 to 1, and `fallen` how flat they lie on their back. `arms` are two pitches, for hands that hold something:
 *   see src/actors/chores.js. `spread` tilts them out, and `bow` bends the back.
 * @returns {{root:number[], body:number[]}} where to hang what is held
 */
export function poseFigure(batches, name, { x, y, z, yaw, stride = 0, swing = 0, size = 1, alpha = 1, seated = false, wave = 0, weapon = null, drawn = false, blow = 0, slash = false, guard = 0, flinch = 0, fallen = 0, arms = null, spread = 0.22, bow = 0 }) {
  const figure = FIGURES[name];
  size *= figure.height ?? 1;
  const bob = Math.abs(Math.sin(stride)) * 0.06 * swing;
  const stood = (turn) => (fallen ? jointed(placed(x, y + fallen * 0.16 * size, z, yaw, size), 0, 0, 0, -1.5 * fallen) : placed(x, y + bob, z, yaw + turn, size));
  const root = stood(0);
  const hit = blowAt(blow, slash);
  const trunk = blow ? stood(hit.twist) : root;
  const body = jointed(trunk, 0, 0, 0, swing * 0.1 + bow + hit.bow - flinch * 0.4, Math.sin(stride) * 0.05 * swing);
  batches[`${name}.body`].add(body, 1, 1, 1, alpha);
  const step = Math.sin(stride) * 0.85 * swing;
  const [sx, sy] = figure.shoulder;
  for (const side of [-1, 1]) {
    batches[`${name}.leg`].add(jointed(root, side * figure.stance, figure.hip, 0, seated ? -1.1 : side * step, seated ? side * 0.45 : 0), 1, 1, 1, alpha);
    const armed = side > 0 && weapon && drawn;
    const lift = arms ? arms[side < 0 ? 0 : 1] : armed ? lerp(hit.lift, -1.5, guard) : guard ? lerp(-side * step * 0.9, -1.25, guard) : side > 0 && wave ? -2.6 + Math.sin(wave * 9) * 0.35 : -side * step * 0.9;
    const arm = jointed(body, side * sx, sy, 0, seated ? -0.7 : lift, side * (armed ? lerp(hit.out, -0.5, guard) : spread));
    batches[`${name}.arm`].add(arm, 1, 1, 1, alpha);
    if (armed) batches[weapon].add(jointed(arm, 0, -0.3, 0, lerp(1.25, 0.35, guard), guard * 1.35), 1, 1, 1, alpha);
  }
  if (weapon && !drawn) batches[weapon].add(jointed(body, 0.16, 0.86, -0.24, 0, 2.55), 1, 1, 1, alpha);
  return { root, body };
}

/** Adds a pony or a Thresher, which both trot on four legs. */
export function poseMount(batches, name, { x, y, z, yaw, stride = 0, swing = 0, size = 1, alpha = 1 }) {
  const big = name === 'thresher';
  const root = placed(x, y + Math.abs(Math.sin(stride)) * (big ? 0.16 : 0.08) * swing, z, yaw, size);
  batches[`${name}.body`].add(jointed(root, 0, 0, 0, Math.sin(stride * 2) * 0.04 * swing), 1, 1, 1, alpha);
  const [wide, long, hip] = big ? [0.28, 0.72, 1.2] : [0.18, 0.36, 0.62];
  for (const [side, end, phase] of [[-1, 1, 0], [1, 1, Math.PI], [-1, -1, Math.PI * 1.15], [1, -1, 0.15]]) {
    batches[`${name}.leg`].add(jointed(root, side * wide, hip, end * long, Math.sin(stride + phase) * 0.75 * swing), 1, 1, 1, alpha);
  }
}

/** Adds a hen. `peck` is 1 with the beak on the ground. */
export function poseHen(batches, { x, y, z, yaw, stride, swing, size, peck, coat }) {
  const root = placed(x, y, z, yaw, size);
  const body = jointed(placed(x, y + 0.17 * size, z, yaw, size), 0, 0, 0, peck * 0.95 + Math.sin(stride * 2) * 0.12 * swing);
  const low = jointed(body, 0, -0.17, 0);
  batches['hen.body'].add(low, ...HEN_COATS[coat]);
  batches['hen.head'].add(low);
  for (const side of [-1, 1]) batches['hen.leg'].add(jointed(root, side * 0.05, 0.17, 0, Math.sin(stride * 1.6) * side * swing * 0.8));
}

/**
 * Adds a wolf. `low` is how far it crouches, `run` blends a trot into bounds, and `turn` is
 * where the head looks, away from the body's own heading.
 * @returns {number[][]} where its eyes are
 */
export function poseWolf(batches, { x, y, z, yaw, stride, swing, size, coat, low, run, turn }) {
  const bound = Math.sin(stride) * run * swing;
  const root = placed(x, y + Math.abs(Math.sin(stride)) * lerp(0.03, 0.14, run) * swing - low * 0.1 * size, z, yaw, size);
  const body = jointed(root, 0, 0, 0, bound * 0.1);
  const tint = WOLF_COATS[coat];
  batches['wolf.body'].add(body, ...tint);
  const spread = lerp(Math.PI, 0.5, run);
  for (const [part, end, phase] of [['arm', 0.31, 0], ['leg', -0.45, Math.PI * 1.1]]) {
    for (const side of [-1, 1]) {
      const step = Math.sin(stride + phase + (side * end > 0 ? spread : 0)) * lerp(0.5, 0.85, run) * swing;
      // Crouching, the feet stay on the ground and the legs fold.
      batches[`wolf.${part}`].add(jointed(body, side * 0.1, 0.5 + low * 0.03, end, step + low * (end > 0 ? -0.3 : 0.35)), ...tint);
    }
  }
  const neck = [0, 0.76 - low * 0.14, 0.47].map((v) => v * size);
  const at = [x + Math.sin(yaw) * neck[2], root[7] + neck[1] - bound * 0.05, z + Math.cos(yaw) * neck[2]];
  const head = jointed(placed(...at, yaw + turn, size), 0, 0, 0, low * 0.25 - 0.05);
  batches['wolf.head'].add(head, ...tint);
  return [-0.068, 0.068].map((side) => [0, 4, 8].map((r) => head[r] * side + head[r + 1] * 0.16 + head[r + 2] * 0.32 + head[r + 3]));
}

/** Distance covered by one radian of stride, so feet don't slide. */
export const STRIDE = { folk: 0.34, pony: 0.62, thresher: 1.05, wolf: 0.24 };
