/** Trees, bushes, rocks and grass. Each square of land always grows the same things. */

import { TAU, clamp, lerp, smoothstep } from '../core/math.js';
import { createRng, hash2, valueNoise } from '../core/rng.js';
import {
  CITY, CREEPWOOD, LAND, TOWN, bog, creep, ground, height, riverGap, roadEdge, wilds, woodland,
} from './land.js';
import { CITY_WALL, isPaved } from './city.js';
import { thicket } from './cover.js';
import { underground } from './caves.js';
import { growFields } from './crops.js';
import { DENS, DEN_CLEARING, HOME, PLACES, placeById } from './places.js';
import { treeNames, variantFor } from './trees.js';

const CELL = 64;
/** Trees, rocks and lone bushes stand on a loose grid, with this many sites along a cell. */
const SITES = 16;
const SITE = CELL / SITES;
/** Least metres between two trunks, and around one of the rare giants. */
const ROOM = 3;
const GIANT_ROOM = 5;
/** Sites that rank above this may hold a giant. */
const GIANT = 0.94;
/** Metres between the clumps of a thicket. */
const CLUMP = CELL / 22;
/** For finding what is close, a cell is split into plots: this many along each side. */
const PLOTS = 8;
const PLOT = CELL / PLOTS;

const PATCH = 16;
const PATCH_REACH = 3;
const PATCH_SITES = 150;
const CAMP_CLEARING = 5;

/** Up to these distances things are drawn in full, and then plainly. After that they are specks. */
const DETAIL_TALL = [40, 105];
const DETAIL_LOW = [27, 80];
/** Detail is chosen again after this many metres. */
const REPLANT = 8;
/** Cells further off than this are specks all over, and come ready packed. */
const PACKED = 2.3;

const TINTS = {
  oak: [[0.46, 0.60, 0.30], [0.41, 0.55, 0.29], [0.55, 0.62, 0.31], [0.48, 0.57, 0.27], [0.76, 0.52, 0.26], [0.70, 0.36, 0.26]],
  birch: [[0.60, 0.68, 0.34], [0.66, 0.68, 0.32], [0.56, 0.66, 0.36], [0.80, 0.68, 0.30], [0.84, 0.62, 0.28]],
  apple: [[0.50, 0.64, 0.33], [0.45, 0.60, 0.31], [0.55, 0.65, 0.35]],
  fir: [[0.25, 0.43, 0.35], [0.30, 0.47, 0.33], [0.23, 0.38, 0.38], [0.34, 0.46, 0.31]],
  old: [[0.33, 0.46, 0.27], [0.38, 0.48, 0.25], [0.29, 0.43, 0.30]],
  willow: [[0.57, 0.66, 0.38], [0.52, 0.62, 0.40], [0.62, 0.66, 0.36]],
  dead: [[0.48, 0.48, 0.48], [0.56, 0.54, 0.50], [0.40, 0.39, 0.41]],
  creep: [[0.48, 0.48, 0.48], [0.43, 0.44, 0.46]],
};
const GREENS = {
  thicket: [[0.36, 0.52, 0.27], [0.42, 0.57, 0.29], [0.32, 0.48, 0.30], [0.47, 0.56, 0.27]],
  bramble: [[0.34, 0.47, 0.27], [0.40, 0.46, 0.27], [0.45, 0.40, 0.27]],
  gorse: [[0.38, 0.47, 0.27], [0.43, 0.50, 0.28], [0.36, 0.44, 0.30]],
  brake: [[0.40, 0.57, 0.27], [0.46, 0.60, 0.28], [0.58, 0.52, 0.27]],
  reeds: [[0.58, 0.62, 0.35], [0.64, 0.62, 0.37], [0.52, 0.60, 0.34]],
};
const HEATHER = [[0.68, 0.42, 0.62], [0.76, 0.50, 0.66], [0.58, 0.40, 0.62]];
/** Flowers and their colours. Each meadow has mostly one kind. */
const BLOOMS = [
  ['daisies', [[0.97, 0.95, 0.88], [0.95, 0.80, 0.85]]], ['bells', [[0.50, 0.54, 0.90], [0.68, 0.56, 0.88]]],
  ['spires', [[0.84, 0.46, 0.62], [0.90, 0.72, 0.84]]], ['daisies', [[0.96, 0.78, 0.32], [0.90, 0.48, 0.30]]],
];

