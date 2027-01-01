/**
 * The map: ink on old paper. It starts with what people in Puddlewick know: their village,
 * the roads to the river, and the way to Kettle Cottage. The deep wood and the mountains
 * are hearsay, in faint ink. The rest is drawn in as you walk.
 */

import { clamp } from '../core/math.js';
import { createRng, hash2 } from '../core/rng.js';
import { BRIDGE, FERRY, LAND, bog, creep, height, onCrossing, riverX, roadEdge, sillWidth, woodland } from '../world/land.js';
import { HOME, PLACES, TOWN_HUTS, placeById } from '../world/places.js';

const WEST = -2950;
const EAST = 5400;
const NORTH = -4200;
const SOUTH = 2400;
const SQUARE = 50;
const COLUMNS = (EAST - WEST) / SQUARE;
const ROWS = (SOUTH - NORTH) / SQUARE;
const INK = '#4a3220';
const RED = '#b8321f';
const FADED = 'rgba(74, 50, 32, 0.28)';
const SERIF = "'Hoefler Text', 'Palatino Linotype', Palatino, Georgia, serif";

/** The inked border, and the room around what the map shows first, in pixels. */
const FRAME = 22;
const FRAMING = { sides: 105, top: 178, bottom: 70 };

/** Places everyone in Puddlewick can point to. */
const KNOWN = new Set(['town', 'bridge', 'ferry', 'cottage', 'sitters', 'bench', 'falls']);

