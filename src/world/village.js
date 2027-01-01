/** Small things that make Puddlewick look lived in: gardens, flower beds, and a signpost at each way out. */

import { TAU, placed } from '../core/math.js';
import { createRng } from '../core/rng.js';
import { Shape } from '../gfx/shapes.js';
import { height, roadEdge } from './land.js';
import { LAMPS, TOWN_HUTS, beside } from './places.js';

/** One beside each road, just inside the fence. `yaw` is the way the road leads. */
export const SIGNPOSTS = [
  { way: 'east', x: 82, z: 1.2, yaw: TAU / 4 }, { way: 'north', x: -0.2, z: -82, yaw: TAU / 2 },
  { way: 'west', x: -82, z: 7.4, yaw: -TAU / 4 }, { way: 'south', x: -14.6, z: 82, yaw: 0 },
];

function signpost() {
  const s = new Shape().tube(0, -0.5, 0, 0.1, 0.08, 2.9, 6, '#6b4c36').tube(0, 2.4, 0, 0.14, 0, 0.18, 6, '#a5543c').ball(0, 0, 0, 0.4, 0.22, 0.4, '#8f8a86', { lump: 0.4 });
  // Boards with a pointed end, all leading the same way
  [[2.05, 0.12, '#e6d3b0'], [1.68, -0.35, '#d9c19a'], [1.32, 0.4, '#e6d3b0']].forEach(([y, yaw, hex]) => {
    const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
    s.box(dx * 0.5, y, dz * 0.5, 0.07, 0.27, 1, hex, { yaw }).tube(dx * 0.98, y, dz * 0.98, 0.135, 0, 0.24, 4, hex, { pitch: Math.PI / 2, yaw });
    for (let i = 0; i < 3; i++) s.box(dx * (0.28 + i * 0.22), y, dz * (0.28 + i * 0.22), 0.09, 0.09 - (i % 2) * 0.03, 0.13, '#5f4a38', { yaw });
  });
  return s;
}

function flowerBed() {
  const s = new Shape().box(0, 0.02, 0, 2.6, 0.26, 1.1, '#6a4d38');
  for (let i = 0; i < 12; i++) s.ball(((i % 6) - 2.5) * 0.52, 0.08, i < 6 ? 0.6 : -0.6, 0.24, 0.16, 0.16, i % 2 ? '#8f8a86' : '#9c9792', { rows: 3, sides: 5 });
  const colors = ['#e8c23f', '#d8583f', '#f4f0e0', '#8f78c8', '#e88aa0'];
  for (let i = 0; i < 17; i++) {
    const [x, z, high] = [((i * 0.618) % 1) * 2.3 - 1.15, ((i * 0.37) % 1) * 0.8 - 0.4, 0.34 + ((i * 7) % 5) * 0.06];
    s.tube(x, 0.1, z, 0.1, 0.02, high, 4, '#6e8a4c', { sway: 0.5 }).ball(x, high + 0.1, z, 0.12, 0.08, 0.12, colors[i % 5], { rows: 3, sides: 6, sway: 0.8 });
  }
  return s;
}

/** Cabbages and beans behind the house. */
function gardenPatch() {
  const s = new Shape().box(0, 0.02, 0, 3, 0.2, 2.2, '#6a4d38');
  for (const z of [-0.7, 0]) {
    for (let i = 0; i < 4; i++) {
      const x = i * 0.7 - 1.05;
      s.tube(x, 0.08, z, 0.12, 0.3, 0.14, 7, '#6e9a5a').ball(x, 0.26, z, 0.17, 0.16, 0.17, (i + (z ? 1 : 0)) % 4 ? '#a9c488' : '#a5708f', { rows: 4, sides: 6 });
    }
  }
  for (let i = 0; i < 3; i++) s.tube(i * 0.9 - 0.9, 0, 0.75, 0.035, 0.03, 1.5, 4, '#8d6a4a').ball(i * 0.9 - 0.9, 0.6, 0.75, 0.26, 0.5, 0.22, '#5f8a42', { lump: 0.5, sway: 0.3 }).ball(i * 0.9 - 0.8, 0.85, 0.95, 0.06, 0.06, 0.06, '#d8583f', { rows: 3, sides: 5 });
  return s;
}

export const VILLAGE_SHAPES = { signpost: signpost(), flowerBed: flowerBed(), gardenPatch: gardenPatch() };

/** @param {object[]} solids gets what you can't walk through */
export function furnishVillage(batches, solids) {
  for (const name of Object.keys(VILLAGE_SHAPES)) batches[name].clear();
  for (const { x, z, yaw } of SIGNPOSTS) {
    batches.signpost.add(placed(x, height(x, z), z, yaw));
    solids.push({ x, z, solid: 0.35 });
  }
  const rng = createRng(77);
  TOWN_HUTS.forEach(([x, z, , size], i) => {
    const hut = { x, z, yaw: Math.atan2(-x, -z) };
    for (const [name, side, out, turn, reach] of [['flowerBed', (i % 2 ? -1 : 1) * 2.5 * size, 3.3 * size, (i % 2 ? -1 : 1) * 0.62, 1.1], ['gardenPatch', (i % 2 ? 1 : -1) * 5.2, -0.6, TAU / 4, 1.7]]) {
      const at = beside(hut, side, out);
      const crowded = roadEdge(at.x, at.z) < reach + 0.5 || LAMPS.some(([lx, lz]) => Math.hypot(lx - at.x, lz - at.z) < reach + 0.5);
      if (rng.next() < 0.25 || crowded) continue;
      batches[name].add(placed(at.x, height(at.x, at.z), at.z, hut.yaw + turn));
    }
  });
}
