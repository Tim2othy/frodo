/** Small drawings on the map: places, the village and the city close up, and what swims in the sea. */

import { TAU, clamp } from '../../core/math.js';
import { hash2 } from '../../core/rng.js';
import { CITY } from '../../world/land.js';
import { HOME, TOWN_HUTS } from '../../world/places.js';
import { FADED, INK, RED, fillShape, stroke } from './ink.js';

const WALL_TINT = '#ecdcb4';
const ROOF_TINT = '#b0563f';
const THATCH_TINT = '#cba765';
const STONE_TINT = '#cdbfa2';
/** Open squares, in the color of the roads. */
const TRODDEN = '#efdcae';
const LAMP_TINT = '#f0b848';

/** Half the width and the height of each icon, in pixels. Everything else has the common size. */
const ICON_EXTENT = { city: [25, 30], huts: [21, 15], gate: [19, 17], common: [14, 13] };
export const extentOf = (kind) => ICON_EXTENT[kind] ?? ICON_EXTENT.common;

/** A little house. `s` is half its width. */
export function inkHouse(g, x, y, s, color = ROOF_TINT) {
  fillShape(g, [[x - s * 0.7, y - s * 0.1], [x + s * 0.7, y - s * 0.1], [x + s * 0.7, y + s * 0.9], [x - s * 0.7, y + s * 0.9]], WALL_TINT);
  stroke(g, [[x - s * 0.7, y], [x - s * 0.7, y + s * 0.9], [x + s * 0.7, y + s * 0.9], [x + s * 0.7, y]], INK, 1.2);
  const thatch = [[x - s, y], [x + s * 0.2, y - s * 1.5], [x + s, y], [x - s, y]];
  fillShape(g, thatch, color);
  stroke(g, thatch, INK, 1.2);
  if (s > 6) stroke(g, [[x, y + s * 0.9], [x, y + s * 0.35]], INK, s * 0.26);
}

