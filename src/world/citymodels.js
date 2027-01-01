/** What Lanthorn is built of. Everything stands on y = 0, and fronts face +z. */

import { TAU } from '../core/math.js';
import { Shape } from '../gfx/shapes.js';
import { CITY_WALL, HOUSE_KINDS, MAP_HOUSE, MAP_ROOM } from './city.js';

const WALL_STONE = '#9b958e';
const FOOT_STONE = '#7f7a78';
const LIME_STONE = '#cfc6b4';
const OAK_BEAM = '#5b4436';
const OAK_PLANK = '#8d6a4a';
const WINDOW_GLOW = '#ffce73';
const LAMP_GLOW = '#ffd98a';
const GREEN_COPPER = '#5f9a8c';
const STOREY = 2.15;

const paint = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** A roof with two slopes on a wall of `wide` by `deep`. `along` is the way its ridge runs: z looks at the street with the gable. */
function gableRoof(s, { y, z = 0, x = 0, wide, deep, tall, along = 'z', roof, wall, over = 0.35 }) {
  const ridge = (along === 'z' ? deep : wide) + over * 2;
  const half = (along === 'z' ? wide : deep) / 2;
  const reach = half + over;
  const drop = (tall / half) * over;
  const slope = Math.atan2(tall, half);
  const long = Math.hypot(reach, tall + drop);
  for (const side of [-1, 1]) {
    const middle = y + (tall - drop) / 2 + 0.06;
    if (along === 'z') s.box(x + (side * reach) / 2, middle, z, long, 0.2, ridge, roof, { roll: -side * slope });
    else s.box(x, middle, z + (side * reach) / 2, ridge, 0.2, long, roof, { pitch: side * slope });
  }
  const color = paint(wall);
  const [w, d] = [wide / 2, deep / 2];
  if (along === 'z') s.triangle([x - w, y, z + d], [x + w, y, z + d], [x, y + tall, z + d], color).triangle([x + w, y, z - d], [x - w, y, z - d], [x, y + tall, z - d], color);
  else s.triangle([x + w, y, z + d], [x + w, y, z - d], [x + w, y + tall, z], color).triangle([x - w, y, z - d], [x - w, y, z + d], [x - w, y + tall, z], color);
  return s;
}

/** A window in a wall that looks along `yaw`. Dark ones are where somebody sleeps already. */
function windowPane(s, x, y, z, { yaw = 0, wide = 0.62, tall = 0.85, lit = true, sill = false } = {}) {
  const [c, n] = [Math.cos(yaw), Math.sin(yaw)];
  const corner = (side, up) => [x + (c * side * wide) / 2 + n * 0.05, y + (up * tall) / 2, z - (n * side * wide) / 2 + c * 0.05];
  const [a, b, d, e] = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  const [color, glow] = [paint(lit ? WINDOW_GLOW : '#4f6470'), lit ? 1 : 0];
  s.triangle(a, b, d, color, glow).triangle(a, d, e, color, glow);
  if (sill) s.box(x, y - tall / 2 - 0.05, z + 0.08, wide + 0.3, 0.12, 0.26, '#6b4c36');
}

/** A door with its frame and a step. */
function frontDoor(s, x, z, color) {
  s.box(x, 0.85, z, 1.5, 1.95, 0.14, OAK_BEAM).box(x, 0.8, z + 0.07, 1.06, 1.66, 0.1, color).box(x, 0.03, z + 0.4, 1.6, 0.2, 0.7, FOOT_STONE)
    .box(x + 0.34, 0.8, z + 0.15, 0.1, 0.1, 0.08, '#e0b84a');
}

/**
 * A house with upper floors that reach out a little further than the ones below.
 * `doors` and `bays` are metres to the side, and `dark` says which windows are not lit.
 */
