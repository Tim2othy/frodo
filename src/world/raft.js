/** Shapes of the ferry: the raft, its rope, the landing stages and a shelter to wait in. */

import { TAU, clamp, lerp } from '../core/math.js';
import { hash2 } from '../core/rng.js';
import { Shape } from '../gfx/shapes.js';
import { RAFT, STAGE } from './land.js';

const PLANKS = ['#9a7650', '#8d6a4a', '#a58258', '#7c5c40'];
const TIMBER = '#6b4c36';
const WET_WOOD = '#4f3c30';
const HEMP = '#cdb07a';
const MOSS = '#6e8a4c';
/** The rope runs this far to the north of the middle, and this high over the raft's deck. */
export const ROPE = { aside: 2.42, up: 0.92, guides: 3.65 };
/** Where the rope is tied on each bank: metres from the middle of the river, and above the ground. */
export const ROPE_POST = { along: 37.5, up: 1.75, lamp: 2.35 };

/** How far the shelter is turned from the river toward the road. */
export const HUT_TURN = TAU / 7;

const ACROSS = { roll: -TAU / 4 };
const LENGTHWISE = { pitch: TAU / 4 };

/** Turns of rope lying on top of each other. */
function coil(s, x, y, z, radius, turns) {
  for (let i = 0; i < turns; i++) {
    const r = radius - (i % 2) * 0.03;
    s.tube(x + (i % 3) * 0.015, y + i * 0.085, z, r, r * 0.97, 0.08, 9, i % 2 ? HEMP : '#b89a66');
  }
  return s.tube(x, y + turns * 0.085 - 0.03, z, radius * 0.55, radius * 0.55, 0.035, 8, WET_WOOD);
}

function lantern(s, x, y, z) {
  return s.box(x, y, z, 0.2, 0.26, 0.2, '#ffd98a', { glow: 1 }).box(x, y - 0.15, z, 0.26, 0.05, 0.26, '#4d4440')
    .tube(x, y + 0.13, z, 0.2, 0, 0.16, 4, '#4d4440', { yaw: TAU / 8 });
}

