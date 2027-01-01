/**
 * How trees grow. A trunk forks into limbs, limbs into twigs, and leaves sit where they
 * end. Each kind has a few variants, grown from fixed seeds. Every variant comes twice:
 * in full for near by, and with the same crown but few corners for further off. Beyond
 * that, all trees of a kind share one very simple shape. The shader bends each single
 * tree a little differently.
 */

import { TAU, clamp, cross3, lerp, smoothstep, unit3 } from '../core/math.js';
import { createRng } from '../core/rng.js';
import { OWN, Shape } from '../gfx/shapes.js';

/**
 * @typedef {object} Habit
 * @property {number} tall length of the trunk
 * @property {number} girth radius of the trunk above the roots
 * @property {number} levels how often limbs fork
 * @property {[number, number]} forks least and most limbs at a fork
 * @property {number[]} sides limbs that leave on the way, for each level
 * @property {number} first length of the first limbs
 * @property {number} shrink how much shorter each next level is
 * @property {number} spread angle between a limb and what it grew from
 * @property {number} wander how crooked everything is
 * @property {number[]} rise how far each level turns up (or down, below 0) on its way
 * @property {number} leaf size of a clump of leaves, or 0
 * @property {number} flat how high a clump is for its width
 * @property {number} [strung] clumps along each twig, if more than one
 */

/** @type {Record<string, Habit>} */
const HABITS = {
  oak: { tall: 2.8, girth: 0.38, levels: 2, forks: [3, 4], sides: [1, 1], first: 2.1, shrink: 0.72, spread: 0.95, wander: 0.2, rise: [0.3, 0.12, 0.1], leaf: 0.95, flat: 0.72, roots: 5, bark: [0.40, 0.31, 0.25] },
  birch: { tall: 5.4, girth: 0.17, levels: 1, forks: [2, 2], sides: [9], first: 1.6, shrink: 0.6, spread: 0.72, wander: 0.07, rise: [0.5, -0.05], leaf: 0.5, flat: 0.75, strung: 2, roots: 4, bark: [0.90, 0.87, 0.82] },
  apple: { tall: 1.25, girth: 0.24, levels: 2, forks: [3, 3], sides: [0, 1], first: 1.15, shrink: 0.72, spread: 0.95, wander: 0.3, rise: [0.3, 0.1, 0], leaf: 0.58, flat: 0.75, roots: 4, bark: [0.44, 0.36, 0.31] },
  old: { tall: 9.5, girth: 1.05, levels: 2, forks: [3, 4], sides: [2, 1], first: 4.2, shrink: 0.62, spread: 1, wander: 0.13, rise: [0.4, 0.16, 0.1], leaf: 1.75, flat: 0.55, roots: 7, bark: [0.44, 0.37, 0.31] },
  willow: { tall: 2.3, girth: 0.42, levels: 2, forks: [3, 4], sides: [0, 0], first: 1.9, shrink: 0.7, spread: 0.7, wander: 0.24, rise: [0.2, 0.2, -0.1], leaf: 0.95, flat: 0.6, roots: 5, bark: [0.42, 0.37, 0.29] },
  dead: { tall: 2.6, girth: 0.27, levels: 3, forks: [2, 3], sides: [1, 1, 0], first: 1.7, shrink: 0.68, spread: 0.72, wander: 0.3, rise: [0.25, 0.12, 0.08, 0.05], leaf: 0, roots: 5, bark: [0.55, 0.50, 0.46] },
  creep: { tall: 3.3, girth: 0.5, levels: 3, forks: [2, 3], sides: [1, 1, 0], first: 1.9, shrink: 0.66, spread: 0.95, wander: 0.34, rise: [0.1, 0.1, -0.25, -0.3], leaf: 0, roots: 7, bark: [0.25, 0.22, 0.24] },
};

const VARIANTS = { oak: 4, birch: 3, apple: 3, fir: 5, old: 3, willow: 3, dead: 3, creep: 3 };
/** Firs from this variant on grew up in the shade of others: their lower boughs are gone. */
const SHADED_FIRS = 2;
/** Every kind of tree. */
export const SPECIES = Object.keys(VARIANTS);