/** How far a bush pushes you aside, and how solid a trunk is, for size 1. */
const SOFT = { thicket: 0.95, bramble: 1, gorse: 1.05, brake: 0.55, reeds: 0.5, bush: 0.6 };
const SOLID = { oak: 0.42, birch: 0.24, apple: 0.3, fir: 0.32, old: 0.95, willow: 0.5, dead: 0.34, creep: 0.6 };
/** What you can take from a tree. Nobody touches the trees of the Creepwood. */
const KINDS = { apple: 'apple', dead: 'dead', creep: null };

const clearings = PLACES.filter((p) => !['creepwood', 'town', 'city'].includes(p.id));

/**
 * @typedef {object} Item something that grows, or lies there
 * @property {[string, string|null, string|null]} names batches for near by, further off and far away
 * @property {number[]} matrix
 * @property {number[]|null} [farMatrix] how it is placed far away, if it shows at all
 * @property {'apple'|'wood'|'dead'} [kind] what you can take from it
 * @property {number} [solid] radius that nobody can enter
 * @property {number} [soft] radius within which a bush slides you aside
 */

export class Scatter {
  /** @param {Record<string, import('../gfx/gl.js').Batch>} batches by scenery name */
  constructor(batches) {
    this.batches = batches;
    this.cells = new Map();
    this.patches = new Map();
    this.reach = 5;
    this.grass = 1;
    /** Names of the batches that hold something now. */
    this.filled = new Set();
    this.covered = new Set();
  }

  /** Keeps thickets off one spot, such as your camp. */
  keepClear(spot) {
    this.cleared = spot;
    this.at = null;
  }

  /** Forgets what grows where, for when the land itself changes. */
  clear() {
    for (const store of [this.cells, this.patches]) store.clear();
    Object.assign(this, { at: null, patchAt: null });
  }

  setDetail(reach, grass) {
    Object.assign(this, { reach, grass, at: null, patchAt: null });
  }

  update(x, z) {
    if (!this.at || Math.hypot(x - this.at.x, z - this.at.z) > REPLANT) {
      this.at = { x, z };
      this.#plant(x, z);
    }
    const [px, pz] = [Math.floor(x / PATCH), Math.floor(z / PATCH)];
    if (`${px},${pz}` !== this.patchAt) this.#plantGrass(px, pz);
    this.patchAt = `${px},${pz}`;
    this.#growAhead(Math.floor(x / CELL), Math.floor(z / CELL), px, pz);
  }

