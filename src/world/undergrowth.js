/** Everything green that is smaller than a tree: bushes, ferns, reeds, heather, flowers, and what lies on a forest floor. */

import { TAU, clamp, lerp } from '../core/math.js';
import { createRng } from '../core/rng.js';
import { OWN, Shape } from '../gfx/shapes.js';

const TWIG = [0.38, 0.29, 0.23];
/** `sway` above 1.5 marks grass: flat light, no outline, and it bends away from your feet. */
const BLADE = 2;

/** Leaves of something `tall`: lighter on top. Nearly white, for the tint. */
const leafPaint = (tall, dark = 0.5) => ([, y], up) => {
  const light = clamp(dark + 0.36 * (y / tall) + 0.15 * up, 0.28, 1);
  return [light * lerp(0.9, 1, light), light, light * lerp(1.12, 0.88, light)];
};

/** A point at an angle around the middle. */
const around = (a, far, y, sway = 0) => [Math.sin(a) * far, y, Math.cos(a) * far, sway];

/** Stems that spread out from one root, with leaves along them and at their ends. */
function stemmed(seed, { stems, tall, wide, leaf, low = 0.3, berries = null }) {
  const rng = createRng(seed);
  const s = new Shape();
  const paint = leafPaint(tall);
  const clumps = [];
  for (let i = 0; i < stems; i++) {
    const a = ((i + rng.range(-0.3, 0.3)) / stems) * TAU;
    const far = wide * (i % 3 === 2 ? 0.35 : 1) * rng.range(0.7, 1.1);
    const high = tall * (i % 3 === 2 ? 1 : rng.range(0.55, 0.85));
    const [middle, end] = [around(a + 0.15, far * 0.45, high * 0.55, 0.2), around(a, far, high, 0.6)];
    s.limb([[...around(a, 0.06, -0.15), 0.05], [...middle.slice(0, 3), 0.035, 0.2], [...end.slice(0, 3), 0.015, 0.6]], 3, TWIG, OWN);
    clumps.push([end, 1], [around(a - 0.3, far * 0.8, high * low + leaf * 0.4, 0.3), 1.1]);
    // A bare twig that sticks out of the leaves
    const b = a + rng.range(-0.7, 0.7);
    s.limb([[...middle.slice(0, 3), 0.03, 0.2], [...around(b, far + leaf * 0.9, high * rng.range(0.9, 1.25)), 0, 0.8]], 3, TWIG, OWN);
  }
  for (const [[x, y, z, sway], size] of clumps) {
    const r = leaf * size * rng.range(0.8, 1.2);
    s.puff([x, y, z], [r, r * 0.78, r], Math.floor(rng.next() * 1e6), paint, { frill: 24, leaf: 0.45, rough: 0.3, sway });
    for (let k = 0; berries && k < 3; k++) {
      const a = rng.range(0, TAU);
      s.bead([x + Math.sin(a) * r * 0.95, y + rng.range(-0.2, 0.5) * r, z + Math.cos(a) * r * 0.95], 0.06, berries, sway);
    }
  }
  return s;
}