/** Picks a variant that suits the place. @param {number} roll from 0 to 1 */
export function variantFor(species, woods, roll) {
  if (species !== 'fir') return Math.floor(roll * VARIANTS[species]);
  return woods > 0.5 ? SHADED_FIRS + Math.floor(roll * (VARIANTS.fir - SHADED_FIRS)) : Math.floor(roll * SHADED_FIRS);
}

// ---- growing: lines and leaves, without any surface yet

/** `along` tilted by `angle`, to the side that `around` points at. */
function tilted(along, around, angle) {
  const side = unit3(cross3(Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], along));
  const other = cross3(along, side);
  const [s, c, sa, ca] = [Math.sin(angle), Math.cos(angle), Math.sin(around), Math.cos(around)];
  return along.map((v, i) => v * c + (side[i] * ca + other[i] * sa) * s);
}

/** Wind moves the outside of a crown most, and the trunk not at all. */
const swayAt = ([x, y, z]) => clamp((Math.hypot(x, z) - 0.5) * 0.28 + (y - 2.5) * 0.06, 0, 1.1);

/** @returns {{points:number[][], level:number, bough:number}[]} `bough` tells which first limb it belongs to */
function growLimbs(rng, habit) {
  const limbs = [];
  const grow = (from, heading, length, girth, level, bough) => {
    const joints = [habit.tall > 4 ? 6 : 4, 3, 2, 2][level];
    const ends = level === habit.levels;
    const slim = ends ? 0.25 : 0.62;
    const points = [[...from, girth]];
    let [at, along] = [from, heading];
    for (let i = 1; i <= joints; i++) {
      const stray = [0, 0, 0].map(() => rng.range(-1, 1) * habit.wander);
      along = unit3([along[0] + stray[0], along[1] + stray[1] * 0.5 + habit.rise[level], along[2] + stray[2]]);
      at = at.map((v, k) => v + (along[k] * length) / joints);
      points.push([...at, girth * lerp(1, slim, i / joints)]);
    }
    limbs.push({ points, level, bough });
    if (ends) return;
    const longer = (level ? length : habit.first / habit.shrink) * habit.shrink;
    const branch = (start, way, around, spread, thick, size) => grow(start.slice(0, 3), tilted(way, around, spread), longer * size * rng.range(0.8, 1.25), thick, level + 1, level ? bough : limbs.length);
    const turn = rng.range(0, TAU);
    const forks = Math.round(rng.range(habit.forks[0] - 0.4, habit.forks[1] + 0.4));
    for (let i = 0; i < forks; i++) branch(at, along, turn + ((i + rng.range(-0.25, 0.25)) / forks) * TAU, habit.spread * rng.range(0.55, 1.15), girth * slim * 0.8, 1);
    for (let i = 0; i < habit.sides[level]; i++) {
      // Lower limbs are longer. Each leaves on another side than the last.
      const t = lerp(0.42, 0.92, (i + rng.range(0.2, 0.8)) / habit.sides[level]);
      const k = Math.min(joints - 1, Math.floor(t * joints));
      const start = points[k].map((v, c) => lerp(v, points[k + 1][c], t * joints - k));
      branch(start, along, turn + 1 + i * 2.4, habit.spread * rng.range(0.9, 1.2), start[3] * 0.6, lerp(1.15, 0.7, t));
    }
  };
  grow([0, 0, 0], unit3([rng.range(-0.12, 0.12), 1, rng.range(-0.12, 0.12)]), habit.tall * rng.range(0.88, 1.15), habit.girth, 0, 0);
  return limbs;
}

/** Clumps of leaves: at the end of every twig, or strung along it. */
function growLeaves(rng, habit, limbs) {
  const { strung = 1 } = habit;
  return limbs.filter((limb) => limb.level === habit.levels).flatMap(({ points, bough }) => Array.from({ length: strung }, (_, i) => {
    const size = habit.leaf * rng.range(0.78, 1.22) * (1 - i * 0.15);
    const end = points[points.length - 1 - i];
    return { bough, at: [end[0], end[1] + size * 0.15, end[2]], size: [size * rng.range(0.9, 1.15), size * habit.flat, size * rng.range(0.9, 1.15)], seed: Math.floor(rng.next() * 1e6) };
  }));
}

