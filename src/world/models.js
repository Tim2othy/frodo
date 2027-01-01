/** Scenery, built from simple solids. Everything stands on y = 0. */

import { TAU } from '../core/math.js';
import { Shape } from '../gfx/shapes.js';
import { FERRY_SHAPES } from './raft.js';

const BARK = '#5b4436';

function roundTree(apples) {
  const s = new Shape()
    .tube(0, -0.3, 0, 0.26, 0.15, 2.3, 6, BARK, { bendX: 0.15 })
    .ball(0.1, 3, 0, 1.5, 1.15, 1.4, '#ffffff', { lump: 0.3, sway: 1 })
    .ball(-0.7, 2.45, 0.5, 0.95, 0.75, 0.9, '#e8e8e8', { lump: 0.3, sway: 1 })
    .ball(0.8, 2.5, -0.5, 0.9, 0.7, 0.95, '#d8d8d8', { lump: 0.3, sway: 1 });
  for (let i = 0; apples && i < 9; i++) {
    const a = i * 2.4;
    s.ball(Math.sin(a) * 1.35, 2.3 + (i % 4) * 0.3, Math.cos(a) * 1.3, 0.13, 0.13, 0.13, '#d8402f', { rows: 3, sides: 5, sway: 1 });
  }
  return s;
}

function pine() {
  const s = new Shape().tube(0, -0.3, 0, 0.24, 0.16, 1.5, 6, BARK);
  [[0.9, 1.5, 2], [2.1, 1.15, 1.8], [3.3, 0.8, 1.7]].forEach(([y, r, h], i) =>
    s.tube(0, y, 0, r, 0, h, 7, ['#dcdcdc', '#eeeeee', '#ffffff'][i], { sway: 0.5 + i * 0.4, yaw: i }));
  return s;
}

function deadTree() {
  const s = new Shape().tube(0, -0.3, 0, 0.22, 0.1, 2.6, 6, '#7d7068', { bendX: 0.3 });
  [[1.1, 0.9, 0.6], [1.6, -1, 2.4], [2, 0.8, 4.2], [1.4, 0.7, 5.3]].forEach(([y, roll, yaw]) =>
    s.tube(0.1, y, 0, 0.09, 0.02, 1.2, 4, '#877a70', { roll, yaw }));
  return s;
}

