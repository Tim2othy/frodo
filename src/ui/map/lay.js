/**
 * The lay of the land as the map needs it: heights, woods and bogs on a coarse grid, the
 * coast, the tops of hills and mountains, and the watercolour that goes under the ink.
 * Made once for each country.
 */

import { clamp, lerp, smoothstep } from '../../core/math.js';
import { fbm, hash2 } from '../../core/rng.js';
import { LAND, bog, creep, height, riverX, sillWidth, wilds, woodland } from '../../world/land.js';
import { SHEET } from './known.js';

const NODE = 40;
const NODES_WIDE = Math.ceil((SHEET.east - SHEET.west) / NODE) + 1;
const NODES_TALL = Math.ceil((SHEET.south - SHEET.north) / NODE) + 1;
/** Metres per pixel of the watercolour. */
const PAINT = 10;
const COAST_STEP = 20;
/** East of this, high ground is drawn as mountains. */
export const FOOTHILLS = 3500;

/** What the light that is left has of red, green and blue after a full brush of each paint. */
const PAINTS = {
  meadow: [1, 0.96, 0.72], heath: [0.95, 0.91, 0.72], leaf: [0.76, 0.87, 0.56], fir: [0.68, 0.82, 0.66], murk: [0.68, 0.66, 0.66],
  mire: [0.66, 0.83, 0.82], earth: [0.87, 0.72, 0.52], rock: [0.8, 0.72, 0.68], sea: [0.6, 0.8, 0.84],
};
const RIVER_PAINT = '#b4d8dc';

export class Lay {
  constructor() {
    this.roads = LAND.roads;
    const grid = () => new Float32Array(NODES_WIDE * NODES_TALL);
    Object.assign(this, { up: grid(), wood: grid(), wet: grid(), wild: grid(), creeps: grid(), slope: grid(), mottle: grid() });
    for (let row = 0, i = 0; row < NODES_TALL; row++) {
      for (let column = 0; column < NODES_WIDE; column++, i++) {
        const [x, z] = [SHEET.west + column * NODE, SHEET.north + row * NODE];
        this.up[i] = height(x, z);
        this.wood[i] = woodland(x, z);
        this.wet[i] = bog(x, z);
        this.wild[i] = wilds(x, z);
        this.creeps[i] = creep(x, z);
        this.mottle[i] = fbm(x / 190, z / 190, 53, 2);
      }
    }
    for (let i = NODES_WIDE; i < this.up.length; i++) this.slope[i] = (this.up[i] - this.up[i - 1] + this.up[i] - this.up[i - NODES_WIDE]) / NODE;
    /** Where the sea ends, every `COAST_STEP` metres from north to south. */
    this.coast = findCoast();
    const tops = this.#tops();
    this.peaks = tops.filter(({ x, up }) => x > FOOTHILLS && up > 130);
    this.hills = tops.filter(({ x, rise }) => x <= FOOTHILLS && rise > 7);
    this.wash = this.#paint();
  }

  /** Any of the grids at a point, blended. */
  at(grid, x, z) {
    const column = clamp((x - SHEET.west) / NODE, 0, NODES_WIDE - 1.001);
    const row = clamp((z - SHEET.north) / NODE, 0, NODES_TALL - 1.001);
    const [c, r] = [Math.floor(column), Math.floor(row)];
    const i = r * NODES_WIDE + c;
    return lerp(lerp(grid[i], grid[i + 1], column - c), lerp(grid[i + NODES_WIDE], grid[i + NODES_WIDE + 1], column - c), row - r);
  }