/** One clump for all leaves of a bough. */
function gathered(leaves, grow) {
  return [...new Set(leaves.map((leaf) => leaf.bough))].map((bough) => {
    const mine = leaves.filter((leaf) => leaf.bough === bough);
    const low = [0, 1, 2].map((k) => Math.min(...mine.map(({ at, size }) => at[k] - size[k])));
    const high = [0, 1, 2].map((k) => Math.max(...mine.map(({ at, size }) => at[k] + size[k])));
    return { at: low.map((v, k) => (v + high[k]) / 2), size: low.map((v, k) => ((high[k] - v) / 2) * grow), seed: mine[0].seed };
  });
}

// ---- surfaces

/** Leaves are nearly white and get their colour from the tint: warm on top, cool and dark below and inside. */
function crownPaint(leaves) {
  const low = Math.min(...leaves.map(({ at, size }) => at[1] - size[1]));
  const high = Math.max(...leaves.map(({ at, size }) => at[1] + size[1]));
  const wide = Math.max(...leaves.map(({ at, size }) => Math.hypot(at[0], at[2]) + size[0]));
  return ([x, y, z], up) => {
    const light = clamp(0.56 + 0.3 * clamp((y - low) / (high - low), 0, 1) + 0.1 * (Math.hypot(x, z) / wide) + 0.14 * up, 0.35, 1);
    return [light * lerp(0.9, 1, light), light, light * lerp(1.12, 0.86, light)];
  };
}

/** Bark, darker near the ground. `moss` is how high moss climbs on faces that see the sky. */
const barkPaint = (bark, moss = 0) => ([, y], up) => {
  const green = moss ? clamp(0.25 + up * 0.9 - y / moss, 0, 1) : 0;
  const light = lerp(0.72, 1, smoothstep(0, 1.6, y));
  return [lerp(bark[0], 0.27, green) * light, lerp(bark[1], 0.34, green) * light, lerp(bark[2], 0.16, green) * light];
};

/** A trunk that widens toward the ground, and roots that reach out of it. */
function footed(shape, rng, trunk, girth, { roots, paint, sides = 7, high = 0.4, far = 2.7 }) {
  const [first, second] = trunk;
  const at = (t) => [0, 1, 2].map((k) => lerp(first[k], second[k], t));
  const wide = high > 0.6 ? 1.5 : 1.3;
  shape.limb([[0, -0.7, 0, girth * wide * 1.15], [...at(0.02), girth * wide], [...at(0.3), girth * 1.08], ...trunk.slice(1)], sides, paint, OWN);
  for (let i = 0; i < roots; i++) {
    const a = ((i + rng.range(-0.3, 0.3)) / roots) * TAU;
    const reach = girth * far * rng.range(0.75, 1.25);
    const bend = a + rng.range(-0.5, 0.5);
    shape.limb([
      [Math.sin(a) * girth * 0.5, high * rng.range(0.9, 1.3), Math.cos(a) * girth * 0.5, girth * 0.42],
      [Math.sin(a) * girth * 1.35, high * 0.35, Math.cos(a) * girth * 1.35, girth * 0.34],
      [Math.sin(bend) * reach, -0.25, Math.cos(bend) * reach, girth * 0.1],
    ], 4, paint, OWN);
  }
}

/** All limbs as tubes. With `plain` only the thick ones, and without bends. */
function wooden(shape, rng, limbs, habit, { paint, plain, ...foot }) {
  for (const { points, level } of limbs) {
    const swaying = points.map((p) => [...p, swayAt(p)]);
    if (!level && !plain) footed(shape, rng, swaying, habit.girth, { roots: habit.roots, paint, ...foot });
    else if (!plain) shape.limb(swaying, 5 - Math.min(2, level), paint, OWN);
    else if (!level) shape.limb([[0, -0.4, 0, habit.girth * 1.5], swaying[1], swaying[swaying.length - 1]], 4, paint, OWN);
    else if (level < 2 || !habit.leaf) shape.limb([swaying[0], swaying[swaying.length - 1]], 3, paint, OWN);
  }
}