/** A Creepwood tree: bent, bare, with a knot-hole that glows at night. */
function creepTree() {
  const s = new Shape()
    .tube(0, -0.4, 0, 0.62, 0.3, 2.4, 7, '#3a3338', { bendX: 0.5 })
    .tube(0.5, 1.9, 0, 0.32, 0.14, 2.2, 6, '#3f383c', { bendX: -0.7, bendZ: 0.3 })
    .ball(0.24, 1.2, 0.46, 0.13, 0.2, 0.08, '#e0b84a', { glow: 0.5, rows: 3, sides: 6 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    s.tube(0, 0.15, 0, 0.2, 0.04, 1.2, 4, '#332d31', { roll: 1.75, yaw: a });
    s.tube(0, 3.3 + (i % 3) * 0.3, 0.1, 0.11, 0.02, 1.7, 4, '#3a3338', { roll: 0.9 + (i % 2) * 0.4, yaw: a + 0.4 });
  }
  return s.ball(0, 4.5, 0.2, 1.3, 0.5, 1.2, '#4b5a4c', { lump: 0.6, sway: 1 }).ball(0.9, 4, -0.4, 0.9, 0.35, 0.8, '#42504a', { lump: 0.6, sway: 1 });
}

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

function bridge(length) {
  const s = new Shape();
  const planks = 30;
  for (let i = 0; i < planks; i++) {
    const t = ((i + 0.5) / planks) * 2 - 1;
    const y = 1.3 + 2.4 * (1 - t * t);
    const pitch = Math.atan((4.8 * t) / length);
    s.box(0, y - 0.1, t * length, 4.6, 0.2, (length * 2) / planks - 0.12, i % 3 ? '#8d6a4a' : '#7c5c40', { pitch });
    for (const side of [-2.2, 2.2]) {
      if (i % 3 === 0) s.box(side, y + 0.45, t * length, 0.18, 1, 0.18, '#6b4c36');
      s.box(side, y + 0.85, t * length, 0.12, 0.12, (length * 2) / planks, '#7c5c40', { pitch });
    }
    if (i % 6 === 3) s.box(0, y - 2.6, t * length, 4, 4.8, 0.5, '#7f7a78');
  }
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

/** One clump of a thicket, a little taller than small folk. */
function thicketClump() {
  const s = new Shape()
    .ball(0, 0.6, 0, 1.25, 0.85, 1.15, '#dcdcdc', { lump: 0.5, sway: 0.5 })
    .ball(0.45, 1.05, -0.3, 0.8, 0.6, 0.75, '#ffffff', { lump: 0.5, sway: 0.8 });
  for (let i = 0; i < 5; i++) s.tube(Math.sin(i * 1.26) * 0.7, 0.7, Math.cos(i * 1.26) * 0.7, 0.2, 0, 1.05, 4, i % 2 ? '#f4f4f4' : '#c4c4c4', { roll: -Math.sin(i * 1.26) * 0.45, pitch: Math.cos(i * 1.26) * 0.45, sway: 1 });
  return s;
}

const tuft = () => {
  const s = new Shape();
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7;
    const [x, z] = [Math.sin(a) * 0.1, Math.cos(a) * 0.1];
    const [dx, dz] = [Math.cos(a) * 0.05, -Math.sin(a) * 0.05];
    const tip = [x * 2.6, 0.34 + (i % 2) * 0.12, z * 2.6, 2];
    for (const flip of [1, -1]) s.triangle([x - dx * flip, 0, z - dz * flip], [x + dx * flip, 0, z + dz * flip], tip, [1, 1, 1]);
  }
  return s;
};

const flower = () => new Shape().tube(0, 0, 0, 0.02, 0.02, 0.3, 3, '#6b8a3c', { sway: 1.6 }).ball(0, 0.34, 0, 0.1, 0.07, 0.1, '#ffffff', { rows: 3, sides: 5, sway: 1.8 });

/** Every kind of scenery: how to build it and whether it casts shadows. */
export const SCENERY = {
  round: roundTree(false), apple: roundTree(true), pine: pine(), dead: deadTree(), creep: creepTree(),
  roundFar: new Shape().tube(0, 0, 0, 0.2, 0.2, 1.8, 3, BARK).ball(0, 2.8, 0, 1.6, 1.3, 1.6, '#efefef', { rows: 3, sides: 5 }),
  pineFar: new Shape().tube(0, 0.6, 0, 1.45, 0, 4.3, 5, '#e6e6e6'),
  bush: new Shape().ball(0, 0.35, 0, 0.75, 0.55, 0.7, '#ffffff', { lump: 0.4, sway: 0.6 }),
  thicket: thicketClump(), thicketFar: new Shape().ball(0, 0.7, 0, 1.3, 1, 1.25, '#eeeeee', { rows: 3, sides: 5, lump: 0.3 }),
  rock: new Shape().ball(0, 0.25, 0, 1, 0.8, 0.9, '#8a8588', { lump: 0.5, rows: 4, sides: 7 }),
  sitter: new Shape().ball(0, 1.3, 0, 0.9, 2.1, 0.75, '#85808a', { lump: 0.35, rows: 5, sides: 7, pitch: 0.3 }).ball(0.1, 2.5, 0.75, 0.25, 0.1, 0.1, '#6e8a4c', { rows: 3 }),
  hutA: hut('#e9dcc0', '#b98f4e', '#3f6f78'), hutB: hut('#d9c7a8', '#9a7f58', '#a5543c'), hutC: hut('#e6d3cb', '#a8884a', '#5d7a44'),
  homeWalls: homeWalls(), homeRoof: homeRoof(), lamp: lamp(), well: well(), bridge: bridge(23),
  campfire: campfire(), tent: tent('#c2603f'), mat: mat(), anvil: anvil(), mineDoor: mineDoor(), bench: bench(), fence: fence(),
  falls: waterfall(25), tuft: tuft(), flower: flower(), ...FERRY_SHAPES,
  apples: new Shape().ball(0, 0.16, 0, 0.17, 0.16, 0.17, '#d8402f', { rows: 4, sides: 6 }).tube(0, 0.28, 0, 0.02, 0.02, 0.1, 3, BARK),
};
export const NO_SHADOW = new Set(['tuft', 'flower', 'roundFar', 'pineFar', 'thicketFar', 'falls', 'homeRoof']);
