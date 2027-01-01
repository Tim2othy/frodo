/** Scenery, built from simple solids. Everything stands on y = 0. */

import { TAU } from '../core/math.js';
import { Shape } from '../gfx/shapes.js';
import { CITY_SHAPES } from './citymodels.js';
import { HOLLOW_SHAPES } from './hollow.js';
import { CROPS_WITHOUT_SHADOW, CROP_SHAPES, CROP_WARP } from './crops.js';
import { FARM_SHAPES } from './farmyard.js';
import { FERRY_SHAPES } from './raft.js';
import { TREE_SHAPES } from './trees.js';
import { UNDERGROWTH } from './undergrowth.js';
import { VILLAGE_SHAPES } from './village.js';

const BARK = '#5b4436';

/** A crooked hut: round wall, tall bent thatch. */
function hut(wall, thatch, door) {
  const s = new Shape()
    .tube(0, -0.6, 0, 2.7, 2.6, 2.2, 10, wall)
    .tube(0, -0.6, 0, 2.85, 2.8, 0.9, 10, '#8b8580')
    .tube(0, 1.45, 0, 3.6, 2.1, 1.3, 10, thatch)
    .tube(0, 2.7, 0, 2.25, 1, 1.5, 9, thatch, { bendX: 0.3 })
    .tube(0.3, 4.15, 0, 1.1, 0.06, 1.7, 8, thatch, { bendX: 0.9, bendZ: 0.2 })
    .box(-1.5, 3.3, -0.7, 0.55, 1.9, 0.55, '#857c78', { roll: 0.08 })
    .box(0, 0.62, 2.62, 1, 1.5, 0.16, door)
    .box(0, 1.42, 2.66, 1.3, 0.16, 0.24, '#5f4a38')
    .ball(0.33, 0.6, 2.74, 0.06, 0.06, 0.06, '#e0b84a', { rows: 3, sides: 5 });
  for (const a of [-0.95, 0.95, 2.4, -2.4]) {
    s.box(Math.sin(a) * 2.58, 0.95, Math.cos(a) * 2.58, 0.72, 0.62, 0.14, '#ffce73', { yaw: a, glow: 1 });
    s.box(Math.sin(a) * 2.66, 0.95, Math.cos(a) * 2.66, 0.07, 0.66, 0.1, '#5f4a38', { yaw: a });
    s.box(Math.sin(a) * 2.68, 0.58, Math.cos(a) * 2.68, 0.9, 0.18, 0.26, '#8a5a3c', { yaw: a });
  }
  return s;
}

/** Your house, with a wall you can see over. It is built with the door toward +z. */
function homeWalls() {
  const s = new Shape().tube(0, -0.5, 0, 3.55, 3.55, 0.56, 16, '#a37e57');
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * TAU;
    if (Math.cos(a) > 0.97) continue;
    const window = i % 4 === 2;
    s.box(Math.sin(a) * 3.5, 0.7, Math.cos(a) * 3.5, 1.45, 1.6, 0.22, '#e9dcc0', { yaw: a });
    if (window) s.box(Math.sin(a) * 3.5, 0.95, Math.cos(a) * 3.5, 0.7, 0.6, 0.28, '#ffce73', { yaw: a, glow: 1 });
  }
  return s
    .box(-1.9, 0.34, -1.3, 1.1, 0.4, 2, '#8a5a3c').box(-1.9, 0.6, -1.3, 1, 0.16, 1.9, '#5c8a8a').box(-1.9, 0.72, -2, 0.8, 0.16, 0.45, '#f2ead8')
    .tube(1.7, 0.05, -0.4, 0.14, 0.14, 0.55, 6, '#6b4c36').tube(1.7, 0.6, -0.4, 0.75, 0.75, 0.08, 9, '#a8744a')
    .ball(1.6, 0.78, -0.3, 0.14, 0.12, 0.14, '#d8402f', { rows: 3, sides: 6 }).ball(1.9, 0.78, -0.6, 0.13, 0.12, 0.13, '#8fae4a', { rows: 3, sides: 6 })
    .box(0.5, 0.55, -2.75, 1.1, 1.1, 0.7, '#6d6668').box(0.5, 0.45, -2.38, 0.6, 0.5, 0.06, '#ff9440', { glow: 1.4 })
    .tube(0.5, 1.1, -2.8, 0.16, 0.14, 1, 6, '#55504f').tube(0, 0.06, 0.6, 1.1, 1.1, 0.03, 12, '#b0563f').tube(0, 0.07, 0.6, 0.7, 0.7, 0.04, 12, '#e0b84a');
}