function townhouse(kind, { floors, wall, lower = FOOT_STONE, trim = OAK_BEAM, roof, tall, along, doors, door, bays, jut = 0.24, dark = 0, gables = null }) {
  const { wide, deep, chimney } = HOUSE_KINDS[kind];
  const s = new Shape().box(0, STOREY / 2 - 0.35, 0, wide, STOREY + 0.7, deep, lower);
  let window = 0;
  const lit = () => (++window * 7) % 5 !== dark;
  for (const x of doors) frontDoor(s, x, deep / 2, door);
  for (const x of bays) if (doors.every((at) => Math.abs(at - x) > 1.25)) windowPane(s, x, 1.15, deep / 2, { wide: 0.9, lit: lit(), sill: true });
  for (let floor = 1; floor < floors; floor++) {
    const [w, d, y] = [wide + jut * floor, deep + jut * floor, STOREY * floor];
    s.box(0, y + STOREY / 2, 0, w, STOREY, d, wall).box(0, y + 0.06, 0, w + 0.12, 0.24, d + 0.12, trim);
    for (const side of [-1, 1]) {
      s.box(side * (w / 2 - 0.08), y + STOREY / 2, d / 2, 0.2, STOREY, 0.12, trim);
      windowPane(s, (side * w) / 2, y + 1.2, side * 0.9, { yaw: (side * TAU) / 4, lit: lit() });
    }
    for (const x of bays) windowPane(s, x, y + 1.2, d / 2, { lit: lit(), sill: floor === 1 });
    windowPane(s, bays[0] * 0.5, y + 1.2, -d / 2, { yaw: TAU / 2, lit: lit() });
    if (floor === 1 && bays.length > 1) s.box((bays[0] + bays[1]) / 2, y + STOREY / 2, d / 2 + 0.01, 0.16, STOREY * 1.03, 0.08, trim, { roll: 0.42 });
  }
  const top = { y: STOREY * floors, wide: wide + jut * (floors - 1), deep: deep + jut * (floors - 1), tall, along, roof, wall };
  if (gables) for (const [x, w] of gables) gableRoof(s, { ...top, x, wide: w });
  else gableRoof(s, top);
  for (const x of along === 'z' ? (gables ?? [[0]]).map(([at]) => at) : []) windowPane(s, x, top.y + tall * 0.3, top.deep / 2, { wide: 0.5, tall: 0.6, lit: lit() });
  const [cx, high, cz] = chimney;
  return s.box(cx, high - 1.9, cz, 0.7, 3.8, 0.7, '#8f7a70');
}

/** A little window house on a slope of the roof. */
function dormerWindow(s, x, y, z, roof, wall) {
  s.box(x, y, z - 0.5, 1.2, 1.1, 1.4, wall);
  windowPane(s, x, y + 0.02, z + 0.2, { wide: 0.6, tall: 0.6 });
  return gableRoof(s, { x, y: y + 0.55, z: z - 0.6, wide: 1.2, deep: 1.6, tall: 0.75, roof, wall, over: 0.16 });
}

/** A sloping cloth over a stall or a shop window, in stripes. */
function stripedAwning(s, x, y, z, wide, deep, colors) {
  const strips = Math.round(wide / 0.55);
  for (let i = 0; i < strips; i++) s.box(x + ((i + 0.5) / strips - 0.5) * wide, y, z, wide / strips, 0.07, deep, colors[i % colors.length], { pitch: 0.34, sway: 0.15 });
  return s;
}

function cityShop() {
  const s = townhouse('cityShop', { floors: 3, wall: '#e2d2b4', roof: '#54698a', tall: 3.6, along: 'z', doors: [2.1], door: '#3f6f78', bays: [-1.7, 1.7], dark: 3 });
  s.box(-1.1, 1.05, 3.24, 3.2, 1.25, 0.16, WINDOW_GLOW, { glow: 1 }).box(-1.1, 1.05, 3.3, 0.1, 1.3, 0.12, OAK_BEAM).box(-1.1, 0.36, 3.45, 3.5, 0.16, 0.5, OAK_PLANK);
  for (const [x, color] of [[-2.2, '#a5543c'], [-1.5, '#e0b84a'], [-0.6, '#7aa04c'], [0.1, '#f2ead8']]) s.box(x, 0.58, 3.5, 0.34, 0.3, 0.26, color);
  return stripedAwning(s, -1.1, 2.0, 3.85, 3.6, 1.3, ['#c2553f', '#f2ead8']);
}

function cityCorner() {
  const s = townhouse('cityCorner', { floors: 2, wall: '#e9dcc0', roof: '#b0593c', tall: 3.9, along: 'x', doors: [-1.8], door: '#5d7a44', bays: [-2.1, 0.2, 2.2], dark: 1 });
  return dormerWindow(dormerWindow(s, -1.5, 5.3, 2.4, '#b0593c', '#e9dcc0'), 1.6, 5.3, 2.4, '#b0593c', '#e9dcc0');
}

