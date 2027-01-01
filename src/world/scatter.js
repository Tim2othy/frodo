/** Trees, rocks and grass. Each square of land always grows the same things. */

import { TAU, smoothstep } from '../core/math.js';
import { createRng, hash2 } from '../core/rng.js';
import { CREEPWOOD, TOWN, creep, ground, height, riverDistance, riverWidth, roadEdge, wilds, woodland } from './land.js';
import { thicket } from './cover.js';
import { HOME, PLACES } from './places.js';

const CELL = 64;
const PATCH = 16;
const PATCH_REACH = 3;
const CAMP_CLEARING = 5;
/** Metres between the clumps of a thicket. */
const CLUMP = CELL / 22;

const LEAVES = [[0.46, 0.60, 0.30], [0.62, 0.66, 0.30], [0.80, 0.55, 0.26], [0.74, 0.38, 0.28], [0.36, 0.52, 0.44]];
const BRAMBLE = [[0.34, 0.50, 0.26], [0.40, 0.55, 0.28], [0.30, 0.46, 0.30]];
const GORSE = [[0.52, 0.50, 0.28], [0.58, 0.48, 0.30], [0.46, 0.46, 0.30]];
const NEEDLES = [[0.24, 0.42, 0.36], [0.30, 0.47, 0.34], [0.22, 0.37, 0.40]];

const clearings = PLACES.filter((p) => p.id !== 'creepwood' && p.id !== 'town');

export class Scatter {
  /** @param {Record<string, import('../gfx/gl.js').Batch>} batches by scenery name */
  constructor(batches) {
    this.batches = batches;
    this.cells = new Map();
    this.patches = new Map();
    this.thickets = new Map();
    this.reach = 5;
    this.grass = 1;
  }

  /** Keeps thickets off one spot, such as your camp. */
  keepClear(spot) {
    this.cleared = spot;
    this.at = null;
  }

  /** Forgets what grows where, for when the land itself changes. */
  clear() {
    for (const store of [this.cells, this.patches, this.thickets]) store.clear();
    Object.assign(this, { at: null, patchAt: null });
  }

  setDetail(reach, grass) {
    Object.assign(this, { reach, grass, at: null, patchAt: null });
  }

  update(x, z) {
    const at = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    if (at !== this.at) this.#plantTrees(Math.floor(x / CELL), Math.floor(z / CELL));
    this.at = at;
    this.#growAhead(Math.floor(x / CELL), Math.floor(z / CELL));
    const patchAt = `${Math.floor(x / PATCH)},${Math.floor(z / PATCH)}`;
    if (patchAt !== this.patchAt) this.#plantGrass(Math.floor(x / PATCH), Math.floor(z / PATCH));
    this.patchAt = patchAt;
  }

