/**
 * The sheet the map is drawn on: old paper with torn edges, and on top of the ink the folds,
 * the wear and the stains. Also the border, the compass rose and the title.
 */

import { clamp, lerp } from '../../core/math.js';
import { createRng, valueNoise } from '../../core/rng.js';
import { INK, SERIF, fillShape, stroke } from './ink.js';

const PAPER_TINTS = { middle: '#f2e2b9', rim: '#dcc18c', torn: '#f6ebcd' };
/** From the edge of the picture to the outer line of the border, and the width of the border. */
const SHEET_MARGIN = { wide: 34, narrow: 25 };
const SHEET_BORDER = 9;
const GRAIN_TILE = 192;

/** Space for the title, and how large it is drawn. Too small a window has none. */
const TITLE_BOX = { width: 232, height: 104 };

/** Everything about a sheet of one size. Keep it for as long as the size stays the same. */
export class Paper {
  constructor(width, height, ratio) {
    Object.assign(this, { width, height, ratio });
    const narrow = Math.min(width, height) < 520;
    this.margin = narrow ? SHEET_MARGIN.narrow : SHEET_MARGIN.wide;
    const inner = this.margin + SHEET_BORDER;
    /** Left, top, right and bottom of the land on the sheet. */
    this.window = [inner, inner, width - inner, height - inner];
    this.titleSize = height < 430 || width < 300 ? 0 : narrow ? 0.8 : 1;
    this.roseSize = narrow ? 0.68 : 1;
    const rng = createRng(5);
    const edge = tornEdge(width, height, rng);
    this.sheet = this.#layer((g) => drawSheet(g, width, height, edge, rng));
    this.wear = this.#layer((g) => {
      tracePath(g, edge);
      g.clip();
      drawWear(g, width, height, rng);
    });
  }

  #layer(draw) {
    const canvas = new OffscreenCanvas(Math.round(this.width * this.ratio), Math.round(this.height * this.ratio));
    const g = canvas.getContext('2d');
    g.scale(this.ratio, this.ratio);
    draw(g);
    return canvas;
  }

  /** Where the title and the compass rose are, as left, top, right and bottom. */
  get furniture() {
    const [left, top, right, bottom] = this.window;
    const boxes = [[right - 104 * this.roseSize, top, right, top + 116 * this.roseSize]];
    const s = this.titleSize;
    if (s) boxes.push([left, bottom - (TITLE_BOX.height + 22) * s, left + (TITLE_BOX.width + 22) * s, bottom]);
    return boxes;
  }

  /** The border with its ticks, the compass rose, and the title with the scale. */
  drawFurniture(g, { x, z, scale }) {
    const { width, height, margin } = this;
    const metres = [50, 100, 200, 500, 1000, 2000].find((m) => m * scale > 62) ?? 2000;
    g.lineJoin = 'miter';
    g.lineCap = 'butt';
    g.setLineDash([]);
    g.strokeStyle = INK;
    for (const [inset, line] of [[margin, 2], [margin + 3, 0.8], [margin + SHEET_BORDER, 1]]) {
      g.lineWidth = line;
      g.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
    }
    this.#ticks(g, { x, z, scale, step: metres / 2 });
    for (const cx of [margin + SHEET_BORDER / 2, width - margin - SHEET_BORDER / 2]) for (const cy of [margin + SHEET_BORDER / 2, height - margin - SHEET_BORDER / 2]) inkCorner(g, cx, cy);
    const [, top, right] = this.window;
    inkRose(g, right - 54 * this.roseSize, top + 64 * this.roseSize, this.roseSize);
    if (this.titleSize) this.#title(g, metres, scale);
  }

  /** Every second stretch of the border is dark. They move with the land. */
  #ticks(g, { x, z, scale, step }) {
    const { width, height, margin } = this;
    const [near, far] = [margin + 3, margin + SHEET_BORDER];
    g.fillStyle = INK;
    for (const [middle, long, bar] of [
      [x, width, (from, size) => [near, height - far].forEach((y) => g.fillRect(from, y, size, far - near))],
      [z, height, (from, size) => [near, width - far].forEach((at) => g.fillRect(at, from, far - near, size))],
    ]) {
      const first = Math.floor((middle - long / 2 / scale) / step);
      for (let i = first; (i * step - middle) * scale < long / 2; i++) {
        if (i & 1) continue;
        const from = clamp(long / 2 + (i * step - middle) * scale, far, long - far);
        const to = clamp(long / 2 + ((i + 1) * step - middle) * scale, far, long - far);
        if (to > from) bar(from, to - from);
      }
    }
  }

  #title(g, metres, scale) {
    const [left, , , bottom] = this.window;
    const { width, height } = TITLE_BOX;
    const s = this.titleSize;
    g.save();
    g.translate(left + 12 * s, bottom - (height + 10) * s);
    g.scale(s, s);
    inkScroll(g, width, height);
    g.textAlign = 'center';
    g.fillStyle = '#4d2a1c';
    g.font = `italic 29px ${SERIF}`;
    g.fillText('Puddlewick', width / 2, 37);
    g.font = `italic 14.5px ${SERIF}`;
    g.fillText('and the Country Round About', width / 2, 56);
    const long = (metres * scale) / s;
    const [from, y] = [(width - long) / 2, 69];
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? '#f3e6c3' : INK;
      g.fillRect(from + (i * long) / 4, y, long / 4, 5);
    }
    g.lineWidth = 1;
    g.strokeStyle = INK;
    g.strokeRect(from, y, long, 5);
    g.fillStyle = INK;
    g.font = `italic 13px ${SERIF}`;
    g.fillText(metres < 1000 ? `${metres} paces` : `${metres / 1000} thousand paces`, width / 2, y + 18);
    g.restore();
  }
}