  /** Grows one square just out of view each frame, so that walking never has to wait. */
  #growAhead(cx, cz, px, pz) {
    for (const [dx, dz] of ringOf(PATCH_REACH + 1)) {
      if (this.patches.has(`${px + dx},${pz + dz}`)) continue;
      this.#patch(px + dx, pz + dz);
      return;
    }
    for (const [dx, dz] of ringOf(this.reach + 1)) {
      if (this.cells.has(`${cx + dx},${cz + dz}`)) continue;
      this.#cell(cx + dx, cz + dz);
      return;
    }
  }

  /** Things near a point, for collisions and for gathering. */
  *near(x, z, reach = 4) {
    const { cleared } = this;
    for (let pz = Math.floor((z - reach) / PLOT); pz <= Math.floor((z + reach) / PLOT); pz++) {
      for (let px = Math.floor((x - reach) / PLOT); px <= Math.floor((x + reach) / PLOT); px++) {
        const [cx, cz] = [Math.floor(px / PLOTS), Math.floor(pz / PLOTS)];
        for (const item of this.#cell(cx, cz).plots[(pz - cz * PLOTS) * PLOTS + px - cx * PLOTS]) {
          if (!item.soft || !isCleared(item, cleared)) yield item;
        }
      }
    }
  }

  #cell(cx, cz) {
    const key = `${cx},${cz}`;
    if (!this.cells.has(key)) {
      if (this.cells.size > 900) this.cells.clear();
      this.cells.set(key, growCell(cx, cz));
    }
    return this.cells.get(key);
  }

  #patch(px, pz) {
    const key = `${px},${pz}`;
    if (!this.patches.has(key)) {
      if (this.patches.size > 400) this.patches.clear();
      this.patches.set(key, growPatch(px, pz));
    }
    return this.patches.get(key);
  }

  #plant(x, z) {
    const { batches, filled, reach, cleared } = this;
    for (const name of filled) batches[name].clear();
    filled.clear();
    const [cx, cz] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    const share = reach / 5;
    for (let dz = -reach; dz <= reach; dz++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const far = Math.hypot(dx, dz);
        if (far > reach + 0.5) continue;
        const cell = this.#cell(cx + dx, cz + dz);
        if (far > PACKED) {
          for (const [name, packed] of cell.packed) {
            batches[name].addAll(packed);
            filled.add(name);
          }
          continue;
        }
        for (const item of cell.items) {
          const gap = Math.hypot(item.x - x, item.z - z) / share;
          const [full, plain] = item.soft || !item.solid ? DETAIL_LOW : DETAIL_TALL;
          const level = gap < full ? 0 : gap < plain ? 1 : 2;
          const name = item.names[level];
          const matrix = level < 2 ? item.matrix : item.farMatrix;
          if (!name || !matrix || (!item.solid && isCleared(item, cleared))) continue;
          batches[name].add(matrix, item.tint[0], item.tint[1], item.tint[2]);
          filled.add(name);
        }
      }
    }
  }

  #plantGrass(px, pz) {
    const { batches, covered } = this;
    for (const name of covered) batches[name].clear();
    covered.clear();
    for (let dz = -PATCH_REACH; dz <= PATCH_REACH; dz++) {
      for (let dx = -PATCH_REACH; dx <= PATCH_REACH; dx++) {
        const close = Math.max(Math.abs(dx), Math.abs(dz)) < PATCH_REACH;
        const patch = this.#patch(px + dx, pz + dz);
        const shown = patch.length * this.grass;
        for (let i = 0; i < shown; i++) {
          const { name, matrix, tint } = patch[i];
          // What has many leaves ends sooner. Nobody will miss it at that distance.
          if (!close && name !== 'tuft') continue;
          batches[name].add(matrix, tint[0], tint[1], tint[2]);
          covered.add(name);
        }
      }
    }
  }
}

const isCleared = ({ x, z }, spot) => Boolean(spot) && Math.hypot(x - spot.x, z - spot.z) < CAMP_CLEARING;

/** All squares up to `edge` steps away, closest first. */
const rings = new Map();
function ringOf(edge) {
  if (!rings.has(edge)) {
    const squares = [];
    for (let z = -edge; z <= edge; z++) for (let x = -edge; x <= edge; x++) squares.push([x, z]);
    rings.set(edge, squares.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)));
  }
  return rings.get(edge);
}

function standing(x, y, z, yaw, size, tall) {
  const c = Math.cos(yaw) * size;
  const s = Math.sin(yaw) * size;
  return [c, 0, s, x, 0, tall, 0, y, -s, 0, c, z];
}

/** Changes by chance between 1 - by and 1 + by, for three channels alike. */
const shaded = (color, light) => color.map((v) => v * light);
const pickFrom = (list, roll) => list[Math.min(list.length - 1, Math.floor(roll * list.length))];

// ---- one cell: trees, rocks, bushes and thickets

function growCell(cx, cz) {
  const items = [];
  if (!underground(cx * CELL)) {
    growSites(cx, cz, items);
    growThicket(cx, cz, items);
    growFields(cx, cz, CELL, items);
  }
  const plots = Array.from({ length: PLOTS * PLOTS }, () => []);
  const loose = new Map();
  for (const item of items) {
    const [px, pz] = [item.x / PLOT - cx * PLOTS, item.z / PLOT - cz * PLOTS].map((v) => clamp(Math.floor(v), 0, PLOTS - 1));
    if (item.solid || item.soft) plots[pz * PLOTS + px].push(item);
    for (const part of item.parts ?? []) plots[pz * PLOTS + px].push(part);
    const far = item.names[2];
    if (!far || !item.farMatrix) continue;
    if (!loose.has(far)) loose.set(far, []);
    loose.get(far).push(...item.farMatrix, ...item.tint, 1);
  }
  const packed = [...loose].map(([name, numbers]) => [name, new Float32Array(numbers)]);
  return { items, plots, packed };
}

/** What could stand on a site: a spot, and a rank. Where two are too close, the higher rank wins. */
function siteAt(gx, gz) {
  const { salt } = LAND;
  return {
    x: (gx + 0.06 + 0.88 * hash2(gx, gz, salt + 201)) * SITE, z: (gz + 0.06 + 0.88 * hash2(gx, gz, salt + 202)) * SITE,
    rank: hash2(gx, gz, salt + 203),
  };
}