function homeRoof() {
  return new Shape()
    .tube(0, 1.45, 0, 4.5, 2.7, 1.5, 12, '#b98f4e')
    .tube(0, 2.9, 0, 2.9, 1.3, 1.8, 10, '#b98f4e', { bendX: 0.4 })
    .tube(0.4, 4.65, 0, 1.4, 0.06, 2, 8, '#b98f4e', { bendX: 1.1, bendZ: 0.2 })
    .box(1.4, 3.6, -1.9, 0.6, 2.2, 0.6, '#857c78');
}

function lamp() {
  return new Shape()
    .tube(0, -0.3, 0, 0.08, 0.06, 2.4, 5, '#4d4440', { bendX: 0.1 })
    .box(0.1, 2.25, 0, 0.3, 0.36, 0.3, '#ffd98a', { glow: 1 })
    .tube(0.1, 2.43, 0, 0.28, 0, 0.24, 4, '#4d4440', { yaw: TAU / 8 });
}

function well() {
  return new Shape()
    .tube(0, -0.3, 0, 1, 1, 1, 9, '#8f8a86').tube(0, 0.7, 0, 0.75, 0.75, 0.02, 9, '#27363c')
    .box(-0.9, 1.2, 0, 0.12, 1.9, 0.12, BARK).box(0.9, 1.2, 0, 0.12, 1.9, 0.12, BARK)
    .tube(0, 2, 0, 1.4, 0, 0.9, 4, '#a5543c', { yaw: TAU / 8 }).box(0, 1.7, 0, 1.8, 0.1, 0.1, BARK);
}

/** Its shape follows `BRIDGES` in src/world/land.js: half its length and width, and how high it arches. */
function bridge(length, wide, rise, planks) {
  const s = new Shape();
  for (let i = 0; i < planks; i++) {
    const t = ((i + 0.5) / planks) * 2 - 1;
    const y = 1.3 + rise * (1 - t * t);
    const pitch = Math.atan((2 * rise * t) / length);
    s.box(0, y - 0.1, t * length, wide * 2, 0.2, (length * 2) / planks - 0.12, i % 3 ? '#8d6a4a' : '#7c5c40', { pitch });
    for (const side of [0.1 - wide, wide - 0.1]) {
      if (i % 3 === 0) s.box(side, y + 0.45, t * length, 0.18, 1, 0.18, '#6b4c36');
      s.box(side, y + 0.85, t * length, 0.12, 0.12, (length * 2) / planks, '#7c5c40', { pitch });
    }
    if (i % 6 === 3) s.box(0, y - 2.6, t * length, wide * 1.75, 4.8, 0.5, '#7f7a78');
  }
  return s;
}

/** An oak that fell across the Mickle long ago. */
function logBridge(length) {
  const s = new Shape().limb(Array.from({ length: 9 }, (_, i) => {
    const t = i / 4 - 1;
    return [Math.sin(i * 1.3) * 0.12, 0.5 + 0.5 * (1 - t * t), t * (length + 1), 0.95 - 0.12 * t];
  }), 9, [0.42, 0.33, 0.26]);
  for (let i = 0; i < 7; i++) s.limb([[Math.cos(i * 2.1) * 0.8, 1.2, length - i * 1.1, 0.14], [Math.cos(i * 2.1) * 2, 1.9 + (i % 3) * 0.5, length - i * 0.8, 0.02]], 4, [0.38, 0.3, 0.24]);
  for (let i = 0; i < 9; i++) s.puff([Math.sin(i * 2.4) * 0.7, 1.15, i * 4 - length + 2], [0.5, 0.2, 0.8], i + 5, [0.36, 0.46, 0.24]);
  for (let i = 0; i < 6; i++) s.limb([[0, 0.7, -length, 0.3], [Math.sin(i * 1.05) * 2.1, 0.7 + Math.cos(i * 1.05) * 1.6, -length - 1.4, 0.03]], 4, [0.34, 0.27, 0.22]);
  return s;
}

function campfire() {
  const s = new Shape();
  for (let i = 0; i < 7; i++) s.ball(Math.sin(i * 0.9) * 0.55, 0.05, Math.cos(i * 0.9) * 0.55, 0.16, 0.13, 0.16, '#7d7875', { rows: 3, sides: 5 });
  return s
    .box(0, 0.1, 0, 0.9, 0.13, 0.13, BARK, { yaw: 0.4 }).box(0, 0.16, 0, 0.9, 0.13, 0.13, BARK, { yaw: 1.7 })
    .tube(0, 0.15, 0, 0.26, 0, 0.75, 5, '#ff8c32', { glow: 1.3, sway: 1.4 }).tube(0.06, 0.15, 0.05, 0.14, 0, 0.5, 5, '#ffe08a', { glow: 1.6, sway: 1.2 });
}