  /** Grows one square just out of view each frame, so that walking never has to wait. */
  #growAhead(cx, cz) {
    const edge = this.reach + 1;
    for (let dz = -edge; dz <= edge; dz++) {
      for (let dx = -edge; dx <= edge; dx++) {
        if (this.thickets.has(`${cx + dx},${cz + dz}`)) continue;
        this.#cell(cx + dx, cz + dz);
        this.#thicket(cx + dx, cz + dz);
        return;
      }
    }
  }

  /** Things near a point, for collisions and picking apples. */
  *near(x, z, reach = 4) {
    const seen = new Set();
    for (const [dx, dz] of [[-reach, -reach], [reach, -reach], [-reach, reach], [reach, reach]]) {
      const key = [Math.floor((x + dx) / CELL), Math.floor((z + dz) / CELL)];
      if (seen.has(`${key}`)) continue;
      seen.add(`${key}`);
      yield* this.#cell(...key);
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

  #thicket(cx, cz) {
    const key = `${cx},${cz}`;
    if (!this.thickets.has(key)) {
      if (this.thickets.size > 900) this.thickets.clear();
      this.thickets.set(key, growThicket(cx, cz));
    }
    return this.thickets.get(key);
  }

  #plantTrees(cx, cz) {
    const names = ['round', 'apple', 'pine', 'dead', 'creep', 'roundFar', 'pineFar', 'bush', 'rock', 'thicket', 'thicketFar'];
    for (const name of names) this.batches[name].clear();
    for (let dz = -this.reach; dz <= this.reach; dz++) {
      for (let dx = -this.reach; dx <= this.reach; dx++) {
        const far = Math.hypot(dx, dz);
        if (far > this.reach + 0.5) continue;
        for (const item of this.#cell(cx + dx, cz + dz)) {
          const simple = far > 2.3 ? { round: 'roundFar', apple: 'roundFar', pine: 'pineFar' }[item.name] : null;
          if (far > 2.3 && item.name === 'bush') continue;
          this.batches[simple ?? item.name].add(item.matrix, ...item.tint);
        }
        const clumps = this.#thicket(cx + dx, cz + dz);
        const { cleared } = this;
        for (const clump of clumps) {
          if (far > 2.3) clump.far && this.batches.thicketFar.add(clump.far, ...clump.tint);
          else if (!cleared || Math.hypot(clump.matrix[3] - cleared.x, clump.matrix[11] - cleared.z) > CAMP_CLEARING) this.batches.thicket.add(clump.matrix, ...clump.tint);
        }
      }
    }
  }

  #plantGrass(px, pz) {
    this.batches.tuft.clear();
    this.batches.flower.clear();
    for (let dz = -PATCH_REACH; dz <= PATCH_REACH; dz++) {
      for (let dx = -PATCH_REACH; dx <= PATCH_REACH; dx++) {
        const key = `${px + dx},${pz + dz}`;
        if (!this.patches.has(key)) {
          if (this.patches.size > 400) this.patches.clear();
          this.patches.set(key, growPatch(px + dx, pz + dz));
        }
        const patch = this.patches.get(key);
        for (const { name, matrix, tint } of patch.slice(0, patch.length * this.grass)) this.batches[name].add(matrix, ...tint);
      }
    }
  }
}

function standing(x, y, z, yaw, size, tall) {
  const c = Math.cos(yaw) * size;
  const s = Math.sin(yaw) * size;
  return [c, 0, s, x, 0, tall, 0, y, -s, 0, c, z];
}

function growThicket(cx, cz) {
  const out = [];
  for (let i = 0; i < CELL / CLUMP; i++) {
    for (let j = 0; j < CELL / CLUMP; j++) {
      const [gx, gz] = [cx * 22 + i, cz * 22 + j];
      const [a, b, c] = [hash2(gx, gz, 51), hash2(gx, gz, 52), hash2(gx, gz, 53)];
      const x = (gx + 0.15 + a * 0.7) * CLUMP;
      const z = (gz + 0.15 + b * 0.7) * CLUMP;
      if (thicket(x, z) < 0.35 + c * 0.25) continue;
      const y = height(x, z);
      if (y < 2 || y > 320) continue;
      const palette = wilds(x, z) + (c - 0.5) * 0.4 > 0.6 ? GORSE : BRAMBLE;
      const size = 0.85 + a * 0.35;
      out.push({
        tint: palette[Math.floor(b * palette.length)],
        matrix: standing(x, y - 0.1, z, c * TAU, size, size * (0.85 + b * 0.4)),
        // Far away, one big clump stands for three.
        far: (gx + gz) % 3 === 0 && standing(x, y - 0.1, z, c * TAU, size * 1.6, size * 1.05),
      });
    }
  }
  return out;
}