export class WorldMap {
  constructor(canvas) {
    this.canvas = canvas;
    this.seen = new Uint8Array(COLUMNS * ROWS);
    this.forget();
    this.view = { x: 0, z: 0, scale: 0.72 };
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.zoom(event.deltaY < 0 ? 1.15 : 1 / 1.15);
    }, { passive: false });
    canvas.addEventListener('pointermove', (event) => {
      if (!event.buttons) return;
      this.pan(-event.movementX / this.view.scale, -event.movementY / this.view.scale);
    });
  }

  /**
   * Back to what everyone in Puddlewick knows: the village, the roads on this side of the
   * river, the river itself with its bridge and ferry, and the way to Kettle Cottage.
   */
  forget() {
    this.seen.fill(0);
    this.learned.clear();
    this.reveal(0, 0, 330);
    for (const { points } of LAND.roads.list) {
      points.forEach(({ x, z }, i) => {
        if (i % 6 === 0 && x < riverX(z)) this.reveal(x, z, 130);
      });
    }
    for (let z = -780; z <= FERRY.z + 260; z += 10) this.reveal(riverX(z), z, 0);
    const landing = onCrossing(BRIDGE, BRIDGE.landing);
    const cottage = placeById('cottage');
    for (const { x, z } of [BRIDGE, landing, onCrossing(FERRY, FERRY.halfLength)]) this.reveal(x, z, 75);
    const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const way = LAND.roads.list.find(({ size, points }) => size === 'big' && points.length > 2 && gap(points[0], landing) < 12)?.points ?? [];
    const door = way.reduce((best, point, i) => (gap(point, cottage) < gap(way[best], cottage) ? i : best), 0);
    for (const { x, z } of way.slice(0, door + 1)) this.reveal(x, z, 55);
    this.reveal(cottage.x, cottage.z, 130);
  }

  // ---- STUB: replaced by the `learn` of the new map. Shows places that somebody told you about.
  learned = new Set();

  /** @param {string[]} ids */
  learn(ids) {
    for (const id of ids) {
      const { x, z } = placeById(id);
      this.reveal(x, z, 130);
      this.learned.add(id);
    }
  }
  // ---- end of stub

  reveal(x, z, radius = 190) {
    const reach = Math.ceil(radius / SQUARE);
    const column = Math.floor((x - WEST) / SQUARE);
    const row = Math.floor((z - NORTH) / SQUARE);
    for (let r = row - reach; r <= row + reach; r++) {
      for (let c = column - reach; c <= column + reach; c++) {
        if (r < 0 || c < 0 || r >= ROWS || c >= COLUMNS) continue;
        if (Math.hypot(c - column, r - row) * SQUARE <= radius) this.seen[r * COLUMNS + c] = 1;
      }
    }
  }

  knows(x, z) {
    const column = Math.floor((x - WEST) / SQUARE);
    const row = Math.floor((z - NORTH) / SQUARE);
    return column >= 0 && row >= 0 && column < COLUMNS && row < ROWS && this.seen[row * COLUMNS + column] === 1;
  }

  /** The explored squares as runs of equal values, for saving. */
  pack() {
    const runs = [];
    let value = 0;
    let length = 0;
    for (const cell of this.seen) {
      if (cell === value) length++;
      else {
        runs.push(length);
        value = cell;
        length = 1;
      }
    }
    return [...runs, length];
  }

  unpack(runs) {
    this.seen.fill(0);
    let at = 0;
    runs.forEach((length, i) => {
      if (i % 2) this.seen.fill(1, at, at + length);
      at += length;
    });
  }

  zoom(factor) {
    this.view.scale = clamp(this.view.scale * factor, 0.13, 3);
    this.draw();
  }

  pan(x, z) {
    this.view.x = clamp(this.view.x + x, WEST, EAST);
    this.view.z = clamp(this.view.z + z, NORTH, SOUTH);
    this.draw();
  }

  /** @param {{hero, found:Set<string>, friendsWait:boolean, ponies:{x,z}|null, hunch:{x,z,far:number}|null}} marks what to show besides the land */
  open(marks) {
    Object.assign(this, marks);
    const { hero } = marks;
    Object.assign(this.view, { x: hero.x + 120, z: hero.z });
    if (marks.friendsWait) {
      // Show the whole way to them, whether you take the bridge or the ferry.
      const { width, height: tall } = this.canvas.getBoundingClientRect();
      const ends = [hero, { x: 0, z: 0 }, FERRY, placeById('cottage')];
      const [west, east] = [Math.min, Math.max].map((most) => most(...ends.map(({ x }) => x)));
      const [north, south] = [Math.min, Math.max].map((most) => most(...ends.map(({ z }) => z)));
      const scale = clamp(Math.min(((width || 800) - FRAMING.sides * 2) / (east - west), ((tall || 600) - FRAMING.top - FRAMING.bottom) / (south - north)), 0.3, 1);
      Object.assign(this.view, { scale, x: (west + east) / 2, z: (north + south) / 2 - (FRAMING.top - FRAMING.bottom) / 2 / scale });
    }
    this.draw();
  }

  draw() {
    const { canvas } = this;
    const ratio = Math.min(2, devicePixelRatio || 1);
    const box = canvas.getBoundingClientRect();
    if (!box.width) return;
    canvas.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    const g = canvas.getContext('2d');
    g.scale(ratio, ratio);
    this.size = [box.width, box.height];
    /** What is written or drawn so far, as `[left, top, right, bottom]`: names keep clear of it. */
    this.taken = [[box.width - 110, 24, box.width - 30, 118], [30, box.height - 74, 170, box.height - 30]];
    this.#paper(g);
    g.lineCap = g.lineJoin = 'round';
    this.#coast(g);
    const river = rangeOf(NORTH, SOUTH, 10).map((z) => [riverX(z), z, 26 * sillWidth(z)]);
    stroke(g, river.filter(([, z]) => Math.abs(z) < 950).map(([x, z]) => this.#at(x, z)), FADED, 2, [9, 7]);
    this.#line(g, river, (path) => this.#river(g, path));
    for (const { points } of LAND.rivers.list) this.#line(g, points.map(({ x, z, wide }) => [x, z, 26 * wide]), (path) => this.#river(g, path));
    for (const { points, size } of LAND.roads.list) {
      const [width, gaps] = size === 'big' ? [2.2, [9, 4]] : [1.2, [3, 4]];
      this.#line(g, points.map(({ x, z }) => [x, z]), (path) => stroke(g, path, INK, width, gaps), Math.min(6, points.length));
    }
    this.#glyphs(g);
    this.#places(g);
    this.#hero(g);
    this.#frame(g);
  }

  #at(x, z) {
    return [this.size[0] / 2 + (x - this.view.x) * this.view.scale, this.size[1] / 2 + (z - this.view.z) * this.view.scale];
  }

  #paper(g) {
    const [w, h] = this.size;
    g.fillStyle = '#e4cf9f';
    g.fillRect(0, 0, w, h);
    const rng = createRng(5);
    for (let i = 0; i < 46; i++) {
      const [x, y, r] = [rng.next() * w, rng.next() * h, 40 + rng.next() * 190];
      const stain = g.createRadialGradient(x, y, 0, x, y, r);
      stain.addColorStop(0, rng.chance(0.5) ? 'rgba(150, 104, 52, 0.10)' : 'rgba(255, 244, 214, 0.16)');
      stain.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = stain;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.fillStyle = 'rgba(96, 62, 30, 0.10)';
    for (let i = 0; i < 900; i++) g.fillRect(rng.next() * w, rng.next() * h, 1 + rng.next() * 2, 1);
  }

  /** Splits a line into the stretches you have explored. Scraps of less than `least` points are left out. */
  #line(g, points, drawPath, least = 2) {
    let path = [];
    const flush = () => {
      if (path.length >= least) drawPath(path);
      path = [];
    };
    for (const [x, z, wide] of points) {
      if (this.knows(x, z)) path.push([...this.#at(x, z), wide]);
      else flush();
    }
    flush();
  }

  #river(g, path) {
    for (const [color, edge, least] of [[INK, 0, 3], ['#c9c3a4', 2.4, 1.4]]) {
      for (let i = 0; i + 1 < path.length; i++) stroke(g, path.slice(i, i + 2), color, Math.max(least, path[i][2] * this.view.scale - edge));
    }
  }

  #coast(g) {
    for (const [index, offset] of [0, 26, 60].entries()) {
      const points = rangeOf(NORTH, SOUTH, 40).map((z) => {
        let x = -1000;
        while (x > WEST && height(x, z) > 0) x -= 12;
        return [x - offset, z];
      });
      this.#line(g, points, (path) => stroke(g, path, index ? FADED : INK, index ? 1 : 1.8));
    }
  }

  #glyphs(g) {
    const gap = this.view.scale < 0.24 ? 150 : 75;
    const [w, h] = this.size;
    const [left, top] = [this.view.x - w / 2 / this.view.scale, this.view.z - h / 2 / this.view.scale];
    const right = left + w / this.view.scale;
    const bottom = top + h / this.view.scale;
    for (let row = Math.floor(top / gap) - 1; row <= bottom / gap + 2; row++) {
      for (let column = Math.floor(left / gap) - 1; column <= right / gap + 1; column++) {
        const x = (column + hash2(column, row, 4) * 0.8) * gap;
        const z = (row + hash2(column, row, 5) * 0.8) * gap;
        if (x < WEST || x > EAST || z < NORTH || z > SOUTH) continue;
        const known = this.knows(x, z);
        const mountain = x > 3750;
        const rumour = creep(x, z) > 0.05;
        if (!known && !mountain && !rumour) continue;
        if (Math.abs(x - riverX(z)) < 45 || PLACES.some((p) => p.id !== 'creepwood' && Math.hypot(p.x - x, p.z - z) < 75)) continue;
        if (roadEdge(x, z) < 22) continue;
        const y = height(x, z);
        const wet = bog(x, z) > 0.35;
        if (y < 1.2 && !wet) continue;
        const [px, py] = this.#at(x, z);
        const size = gap * this.view.scale;
        const ink = known ? INK : FADED;
        const seed = hash2(column, row, 6);
        if (mountain && y > 90) peak(g, px, py, size * (0.75 + Math.min(y, 900) / 800), ink, seed);
        else if (rumour) gnarled(g, px, py, size * 0.5, seed, ink);
        else if (known && wet) reeds(g, px, py, size * 0.2);
        else if (known && woodland(x, z) > 0.45) tree(g, px, py, size * (0.27 + 0.1 * woodland(x, z)), seed);
        else if (known && seed < 0.34) hill(g, px, py, size * (0.28 + y / 190));
      }
    }
  }

  #places(g) {
    g.textAlign = 'center';
    const near = this.view.scale > 0.7;
    const shown = PLACES.filter((p) => this.found.has(p.id) || this.learned.has(p.id) || (this.knows(p.x, p.z) && KNOWN.has(p.id)) || p.id === 'creepwood' || (p.id === 'cottage' && this.friendsWait));
    for (const p of shown) {
      const [x, y] = this.#spotOf(p);
      if (p.id === 'ferry') stroke(g, [-38, 38].map((along) => onCrossing(FERRY, along)).map((end) => this.#at(end.x, end.z)), INK, 1);
      if (p.id === 'town' && near) this.#village(g);
      else icon(g, p.icon, x, y);
      if (p.icon !== 'wood') this.taken.push([x - 13, y - 13, x + 13, y + 9]);
    }
    if (this.friendsWait) this.#mark(g, ...this.#spotOf(placeById('cottage')), 'your friends are here');
    if (this.ponies) this.#horseshoe(g, this.ponies);
    if (this.hunch) this.#guess(g, this.hunch);
    for (const p of shown) {
      const [x, y] = this.#spotOf(p);
      const below = p.icon === 'wood' ? 0 : p.id === 'town' && near ? 76 * this.view.scale + 12 : 24;
      this.#name(g, p.name, x, y, p.id === 'town' || p.id === 'creepwood' ? 18 : 14, { below, aside: p.id === 'ferry' ? 34 * this.view.scale + 6 : 20 });
    }
    const [x, y] = this.#at(4650, -560);
    this.#label(g, 'T H E   G R I N D S T O N E S', x, y, 20);
    const [sx, sy] = this.#at(riverX(370), 370);
    this.#name(g, 'the Sill', sx, sy, 14, { below: NaN, aside: 13 * this.view.scale + 8 });
    const halfway = placeById('halfway');
    if (this.found.has('halfway')) this.#label(g, 'T H E   U N H E D G E D', ...this.#at(halfway.x - 420, halfway.z + 210), 18);
  }

  /** Where a place is drawn. The raft belongs in the middle of the river. */
  #spotOf(place) {
    const { x, z } = place.id === 'ferry' ? FERRY : place;
    return this.#at(x, z);
  }

  /** Writes a name below its spot, or wherever else there is room. If there is none, it waits until you look closer. */
  #name(g, text, x, y, size, { below = 24, aside = 20, color } = {}) {
    g.font = `italic ${size}px ${SERIF}`;
    const half = g.measureText(text).width / 2;
    const [w, h] = this.size;
    const inside = (left, top, right, bottom) => left > FRAME && top > FRAME && right < w - FRAME && bottom < h - FRAME;
    const choices = [[x, y + below], [x + aside + half, y + 5], [x - aside - half, y + 5], [x, y - 20], [x, y + below + 15]];
    for (const [cx, cy] of choices) {
      const box = [cx - half - 3, cy - size * 0.8, cx + half + 3, cy + size * 0.3];
      if (!inside(...box) && inside(x, y, x, y)) continue;
      if (Number.isNaN(cy) || this.taken.some((other) => box[0] < other[2] && box[2] > other[0] && box[1] < other[3] && box[3] > other[1])) continue;
      this.taken.push(box);
      this.#label(g, text, cx, cy, size, color);
      return;
    }
  }

  /** Every house in Puddlewick, where it really stands. Yours has the red roof. */
  #village(g) {
    const size = 4.2 * this.view.scale;
    for (const [hx, hz] of TOWN_HUTS) roof(g, ...this.#at(hx, hz), size, '#c9a865');
    roof(g, ...this.#at(HOME.x, HOME.z), size * 1.15, '#b0563f');
    const [wx, wy] = this.#at(0, 0);
    g.setLineDash([]);
    g.beginPath();
    g.arc(wx, wy, Math.max(2, 1.4 * this.view.scale), 0, 7);
    g.stroke();
    if (this.view.scale > 1.2) this.#label(g, 'home', ...this.#at(HOME.x, HOME.z + 9), 12);
  }

  /** Somewhere you only know roughly: a smudge that is darkest where it most likely is. */
  #guess(g, { x, z, far }) {
    const [px, py] = this.#at(x, z);
    const reach = far * this.view.scale;
    const smudge = g.createRadialGradient(px, py, 0, px, py, reach);
    smudge.addColorStop(0, 'rgba(122, 74, 34, 0.34)');
    smudge.addColorStop(0.6, 'rgba(122, 74, 34, 0.15)');
    smudge.addColorStop(1, 'rgba(122, 74, 34, 0)');
    g.fillStyle = smudge;
    g.fillRect(px - reach, py - reach, reach * 2, reach * 2);
    g.setLineDash([4, 6]);
    g.strokeStyle = FADED;
    g.beginPath();
    g.arc(px, py, reach * 0.8, 0, 7);
    g.stroke();
    roof(g, px, py - 2, 8);
    this.taken.push([px - 10, py - 15, px + 10, py + 8]);
    this.#name(g, 'a smith, about here?', px, py, 14);
  }

  /** A cross and a note in red ink, as if you had added it yourself. */
  #mark(g, x, y, text) {
    for (const side of [-1, 1]) stroke(g, [[x - 6 * side, y - 30], [x + 6 * side, y - 18]], RED, 2.6);
    this.taken.push([x - 9, y - 33, x + 9, y - 15]);
    this.#name(g, text, x, y - 63, 14, { aside: 16, color: RED });
  }

  /** Where the ponies are, in red ink too. Close to a house it stands beside it. */
  #horseshoe(g, { x, z }) {
    let [px, py] = this.#at(x, z);
    const [hx, hy] = this.#spotOf(placeById('cottage'));
    if (Math.hypot(px - hx, py - hy) < 30) [px, py] = [hx + (px < hx ? -30 : 30), hy];
    g.setLineDash([]);
    g.strokeStyle = RED;
    g.lineWidth = 2.8;
    g.beginPath();
    g.arc(px, py - 3, 5.5, 2.3, 0.84);
    g.lineTo(px + 4.4, py + 6);
    g.moveTo(px - 3.7, py + 1);
    g.lineTo(px - 4.4, py + 6);
    g.stroke();
    this.taken.push([px - 9, py - 11, px + 9, py + 8]);
    this.#name(g, 'ponies', px, py, 14, { below: NaN, aside: 12, color: RED });
  }

  #label(g, text, x, y, size, color = '#5a2a1a') {
    g.font = `italic ${size}px ${SERIF}`;
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(228, 207, 159, 0.85)';
    g.strokeText(text, x, y);
    g.fillStyle = color;
    g.fillText(text, x, y);
  }

  #hero(g) {
    const [x, y] = this.#at(this.hero.x, this.hero.z);
    g.save();
    g.translate(x, y);
    g.rotate(Math.PI - this.hero.yaw);
    g.fillStyle = '#b8321f';
    g.strokeStyle = '#f4e8c8';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -11);
    g.lineTo(7, 8);
    g.lineTo(0, 4);
    g.lineTo(-7, 8);
    g.closePath();
    g.stroke();
    g.fill();
    g.restore();
  }

  #frame(g) {
    const [w, h] = this.size;
    const edge = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.68);
    edge.addColorStop(0, 'rgba(90, 52, 20, 0)');
    edge.addColorStop(1, 'rgba(90, 52, 20, 0.5)');
    g.fillStyle = edge;
    g.fillRect(0, 0, w, h);
    g.setLineDash([]);
    g.strokeStyle = INK;
    for (const [inset, width] of [[14, 2.4], [20, 0.9]]) {
      g.lineWidth = width;
      g.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
    }
    compass(g, w - 74, 82);
    const metres = [100, 200, 500, 1000, 2000].find((m) => m * this.view.scale > 70) ?? 2000;
    const length = metres * this.view.scale;
    stroke(g, [[40, h - 44], [40 + length, h - 44]], INK, 2);
    for (const x of [40, 40 + length / 2, 40 + length]) stroke(g, [[x, h - 49], [x, h - 39]], INK, 1.4);
    g.textAlign = 'left';
    this.#label(g, metres < 1000 ? `${metres} paces` : `${metres / 1000} thousand paces`, 40, h - 54, 13);
  }
}