/** Brambles: canes that arch over and root again, with leaves all along. */
function brambleBush(seed) {
  const rng = createRng(seed);
  const s = new Shape();
  const paint = leafPaint(1.5);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + rng.range(-0.4, 0.4);
    s.puff(around(a, 0.55, 0.45, 0.2), [0.75, 0.6, 0.75], seed + i, paint, { frill: 18, leaf: 0.42, sway: 0.2 });
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + rng.range(-0.3, 0.3);
    const [high, far, turn] = [rng.range(1.15, 1.75), rng.range(1.1, 1.6), rng.range(-0.7, 0.7)];
    const at = (t) => {
      const [x, , z] = around(a + turn * t, 0.15 + far * t, 0);
      return [x, high * Math.sin(Math.min(1, t * 0.95 + 0.05) * Math.PI * 0.92) ** 0.8, z];
    };
    s.limb([0, 0.25, 0.5, 0.75, 1].map((t) => [...at(t), lerp(0.035, 0.012, t), 0.4 * t]), 3, [0.45, 0.27, 0.27], OWN);
    for (let k = 1; k < 8; k++) {
      const [x, y, z] = at(k / 8);
      const b = a + (k % 2 ? 1.5 : -1.5);
      const size = rng.range(0.26, 0.4);
      s.leaf([x, y + 0.03, z, 0.4], [x + Math.sin(b - 0.5) * size, y + 0.05, z + Math.cos(b - 0.5) * size, 0.5], [x + Math.sin(b + 0.25) * size * 1.5, y - size * 0.5, z + Math.cos(b + 0.25) * size * 1.5, 0.6], paint);
      if (k % 3 === 0) s.bead([x, y - 0.07, z], 0.06, [0.28, 0.12, 0.26], 0.4);
    }
  }
  return s;
}

/** Gorse: nothing but spikes, and yellow flowers. */
function gorseBush(seed) {
  const rng = createRng(seed);
  const s = new Shape();
  const paint = leafPaint(1.6, 0.42);
  for (const [a, far, y, r] of [[0, 0, 0.75, 0.85], [1, 0.6, 0.45, 0.65], [3, 0.6, 0.5, 0.7], [5, 0.65, 0.4, 0.6]]) s.puff(around(a, far, y), [r, r * 0.85, r], seed + far * 7 + a, paint, { rough: 0.3 });
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4;
    const lift = ((i + 0.5) / 46) ** 0.7;
    const [out, up] = [Math.sqrt(1 - (lift * 0.95) ** 2), lift];
    const base = around(a, out * 0.85, 0.2 + up * 1.05);
    const end = around(a + rng.range(-0.2, 0.2), out * 1.25 + 0.1, 0.3 + up * 1.5, 0.3);
    s.limb([[...base.slice(0, 3), 0.11], [...end.slice(0, 3), 0, 0.3]], 3, paint);
    if (i % 2) s.bead([0, 1, 2].map((k) => lerp(base[k], end[k], 0.65)), 0.095, [0.95, 0.76, 0.22], 0.2);
  }
  return s;
}

/** Fronds in a ring, each a bent spine with `pairs` of leaflets that get shorter to the end. */
function fern(seed, { fronds, pairs, long, high }) {
  const rng = createRng(seed);
  const s = new Shape();
  for (let i = 0; i < fronds; i++) {
    const a = ((i + rng.range(-0.3, 0.3)) / fronds) * TAU;
    const [reach, top] = [long * rng.range(0.75, 1.15), high * rng.range(0.75, 1.15)];
    const spine = (t) => around(a, 0.04 + reach * t, top * Math.sin(t * 2.25) ** 0.9 + 0.02, 1.55 + 0.4 * t);
    const [dx, dz] = [Math.cos(a), -Math.sin(a)];
    for (let k = 0; k < pairs; k++) {
      const [from, to] = [spine(0.16 + (k / pairs) * 0.84), spine(0.16 + ((k + 1) / pairs) * 0.84)];
      const wide = reach * lerp(0.5, 0.24, Math.min(1, (pairs - 3) / 5)) * (1 - k / (pairs + 0.6));
      const light = 0.5 + (k / pairs) * 0.62;
      for (const side of [-1, 1]) {
        const end = [lerp(from[0], to[0], 1.1) + dx * wide * side, from[1] - wide * 0.3, lerp(from[2], to[2], 1.1) + dz * wide * side, from[3]];
        s.leaf(from, to, end, side > 0 ? [light, light, light * 0.9] : [light * 0.84, light * 0.86, light * 0.86]);
      }
    }
  }
  return s;
}