const PLACE_ICONS = {
  huts(g) {
    for (const [x, y, s] of [[-12, -6, 6], [11, -7, 6], [-1, -3, 7.5], [13, 4, 6.5], [-12, 5, 7]]) inkHouse(g, x, y, s, x === -1 ? ROOF_TINT : THATCH_TINT);
  },
  hut(g) {
    inkHouse(g, 0, -1, 8);
    stroke(g, [[-4, -9], [-5, -13], [-2, -15], [-4, -18]], INK, 0.8);
  },
  /** A wall with towers, roofs behind it, and the tall tower with the lantern. */
  city(g) {
    for (const [x, y, s] of [[-14, -6, 5], [13, -6, 5], [-7, -9, 5], [7, -9, 5]]) inkHouse(g, x, y, s);
    fillShape(g, [[-3, 2], [-2.2, -21], [2.2, -21], [3, 2]], WALL_TINT);
    stroke(g, [[-3, 2], [-2.2, -21], [2.2, -21], [3, 2]], INK, 1.2);
    for (let i = 0; i < 9; i++) {
      const [s, c] = [Math.sin((i / 9) * TAU), Math.cos((i / 9) * TAU)];
      stroke(g, [[s * 6, -24.5 - c * 6], [s * 9, -24.5 - c * 9]], '#c98a2b', 1.1);
    }
    fillShape(g, [[-3, -21], [-3, -27], [3, -27], [3, -21]], LAMP_TINT);
    stroke(g, [[-3.6, -21], [-3, -27], [0, -32], [3, -27], [3.6, -21], [-3.6, -21]], INK, 1.2);
    const top = [[-22, 0]];
    for (let x = -22; x < 22; x += 4) top.push([x, 0], [x + 2, 0], [x + 2, 2.2], [x + 4, 2.2]);
    const wall = [...top, [22, 11], [-22, 11]];
    fillShape(g, wall, STONE_TINT);
    stroke(g, [...wall, wall[0]], INK, 1.2);
    for (const x of [-22, 22]) {
      const tower = [[x - 3.5, 12], [x - 3.5, -4], [x, -10], [x + 3.5, -4], [x + 3.5, 12]];
      fillShape(g, tower, STONE_TINT);
      stroke(g, [...tower, tower[0]], INK, 1.2);
    }
    fillShape(g, [[-3.5, 11], [-3.5, 6], [0, 3.5], [3.5, 6], [3.5, 11]], INK);
  },
  bridge(g) {
    const arch = [[-15, 3], [-8, -3], [0, -5], [8, -3], [15, 3], [15, 7], [9, 7], [6, 3], [0, 1], [-6, 3], [-9, 7], [-15, 7]];
    fillShape(g, arch, STONE_TINT);
    stroke(g, [...arch, arch[0]], INK, 1.3);
    stroke(g, [[-15, -1], [-8, -7], [0, -9], [8, -7], [15, -1]], INK, 1.1);
    for (const [x, y] of [[-8, -3], [0, -5], [8, -3]]) stroke(g, [[x, y], [x, y - 4]], INK, 1);
  },
  /** A bridge with a barred gatehouse on it. */
  gate(g) {
    PLACE_ICONS.bridge(g);
    const house = [[-7, 3], [-7, -12], [7, -12], [7, 3]];
    fillShape(g, house, WALL_TINT);
    stroke(g, house, INK, 1.3);
    fillShape(g, [[-9, -12], [0, -19], [9, -12]], ROOF_TINT);
    stroke(g, [[-9, -12], [0, -19], [9, -12], [-9, -12]], INK, 1.3);
    for (const x of [-3.2, 0, 3.2]) stroke(g, [[x, 3], [x, -7]], INK, 1.1);
    stroke(g, [[-4.5, 3], [-4.5, -6], [0, -9], [4.5, -6], [4.5, 3]], INK, 1.1);
    stroke(g, [[-4, -2], [4, -2]], INK, 1);
  },
  ferry(g) {
    stroke(g, [[-15, -6], [15, -6]], INK, 0.9);
    fillShape(g, [[-9, 0], [9, 0], [6, 5], [-6, 5]], THATCH_TINT);
    stroke(g, [[-9, 0], [9, 0], [6, 5], [-6, 5], [-9, 0]], INK, 1.5);
    stroke(g, [[0, 0], [0, -6]], INK, 1.4);
  },
  /** An uprooted tree that lies over the water. */
  log(g) {
    for (const [x, y] of [[-16, -5], [-17, 0], [-15, 6], [-12, -6]]) stroke(g, [[-10, 1], [x, y]], INK, 1.2);
    const trunk = [[-11, -3], [10, -3.5], [10, 1], [-11, 4]];
    fillShape(g, trunk, THATCH_TINT);
    stroke(g, [...trunk, trunk[0]], INK, 1.3);
    stroke(g, [[-7, 0.5], [6, -1]], INK, 0.7);
    for (const [x, y] of [[15, -8], [17, -2], [14, 4]]) stroke(g, [[8, -1], [x, y], [x + 3, y - 2]], INK, 1);
    for (const x of [-6, 0, 6]) stroke(g, [[x - 2, 8], [x, 7], [x + 2, 8]], INK, 0.8);
  },
  camp(g) {
    fillShape(g, [[-10, 6], [0, -9], [10, 6]], WALL_TINT);
    fillShape(g, [[-3.5, 6], [0, -3], [3.5, 6]], INK);
    stroke(g, [[-2, -12], [10, 6], [-10, 6], [2, -12]], INK, 1.4);
  },
  stones(g) {
    for (let i = 0; i < 5; i++) {
      const [x, y] = [Math.sin(i * 1.257 + 0.6) * 10, Math.cos(i * 1.257 + 0.6) * 5 + 3];
      const stone = [[x - 2.4, y], [x - 1.6, y - 8], [x + 1.4, y - 9], [x + 2.6, y]];
      fillShape(g, stone, STONE_TINT);
      stroke(g, [...stone, stone[0]], INK, 1.1);
    }
  },
  falls(g) {
    stroke(g, [[-11, -9], [-6, -10], [7, -10], [12, -8]], INK, 1.6);
    for (const x of [-5, -1.5, 2, 5.5]) stroke(g, [[x, -10], [x + 1, -2], [x - 0.5, 5]], '#3d6173', 1.4);
    stroke(g, [[-9, 7], [-5, 5], [-1, 8], [3, 5], [7, 8], [10, 6]], '#3d6173', 1.1);
  },
  bench(g) {
    stroke(g, [[-8, 5], [-8, -1], [8, -1], [8, 5]], INK, 1.9);
    stroke(g, [[-8, -1], [-9, -7], [9, -7], [8, -1]], INK, 1.3);
  },
  mine(g) {
    const door = [[-5, 7], [-5, -4], [0, -9], [5, -4], [5, 7]];
    fillShape(g, door, '#b9683e');
    stroke(g, [...door, door[0]], INK, 1.6);
    fillShape(g, [[0, 0], [-3, -3], [-2, 1], [0, 2], [2, 1], [3, -3]], INK);
  },
};