function growCell(cx, cz) {
  const rng = createRng(Math.floor(hash2(cx, cz, 77) * 4294967295));
  const out = [];
  for (let i = 0; i < 120; i++) {
    const x = (cx + rng.next()) * CELL;
    const z = (cz + rng.next()) * CELL;
    const [roll, size, kind, yaw] = [rng.next(), rng.next(), rng.next(), rng.next() * TAU];
    const fromTown = Math.hypot(x - TOWN.x, z - TOWN.z);
    if (fromTown < TOWN.radius + 4) continue;
    const wild = wilds(x, z);
    const woods = woodland(x, z);
    const chance = Math.max(woods * 0.85, 0.05);
    if (roll > chance) continue;
    if (roadEdge(x, z) < 2.4 || riverDistance(x, z) < 19 * riverWidth(z)) continue;
    if (clearings.some((p) => Math.hypot(x - p.x, z - p.z) < p.radius * 0.8)) continue;
    const y = height(x, z);
    if (y < 2 || y > 420) continue;
    const haunted = Math.hypot(x - CREEPWOOD.x, z - CREEPWOOD.z) < CREEPWOOD.radius * 0.86;
    const name = chooseKind({ kind, woods, wild, y, fromTown, haunted });
    if (!name) continue;
    const scale = { rock: 0.4 + size * size * 2.2, bush: 0.6 + size * 0.7 }[name] ?? 0.8 + size * 0.75;
    const palette = name === 'pine' ? NEEDLES : LEAVES;
    const leafy = ['round', 'apple', 'pine', 'bush'].includes(name);
    const tint = leafy ? palette[Math.floor(hash2(i, cx, cz) * palette.length)] : [1, 1, 1];
    out.push({
      name, x, z, y, tint, id: `${cx},${cz},${i}`,
      solid: { bush: 0, rock: scale * 0.8, creep: 0.6 * scale }[name] ?? 0.32 * scale,
      matrix: standing(x, y - 0.1, z, yaw, scale, scale * (0.9 + hash2(cx, i, cz) * 0.35)),
    });
  }
  return out;
}

function chooseKind({ kind, woods, wild, y, fromTown, haunted }) {
  if (haunted) return kind < 0.72 ? 'creep' : kind < 0.9 ? 'dead' : 'rock';
  if (y > 150) return kind < 0.5 ? 'rock' : y < 300 ? 'pine' : null;
  if (woods > 0.4) return kind < 0.04 * wild ? 'dead' : kind < 0.5 ? 'pine' : kind < 0.88 ? 'round' : 'bush';
  if (fromTown < 420 && kind > 0.72) return 'apple';
  return kind < 0.5 ? 'round' : kind < 0.62 ? 'pine' : kind < 0.9 ? 'bush' : 'rock';
}

function growPatch(px, pz) {
  const rng = createRng(Math.floor(hash2(px, pz, 91) * 4294967295));
  const out = [];
  for (let i = 0; i < 95; i++) {
    const x = (px + rng.next()) * PATCH;
    const z = (pz + rng.next()) * PATCH;
    const [size, yaw, pick] = [rng.next(), rng.next() * TAU, rng.next()];
    const wild = wilds(x, z);
    if (Math.hypot(x, z) < 15 || Math.hypot(x - HOME.x, z - HOME.z) < HOME.radius + 0.5 || roadEdge(x, z) < 0 || pick < woodland(x, z) * 0.35) continue;
    const y = ground(x, z);
    if (y < 2.2 || y > 230) continue;
    const flowering = pick > 0.95;
    const dry = smoothstep(0.2, 0.8, wild) * 0.4;
    const shade = (0.85 + size * 0.3) * (1 - 0.6 * creep(x, z));
    const tint = flowering
      ? [[0.95, 0.9, 0.7], [0.85, 0.5, 0.6], [0.6, 0.62, 0.9]][Math.floor(size * 3)]
      : [(0.5 + dry * 0.18) * shade, (0.64 - dry * 0.08) * shade, (0.29 + dry * 0.1) * shade];
    const scale = 0.7 + size * 0.7;
    out.push({ name: flowering ? 'flower' : 'tuft', tint, matrix: standing(x, y - 0.03, z, yaw, scale, scale) });
  }
  return out;
}