/** Blades that stand up from a patch of ground and lean out. */
function blades(s, rng, { many, far, tall, wide, lean = 0.2, color = [0.8, 0.82, 0.74], tip = [1, 1, 0.9] }) {
  for (let i = 0; i < many; i++) {
    const a = i * 2.4;
    const [x, , z] = around(a, far * Math.sqrt((i + 0.5) / many), 0);
    const high = tall * rng.range(0.65, 1.15);
    const b = a + rng.range(-0.8, 0.8);
    const [dx, dz] = [Math.cos(b) * wide, -Math.sin(b) * wide];
    const bend = high * lean * rng.range(0.4, 1.5);
    const [mx, mz] = [x + Math.sin(b) * bend * 0.35, z + Math.cos(b) * bend * 0.35];
    const [c, d] = [[mx - dx * 0.8, high * 0.55, mz - dz * 0.8, BLADE * 0.8], [mx + dx * 0.8, high * 0.55, mz + dz * 0.8, BLADE * 0.8]];
    // The last corner of a triangle decides whether it is grass, so it is always a high one.
    s.leaf([x - dx, -0.5, z - dz, 0], [x + dx, -0.5, z + dz, 0], c, color);
    s.triangle([x + dx, -0.5, z + dz, 0], d, c, color).triangle(d, [x + dx, -0.5, z + dz, 0], c, color);
    s.leaf(c, d, [x + Math.sin(b) * bend, high, z + Math.cos(b) * bend, BLADE], tip);
  }
  return s;
}

/** A stand of reeds that hides someone small. */
function reedStand(seed) {
  const rng = createRng(seed);
  const s = blades(new Shape(), rng, { many: 36, far: 1.35, tall: 2, wide: 0.085, lean: 0.16, color: [0.62, 0.68, 0.58], tip: [0.98, 0.98, 0.84] });
  for (let i = 0; i < 9; i++) {
    const [x, , z] = around(i * 2.1 + 0.4, 0.25 + (i % 4) * 0.3, 0);
    const high = rng.range(1.75, 2.35);
    const [dx, dz] = [rng.range(-0.15, 0.15), rng.range(-0.15, 0.15)];
    s.limb([[x, -0.5, z, 0.018, 0], [x + dx * 0.5, high * 0.8, z + dz * 0.5, 0.014, 0.9]], 3, [0.62, 0.58, 0.36], OWN);
    s.limb([[x + dx * 0.5, high * 0.78, z + dz * 0.5, 0.02, 0.9], [x + dx * 0.8, high * 0.9, z + dz * 0.8, 0.075, 1], [x + dx * 2, high * 1.08, z + dz * 2, 0, 1.3]], 3, [0.60, 0.46, 0.36], OWN);
  }
  return s;
}

/** Cattails: a few broad blades and brown heads on stalks. */
function cattail() {
  const rng = createRng(61);
  const s = blades(new Shape(), rng, { many: 9, far: 0.3, tall: 1.1, wide: 0.035, lean: 0.25 });
  for (let i = 0; i < 4; i++) {
    const [x, , z] = around(i * 1.9, 0.08 + i * 0.07, 0);
    const high = rng.range(0.95, 1.4);
    s.limb([[x, -0.5, z, 0.016, 0], [x, high, z, 0.014, 0.9]], 3, [0.55, 0.60, 0.32], OWN);
    s.limb([[x, high - 0.26, z, 0.03, 0.8], [x, high - 0.23, z, 0.055, 0.8], [x, high - 0.02, z, 0.055, 0.9], [x, high, z, 0.02, 0.9], [x, high + 0.14, z, 0, 1]], 5, [0.42, 0.26, 0.17], OWN);
  }
  return s;
}