export function drawIcon(g, kind, x, y, scale) {
  if (!PLACE_ICONS[kind]) return;
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  PLACE_ICONS[kind](g);
  g.restore();
}

/** Every house in Puddlewick, where it really stands. Yours has the red roof. */
export function inkVillage(g, at, scale) {
  const size = Math.max(4.6, 5.6 * scale);
  inkDisc(g, ...at(0, 0), 12.5 * scale, TRODDEN);
  for (const [x, z] of [...TOWN_HUTS].sort((a, b) => a[1] - b[1])) inkHouse(g, ...at(x, z), size, THATCH_TINT);
  inkHouse(g, ...at(HOME.x, HOME.z), size * 1.15);
  const [x, y] = at(0, 0);
  const well = Math.max(2, 1.6 * scale);
  inkDisc(g, x, y, well + 1.2, INK);
  inkDisc(g, x, y, well, '#b4d3d3');
}

function inkDisc(g, x, y, r, color) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
}

/** The city as seen from above: a round wall with its towers, rings of roofs, and the lantern in the middle. */
export function inkCity(g, at, scale) {
  const [cx, cy] = at(CITY.x, CITY.z);
  const on = (turn, far) => [cx + Math.sin(turn) * far * scale, cy + Math.cos(turn) * far * scale];
  const wall = CITY.radius - 6;
  // The wall is open at the gates in the south, east and west.
  for (const [from, to] of [[0.07, 0.25 * TAU - 0.07], [0.25 * TAU + 0.07, 0.75 * TAU - 0.07], [0.75 * TAU + 0.07, TAU - 0.07]]) {
    const bow = Array.from({ length: 30 }, (_, i) => on(from + ((to - from) * i) / 29, wall));
    stroke(g, bow, INK, Math.max(3.6, 5 * scale));
    stroke(g, bow, STONE_TINT, Math.max(1.6, 5 * scale - 2));
    for (const turn of [from, to]) inkTower(g, ...on(turn, wall), Math.max(3, 5 * scale));
  }
  inkDisc(g, cx, cy, 27 * scale, TRODDEN);
  const houses = [];
  for (const [far, many] of [[42, 13], [82, 25], [102, 31]]) {
    for (let i = 0; i < many; i++) {
      const turn = ((i + 0.5) / many) * TAU;
      const offStreet = Math.min(...[0, 0.25, 0.75, 1].map((gate) => Math.abs(turn - gate * TAU))) * far;
      if (offStreet > 8) houses.push([...on(turn, far + (hash2(i, far, 8) - 0.5) * 5), hash2(i, far, 9)]);
    }
  }
  houses.sort((a, b) => a[1] - b[1]);
  for (const [x, y, pick] of houses) inkHouse(g, x, y, (4.4 + pick) * scale, pick < 0.3 ? THATCH_TINT : ROOF_TINT);
  const s = clamp(scale * 1.1, 0.8, 2.4);
  const mast = [[cx - 4 * s, cy + 4 * s], [cx - 2.5 * s, cy - 18 * s], [cx + 2.5 * s, cy - 18 * s], [cx + 4 * s, cy + 4 * s]];
  fillShape(g, mast, WALL_TINT);
  stroke(g, [...mast, mast[0]], INK, 1.3);
  const lantern = [[cx - 4 * s, cy - 18 * s], [cx - 3 * s, cy - 25 * s], [cx, cy - 30 * s], [cx + 3 * s, cy - 25 * s], [cx + 4 * s, cy - 18 * s]];
  fillShape(g, lantern, LAMP_TINT);
  stroke(g, [...lantern, lantern[0]], INK, 1.3);
}