/** The outline of a sheet that has been carried in many pockets. */
function tornEdge(width, height, rng) {
  const sides = [[0, 0, 1, 0, width], [width, 0, 0, 1, height], [width, height, -1, 0, width], [0, height, 0, -1, height]];
  const edge = [];
  sides.forEach(([x, y, dx, dy, long], side) => {
    const tears = Array.from({ length: Math.round(long / 260) }, () => ({ at: rng.range(40, long - 40), deep: rng.range(4, 9), wide: rng.range(4, 11) }));
    for (let at = 18; at < long - 18; at += 3.5) {
      let inset = 6 + valueNoise(at / 90, side * 7, 55) * 6 + valueNoise(at / 17, side * 7, 56) * 3.6 + rng.next() * 1.3;
      for (const tear of tears) inset += tear.deep * Math.max(0, 1 - Math.abs(at - tear.at) / tear.wide);
      // Corners are worn round.
      inset += 7 * Math.max(0, 1 - (Math.min(at, long - at) - 18) / 24) ** 2;
      edge.push([x + dx * at - dy * inset, y + dy * at + dx * inset]);
    }
  });
  return edge;
}

function tracePath(g, points) {
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.closePath();
}

function drawSheet(g, width, height, edge, rng) {
  g.save();
  Object.assign(g, { shadowColor: 'rgba(0, 0, 0, 0.7)', shadowBlur: 9, shadowOffsetY: 3 });
  tracePath(g, edge);
  // Where paper tears, its pale inside shows.
  g.fillStyle = PAPER_TINTS.torn;
  g.fill();
  g.restore();
  g.save();
  tracePath(g, edge);
  g.clip();
  const [cx, cy] = [width / 2, height / 2];
  tracePath(g, edge.map(([x, y], i) => {
    const away = 1.4 + valueNoise(i / 5, 3, 57) * 2.6;
    const long = Math.hypot(cx - x, cy - y);
    return [x + ((cx - x) / long) * away, y + ((cy - y) / long) * away];
  }));
  g.fillStyle = PAPER_TINTS.middle;
  g.fill();
  g.clip();
  const age = g.createRadialGradient(cx, cy, Math.min(width, height) * 0.3, cx, cy, Math.hypot(width, height) * 0.54);
  age.addColorStop(0, 'rgba(211, 180, 123, 0)');
  age.addColorStop(1, PAPER_TINTS.rim);
  g.fillStyle = age;
  g.fillRect(0, 0, width, height);
  for (let i = 0; i < (width * height) / 20000; i++) {
    const [x, y, r] = [rng.next() * width, rng.next() * height, rng.range(40, 210)];
    inkBlot(g, x, y, r, rng.chance(0.55) ? 'rgba(160, 112, 58, 0.11)' : 'rgba(255, 247, 220, 0.2)');
  }
  // Hands and weather have browned the rim.
  tracePath(g, edge);
  for (const [line, alpha] of [[46, 0.05], [28, 0.07], [14, 0.1], [5, 0.16]]) {
    g.strokeStyle = `rgba(112, 66, 26, ${alpha})`;
    g.lineWidth = line;
    g.stroke();
  }
  g.restore();
}