function rangeOf(from, to, step) {
  return Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
}

function stroke(g, points, color, width, dash = []) {
  g.setLineDash(dash);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
}

function peak(g, x, y, size, ink, seed) {
  const [w, h] = [size * 0.55, size * (0.75 + seed * 0.35)];
  const tip = [x + (seed - 0.5) * w * 0.4, y - h];
  g.fillStyle = ink === INK ? '#e0ca98' : '#e2cd9c';
  g.beginPath();
  g.moveTo(x - w, y);
  g.lineTo(...tip);
  g.lineTo(x + w, y);
  g.fill();
  stroke(g, [[x - w, y], [x - w * 0.45, y - h * 0.52], [x - w * 0.3, y - h * 0.5], tip, [x + w * 0.35, y - h * 0.55], [x + w * 0.5, y - h * 0.5], [x + w, y]], ink, 1.3);
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    stroke(g, [[tip[0] + w * 0.9 * t, tip[1] + h * t], [tip[0] + w * (0.9 * t - 0.16), tip[1] + h * Math.min(1, t + 0.24)]], ink, 0.8);
  }
  stroke(g, [tip, [tip[0] - w * 0.1, tip[1] + h * 0.3], [tip[0] + w * 0.07, tip[1] + h * 0.52]], ink, 0.8);
}