function inkTower(g, x, y, r) {
  inkDisc(g, x, y, r + 1.2, INK);
  inkDisc(g, x, y, r, STONE_TINT);
}

/** A cross in red ink, as if you had added it yourself. */
export function drawCross(g, x, y) {
  for (const side of [-1, 1]) stroke(g, [[x - 6 * side, y - 6], [x + 1 * side, y + 1], [x + 6.5 * side, y + 6]], RED, 2.6);
}

export function drawHorseshoe(g, x, y) {
  g.setLineDash([]);
  g.strokeStyle = RED;
  g.lineWidth = 2.8;
  g.beginPath();
  g.arc(x, y - 3, 5.5, 2.3, 0.84);
  g.lineTo(x + 4.4, y + 6);
  g.moveTo(x - 3.7, y + 1);
  g.lineTo(x - 4.4, y + 6);
  g.stroke();
}

/** Somewhere you only know roughly: a smudge that is darkest where it most likely is. */
export function drawSmudge(g, x, y, reach) {
  const smudge = g.createRadialGradient(x, y, 0, x, y, reach);
  smudge.addColorStop(0, 'rgba(122, 74, 34, 0.34)');
  smudge.addColorStop(0.6, 'rgba(122, 74, 34, 0.15)');
  smudge.addColorStop(1, 'rgba(122, 74, 34, 0)');
  g.fillStyle = smudge;
  g.fillRect(x - reach, y - reach, reach * 2, reach * 2);
  g.setLineDash([4, 6]);
  g.strokeStyle = FADED;
  g.lineWidth = 1.6;
  g.beginPath();
  g.arc(x, y, reach * 0.8, 0, 7);
  g.stroke();
  inkHouse(g, x, y - 2, 8);
}

/** Dashes over the water where it can be waded. */
export function drawFord(g, [x, y], scale) {
  const s = clamp(scale, 0.6, 2.4);
  for (let i = -2; i <= 2; i++) stroke(g, [[x + i * 6 * s - 1.6 * s, y + (i % 2) * 1.6 * s], [x + i * 6 * s + 1.6 * s, y + (i % 2) * 1.6 * s]], INK, 1.8 * s);
}

/** A bridge seen from above: two rails over the water. `ends` are the middles of its ends. */
export function drawSpan(g, [a, b], wide, trunk) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [nx, ny] = [(-(b[1] - a[1]) / long) * wide, ((b[0] - a[0]) / long) * wide];
  const deck = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
  fillShape(g, deck, trunk ? THATCH_TINT : '#e6d0a0');
  stroke(g, deck.slice(0, 2), INK, 1.5);
  stroke(g, deck.slice(2), INK, 1.5);
}

