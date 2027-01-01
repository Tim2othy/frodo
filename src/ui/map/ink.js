/** Pens and inks: lines, hills, trees and everything else that is drawn many times on the map. */

import { clamp } from '../../core/math.js';

export const INK = '#4a3220';
export const RED = '#b0301f';
export const BLUE = '#3d6173';
export const FADED = 'rgba(74, 50, 32, 0.34)';
export const SERIF = "'Hoefler Text', 'Palatino Linotype', Palatino, Georgia, serif";

const WATER_TINT = '#b4d3d3';
const LEAF_TINTS = { round: '#c3cb8b', fir: '#a3b583', old: '#98a873', gnarled: '#a59d8c' };
const ROCK_TINTS = { light: '#ead9b1', shade: '#bd9f7c', snow: '#f8f1e0' };
const FAINT_ROCK_TINTS = { light: '#e6d3a4', shade: '#dac391', snow: '#e9d9b0' };

export function stroke(g, points, color, width, dash = []) {
  g.setLineDash(dash);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.stroke();
}

export function fillShape(g, points, color) {
  g.fillStyle = color;
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.closePath();
  g.fill();
}

/** The same line, `off` pixels to its left. */
export function besideLine(path, off) {
  return path.map(([x, y], i) => {
    const [a, b] = [path[Math.max(0, i - 2)], path[Math.min(path.length - 1, i + 2)]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [x + ((b[1] - a[1]) / long) * off, y - ((b[0] - a[0]) / long) * off];
  });
}

/**
 * Rivers, each a path of `[x, y, width]`. All banks come first and then all water, so that
 * rivers flow into each other.
 */
export function drawWater(g, rivers) {
  g.setLineDash([]);
  for (const [color, edge, least] of [[INK, 0.9, 1.1], [WATER_TINT, -0.5, 0]]) {
    g.fillStyle = color;
    g.beginPath();
    for (const path of rivers) {
      const half = path.map(([, , wide]) => Math.max(wide / 2 + edge, least));
      const banks = [1, -1].map((side) => besideLine(path, side).map(([x, y], i) => [path[i][0] + (x - path[i][0]) * half[i], path[i][1] + (y - path[i][1]) * half[i]]));
      [...banks[0], ...banks[1].reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
    }
    g.fill();
  }
}

/** The coast, and the lines that old mapmakers let run out into the sea. */
export function drawCoast(g, shore) {
  stroke(g, shore, INK, 1.7);
  for (const [off, alpha] of [[4, 0.6], [9, 0.42], [16, 0.28], [25, 0.16]]) {
    stroke(g, besideLine(calmLine(shore, Math.round(off / 3)), -off), `rgba(61, 97, 115, ${alpha})`, 0.9);
  }
}

/** Takes small wiggles out of a line. */
function calmLine(path, reach) {
  return path.map((_, i) => {
    const part = path.slice(Math.max(0, i - reach), i + reach + 1);
    return [0, 1].map((axis) => part.reduce((sum, point) => sum + point[axis], 0) / part.length);
  });
}

/** Big roads are two lines with pale ground between them, small ones are dashes. */
export function drawRoads(g, roads, scale) {
  const wide = Math.max(3.1, 5.4 * scale);
  for (const { path, size } of roads) if (size !== 'big') stroke(g, path, INK, clamp(2 * scale, 1, 2.4), [3.5, 3]);
  for (const [color, width] of [[INK, wide], ['#efdcae', wide - 2]]) {
    for (const { path, size } of roads) if (size === 'big') stroke(g, path, color, width);
  }
}

/** One plant, inkHill or mountain. `size` is its height in pixels, `seed` from 0 to 1 tells it from others. */
export function drawGlyph(g, { kind, seed }, x, y, size, faint = false) {
  if (kind === 'peak') inkPeak(g, x, y, size, seed, faint);
  else if (kind === 'hill') inkHill(g, x, y, size);
  else if (kind === 'reeds') inkReeds(g, x, y, size);
  else if (kind === 'tuft') for (const side of [-1, 0, 1]) stroke(g, [[x + side * size * 0.2, y], [x + side * size * 0.5, y - size * (1 - Math.abs(side) * 0.3)]], INK, 0.7);
  else if (kind === 'gnarled') inkGnarled(g, x, y, size, seed, faint);
  else if (kind === 'fir') inkFir(g, x, y, size);
  else inkLeafy(g, x, y, size, seed, kind);
}

/** A color that thins out toward the foot of a mountain. */
function fadingDown(g, foot, tall, color) {
  const paint = g.createLinearGradient(0, foot - tall * 0.35, 0, foot);
  paint.addColorStop(0, color);
  paint.addColorStop(1, `${color}00`);
  return paint;
}

function inkPeak(g, x, y, tall, seed, faint) {
  const ink = faint ? FADED : INK;
  const { light, shade, snow } = faint ? FAINT_ROCK_TINTS : ROCK_TINTS;
  const wide = tall * (0.62 + seed * 0.16);
  const lean = (seed - 0.5) * wide * 0.35;
  // Points from the tip down, as shares of the width and the height.
  const side = (sign, steps) => steps.map(([out, down]) => [x + lean * (1 - down) + sign * out * wide, y - tall * (1 - down)]);
  const [a, b] = [0.1 * Math.sin(seed * 40), 0.1 * Math.cos(seed * 57)];
  const left = side(-1, [[0, 0], [0.16 + a * 0.4, 0.2], [0.27, 0.27], [0.5 + a, 0.6], [0.63, 0.66], [1, 1]]);
  const right = side(1, [[0, 0], [0.13, 0.15], [0.27 + b * 0.5, 0.25], [0.44, 0.52 + b], [0.68, 0.68], [1.02, 1]]);
  const spine = side(1, [[0, 0], [-0.07, 0.17], [0.07, 0.32], [-0.06 + a, 0.54], [0.13, 0.76], [0.05, 1]]);
  fillShape(g, [...left].reverse().concat(right), fadingDown(g, y, tall, light));
  fillShape(g, [...spine, ...[...right].reverse()], fadingDown(g, y, tall, shade));
  if (tall > 26) fillShape(g, [left[2], left[1], left[0], right[1], right[2], ...side(1, [[0.16, 0.36], [0.09, 0.27], [0, 0.4], [-0.1, 0.28], [-0.17, 0.38]])], snow);
  for (let i = 2; i < 8; i++) {
    const t = i / 8;
    const from = [x + lean * (1 - t) + wide * t * 0.86, y - tall * (1 - t)];
    stroke(g, [from, [from[0] - wide * (0.1 + 0.2 * t), from[1] + tall * 0.17 * Math.min(1, 1.5 * (1 - t) + 0.3)]], ink, 0.7);
  }
  stroke(g, spine.slice(0, 5), ink, 0.8);
  stroke(g, [[left[3][0] + wide * 0.13, left[3][1] + tall * 0.05], [left[3][0] + wide * 0.08, left[3][1] + tall * 0.24]], ink, 0.7);
  stroke(g, [...left].reverse().concat(right.slice(1)), ink, clamp(tall / 32, 1, 1.9));
}

function inkHill(g, x, y, tall) {
  const wide = tall * 1.5;
  g.setLineDash([]);
  g.strokeStyle = INK;
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(x - wide, y);
  g.bezierCurveTo(x - wide * 0.6, y - tall * 0.25, x - wide * 0.5, y - tall, x, y - tall);
  g.bezierCurveTo(x + wide * 0.5, y - tall, x + wide * 0.6, y - tall * 0.25, x + wide, y);
  g.stroke();
  // Short strokes run down the side that lies in the shade.
  for (let i = 0; i < 7; i++) {
    const t = 0.12 + i * 0.12;
    const top = y - tall * (1 - t ** 2.2) + tall * 0.1;
    stroke(g, [[x + wide * t * 0.86, top], [x + wide * (t * 0.86 - 0.05), top + tall * 0.42 * (1 - t * 0.75)]], INK, 0.75);
  }
}

/** A tree with a round crown, as trees are drawn on old maps: three bumps, and shade on the right. */
function inkLeafy(g, x, y, tall, seed, kind) {
  const old = kind === 'old';
  const r = tall * (old ? 0.36 : 0.3);
  const top = y - tall + r;
  stroke(g, [[x, y], [x, y - tall * 0.45]], INK, old ? 1.8 : 1.1);
  g.fillStyle = LEAF_TINTS[kind];
  g.strokeStyle = INK;
  g.lineWidth = old ? 1.2 : 1;
  g.beginPath();
  g.arc(x - r * 0.62, top + r * 0.5, r * 0.66, 1.3, 4.6);
  g.arc(x + (seed - 0.5) * r * 0.4, top, r * 0.8, 3.7, 5.9);
  g.arc(x + r * 0.66, top + r * 0.5, r * 0.64, 4.9, 8);
  g.closePath();
  g.fill();
  g.stroke();
  if (tall < 9) return;
  stroke(g, [[x + r * 1.02, top + r * 0.25], [x + r * 0.5, top + r * 0.95]], INK, 0.7);
  stroke(g, [[x + r * 0.72, top - r * 0.1], [x + r * 0.15, top + r * 0.85]], INK, 0.7);
  if (old) stroke(g, [[x + r * 0.35, top - r * 0.35], [x - r * 0.25, top + r * 0.75]], INK, 0.7);
}

function inkFir(g, x, y, tall) {
  const wide = tall * 0.3;
  stroke(g, [[x, y], [x, y - tall * 0.2]], INK, 1.2);
  const edge = (sign) => [[0, 1], [0.5, 0.68], [0.3, 0.66], [0.8, 0.42], [0.5, 0.4], [1, 0.15]].map(([out, up]) => [x + sign * out * wide, y - tall * up]);
  const shape = [...edge(-1).reverse(), ...edge(1), [x - wide, y - tall * 0.15]];
  fillShape(g, shape, LEAF_TINTS.fir);
  stroke(g, shape, INK, 0.9);
  if (tall > 11) for (const up of [0.72, 0.5, 0.26]) stroke(g, [[x + wide * (1 - up) * 0.9, y - tall * up], [x + wide * 0.1, y - tall * (up - 0.07)]], INK, 0.7);
}

/** A tree of the Creepwood: bare claws over a dark thicket. */
function inkGnarled(g, x, y, tall, seed, faint) {
  const ink = faint ? FADED : INK;
  const lean = (seed - 0.5) * tall * 0.4;
  if (!faint) {
    g.fillStyle = LEAF_TINTS.gnarled;
    g.beginPath();
    g.ellipse(x + lean, y - tall * 0.68, tall * 0.42, tall * 0.28, 0, 0, 7);
    g.fill();
  }
  stroke(g, [[x - tall * 0.08, y], [x + lean * 0.3, y - tall * 0.3], [x + lean, y - tall * 0.55]], ink, clamp(tall / 9, 1.2, 2.4));
  for (const side of [-1, -0.45, 0.3, 1]) {
    const [bx, by] = [x + lean + side * tall * 0.28, y - tall * (0.82 + 0.14 * (1 - Math.abs(side)))];
    stroke(g, [[x + lean, y - tall * 0.5], [bx, by], [bx + side * tall * 0.17, by + tall * 0.13 * Math.abs(side)]], ink, 1);
    stroke(g, [[bx, by], [bx - side * tall * 0.05, by - tall * 0.12]], ink, 0.8);
  }
}

/** A bog: inkReeds, one with a cob, over lines of water. */
function inkReeds(g, x, y, tall) {
  for (const [from, to, down] of [[-1, 0.9, 0], [-0.5, 1.2, 0.28], [-0.9, 0.2, 0.5]]) stroke(g, [[x + from * tall, y + down * tall], [x + to * tall, y + down * tall]], BLUE, 0.8);
  for (const side of [-1, -0.4, 0.3, 1]) stroke(g, [[x + side * tall * 0.3, y], [x + side * tall * 0.55, y - tall * (1 - Math.abs(side) * 0.35)]], INK, 0.8);
  stroke(g, [[x + tall * 0.13, y - tall * 0.7], [x + tall * 0.17, y - tall * 0.95]], INK, 2);
}

/** A field with its crop, as four corners and a way to find points in it: `inside(side, out)`, each from -1 to 1. */
export function drawField(g, corners, crop, inside, wide, deep) {
  fillShape(g, corners, { wheat: '#ecd07a', cabbage: '#c9cf8c', beans: '#d6c98a' }[crop]);
  stroke(g, [...corners, corners[0]], INK, 0.9);
  const rows = Math.min(9, Math.floor(deep / 4));
  const along = Math.min(14, Math.floor(wide / 4.5));
  for (let row = 1; row < rows; row++) {
    const out = (row / rows) * 2 - 1;
    if (crop === 'beans') stroke(g, [inside(-0.92, out), inside(0.92, out)], INK, 0.6);
    else stroke(g, [inside(-0.9, out), inside(0.9, out)], crop === 'wheat' ? '#9a7230' : '#6f7c41', crop === 'wheat' ? 1.1 : 1.8, crop === 'wheat' ? [1.4, 2.4] : [1.8, Math.max(2, wide / along)]);
  }
}