/** Strips that hang down and move with the wind. */
function hanging(shape, [x, y, z], yaw, wide, long, color, glow = 0) {
  const [dx, dz] = [Math.cos(yaw) * wide, -Math.sin(yaw) * wide];
  const sway = swayAt([x, y, z]);
  const low = y - long;
  const middle = y - long * 0.45;
  const a = [x - dx * 0.6, y, z - dz * 0.6, sway];
  const b = [x + dx * 0.6, y, z + dz * 0.6, sway];
  const c = [x - dx, middle, z - dz, Math.min(1.3, sway + 0.3)];
  const d = [x + dx, middle, z + dz, Math.min(1.3, sway + 0.3)];
  shape.leaf(a, c, b, color, glow).leaf(b, c, d, color, glow).leaf(c, [x, low, z, 1.4], d, color, glow);
}

/** Trees with round leafy crowns, and bare ones. Returns the full and the plain shape. */
function branching(species, variant) {
  const habit = HABITS[species];
  const shapes = [new Shape(), new Shape()];
  shapes.forEach((shape, plain) => {
    // Both start from the same seed, so both have the same limbs.
    const rng = createRng(SPECIES.indexOf(species) * 1000 + variant * 37 + 5);
    const limbs = growLimbs(rng, habit);
    const leaves = habit.leaf ? growLeaves(rng, habit, limbs) : [];
    const moss = { old: 5, creep: 1.2, willow: 1.5 }[species] ?? 0;
    const foot = { old: { high: 1.5, far: 2.6, sides: 9 }, creep: { high: 0.7, far: 3.2 } }[species];
    wooden(shape, rng, limbs, habit, { paint: barkPaint(habit.bark, moss), plain, ...foot });
    if (leaves.length) {
      const paint = crownPaint(leaves);
      const clumps = plain ? gathered(leaves, 0.92) : leaves;
      for (const { at, size, seed } of clumps) shape.puff(at, size, seed, paint, { frill: plain ? 5 : 18, sway: swayAt(at) });
    }
    FINISH[species]?.(shape, { rng, limbs, leaves, plain });
  });
  return shapes;
}