/** The raft. Its deck lies at y = 0, it is as long as z, and the rope runs over +x. */
function raft() {
  const s = new Shape();
  const side = RAFT.halfWidth + 0.32;
  for (let i = 0; i < 7; i++) {
    const long = RAFT.halfLength + 0.1 + hash2(i, 1, 3) * 0.28;
    const thick = 0.33 + hash2(i, 2, 3) * 0.06;
    const x = ((i - 3) / 3) * 2.2;
    s.tube(x, -0.48, -long, thick, thick * 0.94, long * 2, 7, i % 2 ? '#6f5540' : '#7a5f47', LENGTHWISE);
    for (const end of [-1, 1]) s.tube(x, -0.48, end * long - 0.01, thick * 0.7, thick * 0.7, 0.03, 7, '#c2a070', LENGTHWISE);
  }
  for (let i = 0; i < 17; i++) {
    const deep = (RAFT.halfLength * 2) / 17;
    const wide = side * 2 + 0.1 + hash2(i, 4, 3) * 0.16;
    // One plank has been replaced, and nobody tried to match it.
    s.box((hash2(i, 5, 3) - 0.5) * 0.08, -0.06, (i - 8) * deep, wide, 0.12, deep - 0.045, i === 11 ? '#c9a878' : PLANKS[(i * 3) % 4]);
  }
  for (const x of [-side, side]) {
    s.box(x, 0.07, 0, 0.15, 0.14, RAFT.halfLength * 2 - 0.1, TIMBER);
    for (const z of [-ROPE.guides, -1.9, 1.9, ROPE.guides]) s.box(x, 0.32, z, 0.13, 0.64, 0.13, TIMBER, { roll: (hash2(z * 10, x, 3) - 0.5) * 0.12 });
    s.box(x, x > 0 ? 0.42 : 0.62, 0, 0.11, 0.09, RAFT.halfLength * 2 - 0.4, PLANKS[1]);
  }
  s.box(-side, 0.36, 0, 0.07, 0.07, RAFT.halfLength * 2 - 0.5, PLANKS[3]);

  // The pulley, with a post that also holds the lantern, and an iron eye at each end for the rope
  s.box(side, 1.15, 0, 0.2, 2.5, 0.2, TIMBER, { roll: 0.03 });
  for (const end of [-1, 1]) {
    s.box(side, 0.4, end * 0.42, 0.11, 1, 0.11, PLANKS[3], { pitch: -end * 0.85 });
    s.box(side, 0.75, end * ROPE.guides, 0.13, 0.4, 0.13, TIMBER).box(side, ROPE.up, end * ROPE.guides, 0.2, 0.2, 0.08, '#5d6068');
  }
  s.tube(side - 0.2, ROPE.up - 0.25, 0, 0.24, 0.24, 0.09, 9, '#b98a54', ACROSS).tube(side - 0.23, ROPE.up - 0.25, 0, 0.07, 0.07, 0.16, 6, '#5d6068', ACROSS);
  s.box(side - 0.42, 2.25, 0, 0.95, 0.1, 0.1, TIMBER).box(side - 0.25, 2.05, 0, 0.42, 0.07, 0.07, TIMBER, { roll: -0.8 });
  s.box(side - 0.8, 2.12, 0, 0.03, 0.2, 0.03, '#4d4440');
  lantern(s, side - 0.8, 1.83, 0);

  // What has gathered on board: a coil, a bucket, a pole for pushing off, and some moss
  coil(s, -1.75, 0, 3.3, 0.36, 4);
  s.tube(-1.85, 0, -3.35, 0.15, 0.2, 0.3, 7, '#8a8f94').tube(-1.85, 0.22, -3.35, 0.16, 0.16, 0.02, 7, '#3d5d66');
  s.tube(-side + 0.14, 0.72, -3.1, 0.045, 0.035, 5.6, 5, '#b08a58', { pitch: TAU / 4 - 0.02 });
  for (const z of [-2.6, 1.9]) s.box(-side + 0.07, 0.68, z, 0.26, 0.12, 0.07, HEMP);
  return s.ball(-side, 0.13, 2.7, 0.14, 0.06, 0.4, MOSS, { lump: 0.5, rows: 3 }).ball(side, 0.13, -2.9, 0.13, 0.05, 0.34, MOSS, { lump: 0.5, rows: 3 });
}

/** A landing stage. Water lies at y = 0, the tip at z = 0, and the land toward -z. */
function landingStage() {
  const s = new Shape();
  const { tip, foot, top, end, halfWidth, low, high } = STAGE;
  const at = (z) => lerp(low, high, clamp((-z - (foot - tip)) / (top - foot), 0, 1));
  const slope = Math.atan((high - low) / (top - foot));
  const count = 27;
  const deep = (end - tip) / count;
  const side = halfWidth + 0.16;
  for (let i = 0; i < count; i++) {
    const z = -(i + 0.5) * deep;
    const wide = side * 2 + 0.12 + hash2(i, 7, 3) * 0.22;
    const pitch = -z > foot - tip && -z < top - tip ? slope : 0;
    s.box((hash2(i, 8, 3) - 0.5) * 0.1, at(z) - 0.06, z, wide, 0.12, deep - 0.05, PLANKS[(i * 3 + (i % 5)) % 4], { pitch, yaw: (hash2(i, 9, 3) - 0.5) * 0.035 });
  }
  for (const x of [-side, side]) {
    [-0.3, -3.1, -5.9, -8.7].forEach((z, i) => {
      const above = i ? 0.16 : 0.85;
      s.tube(x * 1.04, -3.4, z, 0.17, 0.14, at(z) + above + 3.4, 7, i % 2 ? '#5f4a3a' : TIMBER, { bendX: x * 0.03 });
      s.tube(x * 1.04, -0.35, z, 0.185, 0.18, 0.55, 7, WET_WOOD);
    });
    for (const turn of [0, 1, 2]) s.tube(x * 1.07, low + 0.32 + turn * 0.085, -0.3, 0.185, 0.185, 0.07, 8, turn % 2 ? HEMP : '#b89a66');
    s.box(x * 0.94, low - 0.24, -1.5, 0.16, 0.24, 3, WET_WOOD).box(x * 0.94, (low + high) / 2 - 0.24, -(top + foot) / 2 + tip, 0.16, 0.24, (top - foot) / Math.cos(slope), WET_WOOD, { pitch: slope });
  }
  for (const z of [-0.3, -3.1, -5.9]) s.box(0, at(z) - 0.3, z, side * 2, 0.2, 0.18, TIMBER);
  // Bundles of old rope take the knock when the raft comes in.
  for (const x of [-0.9, 0.9]) s.tube(x, 0.05, 0.03, 0.1, 0.1, 0.52, 6, '#a98c5c');
  return s.ball(-side, low + 0.02, -2.2, 0.13, 0.05, 0.5, MOSS, { lump: 0.5, rows: 3 }).ball(side, 1.02, -5.1, 0.12, 0.05, 0.4, MOSS, { lump: 0.5, rows: 3 });
}