function cityInn() {
  const s = townhouse('cityInn', { floors: 3, wall: '#ecd9a8', lower: '#a08a6c', roof: '#7d4a52', tall: 3.7, along: 'x', doors: [0], door: '#a5543c', bays: [-4.4, -2.2, 0, 2.2, 4.4], jut: 0.3, dark: 9 });
  for (const x of [-3, 3]) dormerWindow(s, x, 7.5, 2.7, '#7d4a52', '#ecd9a8');
  // The sign: a moth that has come too close to a candle
  return s.box(1.7, 2.9, 4.5, 0.12, 0.12, 1.9, OAK_BEAM).box(1.7, 2.2, 4.8, 0.12, 1.1, 1.1, '#3f5f78').ball(1.8, 2.35, 4.6, 0.06, 0.2, 0.16, '#f2ead8', { rows: 3, sides: 6 }).ball(1.8, 2.35, 5, 0.06, 0.2, 0.16, '#f2ead8', { rows: 3, sides: 6 })
    .box(1.8, 2, 4.8, 0.1, 0.34, 0.1, '#ffe08a', { glow: 1 }).box(-1, 2.05, 3.75, 0.3, 0.4, 0.3, LAMP_GLOW, { glow: 1 }).box(1, 2.05, 3.75, 0.3, 0.4, 0.3, LAMP_GLOW, { glow: 1 })
    .box(-3.4, 0.45, 4, 1.9, 0.12, 0.5, OAK_PLANK).box(-3.4, 0.15, 4, 1.6, 0.5, 0.3, OAK_BEAM);
}

/** One piece of the city wall, with a walk behind its teeth. */
function wallPiece() {
  const long = (CITY_WALL.radius + CITY_WALL.thick / 2) * 2 * Math.tan(TAU / CITY_WALL.pieces / 2) + 0.1;
  const s = new Shape().box(0, 2.5, 0, long, 7, CITY_WALL.thick, WALL_STONE).box(0, 0.1, 0.1, long, 1.8, CITY_WALL.thick + 0.3, FOOT_STONE);
  for (const side of [-0.33, 0, 0.33]) s.box(side * long, 6.5, CITY_WALL.thick / 2 - 0.15, long * 0.19, 1.1, 0.5, WALL_STONE);
  return s;
}

function wallRoundTower(s, x, z, radius, tall, roof) {
  return s.tube(x, -0.6, z, radius * 1.06, radius * 0.94, tall + 0.6, 10, WALL_STONE).tube(x, -0.6, z, radius * 1.13, radius * 1.1, 1.7, 10, FOOT_STONE)
    .tube(x, tall, z, radius * 1.16, radius * 1.16, 0.9, 10, FOOT_STONE).tube(x, tall + 0.9, z, radius * 1.34, 0, radius * 1.75, 10, roof);
}

function wallTower() {
  const s = wallRoundTower(new Shape(), 0, 0, 2.7, 8.6, '#54698a');
  for (const a of [0, 2.5, -2.5]) windowPane(s, Math.sin(a) * 2.6, 7.2, Math.cos(a) * 2.6, { yaw: a, wide: 0.45, tall: 0.95 });
  return s;
}

/** Two towers and a room over the road. The doors stand open. */
function cityGatehouse() {
  const { side, radius } = CITY_WALL.gateTower;
  const inner = side - radius;
  const s = new Shape().box(0, 7.6, 0, side * 2, 4.4, 4.2, '#a8a097').box(0, 5.35, 0, side * 2, 0.3, 4.5, FOOT_STONE).box(0, 9.9, 0, side * 2, 0.3, 4.6, FOOT_STONE);
  for (const way of [-1, 1]) {
    wallRoundTower(s, way * side, 0, radius, 11, '#54698a');
    s.box(way * (inner - 0.35), 5, 0, 1.5, 0.8, 4.1, '#a8a097', { roll: -way * 0.7 });
    s.box(way * (inner + 0.08), 1.9, -3.3, 0.18, 4, 3, OAK_PLANK).box(way * (inner - 0.02), 1, -3.3, 0.1, 0.24, 3, '#4d4440').box(way * (inner - 0.02), 3, -3.3, 0.1, 0.24, 3, '#4d4440');
    windowPane(s, way * 1.5, 7.9, 2.1, { wide: 0.7, tall: 1.1 });
    windowPane(s, way * 1.5, 7.9, -2.1, { yaw: TAU / 2, wide: 0.7, tall: 1.1 });
    for (const [x, y, z] of [[inner + 0.1, 3.5, 3.05], [1.4, 4.5, -2.4]]) s.box(way * x, y, z, 0.4, 0.55, 0.4, LAMP_GLOW, { glow: 1 }).tube(way * x, y + 0.3, z, 0.4, 0, 0.35, 4, '#4d4440', { yaw: TAU / 8 });
    // Banners with a moth on them
    s.box(way * side, 7.1, radius + 0.06, 1.7, 3.6, 0.08, '#a5543c', { sway: 0.2 });
    for (const wing of [-1, 1]) s.ball(way * side + wing * 0.36, 7.4, radius + 0.12, 0.34, 0.44, 0.05, '#ffe08a', { rows: 3, sides: 6, roll: -wing * 0.5, sway: 0.2 });
  }
  for (let i = -3; i <= 3; i++) s.box(i * 0.75, 4.95, 0.3, 0.13, 1, 0.13, '#4d4440');
  return gableRoof(s, { y: 10, wide: side * 2, deep: 4, tall: 2.6, along: 'x', roof: '#54698a', wall: WALL_STONE });
}