/** A small ship with a lantern at the stern. */
export function drawShip(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const hull = [[-17, -1], [-13, 7], [10, 7], [17, -3], [10, -1], [-10, 0]];
  fillShape(g, hull, '#b98a58');
  stroke(g, [...hull, hull[0]], INK, 1.3);
  stroke(g, [[-14, 3], [13, 3]], INK, 0.7);
  for (const [mast, tall, wide] of [[-5, 25, 8], [5, 20, 6]]) {
    stroke(g, [[mast, 0], [mast, -tall - 3]], INK, 1.2);
    g.fillStyle = '#f3e7c8';
    g.strokeStyle = INK;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(mast - wide * 0.7, -tall);
    g.lineTo(mast + wide * 0.7, -tall);
    g.quadraticCurveTo(mast + wide * 1.7, -tall * 0.55, mast + wide, -5);
    g.lineTo(mast - wide * 0.6, -5);
    g.quadraticCurveTo(mast + wide * 0.4, -tall * 0.55, mast - wide * 0.7, -tall);
    g.fill();
    g.stroke();
  }
  fillShape(g, [[-5, -28], [4, -30.5], [-5, -33]], RED);
  stroke(g, [[-16, -1], [-19, -8]], INK, 1);
  fillShape(g, [[-21, -8], [-21, -12], [-17, -12], [-17, -8]], LAMP_TINT);
  stroke(g, [[-21, -8], [-21, -12], [-17, -12], [-17, -8], [-21, -8]], INK, 1);
  for (const [left, right, down] of [[-26, -8, 9], [-4, 12, 11], [14, 25, 8]]) inkRipple(g, left, right, down);
  g.restore();
}

/** What lives out there, people say: a sea snake with the feelers and the wings of a moth. */
export function drawBeast(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.lineJoin = g.lineCap = 'round';
  g.setLineDash([]);
  // Humps from the tail to the neck
  for (const [hx, r] of [[34, 6], [20, 8.5], [2, 11]]) {
    for (const [color, width] of [[INK, 8], ['#9fb7a4', 5.6]]) {
      g.strokeStyle = color;
      g.lineWidth = width * (0.55 + r / 24);
      g.beginPath();
      g.arc(hx, 6, r, Math.PI * 1.02, Math.PI * 1.98);
      g.stroke();
    }
    for (const turn of [-0.7, 0, 0.7]) stroke(g, [[hx + Math.sin(turn) * (r + 3), 6 - Math.cos(turn) * (r + 3)], [hx + Math.sin(turn) * (r + 6), 6 - Math.cos(turn) * (r + 6)]], INK, 1);
  }
  const wing = [[3, -8], [10, -25], [21, -27], [19, -17], [23, -10], [11, -6]];
  fillShape(g, wing, '#e9d7ab');
  stroke(g, [...wing, wing[0]], INK, 1.2);
  stroke(g, [[5, -9], [17, -23]], INK, 0.7);
  stroke(g, [[7, -8], [18, -14]], INK, 0.7);
  for (const [color, width] of [[INK, 9], ['#9fb7a4', 6.4]]) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(-14, 7);
    g.bezierCurveTo(-10, -8, -27, -12, -20, -24);
    g.stroke();
  }
  const head = [[-17, -29], [-15, -23], [-20, -19], [-33, -18], [-34, -21], [-25, -27]];
  fillShape(g, head, '#9fb7a4');
  stroke(g, [...head, head[0]], INK, 1.3);
  stroke(g, [[-33, -19.5], [-24, -21]], INK, 0.8);
  g.fillStyle = INK;
  g.beginPath();
  g.arc(-22, -24, 1.3, 0, 7);
  g.fill();
  for (const [tip, lift] of [[-31, -41], [-14, -43]]) {
    const bend = [[-20, -28], [(tip - 20) / 2, lift + 7], [tip, lift]];
    stroke(g, bend, INK, 1.1);
    for (const t of [0.35, 0.6, 0.85]) {
      const [fx, fy] = [bend[1][0] + (tip - bend[1][0]) * t, bend[1][1] + (lift - bend[1][1]) * t];
      stroke(g, [[fx - 3, fy - 1], [fx, fy], [fx + 3, fy - 2]], INK, 0.8);
    }
  }
  for (const [left, right, down] of [[-26, -4, 8], [-8, 14, 11], [10, 30, 8], [26, 44, 10]]) inkRipple(g, left, right, down);
  g.restore();
}

function inkRipple(g, left, right, y) {
  const middle = (left + right) / 2;
  stroke(g, [[left, y], [(left + middle) / 2, y - 1.6], [middle, y], [(middle + right) / 2, y - 1.6], [right, y]], '#3d6173', 1);
}