/** A tussock: a mound in a bog with long grass hanging over it. */
function tussock() {
  const s = new Shape().puff([0, 0.08, 0], [0.3, 0.26, 0.3], 4, [0.52, 0.5, 0.42], { rough: 0.2 });
  const rng = createRng(62);
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4;
    const [high, far] = [rng.range(0.35, 0.62), rng.range(0.3, 0.62)];
    const [p, q] = [around(a - 0.22, 0.16, 0.18), around(a + 0.22, 0.16, 0.18)];
    const knee = around(a, far * 0.6, high, BLADE);
    s.leaf(p, q, knee, [0.72, 0.74, 0.62]).leaf(around(a - 0.12, far * 0.5, high * 0.9, BLADE), around(a + 0.12, far * 0.5, high * 0.9, BLADE), around(a, far, high * 0.5, BLADE), [0.95, 0.94, 0.8]);
  }
  return s;
}

/** Heather: a low cushion, full of small upright spikes. The tint colours the flowers. */
function heather() {
  const rng = createRng(63);
  const s = new Shape();
  for (let i = 0; i < 3; i++) s.puff(around(i * 2.1, 0.2, 0.06), [0.3, 0.17, 0.3], i + 9, [0.40, 0.45, 0.28], { rough: 0.3, glow: OWN });
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4;
    const far = 0.46 * Math.sqrt((i + 0.5) / 24);
    const high = 0.3 * rng.range(0.8, 1.3) * (1.25 - far);
    const light = rng.range(0.75, 1);
    const end = around(a, far * 1.25, high + 0.1, 0.5);
    s.limb([[...around(a, far, 0.1).slice(0, 3), 0.045, 0.1], [...end.slice(0, 3), 0, 0.5]], 3, [light, light, light]);
  }
  return s;
}

/** A family of mushrooms. `glow` makes the caps shine at night. */
function mushrooms(seed, { many, tall, cap, glow = 0, spots = false }) {
  const rng = createRng(seed);
  const s = new Shape();
  for (let i = 0; i < many; i++) {
    const size = i ? rng.range(0.4, 0.8) : 1;
    const [x, , z] = around(i * 2.2, i ? 0.16 + i * 0.06 : 0, 0);
    const high = tall * size;
    const r = cap * size;
    const lean = rng.range(-0.05, 0.05);
    s.limb([[x, -0.1, z, r * 0.3], [x + lean, high, z, r * 0.22]], 4, [0.88, 0.82, 0.70], OWN);
    // Gills below, then the dome
    s.limb([[x + lean, high - r * 0.05, z, r * 0.15], [x + lean, high - r * 0.12, z, r]], 6, [0.55, 0.50, 0.46]);
    s.limb([[x + lean, high - r * 0.12, z, r], [x + lean, high + r * 0.34, z, r * 0.74], [x + lean, high + r * 0.62, z, 0]], 6, (_, up) => [0.78, 0.78, 0.78].map((v) => v + up * 0.22), glow);
    for (let k = 0; spots && k < 4; k++) s.bead([x + lean + Math.sin(k * 1.7) * r * 0.7, high + r * 0.36, z + Math.cos(k * 1.7) * r * 0.7], r * 0.15, [0.96, 0.92, 0.84]);
  }
  return s;
}

const mossy = ([, y], up) => (up > 0.25 ? [0.30 + up * 0.08, 0.40 + up * 0.08, 0.20] : [0.36, 0.28, 0.23].map((v) => v * (0.7 + y * 0.5)));
const CUT = [0.66, 0.53, 0.38];