function hill(g, x, y, size) {
  g.setLineDash([]);
  g.strokeStyle = INK;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x - size, y);
  g.quadraticCurveTo(x, y - size * 1.1, x + size, y);
  g.stroke();
  stroke(g, [[x + size * 0.45, y - size * 0.3], [x + size * 0.6, y - size * 0.02]], INK, 0.7);
}

function tree(g, x, y, size, seed) {
  stroke(g, [[x, y], [x, y - size * 0.6]], INK, 1.1);
  g.fillStyle = '#cdbd86';
  g.beginPath();
  if (seed < 0.5) g.ellipse(x, y - size * 1.05, size * 0.52, size * 0.6, 0, 0, 7);
  else {
    g.moveTo(x - size * 0.48, y - size * 0.45);
    g.lineTo(x, y - size * 1.7);
    g.lineTo(x + size * 0.48, y - size * 0.45);
    g.closePath();
  }
  g.fill();
  g.lineWidth = 1.1;
  g.stroke();
  stroke(g, [[x + size * 0.2, y - size * 1.1], [x + size * 0.28, y - size * 0.7]], INK, 0.8);
}

function gnarled(g, x, y, size, seed, ink) {
  const lean = (seed - 0.5) * size * 0.5;
  stroke(g, [[x, y], [x + lean, y - size * 0.7]], ink, 2);
  for (const side of [-1, -0.4, 0.5, 1]) {
    stroke(g, [[x + lean, y - size * 0.6], [x + lean + side * size * 0.35, y - size * (1 + 0.2 * (1 - Math.abs(side)))], [x + lean + side * size * 0.55, y - size * 0.95]], ink, 1);
  }
}