/** What the rope is tied to. The river lies toward +z. */
function ropePost() {
  const s = new Shape().tube(0, -0.8, 0, 0.24, 0.18, 3.6, 7, TIMBER, { bendZ: -0.16 })
    .tube(0, -0.2, 0, 0.42, 0.3, 0.35, 7, '#8a8588').ball(0.3, 0.02, 0.15, 0.24, 0.2, 0.22, '#77727a', { lump: 0.4 });
  for (let i = 0; i < 4; i++) s.tube(0, ROPE_POST.up - 0.17 + i * 0.09, -0.11, 0.245, 0.245, 0.075, 8, i % 2 ? HEMP : '#b89a66');
  // A stay keeps it from leaning into the river.
  s.tube(0, ROPE_POST.up, -0.1, 0.04, 0.04, 3.4, 5, HEMP, { pitch: -2.05 }).tube(0, -0.3, -3.05, 0.1, 0.08, 0.75, 6, TIMBER, { bendZ: -0.15 });
  s.box(0, 2.62, 0.25, 0.1, 0.1, 1.05, TIMBER).box(0, 2.42, 0.08, 0.08, 0.08, 0.5, TIMBER, { pitch: -0.8 }).box(0, 2.5, 0.68, 0.03, 0.2, 0.03, '#4d4440');
  return lantern(s, 0, 2.2, 0.68);
}