/** What makes a kind of tree special, added last. */
const FINISH = {
  birch(shape, { rng, limbs, plain }) {
    if (plain) return;
    const { points } = limbs[0];
    for (let i = 0; i < 26; i++) {
      // Short dark dashes, just off the bark.
      const t = rng.range(0.03, 0.95) * (points.length - 1);
      const k = Math.floor(t);
      const [x, y, z, girth] = points[k].map((v, c) => lerp(v, points[k + 1][c], t - k));
      const [a, wide, high] = [rng.range(0, TAU), rng.range(0.3, 0.75), rng.range(0.025, 0.06)];
      const at = (turn, up) => [x + Math.sin(a + turn) * girth * 1.12, y + up, z + Math.cos(a + turn) * girth * 1.12, swayAt([x, y, z])];
      const dark = [0.24, 0.21, 0.21];
      shape.triangle(at(-wide, -high), at(wide, -high), at(wide, high), dark, OWN).triangle(at(-wide, -high), at(wide, high), at(-wide, high), dark, OWN);
    }
  },
  apple(shape, { rng, leaves, plain }) {
    for (let i = 0; i < (plain ? 6 : 15); i++) {
      const { at, size } = rng.pick(leaves);
      const a = Math.atan2(at[0], at[2]) + rng.range(-1, 1);
      const spot = [at[0] + Math.sin(a) * size[0] * 0.9, at[1] - size[1] * rng.range(0.1, 0.7), at[2] + Math.cos(a) * size[2] * 0.9];
      shape.bead(spot, plain ? 0.16 : 0.13, rng.chance(0.7) ? [0.84, 0.24, 0.17] : [0.88, 0.62, 0.22], swayAt(spot));
    }
  },
  old(shape, { rng, limbs, plain }) {
    if (plain) return;
    for (const { points, level } of limbs) {
      if (!level) continue;
      for (let i = 0; i < 3; i++) {
        const [a, b] = [points[i % (points.length - 1)], points[(i % (points.length - 1)) + 1]];
        const t = rng.next();
        hanging(shape, [0, 1, 2].map((k) => lerp(a[k], b[k], t)), rng.range(0, TAU), rng.range(0.1, 0.22), rng.range(0.8, 2.4), [0.36, 0.43, 0.27], OWN);
      }
    }
    // Stumps of limbs that broke off long ago, low enough to walk past
    const trunk = limbs[0].points;
    for (let i = 0; i < 4; i++) {
      const [x, y, z, girth] = trunk[1 + (i % 3)];
      const a = i * 2.2 + rng.range(-0.5, 0.5);
      const end = [x + Math.sin(a) * rng.range(1.5, 2.4), y + rng.range(0.1, 0.9), z + Math.cos(a) * rng.range(1.5, 2.4)];
      shape.limb([[x, y - 0.2, z, girth * 0.3], [lerp(x, end[0], 0.6), end[1] - 0.3, lerp(z, end[2], 0.6), girth * 0.2], [...end, 0]], 4, [0.42, 0.35, 0.30], OWN);
      for (let k = 0; k < 2; k++) hanging(shape, [lerp(x, end[0], 0.6 + k * 0.25), end[1] - 0.25, lerp(z, end[2], 0.6 + k * 0.25)], rng.range(0, TAU), 0.13, rng.range(0.6, 1.3), [0.38, 0.45, 0.28], OWN);
    }
  },
  willow(shape, { rng, leaves, plain }) {
    const paint = crownPaint(leaves);
    const low = Math.min(...leaves.map(({ at }) => at[1]));
    for (const { at, size } of leaves) {
      for (let i = 0; i < (plain ? 2 : 6); i++) {
        const a = Math.atan2(at[0], at[2]) + (i / (plain ? 2 : 6) - 0.5) * 3.6 + rng.range(-0.3, 0.3);
        const spot = [at[0] + Math.sin(a) * size[0] * 0.8, at[1] - size[1] * 0.1, at[2] + Math.cos(a) * size[2] * 0.8];
        const long = spot[1] - low + rng.range(1, 2.1);
        // Below the crown the strips would look black, so they are painted as if they were up in it.
        hanging(shape, spot, a + rng.range(-0.4, 0.4), plain ? 0.34 : rng.range(0.13, 0.22), long, ([x, y, z]) => paint([x, y + 1.6, z], 0.3));
      }
    }
  },
  creep(shape, { rng, limbs, plain }) {
    const { points } = limbs[0];
    const [x, , z, girth] = points[1];
    // A knot-hole that glows at night. It faces +z, like a face.
    const y = points[1][1] + 0.1;
    shape.puff([x, y, z + girth * 0.72], [0.24, 0.34, 0.2], 3, [0.13, 0.10, 0.11], { rough: 0.25, glow: OWN });
    shape.puff([x, y, z + girth * 0.72 + 0.13], [0.13, 0.21, 0.09], 4, [0.88, 0.72, 0.29], { rough: 0.2, glow: 0.5 });
    const ends = limbs.filter((limb) => limb.level === 3);
    for (const limb of ends) {
      if (rng.chance(plain ? 0.75 : 0.45)) continue;
      const [ex, ey, ez] = limb.points[limb.points.length - 1];
      shape.puff([ex, ey, ez], [rng.range(0.5, 0.9), 0.2, rng.range(0.5, 0.9)], Math.floor(ex * 90), ([, , ], up) => [0.24 + up * 0.05, 0.31 + up * 0.06, 0.27 + up * 0.04], { rough: 0.5, frill: plain ? 0 : 8, sway: 0.7, glow: OWN });
      if (!plain) hanging(shape, [ex, ey, ez], rng.range(0, TAU), 0.1, rng.range(0.5, 1.4), [0.25, 0.30, 0.26], OWN);
    }
  },
};

const FIR_BARK = [0.52, 0.40, 0.34];