/** The Great Lantern. The lamp is as big as a house, and people steer by it. */
function greatLantern() {
  const s = new Shape().tube(0, -0.5, 0, 4, 3.9, 0.9, 8, FOOT_STONE).tube(0, 0.4, 0, 3.4, 3.3, 0.45, 8, WALL_STONE)
    .tube(0, 0.8, 0, 2.9, 2.5, 5, 8, LIME_STONE).tube(0, 5.8, 0, 2.8, 2.7, 0.5, 8, FOOT_STONE).tube(0, 6.3, 0, 2.2, 1.45, 24, 8, LIME_STONE);
  for (const y of [13, 21]) s.tube(0, y, 0, 2.15 - (y - 6) * 0.03, 2.12 - (y - 6) * 0.03, 0.4, 8, FOOT_STONE);
  for (let i = 0; i < 9; i++) {
    const a = TAU / 16 + (i * TAU) / 8;
    const y = 8 + i * 2.4;
    const out = (2.2 - ((y - 6.3) / 24) * 0.75) * 0.94;
    windowPane(s, Math.sin(a) * out, y, Math.cos(a) * out, { yaw: a, wide: 0.42, tall: 0.9 });
  }
  s.box(0, 1.9, 2.72, 1.5, 2.2, 0.2, OAK_BEAM).box(0, 1.8, 2.82, 1.1, 1.9, 0.14, GREEN_COPPER)
    .tube(0, 29, 0, 1.5, 3.3, 1.4, 8, WALL_STONE).tube(0, 30.4, 0, 3.4, 3.4, 0.35, 8, FOOT_STONE)
    .tube(0, 30.7, 0, 1.9, 2.5, 5.4, 8, LAMP_GLOW, { glow: 1 }).tube(0, 36.1, 0, 3.3, 1.9, 1.2, 8, GREEN_COPPER).tube(0, 37.3, 0, 2, 0.35, 3.4, 8, GREEN_COPPER).tube(0, 40.6, 0, 0.12, 0.06, 2, 5, '#4d4440');
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    s.limb([[Math.sin(a) * 1.95, 30.7, Math.cos(a) * 1.95, 0.12], [Math.sin(a) * 2.58, 36.2, Math.cos(a) * 2.58, 0.12]], 4, [0.3, 0.27, 0.25])
      .box(Math.sin(a) * 3.1, 31.2, Math.cos(a) * 3.1, 0.12, 1, 0.12, '#4d4440').box(Math.sin(a + TAU / 16) * 2.95, 31.7, Math.cos(a + TAU / 16) * 2.95, 2.4, 0.1, 0.1, '#4d4440', { yaw: a + TAU / 16 });
  }
  // A copper moth on the tip
  for (const wing of [-1, 1]) s.ball(wing * 0.55, 42.6, 0, 0.6, 0.75, 0.1, '#c98a4a', { rows: 3, sides: 6, roll: -wing * 0.6 }).ball(wing * 0.4, 41.9, 0, 0.4, 0.45, 0.1, '#b9683e', { rows: 3, sides: 6, roll: wing * 0.4 });
  return s.ball(0, 42.3, 0, 0.13, 0.7, 0.13, '#8a4a2c', { rows: 3, sides: 5 });
}