  /** The tops of all hills. `reign` is how far it is to a higher one, `rise` how much they stand out. */
  #tops() {
    const { up } = this;
    const [near, ring] = [3, 5];
    const tops = [];
    for (let row = ring; row < NODES_TALL - ring; row++) {
      for (let column = ring; column < NODES_WIDE - ring; column++) {
        const here = up[row * NODES_WIDE + column];
        if (here < 12) continue;
        let highest = true;
        for (let r = -near; r <= near && highest; r++) for (let c = -near; c <= near; c++) if (up[(row + r) * NODES_WIDE + column + c] > here) highest = false;
        if (!highest) continue;
        const around = [[-ring, 0], [ring, 0], [0, -ring], [0, ring]].reduce((sum, [c, r]) => sum + up[(row + r) * NODES_WIDE + column + c], 0) / 4;
        tops.push({ x: SHEET.west + column * NODE, z: SHEET.north + row * NODE, up: here, rise: here - around });
      }
    }
    for (const top of tops) {
      top.reign = Infinity;
      for (const other of tops) if (other.up > top.up) top.reign = Math.min(top.reign, Math.hypot(other.x - top.x, other.z - top.z));
    }
    return tops;
  }

  /** All of the country in watercolour, on white. */
  #paint() {
    const [width, tall] = [(SHEET.east - SHEET.west) / PAINT, (SHEET.south - SHEET.north) / PAINT];
    const canvas = new OffscreenCanvas(width, tall);
    const g = canvas.getContext('2d');
    const image = new ImageData(width, tall);
    const light = [1, 1, 1];
    const brush = ([red, green, blue], much) => {
      light[0] *= 1 - much * (1 - red);
      light[1] *= 1 - much * (1 - green);
      light[2] *= 1 - much * (1 - blue);
    };
    for (let row = 0, pixel = 0; row < tall; row++) {
      const z = SHEET.north + (row + 0.5) * PAINT;
      const shore = this.shoreAt(z);
      for (let column = 0; column < width; column++, pixel += 4) {
        const x = SHEET.west + (column + 0.5) * PAINT;
        light.fill(1);
        const mottle = this.at(this.mottle, x, z) - 0.5;
        if (x < shore) brush(PAINTS.sea, (0.5 + mottle * 0.5) * smoothstep(0, 620, x - SHEET.west) + 0.5 * Math.exp((x - shore) / 75));
        else this.#paintLand(brush, x, z, mottle);
        // Paint gathers in the hollows of the paper.
        const grain = 0.97 + hash2(column, row, 54) * 0.045;
        for (let i = 0; i < 3; i++) image.data[pixel + i] = 255 * light[i] * grain;
        image.data[pixel + 3] = 255;
      }
    }
    g.putImageData(image, 0, 0);
    Object.assign(g, { globalCompositeOperation: 'multiply', filter: 'blur(3px)' });
    g.drawImage(paintRivers(width, tall), 0, 0);
    return canvas;
  }

  #paintLand(brush, x, z, mottle) {
    const [wood, wild, up] = [this.at(this.wood, x, z) + mottle * 0.25, this.at(this.wild, x, z), this.at(this.up, x, z)];
    brush(PAINTS.meadow, (1 - wild) * (0.75 + mottle));
    brush(PAINTS.heath, wild * (0.75 + mottle));
    // A wash is darkest where it dried last, along its edge.
    brush(PAINTS.leaf, smoothstep(0.3, 0.42, wood) * (0.72 + mottle * 0.5) + 0.22 * smoothstep(0.1, 0, Math.abs(wood - 0.42)));
    brush(PAINTS.fir, smoothstep(0.72, 0.95, wood) * smoothstep(0.2, 0.6, wild) * 0.85);
    brush(PAINTS.murk, this.at(this.creeps, x, z) * 0.9);
    brush(PAINTS.mire, smoothstep(0.12, 0.4, this.at(this.wet, x, z)) * 0.95);
    const high = smoothstep(26, 90, up);
    const slope = this.at(this.slope, x, z);
    brush(PAINTS.earth, clamp(high * 0.34 + smoothstep(0, -0.45, slope) * 0.6 * (1 - 0.5 * wood), 0, 1));
    brush(PAINTS.rock, smoothstep(120, 420, up) * (0.35 + 0.65 * smoothstep(0.1, -0.8, slope)));
  }

  /** How far east the sea reaches at `z`. */
  shoreAt(z) {
    const row = clamp((z - SHEET.north) / COAST_STEP, 0, this.coast.length - 1.001);
    const r = Math.floor(row);
    return lerp(this.coast[r].x, this.coast[r + 1].x, row - r);
  }
}

/** The Sill and all other rivers alike: `{name, points, wide(i)}`, every point about 8 m from the next. */
export function allRivers() {
  const sill = [];
  for (let z = SHEET.north; z <= SHEET.south; z += 8) sill.push({ x: riverX(z), z, wide: sillWidth(z) });
  return [{ name: 'the Sill', points: sill }, ...LAND.rivers.list].map(({ name, points, arm }) => ({ name, points, arm, wide: (i) => points[i].wide }));
}

/** A band of blue along every river, on a picture of its own, so that it is equally strong where bands overlap. */
function paintRivers(width, tall) {
  const canvas = new OffscreenCanvas(width, tall);
  const g = canvas.getContext('2d');
  g.scale(1 / PAINT, 1 / PAINT);
  g.translate(-SHEET.west, -SHEET.north);
  Object.assign(g, { strokeStyle: RIVER_PAINT, lineCap: 'round' });
  for (const { points, wide } of allRivers()) {
    for (let i = 0; i + 1 < points.length; i += 8) {
      g.lineWidth = 78 * wide(i);
      g.beginPath();
      for (const { x, z } of points.slice(i, i + 9)) g.lineTo(x, z);
      g.stroke();
    }
  }
  return canvas;
}

/** Walks in from the sea until there is land. */
function findCoast() {
  const coast = [];
  for (let z = SHEET.north; z <= SHEET.south; z += COAST_STEP) {
    let x = SHEET.west;
    while (height(x, z) < 0) x += 32;
    for (let step = 16; step > 1; step /= 2) x += height(x, z) < 0 ? step : -step;
    coast.push({ x, z });
  }
  return coast;
}