function inkBlot(g, x, y, r, color) {
  const stain = g.createRadialGradient(x, y, 0, x, y, r);
  stain.addColorStop(0, color);
  stain.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = stain;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

function drawWear(g, width, height, rng) {
  g.fillStyle = g.createPattern(grainTile(rng), 'repeat');
  g.fillRect(0, 0, width, height);
  for (let i = 0; i < (width * height) / 5200; i++) {
    const [x, y, turn, long] = [rng.next() * width, rng.next() * height, rng.range(0, 6.3), rng.range(3, 11)];
    g.globalAlpha = rng.range(0.06, 0.22);
    stroke(g, [[x, y], [x + Math.cos(turn) * long, y + Math.sin(turn) * long], [x + Math.cos(turn + 0.5) * long * 1.7, y + Math.sin(turn + 0.5) * long * 1.7]], rng.chance(0.6) ? '#7a5530' : '#fff6dc', 0.7);
  }
  g.globalAlpha = 1;
  mugRing(g, width * 0.71, height * 0.77, Math.min(46, width * 0.09));
  const [across, down] = width > height ? [4, 2] : [2, height > width * 1.7 ? 4 : 3];
  for (let i = 1; i < across; i++) inkFold(g, (width * i) / across + rng.range(-4, 4), height, false, i % 2, rng);
  for (let i = 1; i < down; i++) inkFold(g, (height * i) / down + rng.range(-4, 4), width, true, i % 2, rng);
  // Folds that cross wear thin.
  for (let i = 1; i < across; i++) for (let j = 1; j < down; j++) inkBlot(g, (width * i) / across, (height * j) / down, 13, 'rgba(255, 248, 226, 0.36)');
}

/** A fold across the sheet: one side catches the light, the other lies in shade, and the ink has flaked off the edge. */
function inkFold(g, at, long, level, up, rng) {
  g.save();
  if (level) g.transform(0, 1, 1, 0, 0, 0);
  const shade = g.createLinearGradient(at - 64, 0, at + 64, 0);
  const [before, after] = up ? ['rgba(255, 246, 218, 0.24)', 'rgba(92, 54, 20, 0.19)'] : ['rgba(92, 54, 20, 0.16)', 'rgba(255, 246, 218, 0.26)'];
  const gone = (color) => color.replace(/[\d.]+\)$/, '0)');
  shade.addColorStop(0, gone(before));
  shade.addColorStop(0.495, before);
  shade.addColorStop(0.505, after);
  shade.addColorStop(1, gone(after));
  g.fillStyle = shade;
  g.fillRect(at - 64, 0, 128, long);
  const wobble = (y) => at + (valueNoise(y / 60, at, 58) - 0.5) * 2.4;
  for (let y = 0; y < long; y += 7) {
    const worn = rng.next();
    stroke(g, [[wobble(y), y], [wobble(y + 7), y + 7]], `rgba(255, 249, 230, ${lerp(0.18, 0.75, worn * worn)})`, 0.7 + worn);
    stroke(g, [[wobble(y) + 1.3, y], [wobble(y + 7) + 1.3, y + 7]], 'rgba(84, 48, 18, 0.26)', 0.8);
  }
  g.restore();
}

/** Somebody put a mug of tea on it. */
function mugRing(g, x, y, r) {
  g.setLineDash([]);
  for (let i = 0; i < 60; i++) {
    const turn = (i / 60) * Math.PI * 2;
    const wet = valueNoise(i / 6, 2, 59);
    g.strokeStyle = `rgba(122, 76, 34, ${0.05 + 0.2 * wet * wet})`;
    g.lineWidth = 1.5 + wet * 3;
    g.beginPath();
    g.arc(x, y, r + (wet - 0.5) * 1.5, turn, turn + 0.12);
    g.stroke();
  }
}

/** Fine grain that repeats. */
function grainTile(rng) {
  const canvas = new OffscreenCanvas(GRAIN_TILE, GRAIN_TILE);
  const image = new ImageData(GRAIN_TILE, GRAIN_TILE);
  for (let i = 0; i < image.data.length; i += 4) {
    const light = rng.next();
    image.data.set(light > 0.5 ? [255, 246, 216, (light - 0.5) * 62] : [88, 54, 24, (0.5 - light) * 74], i);
  }
  canvas.getContext('2d').putImageData(image, 0, 0);
  return canvas;
}