function growSites(cx, cz, out) {
  const row = SITES + 2;
  const sites = Array.from({ length: row * row }, (_, i) => siteAt(cx * SITES + (i % row) - 1, cz * SITES + Math.floor(i / row) - 1));
  for (let i = 0; i < SITES * SITES; i++) {
    const at = (Math.floor(i / SITES) + 1) * row + (i % SITES) + 1;
    const { x, z, rank } = sites[at];
    const fromTown = Math.hypot(x - TOWN.x, z - TOWN.z);
    if (fromTown < TOWN.radius + 4 || Math.hypot(x - CITY.x, z - CITY.z) < CITY.radius + 6 || LAND.farms.tilled(x, z)) continue;
    const crowded = [-row - 1, -row, -row + 1, -1, 1, row - 1, row, row + 1].some((step) => {
      const other = sites[at + step];
      return other.rank > rank && Math.hypot(other.x - x, other.z - z) < (other.rank > GIANT ? GIANT_ROOM : ROOM);
    });
    const rng = createRng(Math.floor(hash2(cx * SITES + i % SITES, cz * SITES + Math.floor(i / SITES), LAND.salt + 204) * 4294967295));
    const spot = { x, z, rank, fromTown, woods: woodland(x, z), wild: wilds(x, z), wet: bog(x, z) };
    const roll = rng.next();
    const tree = !crowded && roll < treeChance(spot);
    if (!tree && roll > 0.3) continue;
    if (roadEdge(x, z) < 2.4 || riverGap(x, z) < 19) continue;
    if (clearings.some((p) => Math.hypot(x - p.x, z - p.z) < p.radius * 0.8) || DENS.some((den) => Math.hypot(x - den.x, z - den.z) < DEN_CLEARING)) continue;
    spot.y = height(x, z);
    if (spot.y < (spot.wet > 0.1 ? 0.05 : 2) || spot.y > 420) continue;
    spot.steep = Math.hypot(height(x + 1.5, z) - spot.y, height(x, z + 1.5) - spot.y) / 1.5;
    const item = tree && spot.steep < 0.9 && spot.y < 320 ? growTree(spot, rng) : growSmall(spot, rng, crowded);
    if (item) out.push({ ...item, x, z, y: spot.y, id: `${cx},${cz},${i}` });
  }
}

const isHaunted = (x, z) => Math.hypot(x - CREEPWOOD.x, z - CREEPWOOD.z) < CREEPWOOD.radius * 0.86;

/** 1 inside an orchard. They lie in the open country around home. */
const orchard = ({ x, z, fromTown, woods }) =>
  (1 - smoothstep(380, 560, fromTown)) * (1 - smoothstep(0.1, 0.35, woods)) * smoothstep(0.55, 0.68, valueNoise(x / 62, z / 62, LAND.salt + 211));

function treeChance(spot) {
  const { x, z, woods, wild, wet } = spot;
  if (isHaunted(x, z)) return 0.62;
  // Woods have a few small gaps, where the light comes in.
  const gap = smoothstep(0.2, 0.3, valueNoise(x / 19, z / 19, LAND.salt + 212));
  return Math.max(woods ** 1.15 * lerp(0.7, 1, wild) * lerp(0.35, 1, gap), 0.035, orchard(spot) * 0.5, wet * 0.16);
}

/**
 * Which tree grows here. Every kind has a place it likes best, so that one sort of forest
 * turns into the next step by step. `stand` makes each kind grow in groups.
 */