/** A bog: a few reeds over a line of water. */
function reeds(g, x, y, size) {
  stroke(g, [[x - size * 1.5, y], [x + size * 1.5, y]], INK, 0.8);
  stroke(g, [[x - size * 0.8, y + size * 0.5], [x + size * 0.9, y + size * 0.5]], INK, 0.8);
  for (const side of [-1, 0, 1]) stroke(g, [[x + side * size * 0.4, y], [x + side * size * 0.7, y - size * (1.5 - Math.abs(side) * 0.4)]], INK, 0.9);
}

/** A little house. */
function roof(g, x, y, s, color = '#b0563f') {
  g.fillStyle = '#e9d8ae';
  g.fillRect(x - s * 0.7, y - s * 0.1, s * 1.4, s);
  stroke(g, [[x - s * 0.7, y], [x - s * 0.7, y + s * 0.9], [x + s * 0.7, y + s * 0.9], [x + s * 0.7, y]], INK, 1.2);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x - s, y);
  g.lineTo(x + s * 0.2, y - s * 1.5);
  g.lineTo(x + s, y);
  g.closePath();
  g.fill();
  g.stroke();
}

function icon(g, kind, x, y) {
  if (kind === 'huts') [[-13, -4, 7], [12, -6, 7], [0, 1, 8]].forEach(([ox, oy, s]) => roof(g, x + ox, y + oy, s));
  if (kind === 'hut') roof(g, x, y - 2, 8);
  if (kind === 'camp') stroke(g, [[x - 9, y + 5], [x, y - 9], [x + 9, y + 5], [x - 9, y + 5]], INK, 1.5);
  if (kind === 'bridge') {
    stroke(g, [[x - 14, y - 3], [x, y - 7], [x + 14, y - 3]], INK, 2);
    stroke(g, [[x - 14, y + 4], [x, y], [x + 14, y + 4]], INK, 2);
  }
  if (kind === 'ferry') {
    stroke(g, [[x - 15, y - 6], [x + 15, y - 6]], INK, 0.9);
    stroke(g, [[x - 8, y], [x + 8, y], [x + 6, y + 5], [x - 6, y + 5], [x - 8, y]], INK, 1.6);
    stroke(g, [[x, y], [x, y - 6]], INK, 1.4);
  }
  if (kind === 'stones') for (let i = 0; i < 5; i++) stroke(g, [[x + Math.sin(i * 1.257) * 9, y + Math.cos(i * 1.257) * 6], [x + Math.sin(i * 1.257) * 8, y + Math.cos(i * 1.257) * 6 - 8]], INK, 3);
  if (kind === 'falls') [-5, 0, 5].forEach((o) => stroke(g, [[x + o, y - 11], [x + o + 1, y - 3], [x + o - 1, y + 6]], INK, 1.5));
  if (kind === 'bench') stroke(g, [[x - 8, y + 4], [x - 8, y - 2], [x + 8, y - 2], [x + 8, y + 4]], INK, 2);
  if (kind === 'mine') {
    g.fillStyle = '#b9683e';
    g.fillRect(x - 5, y - 8, 10, 14);
    stroke(g, [[x - 5, y + 6], [x - 5, y - 8], [x + 5, y - 8], [x + 5, y + 6]], INK, 1.6);
  }
}

function compass(g, x, y) {
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const long = i % 2 ? 18 : 34;
    const at = (turn, r) => [x + Math.sin(a + turn) * r, y - Math.cos(a + turn) * r];
    g.fillStyle = INK;
    g.beginPath();
    g.moveTo(...at(0, long));
    g.lineTo(...at(0.4, 7));
    g.lineTo(x, y);
    g.fill();
    stroke(g, [at(0, long), at(-0.4, 7), [x, y]], INK, 1);
  }
  g.beginPath();
  g.arc(x, y, 24, 0, 7);
  g.stroke();
  g.font = `italic 16px ${SERIF}`;
  g.textAlign = 'center';
  g.fillText('N', x, y - 39);
}