/** A fallen trunk along x, with moss on its back. */
function fallenLog() {
  const s = new Shape().limb([[-1.7, 0.2, 0.1, 0.3], [-0.6, 0.27, 0, 0.33], [0.6, 0.24, -0.05, 0.28], [1.7, 0.22, 0.12, 0.24]], 7, mossy, OWN);
  s.limb([[1.68, 0.22, 0.12, 0.24], [1.66, 0.22, 0.12, 0.1], [1.5, 0.22, 0.12, 0]], 7, [0.20, 0.15, 0.13], OWN);
  s.limb([[-1.68, 0.2, 0.1, 0.3], [-1.72, 0.2, 0.1, 0]], 7, CUT, OWN);
  s.limb([[0.3, 0.35, 0, 0.1], [0.55, 0.8, 0.25, 0.06], [0.5, 1.05, 0.5, 0]], 4, mossy, OWN);
  s.limb([[-0.7, 0.35, 0, 0.09], [-0.85, 0.62, -0.35, 0]], 4, mossy, OWN);
  for (let i = 0; i < 5; i++) {
    const x = -1.1 + i * 0.22;
    s.limb([[x, 0.2 + (i % 3) * 0.1, 0.28, 0.02], [x, 0.22 + (i % 3) * 0.1, 0.33, 0.13], [x, 0.27 + (i % 3) * 0.1, 0.33, 0]], 5, [0.86, 0.66, 0.38], OWN);
  }
  for (let i = 0; i < 3; i++) s.puff([-0.9 + i * 0.9, 0.5, (i - 1) * 0.06], [0.28, 0.09, 0.2], i, ([, ,], up) => [0.34 + up * 0.06, 0.46 + up * 0.08, 0.20], { rough: 0.4, glow: OWN });
  return s;
}

function stump() {
  const s = new Shape().limb([[0, -0.4, 0, 0.62], [0, 0.1, 0, 0.42], [0.03, 0.62, 0, 0.36]], 8, ([x, y, z], up) => mossy([x, y, z], up + (x > 0 ? 0.3 : 0)), OWN)
    .limb([[0.03, 0.62, 0, 0.36], [0.03, 0.63, 0, 0.2]], 8, CUT, OWN).limb([[0.03, 0.63, 0, 0.2], [0.03, 0.61, 0, 0]], 8, [0.56, 0.42, 0.29], OWN);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3;
    s.limb([[...around(a, 0.3, 0.25).slice(0, 3), 0.15], [...around(a + 0.2, 0.9, -0.12).slice(0, 3), 0.04]], 4, mossy, OWN);
  }
  return s;
}

// ---- flowers, white for the tint

const stalk = (s, x, z, high, bend = 0) => s.limb([[x, 0, z, 0.016, 0.2], [x + bend, high, z, 0.012, 1]], 3, [0.42, 0.54, 0.26], OWN);

/** Open flowers with petals around a yellow middle. */
function daisies() {
  const s = new Shape();
  [[0, 0, 0.36], [0.17, 0.1, 0.27], [-0.1, 0.17, 0.3]].forEach(([x, z, high], i) => {
    stalk(s, x, z, high);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + i;
      const p = (turn, far, y) => [x + Math.sin(a + turn) * far, high + y, z + Math.cos(a + turn) * far, 1];
      s.leaf([x, high, z, 1], p(-0.42, 0.095, 0.02), p(0.42, 0.095, 0.02), k % 2 ? [1, 1, 1] : [0.88, 0.88, 0.9]);
    }
    s.bead([x, high + 0.015, z], 0.035, [0.92, 0.70, 0.22], 1);
  });
  return s;
}

/** Nodding bells along a bent stalk. */
function bells() {
  const s = new Shape();
  for (const [x, z, high, bend] of [[0, 0, 0.42, 0.1], [0.12, 0.14, 0.34, -0.1]]) {
    stalk(s, x, z, high, bend);
    for (let i = 0; i < 4; i++) {
      const y = high * (0.98 - i * 0.16);
      const at = [x + bend * (y / high) + (i % 2 ? 0.05 : -0.05), y - 0.03, z];
      s.limb([[...at, 0.012, 1], [at[0], y - 0.07, z, 0.035, 1], [at[0], y - 0.12, z, 0.05, 1]], 5, [1, 1, 1].map((v) => v - i * 0.07));
    }
  }
  return s;
}