function chooseSpecies(spot, roll) {
  const { x, z, y, woods, wild, wet, rank } = spot;
  if (isHaunted(x, z)) return roll < 0.86 ? 'creep' : 'dead';
  const stand = (n) => 0.25 + 1.5 * smoothstep(0.25, 0.75, valueNoise(x / 74, z / 74, LAND.salt + 220 + n));
  const edge = 1 - Math.min(1, Math.abs(woods - 0.35) / 0.4);
  const high = smoothstep(70, 170, y);
  const dry = 1 - smoothstep(0.1, 0.45, wet);
  const shore = 1 - smoothstep(24, 60, riverGap(x, z));
  const likes = {
    apple: orchard(spot) * 7,
    oak: stand(0) * (1 - 0.72 * wild) * (1 - 0.35 * smoothstep(0.6, 1, woods)) * (1 - high) * dry,
    birch: stand(1) * (0.16 + 0.75 * edge) * (1 - 0.3 * wild) * (1 - 0.8 * high) * lerp(0.4, 1, dry),
    fir: (stand(2) * smoothstep(0.25, 0.8, woods) * (0.25 + 1.1 * wild) + 0.12 * wild + high * 4) * dry,
    old: rank > GIANT && y < 230 ? smoothstep(0.7, 0.95, woods) * (3 + 30 * wild) * dry : 0,
    willow: (wet * 1.6 + shore * 0.9) * (1 - high),
    dead: 0.02 + wet * 0.9 + wild * 0.14 * (1 - 0.6 * woods),
  };
  let left = roll * Object.values(likes).reduce((a, b) => a + b, 0);
  for (const species in likes) {
    left -= likes[species];
    if (left < 0) return species;
  }
  return 'oak';
}

function growTree(spot, rng) {
  const { x, z, y, woods, wild, fromTown } = spot;
  const species = chooseSpecies(spot, rng.next());
  const variant = variantFor(species, woods, rng.next());
  // In a forest trees are tall and slim. High up they stay small.
  const size = lerp(0.8, 1.3, rng.next()) * lerp(1, 0.5, smoothstep(170, 310, y)) * (species === 'old' ? 0.95 : 1);
  const tall = size * lerp(0.92, 1.1, rng.next()) * (['oak', 'birch', 'fir'].includes(species) ? lerp(1, 1.3, woods * (0.5 + 0.5 * wild)) : 1);
  // Trees that stand together have similar colours, and red ones are rare.
  const hue = valueNoise(x / 90, z / 90, LAND.salt + 230) * 0.75 + rng.next() * 0.35;
  const light = rng.range(0.9, 1.1) * lerp(1, 0.84, smoothstep(0.5, 1, woods)) * (fromTown < 300 ? 1.03 : 1);
  const matrix = standing(x, y - 0.1, z, rng.range(0, TAU), size, tall);
  return {
    names: treeNames(species, variant), matrix, farMatrix: matrix, tint: shaded(pickFrom(TINTS[species], hue), light),
    solid: SOLID[species] * size, kind: species in KINDS ? KINDS[species] : 'wood',
  };
}

/** What stands where no tree does: rocks, lone bushes, and old wood on the floor of a forest. */
function growSmall({ x, z, y, woods, wild, wet, steep }, rng, crowded) {
  const [roll, size, yaw] = [rng.next(), rng.next(), rng.next() * TAU];
  const rocky = 0.05 + 0.12 * wild + 0.3 * smoothstep(0.5, 1, steep) + 0.35 * smoothstep(110, 220, y);
  if (roll < rocky) {
    const scale = 0.35 + size * size * lerp(1.1, 2.2, wild);
    const matrix = standing(x, y - 0.1, z, yaw, scale, scale * rng.range(0.8, 1.15));
    const name = rng.chance(0.6) ? 'rock0' : 'rock1';
    return { names: [name, name, name], matrix, farMatrix: scale > 1 ? matrix : null, tint: shaded([1, 1, 1], rng.range(0.85, 1.05)), solid: scale * 0.8 };
  }
  if (steep > 0.8 || y > 220) return null;
  const deep = smoothstep(0.55, 0.9, woods);
  const dark = lerp(1, 0.82, deep);
  if (!crowded && rng.chance(0.16 * deep)) {
    const lying = rng.chance(0.6);
    const scale = rng.range(0.8, 1.3);
    const matrix = standing(x, y - 0.05, z, yaw, scale, scale);
    const along = (t) => ({ x: x + Math.cos(yaw) * t * scale, z: z - Math.sin(yaw) * t * scale, solid: 0.36 * scale });
    return { names: [lying ? 'log' : 'stump', lying ? 'log' : 'stump', null], matrix, tint: shaded([0.5, 0.5, 0.5], dark), solid: 0.4 * scale, kind: 'dead', parts: lying ? [along(-1.1), along(1.1)] : null };
  }
  // Bushes are thickest along the edge of a wood.
  const edge = 1 - Math.min(1, Math.abs(woods - 0.35) / 0.35);
  if (isHaunted(x, z) || wet > 0.3 || !rng.chance(0.14 + 0.5 * edge + 0.2 * deep)) return null;
  const scale = rng.range(0.75, 1.35);
  return {
    names: [`bush${Math.floor(rng.next() * 3)}`, 'bushPlain', null], matrix: standing(x, y - 0.08, z, yaw, scale, scale * rng.range(0.85, 1.15)),
    tint: shaded(pickFrom(GREENS[wild > 0.6 ? 'bramble' : 'thicket'], rng.next()), dark * rng.range(0.92, 1.12)), soft: SOFT.bush * scale,
  };
}