function tent(hex) {
  const s = new Shape();
  const [a, b] = [[-1, 0, -1.2], [1, 0, -1.2]];
  const [c, d] = [[-1, 0, 1.2], [1, 0, 1.2]];
  const [e, f] = [[0, 1.5, -1.2], [0, 1.5, 1.2]];
  const color = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const faces = [[c, d, f], [b, a, e], [a, c, f], [a, f, e], [d, b, e], [d, e, f]];
  for (const [p, q, r] of faces) s.triangle(p, q, r, color);
  return s.box(0, 0.45, 1.19, 0.6, 0.9, 0.06, '#3a2f2c');
}

/** A sleeping mat with a pillow at the far end. White, to be tinted. */
function mat() {
  return new Shape().box(0, 0.05, 0, 0.82, 0.1, 1.55, '#ffffff').box(0, 0.11, 0.12, 0.84, 0.08, 1.1, '#e2e2e2')
    .box(0, 0.16, -0.58, 0.56, 0.14, 0.3, '#fffaf0');
}

function anvil() {
  return new Shape().tube(0, -0.2, 0, 0.34, 0.3, 0.65, 7, BARK).box(0, 0.55, 0, 0.3, 0.22, 0.34, '#5d6068')
    .box(0, 0.72, 0, 0.34, 0.16, 0.8, '#7a7f88').tube(0, 0.72, 0.38, 0.1, 0, 0.34, 5, '#7a7f88', { pitch: Math.PI / 2 });
}

/** One half of the gate on the Mickle bridge. It hangs on a hinge at the origin and reaches toward +x. */
function gateLeaf() {
  const s = new Shape();
  for (let i = 0; i < 5; i++) s.box(0.24 + i * 0.4, 1.05 + 0.06 * (i % 2), 0, 0.34, 1.95 + 0.12 * (i % 2), 0.1, i % 2 ? '#6b4c36' : '#7c5c40');
  return s.box(1.02, 0.5, 0.08, 2, 0.16, 0.08, '#4d4440').box(1.02, 1.6, 0.08, 2, 0.16, 0.08, '#4d4440');
}

/** What the gate hangs on: two stone posts with a beam across, a lamp and a warning in red. */
function gatePosts() {
  const s = new Shape();
  for (const side of [-1, 1]) {
    s.box(side * 2.45, 1, 0, 0.7, 5, 0.8, '#7f7a78').box(side * 2.45, 3.55, 0, 0.9, 0.22, 1, '#8f8a86')
      .box(side * 2.45, 2.55, 0.5, 0.26, 0.34, 0.24, '#ffd98a', { glow: 1 });
  }
  return s.box(0, 3.3, 0, 4.6, 0.26, 0.34, BARK).box(0, 2.95, 0, 1.5, 0.42, 0.08, '#e9dcc0').box(0, 2.95, 0.05, 1.1, 0.07, 0.03, '#a5543c').box(0, 2.95, -0.05, 1.1, 0.07, 0.03, '#a5543c');
}

/** Weapons are held at the origin and point up. */
export const WEAPONS = {
  sword: new Shape().box(0, 0.02, 0, 0.05, 0.16, 0.05, BARK).box(0, 0.11, 0, 0.26, 0.055, 0.08, '#e0b84a').box(0, 0.46, 0, 0.1, 0.66, 0.035, '#e6edf2').tube(0, 0.79, 0, 0.06, 0, 0.12, 4, '#e6edf2'),
  stick: new Shape().tube(0, -0.1, 0, 0.035, 0.05, 0.85, 5, '#7c5c40', { bendX: 0.06 }),
};

/** The copper door, set in a rock face. Faces +z. */
function mineDoor() {
  return new Shape()
    .ball(0, 1.5, -2.6, 5, 5.6, 3, '#6f6a70', { lump: 0.35, rows: 6, sides: 10 })
    .ball(-3.2, 0.2, -1, 1.7, 1.5, 1.5, '#77727a', { lump: 0.4 }).ball(3.3, 0.3, -1.1, 1.6, 1.9, 1.5, '#68636a', { lump: 0.4 })
    .box(0, 1, 0.1, 2.2, 2.4, 0.9, '#57525a').box(0, 0.9, 0.56, 1.5, 2, 0.14, '#b9683e')
    .box(0, 1.5, 0.65, 1.5, 0.12, 0.05, '#8a4a2c').box(0, 0.35, 0.65, 1.5, 0.12, 0.05, '#8a4a2c')
    .ball(-0.13, 0.98, 0.64, 0.15, 0.11, 0.03, '#241a18', { roll: 0.5, rows: 3, sides: 6 }).ball(0.13, 0.98, 0.64, 0.15, 0.11, 0.03, '#241a18', { roll: -0.5, rows: 3, sides: 6 })
    .box(-1.5, 1.9, 0.75, 0.3, 0.4, 0.3, '#ffd98a', { glow: 1.2 }).box(1.5, 1.9, 0.75, 0.3, 0.4, 0.3, '#ffd98a', { glow: 1.2 });
}