/** One drooping branch of a fir: a ridge with ragged wings. */
function firBough(shape, [x, y, z], yaw, long, droop, paint) {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const wide = long * 0.38;
  const at = (side, out, down) => {
    const p = [x + c * side + s * out, y - down, z - s * side + c * out];
    return [...p, swayAt(p)];
  };
  const [root, ridge, tip] = [at(0, 0, 0), at(0, long * 0.5, droop * 0.35), at(0, long, droop * 0.92)];
  for (const k of [1, -1]) {
    const face = (a, b, d) => (k > 0 ? shape.triangle(a, b, d, paint) : shape.triangle(b, a, d, paint));
    const [near, notch, far] = [at(wide * k, long * 0.42, droop * 0.7 + long * 0.14), at(wide * 0.42 * k, long * 0.55, droop * 0.6), at(wide * 0.75 * k, long * 0.8, droop + long * 0.14)];
    face(root, ridge, near);
    face(near, ridge, notch);
    face(notch, ridge, far);
    face(far, ridge, tip);
    face(near, tip, root);
  }
}

/** Firs have one straight trunk and layers of boughs that hang lower the older they are. */
function fir(variant) {
  const rng = createRng(4000 + variant * 53);
  const [tall, wide, layers] = [[6.8, 2, 11], [5.6, 2.1, 9], [9.4, 2, 10], [10.8, 1.8, 12], [8.6, 1.7, 9]][variant];
  const [full, plain] = [new Shape(), new Shape()];
  const lean = [rng.range(-0.3, 0.3), rng.range(-0.3, 0.3)];
  const trunkAt = (y) => [lean[0] * (y / tall) ** 2, y, lean[1] * (y / tall) ** 2];
  const bark = barkPaint(FIR_BARK);
  const girth = 0.2 + tall * 0.008;
  const trunk = [0, 0.3, 0.65].map((t) => [...trunkAt(t * tall), girth * lerp(1, 0.2, t), t * 0.4]);
  footed(full, rng, trunk, girth, { roots: 4, paint: bark, sides: 6, high: 0.3 });
  plain.limb([[0, -0.4, 0, girth * 1.3], [...trunkAt(tall * 0.5), girth * 0.5]], 4, bark, OWN);
  const needles = ([x, y, z], up) => {
    const out = Math.hypot(x, z) / (wide * (1.15 - (y / tall) * 0.85));
    const light = clamp(0.42 + 0.4 * out + 0.14 * up + 0.14 * (y / tall), 0.3, 1);
    return [light * lerp(0.86, 1, light), light, light * lerp(1.1, 0.9, light)];
  };
  const shaded = variant >= SHADED_FIRS;
  const bottom = shaded ? rng.range(2.9, 3.6) : rng.range(0.9, 1.3);
  for (let i = 0; shaded && i < 7; i++) {
    // Dry twigs, all that is left of the lower boughs
    const [x, y, z] = trunkAt(1 + i * 0.33);
    const [a, far] = [i * 2.4 + rng.next(), rng.range(0.4, 1)];
    full.limb([[x, y, z, 0.04], [x + Math.sin(a) * far, y - far * rng.range(0, 0.35), z + Math.cos(a) * far, 0]], 3, [0.44, 0.36, 0.31], OWN);
  }
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const at = trunkAt(lerp(bottom, tall * 0.94, t ** 0.92));
    const reach = (wide * (1 - t) ** 0.8 + 0.28) * (i ? 1 : 0.75);
    const boughs = Math.round(lerp(7, 4, t));
    const turn = rng.range(0, TAU);
    for (let k = 0; k < boughs; k++) {
      if (t < 0.8 && rng.chance(0.07)) continue;
      const long = reach * rng.range(0.78, 1.2);
      firBough(full, [at[0], at[1] + rng.range(-0.12, 0.12), at[2]], turn + ((k + rng.range(-0.22, 0.22)) / boughs) * TAU, long, long * lerp(0.62, 0.42, t) * rng.range(0.8, 1.2), needles);
    }
    if (i % 2) continue;
    // The plain tree has one ragged skirt for every two layers.
    const rim = Array.from({ length: 8 }, (_, k) => {
      const r = reach * (k % 2 ? 0.62 : 1.02) * rng.range(0.9, 1.1);
      const a = turn + (k / 8) * TAU;
      return [at[0] + Math.sin(a) * r, at[1] - reach * lerp(0.62, 0.3, t) * (k % 2 ? 0.8 : 1), at[2] + Math.cos(a) * r, 0.2];
    });
    const top = [at[0], at[1] + (tall / layers) * 1.5, at[2], 0.2];
    rim.forEach((p, k) => plain.triangle(top, p, rim[(k + 1) % 8], needles));
    if (!i) for (let k = 1; k < 7; k++) plain.triangle(rim[0], rim[k + 1], rim[k], [0.4, 0.42, 0.46]);
  }
  // A core of needles hides the trunk between the upper boughs.
  full.limb([0.45, 0.7, 0.9, 1.07].map((t, i) => [...trunkAt(tall * t), [0.1, 0.24, 0.15, 0][i], t * 0.4]), 5, needles);
  plain.limb([[...trunkAt(tall * 0.86), 0.3, 0.3], [...trunkAt(tall * 1.07), 0, 0.4]], 3, needles);
  return [full, plain];
}