/** What a thicket is made of: reeds in a bog, tall ferns under trees, gorse in the wilds, and leafy bushes at home. */
function chooseClump({ woods, wild, wet }, roll) {
  if (wet > 0.22) return 'reeds';
  const shade = smoothstep(0.5, 0.85, woods);
  const ferns = shade * lerp(0.25, 0.5, wild);
  const spikes = (1 - shade) * smoothstep(0.3, 0.8, wild) * 0.6;
  const canes = lerp(0.14, 0.3, wild);
  return roll < ferns ? 'brake' : roll < ferns + spikes ? 'gorse' : roll < ferns + spikes + canes ? 'bramble' : 'thicket';
}

function growThicket(cx, cz, out) {
  const { salt } = LAND;
  // The slope is measured once for each plot, which is close enough here.
  const grid = new Map();
  const levelAt = (px, pz) => {
    const key = px * 64 + pz;
    if (!grid.has(key)) grid.set(key, height((cx * PLOTS + px) * PLOT, (cz * PLOTS + pz) * PLOT));
    return grid.get(key);
  };
  for (let i = 0; i < CELL / CLUMP; i++) {
    for (let j = 0; j < CELL / CLUMP; j++) {
      const [gx, gz] = [cx * 22 + i, cz * 22 + j];
      const [a, b, c, d] = [51, 52, 53, 54].map((n) => hash2(gx, gz, salt + n));
      const x = (gx + 0.15 + a * 0.7) * CLUMP;
      const z = (gz + 0.15 + b * 0.7) * CLUMP;
      const green = thicket(x, z);
      if (green < 0.35 + c * 0.25 || LAND.farms.tilled(x, z)) continue;
      const wet = bog(x, z);
      const y = height(x, z);
      if (y < (wet > 0.22 ? -0.4 : wet > 0.05 ? 0.3 : 2) || y > 320) continue;
      const [px, pz] = [Math.floor((i * CLUMP) / PLOT), Math.floor((j * CLUMP) / PLOT)];
      const steep = Math.hypot(levelAt(px + 1, pz) - levelAt(px, pz), levelAt(px, pz + 1) - levelAt(px, pz)) / PLOT;
      if (steep > 0.5 + d * 0.6) continue;
      const [woods, wild] = [woodland(x, z), wilds(x, z)];
      const type = chooseClump({ woods, wild, wet }, valueNoise(x / 15, z / 15, salt + 55) * 0.7 + d * 0.3);
      const size = 0.88 + a * 0.32;
      const matrix = standing(x, y - 0.1, z, c * TAU, size, size * (0.88 + b * 0.35));
      const light = (0.92 + d * 0.16) * lerp(1, 0.84, smoothstep(0.5, 1, woods));
      out.push({
        names: [type === 'thicket' ? `thicket${Math.floor(d * 3)}` : type, type === 'reeds' ? 'reedsPlain' : 'thicketPlain', type === 'reeds' ? 'reedsFar' : 'thicketFar'],
        x, z, matrix, tint: shaded(pickFrom(GREENS[type], b), light), soft: SOFT[type] * size,
        // Far away, one big clump stands for three.
        farMatrix: (gx + gz) % 3 === 0 ? standing(x, y - 0.1, z, c * TAU, size * 1.6, size * 1.05) : null,
      });
    }
  }
}

// ---- one patch of ground: grass, ferns, flowers and other small things

/** Where the city leaves no room for grass. */
function isInCity(x, z) {
  const far = Math.hypot(x - CITY.x, z - CITY.z);
  return far < CITY_WALL.radius + 2.5 && (isPaved(x, z) || far > CITY_WALL.radius - 2);
}
/** Around the goblins' fire, where six of them sleep. */
const isTrampled = (x, z) => Math.hypot(x - placeById('goblins').x, z - placeById('goblins').z) < 5;