function bench() {
  return new Shape().box(0, 0.45, 0, 1.9, 0.12, 0.55, '#9a734d').box(0, 0.85, -0.26, 1.9, 0.4, 0.1, '#9a734d')
    .box(-0.75, 0.2, 0, 0.14, 0.5, 0.5, BARK).box(0.75, 0.2, 0, 0.14, 0.5, 0.5, BARK);
}

function fence() {
  return new Shape().box(-1, 0.45, 0, 0.14, 1.1, 0.14, '#7c5c40').box(0, 0.75, 0, 2.1, 0.12, 0.08, '#8d6a4a').box(0, 0.4, 0, 2.1, 0.12, 0.08, '#8d6a4a');
}

function waterfall(drop) {
  const s = new Shape();
  for (let i = 0; i < 9; i++) {
    const z = (i - 4) * 0.95;
    s.box(1.2 + Math.sin(i * 1.7) * 0.25, drop / 2 - 0.5, z, 0.5, drop, 1, '#9cc8d4', { sway: -1 });
  }
  return s.ball(3, 0.1, 0, 3, 0.5, 5.2, '#e8f4f6', { rows: 4, sides: 9, lump: 0.3 });
}

/** Every kind of scenery: how to build it and whether it casts shadows. */
export const SCENERY = {
  ...TREE_SHAPES, ...UNDERGROWTH,
  rock0: new Shape().ball(0, 0.25, 0, 1, 0.8, 0.9, '#8a8588', { lump: 0.5, rows: 4, sides: 7 }).puff([0.1, 0.88, 0], [0.55, 0.14, 0.5], 3, [0.42, 0.52, 0.26], { rough: 0.4 }),
  rock1: new Shape().ball(-0.2, 0.3, 0, 0.75, 1.15, 0.6, '#837e84', { lump: 0.45, rows: 4, sides: 6, roll: 0.35 }).ball(0.6, 0.1, 0.3, 0.55, 0.5, 0.5, '#8f8a8a', { lump: 0.5, rows: 3, sides: 6 }),
  sitter: new Shape().ball(0, 1.3, 0, 0.9, 2.1, 0.75, '#85808a', { lump: 0.35, rows: 5, sides: 7, pitch: 0.3 }).ball(0.1, 2.5, 0.75, 0.25, 0.1, 0.1, '#6e8a4c', { rows: 3 }),
  hutA: hut('#e9dcc0', '#b98f4e', '#3f6f78'), hutB: hut('#d9c7a8', '#9a7f58', '#a5543c'), hutC: hut('#e6d3cb', '#a8884a', '#5d7a44'),
  homeWalls: homeWalls(), homeRoof: homeRoof(), lamp: lamp(), well: well(), bridge: bridge(23, 2.3, 2.4, 30), footbridge: bridge(12, 1.5, 1, 18), logBridge: logBridge(19), gateLeaf: gateLeaf(), gatePosts: gatePosts(),
  campfire: campfire(), tent: tent('#c2603f'), mat: mat(), anvil: anvil(), mineDoor: mineDoor(), bench: bench(), fence: fence(),
  falls: waterfall(25), ...FERRY_SHAPES, ...CITY_SHAPES, ...HOLLOW_SHAPES, ...CROP_SHAPES, ...FARM_SHAPES, ...VILLAGE_SHAPES,
  apples: new Shape().ball(0, 0.16, 0, 0.17, 0.16, 0.17, '#d8402f', { rows: 4, sides: 6 }).tube(0, 0.28, 0, 0.02, 0.02, 0.1, 3, BARK),
};
const small = ['fern', 'tussock', 'cattail', 'heather', 'toadstool', 'glowcap', 'tuft', 'daisies', 'bells', 'spires'];
const castsNone = (name) => small.includes(name) || CROPS_WITHOUT_SHADOW.includes(name) || name.endsWith('Far') || name === 'falls' || name === 'homeRoof';
export const NO_SHADOW = new Set(Object.keys(SCENERY).filter(castsNone));
/** How far the shader may bend each plant out of shape. Small plants need a larger value. */
export const WARP = Object.fromEntries([
  ...Object.keys(TREE_SHAPES).map((name) => [name, 1]),
  ...Object.keys(UNDERGROWTH).filter((name) => !['tuft', 'log', 'stump'].includes(name)).map((name) => [name, small.includes(name) ? 5 : 2.5]),
  ...Object.entries(CROP_WARP),
]);