function cityLamp() {
  return new Shape().box(0, 0.1, 0, 0.28, 0.8, 0.28, FOOT_STONE).tube(0, 0.4, 0, 0.07, 0.05, 2.5, 4, '#3f4a4c')
    .tube(0, 2.85, 0, 0.1, 0.24, 0.12, 4, '#3f4a4c', { yaw: TAU / 8 }).tube(0, 2.97, 0, 0.2, 0.27, 0.5, 4, LAMP_GLOW, { glow: 1, yaw: TAU / 8 }).tube(0, 3.47, 0, 0.36, 0.05, 0.32, 4, '#3f4a4c', { yaw: TAU / 8 });
}

function mothFountain() {
  const s = new Shape().tube(0, -0.3, 0, 2.1, 2.1, 0.85, 10, WALL_STONE).tube(0, 0.5, 0, 1.8, 1.8, 0.06, 10, '#5b93a0').tube(0, 0.5, 0, 0.4, 0.28, 1.3, 7, LIME_STONE)
    .tube(0, 1.7, 0, 0.25, 0.95, 0.3, 9, LIME_STONE).tube(0, 1.98, 0, 0.85, 0.85, 0.05, 9, '#7fb4bd').ball(0, 2.3, 0, 0.14, 0.34, 0.14, GREEN_COPPER);
  for (const side of [-1, 1]) s.ball(side * 0.28, 2.5, 0, 0.28, 0.34, 0.07, GREEN_COPPER, { rows: 3, sides: 6, roll: -side * 0.5 });
  for (let i = 0; i < 5; i++) s.box(Math.sin(i * 1.257) * 0.95, 1.25, Math.cos(i * 1.257) * 0.95, 0.12, 1.45, 0.12, '#bfe0e6', { sway: -1 });
  return s;
}

function marketStall(colors, goods) {
  const s = new Shape().box(0, 0.34, 0, 2.9, 0.74, 0.95, OAK_PLANK).box(0, 0.73, 0.05, 3.1, 0.1, 1.15, '#a8744a');
  for (const x of [-1.45, 1.45]) s.box(x, 1.15, 0.6, 0.1, 2.3, 0.1, OAK_BEAM).box(x, 1.35, -0.6, 0.1, 2.8, 0.1, OAK_BEAM);
  stripedAwning(s, 0, 2.45, 0, 3.3, 1.7, colors);
  goods(s);
  return s;
}

const fruitGoods = (s) => {
  [['#d8402f', -1.05], ['#e0963c', -0.35], ['#8fae4a', 0.35], ['#7d4a6a', 1.05]].forEach(([color, x]) => {
    s.box(x, 0.84, 0.1, 0.6, 0.16, 0.8, OAK_BEAM);
    for (const [dx, dz] of [[-0.14, -0.15], [0.14, -0.1], [-0.1, 0.2], [0.14, 0.22], [0, 0.03]]) s.ball(x + dx, 0.96 + (dx ? 0 : 0.1), 0.1 + dz, 0.13, 0.12, 0.13, color, { rows: 3, sides: 5 });
  });
};
const clothGoods = (s) => {
  ['#3f7f78', '#a5543c', '#e0b84a', '#6a5a8c', '#f2ead8', '#5c8a5a'].forEach((color, i) => s.tube(-1.2 + i * 0.47, 0.9, -0.35, 0.16, 0.16, 0.85, 6, color, { pitch: TAU / 4 }));
  for (const [x, color] of [[-0.8, '#a5543c'], [0.5, '#54698a']]) s.box(x, 1.75, -0.62, 0.85, 1.1, 0.05, color, { sway: 0.4 });
};
const cheeseGoods = (s) => {
  for (const [x, z, r] of [[-1, 0, 0.3], [-0.95, 0.05, 0.24], [-0.3, 0.1, 0.26]]) s.tube(x, r === 0.24 ? 0.98 : 0.78, z, r, r, 0.2, 9, '#e6c15a');
  for (const [x, z] of [[0.35, -0.1], [0.75, 0.15], [1.15, -0.1], [0.75, -0.25]]) s.ball(x, 0.88, z, 0.24, 0.13, 0.15, '#b9823f', { rows: 3, sides: 6 });
};

function handCart() {
  const s = new Shape().box(0, 0.75, 0, 1.3, 0.12, 2, OAK_PLANK).box(0, 1, -1, 1.3, 0.5, 0.08, OAK_BEAM);
  for (const side of [-1, 1]) {
    s.box(side * 0.65, 1, 0, 0.08, 0.45, 2, OAK_BEAM).tube(side * 0.68, 0.5, 0, 0.5, 0.5, 0.1, 9, '#6b4c36', { roll: side * -TAU / 4 }).box(side * 0.4, 0.62, 1.5, 0.08, 0.08, 1.4, OAK_BEAM, { pitch: 0.25 });
  }
  return s.ball(0, 1, -0.2, 0.55, 0.4, 0.75, '#c9a24c', { lump: 0.3, rows: 4, sides: 7 });
}

