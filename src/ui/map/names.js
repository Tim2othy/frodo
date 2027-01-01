/** Lettering: finds room for every name, so that none lies over another or over an icon. */

import { SERIF } from './ink.js';

const PALE = 'rgba(238, 220, 176, ';
/** Two of the same name along a river are at least this many pixels apart. */
const AGAIN = 620;
/** How much a name may turn from one letter to the next. */
const BEND = 0.42;

export class Names {
  /** @param {number[]} room left, top, right and bottom of where names may stand */
  constructor(g, room) {
    Object.assign(this, { g, room, taken: [], written: [] });
  }

  take(left, top, right, bottom) {
    this.taken.push([left, top, right, bottom]);
  }

  #inside([left, top, right, bottom]) {
    const { room } = this;
    return left > room[0] && top > room[1] && right < room[2] && bottom < room[3];
  }

  #isFree(box) {
    return !this.taken.some((other) => box[0] < other[2] && box[2] > other[0] && box[1] < other[3] && box[3] > other[1]);
  }

  /** True if something at this point would be in the way of a name or an icon. */
  covers(x, y, margin) {
    return this.taken.some((box) => x > box[0] - margin && x < box[2] + margin && y > box[1] && y < box[3] + margin * 1.6);
  }

  /**
   * Puts a name below its spot, or wherever else there is room. If there is none, it waits
   * until you look closer.
   * @returns {boolean} true if it found a place
   */
  put(text, x, y, size, { below = 24, beside = 20, color = '#4d2a1c', spread = 0 } = {}) {
    if (!this.#inside([x, y, x, y])) return false;
    const { g } = this;
    setType(g, size, spread);
    const half = g.measureText(text).width / 2;
    const spots = [[x, y + below], [x + beside + half, y + 5], [x - beside - half, y + 5], [x, y - 22], [x, y + below + 14],
      [x + beside + half, y + 20], [x - beside - half, y + 20], [x + beside + half, y - 13], [x - beside - half, y - 13]];
    for (const [cx, cy] of spots) {
      const box = [cx - half - 4, cy - size * 0.82, cx + half + 4, cy + size * 0.32];
      if (Number.isNaN(cy) || !this.#inside(box) || !this.#isFree(box)) continue;
      this.taken.push(box);
      this.written.push({ text, x: cx, y: cy, turn: 0, size, color, spread });
      return true;
    }
    return false;
  }

  /**
   * Writes a name along a line, letter by letter, as often as it is long enough.
   * @param {number[][]} path `[x, y, width, known]`, a few pixels apart
   * @returns {number} how often it was written
   */
  along(text, path, size, { color, spread = 2, often = 9 } = {}) {
    const { g } = this;
    setType(g, size, 0);
    const letters = [...text].map((letter) => ({ letter, wide: g.measureText(letter).width + spread }));
    const long = letters.reduce((sum, { wide }) => sum + wide, 0);
    const lengths = [0];
    for (let i = 1; i < path.length; i++) lengths.push(lengths[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const total = lengths[lengths.length - 1];
    if (total < long * 1.15) return 0;
    const middles = [];
    const tries = Math.min(63, Math.ceil(total / 60));
    for (let i = 1; i <= tries && middles.length < often; i++) {
      const middle = inTurn(i) * (total - long) + long / 2;
      if (middles.some((other) => Math.abs(other - middle) < Math.max(AGAIN, long * 2))) continue;
      const from = pointAt(path, lengths, middle - long / 2);
      const to = pointAt(path, lengths, middle + long / 2);
      const back = to[0] < from[0] - 4;
      for (const side of [1, -1]) {
        if (!this.#letter(letters, { path, lengths, middle, long, back, side, size, color })) continue;
        middles.push(middle);
        break;
      }
    }
    return middles.length;
  }

  #letter(letters, { path, lengths, middle, long, back, side, size, color }) {
    const placed = [];
    const way = back ? -1 : 1;
    let at = middle - (way * long) / 2;
    let before = null;
    for (const { letter, wide } of letters) {
      const here = at + (way * wide) / 2;
      at += way * wide;
      // A line through the points around keeps letters from dancing at every bend.
      const reach = size * 1.1;
      const [a, b] = [pointAt(path, lengths, here - way * reach), pointAt(path, lengths, here + way * reach)];
      const [x, y, width, known] = pointAt(path, lengths, here);
      const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (!known || (before !== null && Math.abs(Math.atan2(Math.sin(turn - before), Math.cos(turn - before))) > BEND)) return false;
      before = turn;
      const off = side > 0 ? width / 2 + size * 0.38 : -width / 2 - size * 0.95;
      const [mx, my] = [(x * 2 + a[0] + b[0]) / 4, (y * 2 + a[1] + b[1]) / 4];
      const [lx, ly] = [mx + Math.sin(turn) * off, my - Math.cos(turn) * off];
      const [cx, cy] = [lx + Math.sin(turn) * size * 0.3, ly - Math.cos(turn) * size * 0.3];
      const box = [cx - size * 0.45, cy - size * 0.45, cx + size * 0.45, cy + size * 0.45];
      if (!this.#inside(box) || !this.#isFree(box)) return false;
      placed.push({ text: letter, x: lx, y: ly, turn, size, color, spread: 0, box });
    }
    this.taken.push(...placed.map(({ box }) => box));
    this.written.push(...placed);
    return true;
  }

  /** Writes everything that has found its place. */
  write() {
    const { g } = this;
    g.textAlign = 'center';
    g.lineJoin = 'round';
    for (const halo of [true, false]) {
      for (const { text, x, y, turn, size, color, spread } of this.written) {
        setType(g, size, spread);
        g.save();
        g.translate(x, y);
        g.rotate(turn);
        if (halo) {
          g.setLineDash([]);
          for (const [wide, alpha] of [[6, 0.28], [3.2, 0.6]]) {
            g.strokeStyle = `${PALE}${alpha})`;
            g.lineWidth = wide;
            g.strokeText(text, 0, 0);
          }
        } else {
          g.fillStyle = color;
          g.fillText(text, 0, 0);
        }
        g.restore();
      }
    }
    g.letterSpacing = '0px';
  }
}

function setType(g, size, spread) {
  g.font = `italic ${size}px ${SERIF}`;
  g.letterSpacing = `${spread}px`;
}

/** Shares of a line in the order 1/2, 1/4, 3/4, 1/8 ..., so the first names stand far apart. */
function inTurn(i) {
  const half = 2 ** Math.floor(Math.log2(i));
  return ((i - half) * 2 + 1) / (half * 2);
}

/** `[x, y, width, known]` at a distance along a path. */
function pointAt(path, lengths, far) {
  let [low, high] = [0, path.length - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (lengths[middle] <= far) low = middle;
    else high = middle;
  }
  const t = (far - lengths[low]) / (lengths[high] - lengths[low] || 1);
  const [a, b] = [path[low], path[high]];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] && b[3]];
}