function growPatch(px, pz) {
  const rng = createRng(Math.floor(hash2(px, pz, LAND.salt + 91) * 4294967295));
  const out = [];
  if (underground(px * PATCH)) return out;
  for (let i = 0; i < PATCH_SITES; i++) {
    const x = (px + rng.next()) * PATCH;
    const z = (pz + rng.next()) * PATCH;
    const [size, yaw, pick, hue] = [rng.next(), rng.next() * TAU, rng.next(), rng.next()];
    if (Math.hypot(x, z) < 15 || LAND.farms.at(x, z) || isInCity(x, z) || Math.hypot(x - HOME.x, z - HOME.z) < HOME.radius + 0.5 || roadEdge(x, z) < 0 || isTrampled(x, z)) continue;
    const spot = { x, z, pick, hue, woods: woodland(x, z), wild: wilds(x, z), wet: bog(x, z), gloom: creep(x, z) };
    const y = ground(x, z);
    if (y < (spot.wet > 0.1 ? -0.4 : 2.2) || y > 230) continue;
    const found = chooseCover({ ...spot, y });
    if (!found) continue;
    const scale = 0.7 + size * 0.7;
    out.push({ name: found[0], tint: shaded(found[1], (0.88 + size * 0.24) * (1 - 0.6 * spot.gloom)), matrix: standing(x, y - 0.03, z, yaw, scale, scale) });
  }
  return out;
}

/** The noise of the land shader, so that heather grows where the ground is pink. See `NOISE` in shaders.js. */
function groundNoise(x, y) {
  const fract = (v) => v - Math.floor(v);
  const hash = (i, j) => {
    const [a, b] = [fract(i * 0.1031), fract(j * 0.1031)];
    const d = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33);
    return fract((a + d + b + d) * (a + d));
  };
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}

/** @returns {[string, number[]]|null} the name and the colour of what covers a spot */
function chooseCover({ x, z, y, pick, hue, woods, wild, wet, gloom }) {
  const { salt } = LAND;
  const dry = smoothstep(0.2, 0.8, wild) * 0.4;
  const grass = ['tuft', [0.5 + dry * 0.18, 0.64 - dry * 0.08, 0.29 + dry * 0.1]];
  if (wet > 0.25) {
    if (y < 0.12) return pick < 0.3 ? ['cattail', [0.55, 0.62, 0.34]] : null;
    return pick < 0.22 ? ['tussock', pickFrom([[0.66, 0.64, 0.38], [0.58, 0.62, 0.34], [0.72, 0.62, 0.40]], hue)] : pick < 0.29 ? ['cattail', [0.55, 0.62, 0.34]] : pick < 0.6 ? grass : null;
  }
  if (gloom > 0.1) return pick < 0.05 ? ['glowcap', [0.62, 0.72, 0.9]] : pick < 0.45 ? grass : null;
  const shade = smoothstep(0.4, 0.8, woods);
  const drift = valueNoise(x / 9, z / 9, salt + 241);
  if (pick < shade * smoothstep(0.35, 0.65, drift) * 0.5) return ['fern', shaded(pickFrom(GREENS.brake, hue), 0.95)];
  if (pick > 1 - shade * 0.035) return wild > 0.35 && hue < 0.5 ? ['glowcap', [0.55, 0.86, 0.80]] : ['toadstool', hue < 0.7 ? [0.86, 0.30, 0.22] : [0.86, 0.62, 0.34]];
  if (pick < shade * 0.72) return null;
  const moor = smoothstep(0.3, 0.6, wild) * (1 - smoothstep(0.25, 0.5, woods)) * smoothstep(0.6, 0.72, groundNoise(x / 47 + 9, z / 47 + 9));
  if (pick < moor * 0.55) return ['heather', pickFrom(HEATHER, valueNoise(x / 12, z / 12, salt + 243) * 0.7 + hue * 0.3)];
  const flowers = lerp(0.05, 0.015, wild) + 0.16 * (1 - wild) * (1 - shade) * smoothstep(0.58, 0.72, valueNoise(x / 13, z / 13, salt + 244));
  if (pick > 1 - flowers) {
    const [name, colors] = BLOOMS[Math.floor(valueNoise(x / 55, z / 55, salt + 245) * 7.99) % BLOOMS.length];
    return [name, pickFrom(colors, hue)];
  }
  return grass;
}