/** A crooked shelter with a bench and a signpost. Its open side looks toward +z. */
function ferryHut() {
  const s = new Shape();
  for (const [x, z, tall, lean] of [[-1.5, 0.7, 2.1, 0.07], [1.5, 0.7, 1.95, 0.03], [-1.5, -0.8, 1.7, 0.05], [1.5, -0.8, 1.5, 0.08]]) {
    s.tube(x, -0.4, z, 0.1, 0.08, tall + 0.4, 6, TIMBER, { bendX: -lean * 3 });
  }
  for (let i = 0; i < 7; i++) {
    const tall = 1.25 + hash2(i, 11, 3) * 0.25;
    s.box(-1.32 + i * 0.44, tall / 2 - 0.02, -0.82, 0.38, tall, 0.07, PLANKS[(i * 3) % 4], { roll: (hash2(i, 12, 3) - 0.5) * 0.09 });
  }
  for (let i = 0; i < 3; i++) s.box(-1.5, 0.3 + i * 0.36, -0.05, 0.07, 0.3, 1.4, PLANKS[i], { pitch: (i - 1) * 0.04 });
  // Shingles, in rows from the low back to the high front, and none of it level
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 6; i++) {
      const x = -1.68 + i * 0.66 + (row % 2) * 0.14;
      s.box(x - 0.12, 1.62 + row * 0.13 - x * 0.07, -1.02 + row * 0.5, 0.62, 0.09, 0.6, ['#8a5a3c', '#7c5040', '#96654a'][(i + row * 2) % 3], { pitch: -0.32, roll: -0.07 + (hash2(i, row, 3) - 0.5) * 0.07 });
    }
  }
  s.ball(-0.9, 1.86, -0.3, 0.55, 0.1, 0.4, MOSS, { lump: 0.5, rows: 3 }).ball(0.8, 1.94, 0.45, 0.35, 0.09, 0.3, '#7d9a55', { lump: 0.5, rows: 3 });
  // A bench, a coil on a peg, a barrel, and a pair of boots that somebody will want back
  s.box(0.05, 0.38, -0.5, 2.6, 0.09, 0.46, '#a58258').box(-1, 0.17, -0.5, 0.12, 0.4, 0.4, TIMBER).box(1.1, 0.17, -0.5, 0.12, 0.4, 0.4, TIMBER);
  s.tube(0.85, 1.02, -0.77, 0.19, 0.19, 0.07, 9, HEMP, LENGTHWISE).tube(0.85, 1.02, -0.76, 0.1, 0.1, 0.08, 8, TIMBER, LENGTHWISE);
  for (const x of [-0.5, -0.32]) s.box(x, 0.1, -0.32, 0.11, 0.24, 0.12, '#4a3a32').box(x, 0.02, -0.25, 0.11, 0.09, 0.24, '#4a3a32');
  s.tube(1.95, -0.1, -0.3, 0.3, 0.27, 0.4, 9, '#8a5a3c').tube(1.95, 0.28, -0.3, 0.27, 0.3, 0.4, 9, '#96654a').tube(1.95, 0.22, -0.3, 0.315, 0.315, 0.07, 9, '#5d6068')
    .tube(1.95, 0.67, -0.3, 0.25, 0.25, 0.02, 9, '#35545c');
  // The signpost: one arm to the raft, one back to the village, each with its picture
  s.tube(2.7, -0.4, 1.5, 0.09, 0.07, 2.5, 6, TIMBER, { bendX: 0.16 });
  const board = (along, y, front, wide, tall, deep, color, roll = 0) =>
    s.box(2.83 + Math.cos(HUT_TURN) * along + Math.sin(HUT_TURN) * front, y, 1.5 - Math.sin(HUT_TURN) * along + Math.cos(HUT_TURN) * front, wide, tall, deep, color, { yaw: HUT_TURN, roll });
  const ink = '#3a2f2c';
  for (const [y, way, color] of [[1.78, -1, '#b08a58'], [1.42, 1, '#9a7650']]) {
    board(way * 0.38, y, 0.1, 0.86, 0.25, 0.06, color);
    board(way * 0.81, y, 0.1, 0.18, 0.18, 0.058, color, TAU / 8);
  }
  board(-0.45, 1.74, 0.14, 0.34, 0.05, 0.02, ink);
  board(-0.45, 1.81, 0.14, 0.03, 0.12, 0.02, ink);
  board(-0.45, 1.86, 0.14, 0.5, 0.02, 0.02, ink);
  board(0.42, 1.39, 0.14, 0.15, 0.1, 0.02, ink);
  board(0.42, 1.455, 0.14, 0.1, 0.1, 0.02, ink, TAU / 8);
  return s;
}

/** These stay solid when they are in front of you, since you are standing on them. */
export const DECKS = new Set(['raft', 'landingStage']);

/** `rope` is one metre of it, along +z. */
export const FERRY_SHAPES = {
  raft: raft(), landingStage: landingStage(), ropePost: ropePost(), ferryHut: ferryHut(),
  rope: new Shape().tube(0, 0, 0, 0.055, 0.055, 1, 5, HEMP, LENGTHWISE),
};