/** A tall spire of flowers. */
function spires() {
  const s = new Shape();
  for (const [x, z, high] of [[0, 0, 0.85], [0.2, 0.08, 0.6]]) {
    stalk(s, x, z, high);
    for (let i = 0; i < 9; i++) {
      const [x2, , z2] = around(i * 2.4, 0.06 * (1.15 - i / 12), 0);
      const r = 0.055 * (1.2 - i / 11);
      s.limb([[x + x2, high * (0.38 + i * 0.065), z + z2, r, 0.9], [x + x2 * 1.3, high * (0.5 + i * 0.065), z + z2 * 1.3, 0, 0.9]], 4, [1, 1, 1].map((v) => v * (0.8 + i * 0.022)));
    }
  }
  for (let i = 0; i < 5; i++) s.leaf([0, 0.02, 0, 0], around(i * 1.26 - 0.3, 0.16, 0.12, 0.3), around(i * 1.26 + 0.1, 0.3, 0.05, 0.3), [0.45, 0.56, 0.28], OWN);
  return s;
}

/** A handful of short grass. */
function grassTuft() {
  const s = new Shape();
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const far = 0.05 + (i % 3) * 0.05;
    const high = 0.26 + ((i * 5) % 7) * 0.035;
    s.leaf(around(a - 0.35, far, 0), around(a + 0.35, far, 0), around(a, far * 2.8, high, BLADE), i % 2 ? [1, 1, 1] : [0.86, 0.88, 0.84]);
  }
  return s;
}

/** Clumps of a thicket, a little taller than small folk. */
export const UNDERGROWTH = {
  thicket0: stemmed(71, { stems: 7, tall: 1.7, wide: 0.95, leaf: 0.58 }),
  thicket1: stemmed(72, { stems: 6, tall: 1.85, wide: 0.85, leaf: 0.66 }),
  thicket2: stemmed(75, { stems: 9, tall: 1.55, wide: 1.1, leaf: 0.5, berries: [0.80, 0.22, 0.18] }),
  bramble: brambleBush(73), gorse: gorseBush(74), brake: fern(76, { fronds: 13, pairs: 8, long: 1.45, high: 2.1 }), reeds: reedStand(77),
  thicketPlain: new Shape().puff([0, 0.62, 0], [1.25, 0.8, 1.2], 21, leafPaint(1.7), { frill: 12 }).puff([0.3, 1.15, -0.2], [0.8, 0.6, 0.8], 22, leafPaint(1.7), { frill: 12 }),
  reedsPlain: blades(new Shape(), createRng(78), { many: 9, far: 1.2, tall: 2, wide: 0.2, lean: 0.1, color: [0.68, 0.68, 0.58], tip: [0.95, 0.88, 0.76] }),
  reedsFar: new Shape().limb([[0, -0.3, 0, 1.3], [0, 1.5, 0, 1.1]], 5, [0.78, 0.76, 0.64]).limb([[0, 1.5, 0, 1.1], [0, 1.7, 0, 0]], 5, [0.95, 0.9, 0.76]),
  thicketFar: new Shape().puff([0, 0.7, 0], [1.35, 1, 1.3], 23, leafPaint(1.7)),

  bush0: stemmed(81, { stems: 5, tall: 0.95, wide: 0.5, leaf: 0.36 }),
  bush1: stemmed(82, { stems: 6, tall: 0.75, wide: 0.65, leaf: 0.33, berries: [0.32, 0.30, 0.62] }),
  bush2: stemmed(83, { stems: 4, tall: 1.25, wide: 0.45, leaf: 0.38, low: 0.55 }),
  bushPlain: new Shape().puff([0, 0.5, 0], [0.75, 0.52, 0.72], 24, leafPaint(1), { frill: 9 }),

  fern: fern(84, { fronds: 7, pairs: 3, long: 0.75, high: 0.5 }), tussock: tussock(), cattail: cattail(), heather: heather(),
  toadstool: mushrooms(85, { many: 4, tall: 0.26, cap: 0.16, spots: true }), glowcap: mushrooms(86, { many: 7, tall: 0.2, cap: 0.08, glow: 0.35 }),
  log: fallenLog(), stump: stump(),
  tuft: grassTuft(), daisies: daisies(), bells: bells(), spires: spires(),
};
