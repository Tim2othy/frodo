/** Gnawbone Hollow: what the goblins built, and what they "found". */

import { Shape } from '../gfx/shapes.js';
import { beside, placeById } from './places.js';

const POLE = '#6b4c36';
const IRON = '#4b4a50';

/** Where things stand, as [side, out] from the fire. The track and the bridge are on the far side of the pole. */
const SHELTERS = [[-8.5, -2.5], [-5.5, -8.5], [-7.5, 5]];
const HEAP = [-1.5, 8.2];
const LOOKOUT = [8.5, 4];

export const goblinHeap = (camp = 'goblins') => beside(placeById(camp), ...HEAP);

function pot() {
  const s = new Shape();
  for (const a of [0.3, 2.4, 4.5]) s.limb([[Math.sin(a) * 1.05, -0.1, Math.cos(a) * 1.05, 0.06], [Math.sin(a) * -0.06, 2.15, Math.cos(a) * -0.06, 0.04]], 4, [0.42, 0.3, 0.21]);
  return s.tube(0, 1.1, 0, 0.02, 0.02, 0.95, 3, IRON)
    .ball(0, 0.85, 0, 0.56, 0.44, 0.56, IRON, { rows: 5, sides: 9 }).tube(0, 1.05, 0, 0.5, 0.56, 0.12, 9, '#5c5b62')
    .tube(0, 1.13, 0, 0.47, 0.47, 0.05, 9, '#8a9a4a').tube(0.22, 1.1, 0.1, 0.03, 0.04, 0.62, 4, '#a07c50', { bendX: 0.25 });
}

/** Bent poles with whatever cloth there was. The open end is at +z. */
function shelter() {
  const s = new Shape();
  const cloths = ['#7a6a86', '#a5743c', '#5f7a6a', '#8a4a44', '#b09a66'];
  const rib = (z, tall) => [[-1.15, 0], [-0.8, tall * 0.7], [0, tall], [0.85, tall * 0.66], [1.15, 0]].map(([x, y]) => [x, y, z]);
  const ribs = [rib(-1.3, 0.85), rib(-0.4, 1.25), rib(0.5, 1.4), rib(1.2, 1.3)];
  const tone = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 4; k++) {
      const [a, b, c, d] = [ribs[i][k], ribs[i][k + 1], ribs[i + 1][k + 1], ribs[i + 1][k]];
      const color = tone(cloths[(i * 3 + k * 2) % 5]);
      s.leaf(a, b, c, color).leaf(a, c, d, color);
    }
  }
  for (const r of [ribs[0], ribs[3]]) s.limb(r.map((p) => [...p, 0.05]), 4, [0.42, 0.3, 0.21]);
  for (let k = 0; k < 3; k++) s.leaf(ribs[0][k], ribs[0][k + 1], ribs[0][4], tone(cloths[1]));
  return s.box(0, 0.06, -0.1, 1.5, 0.12, 2, '#9a8a58');
}