function barrelPile() {
  const s = new Shape();
  for (const [x, z, tall] of [[-0.25, 0, 0.85], [0.42, 0.12, 0.7]]) {
    s.tube(x, -0.05, z, 0.27, 0.33, tall / 2, 6, OAK_PLANK).tube(x, tall / 2 - 0.05, z, 0.33, 0.27, tall / 2, 6, OAK_PLANK);
  }
  return s.box(0.05, 0.2, 0.55, 0.5, 0.42, 0.42, '#a8744a', { yaw: 0.4 });
}

function washingLine() {
  const s = new Shape();
  for (const x of [-2.6, 2.6]) s.tube(x, -0.2, 0, 0.06, 0.05, 2.5, 5, OAK_BEAM);
  s.box(0, 2.16, 0, 5.2, 0.03, 0.03, '#d9c7a8');
  [['#f2ead8', 0.8, 0.9], ['#a5543c', 0.5, 0.6], ['#f2ead8', 0.7, 1.1], ['#54698a', 0.6, 0.7], ['#e0b84a', 0.4, 0.5]].forEach(([color, wide, tall], i) => s.box(-1.9 + i * 0.95, 2.14 - tall / 2, 0, wide, tall, 0.04, color, { sway: 0.9 }));
  return s;
}

function kitchenGarden() {
  const s = new Shape().box(0, 0.05, 0, 4, 0.26, 2.8, '#5f4a38');
  for (let i = 0; i < 9; i++) s.puff([-1.3 + (i % 3) * 1.3, 0.28, -0.9 + Math.floor(i / 3) * 0.9], [0.42, 0.22 + (i % 3) * 0.05, 0.26], i, i < 3 ? [0.42, 0.56, 0.3] : i < 6 ? [0.56, 0.62, 0.3] : [0.36, 0.5, 0.36]);
  return s;
}

function streetTree() {
  const s = new Shape().limb([[0, -0.3, 0, 0.24], [0.06, 1.2, 0, 0.17], [-0.05, 2.5, 0.05, 0.12], [0, 3.6, 0, 0.05]], 6, [0.4, 0.31, 0.25]);
  [[0, 4.1, 0, 1.25], [-0.85, 3.2, 0.3, 0.95], [0.85, 3.3, -0.2, 1], [0.1, 3, 0.9, 0.85], [-0.1, 3.1, -0.9, 0.9]].forEach(([x, y, z, r], i) => s.puff([x, y, z], [r, r * 0.8, r], i + 3, i % 2 ? [0.43, 0.58, 0.3] : [0.5, 0.64, 0.32], { frill: 6, sway: 0.3 }));
  return s;
}