/** A parchment with rolled ends for the title. */
function inkScroll(g, width, height) {
  g.setLineDash([]);
  g.lineJoin = 'round';
  g.save();
  Object.assign(g, { shadowColor: 'rgba(70, 40, 14, 0.5)', shadowBlur: 7, shadowOffsetY: 2 });
  fillShape(g, [[0, 9], [width, 9], [width, height - 3], [0, height - 3]], '#efdfb6');
  g.restore();
  stroke(g, [[0, 9], [width, 9]], INK, 1.3);
  stroke(g, [[0, height - 3], [width, height - 3]], INK, 1.3);
  stroke(g, [[14, 14], [width - 14, 14], [width - 14, height - 8], [14, height - 8], [14, 14]], 'rgba(74, 50, 32, 0.55)', 0.7);
  for (const [x, turned] of [[0, 1], [width, -1]]) {
    g.fillStyle = '#d9bf88';
    g.strokeStyle = INK;
    g.lineWidth = 1.3;
    g.beginPath();
    g.roundRect(x - 6, 4, 12, height - 2, 6);
    g.fill();
    g.stroke();
    stroke(g, [[x + turned * 2, 10], [x + turned * 2, height - 8]], 'rgba(74, 50, 32, 0.5)', 0.8);
  }
  inkMoth(g, width / 2, 8, 0.95);
}

/** A moth with open wings. It marks the title and the north. */
function inkMoth(g, x, y, s) {
  const at = ([mx, my]) => [x + mx * s, y + my * s];
  for (const side of [-1, 1]) {
    const upper = [[0, -2], [side * 6, -8], [side * 15, -8], [side * 13, -1], [side * 2, 2]].map(at);
    const lower = [[side * 1, 1], [side * 10, 1], [side * 8, 7], [side * 3, 6]].map(at);
    for (const wing of [lower, upper]) {
      fillShape(g, wing, '#f4e7c6');
      stroke(g, [...wing, wing[0]], INK, 1.1);
    }
    stroke(g, [[side * 5, -4], [side * 10, -5]].map(at), INK, 1.6);
    stroke(g, [[0, -5], [side * 2, -10], [side * 5, -12]].map(at), INK, 0.8);
  }
  stroke(g, [[0, -5], [0, 6]].map(at), INK, 2.6 * s);
}

function inkCorner(g, x, y) {
  const r = SHEET_BORDER / 2 + 2.5;
  fillShape(g, [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], '#ecd9ab');
  stroke(g, [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r], [x - r, y - r]], INK, 1.2);
  fillShape(g, [[x, y - r + 2], [x + r - 2, y], [x, y + r - 2], [x - r + 2, y]], INK);
}

/** The compass rose: sixteen points, and a moth in the north. */
function inkRose(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.setLineDash([]);
  g.lineJoin = 'miter';
  const at = (turn, r) => [Math.sin(turn) * r, -Math.cos(turn) * r];
  const circle = (r, line, color) => {
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    if (color) {
      g.fillStyle = color;
      g.fill();
    }
    g.strokeStyle = INK;
    g.lineWidth = line;
    g.stroke();
  };
  circle(29, 1, 'rgba(244, 231, 198, 0.8)');
  circle(26, 0.7);
  for (let i = 0; i < 32; i++) stroke(g, [at((i * Math.PI) / 16, 26), at((i * Math.PI) / 16, 29)], INK, 0.8);
  for (const [first, long, foot] of [[1, 20, 4.5], [0, 27, 6], [-1, 41, 8]]) {
    const many = first === 1 ? 8 : 4;
    const offset = first === 1 ? Math.PI / 8 : first === 0 ? Math.PI / 4 : 0;
    for (let i = 0; i < many; i++) {
      const turn = offset + (i * Math.PI * 2) / many;
      for (const [side, color] of [[-1, '#f4e7c6'], [1, first === -1 ? '#a8402c' : INK]]) {
        const half = [at(turn, long), at(turn + side * (Math.PI / many), foot), [0, 0]];
        fillShape(g, half, color);
        stroke(g, [...half, half[0]], INK, 0.8);
      }
    }
  }
  circle(4, 1, '#e0b25a');
  inkMoth(g, 0, -49, 0.8);
  g.textAlign = 'center';
  g.font = `italic 13px ${SERIF}`;
  g.fillStyle = INK;
  for (const [letter, lx, ly] of [['E', 47, 4.5], ['S', 0, 54], ['W', -48, 4.5]]) g.fillText(letter, lx, ly);
  g.restore();
}