/** Single boots, spoons, a cart wheel, and a very good chair leg. */
function oddsAndEnds() {
  const s = new Shape()
    .ball(0, 0.05, 0, 1.35, 0.5, 1.15, '#6d5c48', { lump: 0.35, rows: 4, sides: 9 })
    .ball(-0.35, 0.45, 0.1, 0.62, 0.38, 0.55, '#8a7a5c', { lump: 0.4, rows: 4, sides: 7 });
  const wheel = [0.85, 0.7, 0.35];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const at = (r, b) => [wheel[0] + Math.sin(b) * r, wheel[1] + Math.cos(b) * r * 0.88, wheel[2] - Math.cos(b) * r * 0.45];
    s.limb([[...at(0.72, a), 0.06], [...at(0.72, a + Math.PI / 4), 0.06]], 4, [0.52, 0.38, 0.26]);
    if (i % 2) s.limb([[...at(0, a), 0.05], [...at(0.7, a), 0.035]], 4, [0.58, 0.44, 0.3]);
  }
  for (const [x, y, z, yaw, hex] of [[-0.9, 0.42, 0.55, 0.4, '#7a4a34'], [0.15, 0.62, 0.55, 2.2, '#4a3a42'], [-0.5, 0.86, -0.1, 4, '#8a5a3c'], [-1.15, 0.2, -0.5, 5.2, '#5d6a4a']]) {
    s.box(x, y, z, 0.17, 0.12, 0.4, hex, { yaw }).tube(x - Math.sin(yaw) * 0.12, y, z - Math.cos(yaw) * 0.12, 0.09, 0.1, 0.3, 6, hex);
  }
  for (const [x, z, roll] of [[0.05, 0.3, 0.5], [0.4, -0.35, -0.6], [-0.75, -0.35, 0.9]]) {
    s.tube(x, 0.5, z, 0.025, 0.02, 0.5, 4, '#c6ccd2', { roll }).ball(x - Math.sin(roll) * 0.55, 0.5 + Math.cos(roll) * 0.55, z, 0.09, 0.12, 0.04, '#dde2e6', { roll, rows: 3, sides: 6 });
  }
  return s.box(-0.4, 0.8, -0.4, 0.1, 0.75, 0.1, '#a8744a', { roll: 0.5 }).box(0.2, 0.5, -0.75, 0.5, 0.36, 0.36, '#9a734d', { yaw: 0.4, roll: 0.2 });
}

/** A crooked pole to look out from, with rungs, a basket and a flag that was a shirt. */
function lookout() {
  const s = new Shape().limb([[0, -0.4, 0, 0.16], [0.12, 2, 0.04, 0.14], [0.02, 4, -0.03, 0.12], [0.1, 6.4, 0, 0.06]], 6, [0.42, 0.3, 0.21]);
  for (let i = 0; i < 8; i++) s.box(0.06, 0.55 + i * 0.5, 0, 0.72 - i * 0.03, 0.07, 0.07, i % 3 ? '#8d6a4a' : POLE, { roll: Math.sin(i * 2.3) * 0.14, yaw: Math.sin(i) * 0.3 });
  s.tube(0.04, 4.45, 0, 0.5, 0.66, 0.62, 8, '#a08050').tube(0.04, 4.95, 0, 0.7, 0.7, 0.1, 8, '#7c5c40');
  const cloth = [0.62, 0.3, 0.26];
  return s.leaf([0.1, 6.3, 0], [0.1, 5.7, 0], [1.1, 5.95, 0.1, 0.8], cloth).leaf([0.1, 6.3, 0], [1.1, 5.95, 0.1, 0.8], [0.95, 6.35, 0.05, 0.8], cloth)
    .leaf([0.4, 5.84, 0.03, 0.4], [0.7, 5.5, 0.03, 0.9], [0.72, 5.87, 0.06, 0.6], [0.7, 0.6, 0.4]);
}

export const HOLLOW_SHAPES = { goblinPot: pot(), goblinShelter: shelter(), goblinHeap: oddsAndEnds(), goblinPole: lookout() };
/** A small bundle with a knot, for whatever they have just taken. */
export const BUNDLE = new Shape().ball(0, 0.16, 0, 0.18, 0.16, 0.17, '#a5743c', { lump: 0.2, rows: 4, sides: 7 }).tube(0, 0.28, 0, 0.03, 0.09, 0.12, 5, '#c9b98a');

/** @param {(name:string, x:number, z:number, yaw?:number, size?:number, solid?:number) => void} put @param {(x:number, z:number) => void} fire */
export function furnishHollow(put, fire, camp = 'goblins') {
  const hollow = placeById(camp);
  fire(hollow.x, hollow.z);
  put('goblinPot', hollow.x, hollow.z, hollow.yaw, 1, 1);
  SHELTERS.forEach((spot, i) => {
    const { x, z } = beside(hollow, ...spot);
    put('goblinShelter', x, z, Math.atan2(hollow.x - x, hollow.z - z) + (i - 1) * 0.3, 1, 1.2);
  });
  const heap = goblinHeap(camp);
  put('goblinHeap', heap.x, heap.z, hollow.yaw + 2.6, 1, 1.2);
  const pole = beside(hollow, ...LOOKOUT);
  put('goblinPole', pole.x, pole.z, hollow.yaw + 0.7, 1, 0.3);
}