/** The mapmaker's house as far up as you can see over, with everything that is in it. */
function mapWalls() {
  const { radius } = MAP_HOUSE;
  const s = new Shape().tube(0, -0.5, 0, radius + 0.05, radius + 0.05, 0.56, 20, '#8f6a48');
  for (let i = 0; i < 20; i++) {
    const a = ((i + 0.5) / 20) * TAU;
    if (Math.cos(a) > 0.97) continue;
    s.box(Math.sin(a) * radius, 0.75, Math.cos(a) * radius, 1.52, 1.75, 0.24, '#dfe3dc', { yaw: a });
    if (i % 4 === 2) s.box(Math.sin(a) * radius, 1, Math.cos(a) * radius, 0.75, 0.7, 0.3, WINDOW_GLOW, { yaw: a, glow: 1 });
  }
  for (const side of [-1, 1]) s.box(side * 1.35, 0.95, radius - 0.15, 0.24, 2.1, 0.4, OAK_BEAM);
  // The table, and the country on it
  s.box(-0.25, 0.66, -1.1, 2.5, 0.1, 1.3, '#a8744a').box(-0.3, 0.72, -1.1, 1.7, 0.03, 1, '#e4cf9f').box(-0.75, 0.75, -1.2, 0.5, 0.02, 0.05, '#4f7f86', { yaw: 0.9 }).box(-0.1, 0.75, -1, 0.9, 0.02, 0.05, '#7a4a30', { yaw: -0.3 }).box(0.25, 0.75, -1.35, 0.22, 0.03, 0.2, '#5d7a44')
    .tube(0.75, 0.7, -1.4, 0.06, 0.09, 0.12, 6, '#2a2024').tube(-1.15, 0.72, -0.75, 0.05, 0.05, 0.6, 5, '#f2ead8', { pitch: 1.57, yaw: 0.7 }).box(0.75, 0.9, -0.75, 0.16, 0.3, 0.16, LAMP_GLOW, { glow: 1.3 }).tube(0.75, 1.05, -0.75, 0.16, 0, 0.16, 4, '#4d4440');
  for (const x of [-1.3, 0.8]) for (const z of [-1.55, -0.65]) s.box(x, 0.3, z, 0.12, 0.66, 0.12, OAK_BEAM);
  // Racks full of rolled maps
  for (const [x, z] of MAP_ROOM.racks) {
    const yaw = Math.atan2(-x, -z);
    const at = (side, out) => [x + Math.cos(yaw) * side + Math.sin(yaw) * out, z - Math.sin(yaw) * side + Math.cos(yaw) * out];
    for (const y of [0.15, 0.6, 1.05]) {
      const [bx, bz] = at(0, 0);
      s.box(bx, y, bz, 1.1, 0.07, 0.5, OAK_BEAM, { yaw });
      for (let i = 0; i < 4; i++) {
        const [rx, rz] = at(-0.38 + i * 0.25, -0.2);
        s.tube(rx, y + 0.14, rz, 0.09, 0.09, 0.52, 6, ['#f2ead8', '#e4cf9f', '#d9c7a8'][(i + Math.round(y * 7)) % 3], { pitch: TAU / 4, yaw });
      }
    }
    for (const side of [-0.55, 0.55]) {
      const [px, pz] = at(side, 0);
      s.box(px, 0.65, pz, 0.08, 1.3, 0.5, OAK_BEAM, { yaw });
    }
  }
  const [gx, gz] = MAP_ROOM.globe;
  const [ox, oz] = MAP_ROOM.stove;
  return s.tube(gx, 0.05, gz, 0.28, 0.08, 0.5, 6, OAK_BEAM).ball(gx, 0.95, gz, 0.42, 0.42, 0.42, '#5f97a6', { rows: 6, sides: 9 }).ball(gx + 0.16, 1.05, gz + 0.16, 0.28, 0.24, 0.28, '#8fae5a', { rows: 4, sides: 6, lump: 0.4 })
    .ball(gx - 0.15, 0.8, gz + 0.2, 0.24, 0.18, 0.22, '#c9a865', { rows: 4, sides: 6, lump: 0.4 })
    .box(ox, 0.55, oz, 1, 1.1, 0.8, '#55504f', { yaw: 0.78 }).box(ox + 0.3, 0.45, oz + 0.3, 0.55, 0.45, 0.06, '#ff9440', { yaw: 0.78, glow: 1.4 }).tube(ox, 1.1, oz, 0.15, 0.13, 0.9, 6, '#6d6668')
    .tube(0, 0.06, 1.6, 1.3, 1.3, 0.03, 14, '#3f5f78').tube(0, 0.07, 1.6, 0.9, 0.9, 0.04, 8, '#e4cf9f')
    .box(1.75, 0.35, -2, 0.55, 0.1, 0.5, OAK_PLANK).box(1.75, 0.15, -2, 0.4, 0.4, 0.35, OAK_BEAM);
}

/** Its upper floor and a roof like a hat. Over the door hangs a compass rose. */
function mapRoof() {
  const { radius } = MAP_HOUSE;
  const s = new Shape().tube(0, 1.6, 0, radius + 0.12, radius + 0.12, 0.9, 16, '#dfe3dc').tube(0, 2.3, 0, radius + 0.45, radius + 0.45, 0.24, 16, OAK_BEAM).tube(0, 2.5, 0, radius + 0.35, radius + 0.25, 2.1, 16, '#dfe3dc')
    .tube(0, 4.55, 0, radius + 1, radius * 0.62, 2, 14, '#3f6f8a').tube(0, 6.5, 0, radius * 0.66, radius * 0.3, 2, 12, '#3f6f8a', { bendX: 0.35 }).tube(0.35, 8.45, 0, radius * 0.34, 0.05, 2.2, 9, '#3f6f8a', { bendX: 0.8 })
    .box(-2.6, 6, -2.2, 0.8, 4.2, 0.8, '#8f7a70').tube(0, 3.1, radius + 0.42, 0.85, 0.85, 0.1, 12, '#f2ead8', { pitch: TAU / 4 });
  for (const a of [0.55, -0.55, 1.4, -1.4, 2.4, -2.4]) windowPane(s, Math.sin(a) * (radius + 0.32), 3.6, Math.cos(a) * (radius + 0.32), { yaw: a, wide: 0.8, tall: 0.95 });
  for (let i = 0; i < 4; i++) s.box(0, 3.1, radius + 0.55, 0.16, i % 2 ? 0.9 : 1.5, 0.05, i % 2 ? '#4a3220' : '#b8321f', { roll: (i * TAU) / 8 });
  for (const side of [-1, 1]) s.box(side * 1.35, 1.9, radius + 0.25, 0.3, 0.42, 0.3, LAMP_GLOW, { glow: 1 });
  return s;
}

