/**
 * The mountain range and the ways through it, as pure functions of position. The range runs
 * from the north edge of the world to the south edge along a crooked line: nearly east to west
 * at its northern end, north to south for most of the way, and off to the south-west past the
 * Gap. Its middle is a wall of rock. There are three ways past: the Gap in the south, where the range sinks; the
 * Cold Stair, a narrow path over the top; and the mine behind Tinker's Door.
 */

import { clamp, course, lerp, smoothstep } from '../core/math.js';
import { valueNoise } from '../core/rng.js';

const bend = (z, long, salt) => 2 * valueNoise(z / long, 0.5, salt) - 1;
/** It keeps to the drawn line at the Cold Stair and the mine, which are built along it. */
const calm = (z) => Math.min(smoothstep(250, 900, Math.abs(z - 2320)), smoothstep(150, 800, Math.abs(z + 520)));
/** The highest line of the range, `x` at each `z`. */
export const crest = course(
  [[-6000, -200], [-4700, 1700], [-3900, 2850], [-3000, 3700], [-2000, 4300], [-1100, 4520], [-200, 4430], [900, 4250], [1900, 4560], [2750, 4640], [3700, 4980], [4600, 4900], [5300, 4560], [6000, 3950], [6800, 3000], [8000, 1700]],
  (z) => calm(z) * (150 * bend(z, 520, 54) + 70 * bend(z, 210, 55) + 30 * bend(z, 90, 56)),
);
/** A slanting range is wider from west to east than it is across. This says how much. */
export const lean = (z) => Math.hypot(1, (crest(z + 60) - crest(z - 60)) / 120);
/** Metres from the crest to the foot, on both sides. */
export const FOOT = 950;
/** Half the width of the summit, and of the walls of rock that hold it up. */
const SUMMIT = 150;
const WALL = { wide: 40, high: 260 };

/** The Gap runs west to east along z = gapZ(x). */
export const GAP_Z = 5300;
export const gapZ = (x) => GAP_Z + 110 * Math.sin((x - 4200) / 260);

/** Tinker's Door is at the end of a crooked cleft that runs into the west face. */
export const DOOR_Z = -520;
export const DOOR_X = crest(DOOR_Z) - 560;
export const CLEFT_MOUTH_X = DOOR_X - 380;
export const cleftZ = (x) => DOOR_Z + 55 * Math.sin((x - DOOR_X) / 75);

/** The corners of the Cold Stair, west to east: metres from the crest, z, and height (null: the land's). */
export const STAIR = [
  [-1080, 2300, null], [-860, 2340, 60], [-700, 2200, 125], [-590, 2420, 195], [-460, 2230, 265], [-340, 2410, 240],
  [-230, 2220, 325], [-120, 2430, 415], [-20, 2240, 505], [70, 2380, 585], [170, 2220, 545], [270, 2400, 430],
  [370, 2250, 475], [490, 2380, 340], [630, 2220, 225], [790, 2340, 120], [1010, 2300, null],
].map(([d, z, y]) => ({ x: crest(z) + d, z, y }));

/**
 * What the range adds to the land at a point.
 * @param {number} peaks height of the jagged mountains here, if there were no ways through
 */
export function rangeRise(x, z, peaks) {
  const d = Math.abs(x - crest(z)) / lean(z);
  if (d >= FOOT) return 0;
  const rise = 1 - smoothstep(SUMMIT, FOOT, d);
  const gap = Math.abs(z - gapZ(x));
  // Toward the Gap the mountains get smaller, and past it they grow again.
  const low = 1 - 0.5 * smoothstep(3400, 4900, z) * (1 - smoothstep(5700, 6400, z));
  const wall = WALL.high * (1 - smoothstep(SUMMIT, SUMMIT + WALL.wide, d)) * smoothstep(60, 140, gap);
  return rise * peaks * low * lerp(0.015, 1, smoothstep(50, 430, gap)) + wall * low;
}

/** The heights along the Cold Stair, by metres from the crest. The ends are low ground. */
const PROFILE = STAIR.map((corner, i) => ({ d: corner.x - crest(corner.z), y: corner.y ?? (i ? 15 : 40) }));

/**
 * Round the Cold Stair the mountains make a saddle: the rock stands only a little higher than
 * the path, so that you see the sky, and is too broken to walk over.
 */
export function cutSaddle(x, z, h) {
  const d = x - crest(z);
  const weight = (1 - smoothstep(170, 480, Math.abs(z - 2320))) * (1 - smoothstep(720, 960, Math.abs(d)));
  if (weight <= 0) return h;
  const i = clamp(PROFILE.findIndex((corner) => corner.d > d), 1, PROFILE.length - 1);
  const [a, b] = [PROFILE[i - 1], PROFILE[i]];
  const level = lerp(a.y, b.y, clamp((d - a.d) / (b.d - a.d), 0, 1));
  const crags = 8 + 60 * valueNoise(x / 38, z / 38, 52) ** 2 + 26 * valueNoise(x / 13, z / 13, 53);
  return lerp(h, level + crags * (1 - smoothstep(700, 900, Math.abs(d))), weight);
}

/** The floor of the cleft is cut out of whatever stands there. */
export function cutCleft(x, z, h, floorAt) {
  if (x < CLEFT_MOUTH_X - 60 || x > DOOR_X + 14) return h;
  const gap = Math.abs(z - cleftZ(x));
  if (gap > 34) return h;
  const floor = lerp(floorAt(CLEFT_MOUTH_X - 60, cleftZ(CLEFT_MOUTH_X - 60)), 46, smoothstep(CLEFT_MOUTH_X - 60, DOOR_X, x));
  // Behind the door the rock stands straight up again.
  const open = smoothstep(9, 26, gap);
  return lerp(h, lerp(floor, h, open), 1 - smoothstep(DOOR_X + 5, DOOR_X + 12, x));
}

/** True among the mountains, where a slope can be too steep to climb. */
export const inRange = (x, z) => Math.abs(x - crest(z)) < FOOT * lean(z);

/** From 0 to 1: how deep the snow lies at this height. */
export const snowAt = (y) => clamp((y - 300) / 120, 0, 1);