// ---- far away: a handful of triangles each

const farWood = (shape, y, girth, bark) => shape.limb([[0, -0.3, 0, girth * 1.3], [0, y, 0, girth * 0.7]], 3, bark, OWN);

function farCrown(bark, girth, trunk, clumps) {
  const shape = farWood(new Shape(), trunk, girth, bark);
  const leaves = clumps.map(([x, y, z, r, tall]) => ({ at: [x, y, z], size: [r, tall, r] }));
  const paint = crownPaint(leaves);
  leaves.forEach(({ at, size }, i) => shape.puff(at, size, i + 5, paint));
  return shape;
}

function farFir() {
  const shape = farWood(new Shape(), 2, 0.22, FIR_BARK);
  [[1.1, 2, 3.6], [3.3, 1.5, 3], [5.4, 0.95, 2.7]].forEach(([y, r, tall], i) =>
    shape.limb([[0, y, 0, r], [0, y + tall, 0, 0]], 5, (_, up) => [0.62, 0.66, 0.68].map((v) => v + i * 0.1 + up * 0.1)));
  return shape;
}

function farBare(bark, girth, tall) {
  const shape = farWood(new Shape(), tall, girth, bark);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7;
    shape.limb([[0, tall * (0.6 + i * 0.1), 0, girth * 0.5], [Math.sin(a) * tall * 0.45, tall * (1.2 + (i % 2) * 0.25), Math.cos(a) * tall * 0.45, 0]], 3, bark, OWN);
  }
  return shape;
}

const FAR_TREES = {
  oak: farCrown(HABITS.oak.bark, 0.36, 2.8, [[0, 4.2, 0, 2.4, 1.8]]),
  birch: farCrown(HABITS.birch.bark, 0.17, 4.5, [[0, 5.2, 0, 1.25, 2]]),
  apple: farCrown(HABITS.apple.bark, 0.24, 1.6, [[0, 2.5, 0, 1.6, 0.95]]),
  fir: farFir(),
  old: farCrown(HABITS.old.bark, 0.9, 10, [[0, 12.4, 0, 5, 2.6]]),
  willow: farCrown(HABITS.willow.bark, 0.4, 2.6, [[0, 3.5, 0, 2.5, 1.9]]),
  dead: farBare(HABITS.dead.bark, 0.26, 3),
  creep: farBare(HABITS.creep.bark, 0.5, 3.4),
};

/** Names of the three shapes of a tree: near, further off, and far away. */
export const treeNames = (species, variant) => [`${species}${variant}`, `${species}${variant}Plain`, `${species}Far`];

/** All shapes of all trees by name. */
export const TREE_SHAPES = {};
for (const species of SPECIES) {
  for (let i = 0; i < VARIANTS[species]; i++) {
    const [near, plain] = treeNames(species, i);
    [TREE_SHAPES[near], TREE_SHAPES[plain]] = species === 'fir' ? fir(i) : branching(species, i);
  }
  TREE_SHAPES[treeNames(species, 0)[2]] = FAR_TREES[species];
}