export const CITY_SHAPES = {
  cityNarrow: townhouse('cityNarrow', { floors: 3, wall: '#dfc9a6', roof: '#6a5a72', tall: 4.2, along: 'z', doors: [-1.2], door: '#a5543c', bays: [-1.3, 1.3], dark: 2 }),
  cityTwin: townhouse('cityTwin', { floors: 2, wall: '#e6d6c4', roof: '#a8583e', tall: 3.7, along: 'z', doors: [-3.6, 1.6], door: '#4f6f8f', bays: [-3.7, -1.6, 1.5, 3.7], dark: 4, gables: [[-2.66, 5.32], [2.66, 5.32]] }),
  cityCorner: cityCorner(), cityShop: cityShop(), cityInn: cityInn(),
  cityStone: townhouse('cityStone', { floors: 3, wall: '#b9b2a6', lower: '#8f8a86', trim: '#77726e', roof: '#4f6b62', tall: 3.4, along: 'x', doors: [1.3], door: '#7d4a52', bays: [-1.5, 1.5], jut: 0.06, dark: 0 }),
  cityWallPiece: wallPiece(), cityWallTower: wallTower(), cityGatehouse: cityGatehouse(), greatLantern: greatLantern(), cityLamp: cityLamp(),
  cityYard: new Shape().box(0, 0.45, 0, 1, 1.7, 0.4, FOOT_STONE).box(0, 1.35, 0, 1, 0.16, 0.56, WALL_STONE),
  cityFountain: mothFountain(), cityFruitStall: marketStall(['#5c8a5a', '#f2ead8'], fruitGoods), cityClothStall: marketStall(['#6a5a8c', '#e0b84a'], clothGoods), cityCheeseStall: marketStall(['#4f7f86', '#f2ead8'], cheeseGoods),
  cityCart: handCart(), cityBarrels: barrelPile(), cityWashing: washingLine(), cityGarden: kitchenGarden(), cityTree: streetTree(),
  cityPump: new Shape().tube(0, -0.2, 0, 0.2, 0.17, 1.5, 7, '#4f6b62').ball(0, 1.35, 0, 0.22, 0.16, 0.22, '#4f6b62').box(0, 1, 0.3, 0.1, 0.1, 0.5, '#4d4440').box(-0.3, 1.25, 0, 0.6, 0.07, 0.07, '#4d4440', { roll: 0.5 }).box(0, 0.15, 0.65, 0.9, 0.5, 0.6, WALL_STONE).box(0, 0.38, 0.65, 0.7, 0.06, 0.42, '#5b93a0'),
  cityBench: new Shape().box(0, 0.42, 0, 1.9, 0.14, 0.55, WALL_STONE).box(-0.7, 0.15, 0, 0.25, 0.5, 0.45, FOOT_STONE).box(0.7, 0.15, 0, 0.25, 0.5, 0.45, FOOT_STONE),
  cityBoard: new Shape().box(-0.75, 0.9, 0, 0.12, 2.2, 0.12, OAK_BEAM).box(0.75, 0.9, 0, 0.12, 2.2, 0.12, OAK_BEAM).box(0, 1.35, 0, 1.6, 1, 0.08, OAK_PLANK).box(0, 1.98, 0, 1.9, 0.1, 0.5, '#54698a')
    .box(-0.4, 1.5, 0.06, 0.4, 0.5, 0.03, '#f2ead8', { roll: 0.06 }).box(0.15, 1.3, 0.06, 0.34, 0.4, 0.03, '#e4cf9f', { roll: -0.08 }).box(0.52, 1.55, 0.06, 0.28, 0.34, 0.03, '#f2ead8', { roll: 0.1 }),
  mapWalls: mapWalls(), mapRoof: mapRoof(),
};
