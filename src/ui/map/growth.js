/** Which plant stands where on the map. The closer you look, the more of them there are. */

import { lerp, smoothstep } from '../../core/math.js';
import { hash2 } from '../../core/rng.js';
import { CITY, LAND, TOWN, riverDistance, roadEdge } from '../../world/land.js';
import { SHEET } from './known.js';
import { FOOTHILLS } from './lay.js';

/** Metres between two plants, and the fewest pixels this may be. */
const SPACINGS = [10, 20, 40, 80, 160];
const CLOSEST = 13;
/** The same for the lesser mountains between the peaks. */
const CRAGS = { spacings: [90, 180, 360], closest: 30, lowest: 150 };
const BARE = -1;
/** Rows stand closer than columns, so that trees overlap into a wood. */
const ROW = 0.72;

export class Growth {
  constructor(lay) {
    this.lay = lay;
    this.levels = new Map([...SPACINGS, ...CRAGS.spacings].map((gap) => [gap, new Map()]));
  }

  /** Every plant in view, as `{kind, x, z, seed, size}` with its height in pixels. */
  in(area, scale) {
    const fitting = (spacings, least) => spacings.find((metres) => metres * scale >= least) ?? spacings[spacings.length - 1];
    const gap = fitting(SPACINGS, CLOSEST);
    const plants = this.#grid(area, gap, (column, row) => this.#plant(column, row, gap)).map((plant) => ({ ...plant, size: plant.tall * lerp(gap * scale, 20, 0.45) }));
    const between = fitting(CRAGS.spacings, CRAGS.closest);
    const crags = area.east < FOOTHILLS ? [] : this.#grid({ ...area, west: Math.max(area.west, FOOTHILLS) }, between, (column, row) => this.#crag(column, row, between));
    return [...plants, ...crags.map((crag) => ({ ...crag, size: crag.tall * Math.min(between * scale, 62) }))];
  }

  /** What grows in each cell of a grid. Every cell is worked out once. */
  #grid({ west, east, north, south }, gap, grow) {
    const level = this.levels.get(gap);
    const found = [];
    for (let row = Math.floor(north / gap / ROW) - 1; row <= south / gap / ROW + 2; row++) {
      for (let column = Math.floor(west / gap) - 1; column <= east / gap + 1; column++) {
        const key = (row + 1000) * 4096 + column + 1000;
        let plant = level.get(key);
        if (plant === undefined) level.set(key, plant = grow(column, row) ?? BARE);
        if (plant !== BARE) found.push(plant);
      }
    }
    return found;
  }

  #plant(column, row, gap) {
    const x = (column + (row & 1) * 0.5 + (hash2(column, row, 4) - 0.5) * 0.5) * gap;
    const z = (row + (hash2(column, row, 5) - 0.5) * 0.6) * gap * ROW;
    const seed = hash2(column, row, 6);
    const [kind, tall] = this.#kindAt(x, z, { seed, pick: hash2(column, row, 7), gap }) ?? [];
    return kind && (kind === 'gnarled' || this.#clear(x, z, gap)) ? { kind, x, z, seed, tall } : null;
  }

  /** What grows at a point, and how tall it is next to others. `seed` and `pick` are two throws of a die. */
  #kindAt(x, z, { seed, pick, gap }) {
    const { lay } = this;
    if (x < lay.shoreAt(z) + gap * 0.5) return null;
    const creeps = lay.at(lay.creeps, x, z);
    if (creeps > 0.1) return ['gnarled', 0.85 + creeps * 0.4];
    const up = lay.at(lay.up, x, z);
    // Up in the mountains nothing grows.
    if (x > FOOTHILLS && smoothstep(90, 230, up) > seed) return null;
    if (lay.at(lay.wet, x, z) > 0.3) return seed < 0.55 ? ['reeds', 0.45] : null;
    if (up < 1.5) return null;
    const wood = lay.at(lay.wood, x, z);
    if (wood > 0.42) {
      const old = smoothstep(0.62, 0.9, wood) * smoothstep(0.3, 0.65, lay.at(lay.wild, x, z));
      if (pick < old) return seed < 0.5 ? ['fir', 1.3] : ['old', 1.2];
      return seed < 0.8 ? ['round', 0.8 + wood * 0.15] : ['fir', 1];
    }
    if (seed < wood * 0.55) return [pick < 0.8 ? 'round' : 'fir', 0.75];
    return seed > 0.9 ? ['tuft', 0.28] : null;
  }

  #crag(column, row, gap) {
    const { lay } = this;
    const x = (column + (row & 1) * 0.5 + (hash2(column, row, 62) - 0.5) * 0.5) * gap;
    const z = (row + (hash2(column, row, 63) - 0.5) * 0.5) * gap * ROW;
    const up = lay.at(lay.up, x, z);
    if (x < FOOTHILLS || x > SHEET.east || z < SHEET.north || z > SHEET.south || up < CRAGS.lowest) return null;
    return { kind: 'peak', x, z, seed: hash2(column, row, 64), tall: lerp(0.5, 1.25, Math.min(1, up / 850)) };
  }

  /** Plants keep off roads, water, farms and houses, and don't stand in front of them either. */
  #clear(x, z, gap) {
    if (Math.hypot(x - TOWN.x, z - TOWN.z) < 105 || Math.hypot(x - CITY.x, z - CITY.z) < CITY.radius + 30) return false;
    return [0, 0.45, 0.9].every((behind) => {
      const back = z - behind * gap;
      return roadEdge(x, back) > gap * 0.3 && riverDistance(x, back) > 13 + gap * 0.3 && !LAND.farms.tilled(x, back);
    });
  }
}
