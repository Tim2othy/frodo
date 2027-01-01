/**
 * What you know of the country, in squares of 50 m. It starts with what everyone in
 * Puddlewick knows, and grows by walking, by being told of a place, and by studying a good map.
 */

import { clamp, lerp, smoothstep } from '../../core/math.js';
import { fbm } from '../../core/rng.js';
import { CITY, FERRY, LAND, onCrossing, riverX } from '../../world/land.js';
import { placeById } from '../../world/places.js';

/** The land that fits on the map. */
export const SHEET = { west: -2950, east: 5400, north: -4200, south: 2400 };
const SQUARE = 50;
const COLUMNS = (SHEET.east - SHEET.west) / SQUARE;
const ROWS = (SHEET.south - SHEET.north) / SQUARE;

/** How far people at home know their way, in metres from the well. */
const HOME_COUNTRY = 1300;
/** And how far over the Sill, around the house where your friends are. */
const OVER_SILL = { east: 500, along: 700 };
const STRIPS = { road: 210, river: 75, city: 430, told: 170 };
/** What is marked on a good map, and how far past the Mickle it goes. */
const SURVEYED = { past: 300, road: 130, places: ['city', 'bridge', 'ferry', 'cottage', 'sitters', 'falls', 'bench', 'forge', 'gate', 'fallen', 'halfway'] };
/** Metres per pixel of the soft picture. */
const SOFT_PIXEL = 25;
/** And how far from the edge of the world it fades, in metres. */
const FRINGE = 260;

export class Known {
  constructor() {
    this.seen = new Uint8Array(COLUMNS * ROWS);
    /** Places you have been told about. */
    this.learned = new Set();
    /** Grows whenever something new is known. */
    this.version = 0;
    this.picture = null;
  }

  /** The land between the sea and the Sill, the road to the city, and the first fields over the river. */
  startAtHome() {
    this.seen.fill(0);
    this.learned.clear();
    this.version++;
    const cottage = placeById('cottage');
    this.#revealWhere((x, z) => {
      const over = x - riverX(z);
      const limit = HOME_COUNTRY + (fbm(x / 420, z / 900, 51, 2) - 0.5) * 620;
      return (over < 0 && Math.abs(z) < limit) || (over >= 0 && over < OVER_SILL.east * (1 - ((z - cottage.z) / OVER_SILL.along) ** 2));
    });
    this.#revealRoads(STRIPS.road, ({ x, z }) => x < riverX(z));
    this.reveal(CITY.x, CITY.z, STRIPS.city);
    for (let z = SHEET.north; z <= SHEET.south; z += SQUARE / 2) this.reveal(riverX(z), z, STRIPS.river);
    const landing = onCrossing(FERRY, FERRY.halfLength);
    this.reveal(landing.x, landing.z, 2 * STRIPS.river);
  }

  /** Marks places somebody told you about, and a patch of land around each. */
  learn(ids) {
    for (const place of ids.map(placeById)) {
      if (!place) continue;
      this.learned.add(place.id);
      this.reveal(place.x, place.z, STRIPS.told);
    }
    this.version++;
  }

  /** What a mapmaker's map shows: all land to just past the Mickle, and the main road from there. */
  study() {
    const [mickle] = LAND.rivers.list;
    const farthest = new Array(ROWS).fill(-Infinity);
    for (const { x, z } of mickle.points) {
      const row = Math.floor((z - SHEET.north) / SQUARE);
      if (row >= 0 && row < ROWS) farthest[row] = Math.max(farthest[row], x);
    }
    this.#revealWhere((x, z) => x < farthest[Math.floor((z - SHEET.north) / SQUARE)] + SURVEYED.past);
    this.#revealRoads(SURVEYED.road, () => true);
    this.learn(SURVEYED.places);
  }

  #revealRoads(radius, wanted) {
    for (const { points, size } of LAND.roads.list) {
      if (size !== 'big') continue;
      points.forEach((point, i) => {
        if (i % 6 === 0 && wanted(point)) this.reveal(point.x, point.z, radius);
      });
    }
  }

  /** Reveals every square whose middle fits. */
  #revealWhere(fits) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLUMNS; c++) {
        if (fits(SHEET.west + (c + 0.5) * SQUARE, SHEET.north + (r + 0.5) * SQUARE)) this.#see(c, r);
      }
    }
  }

  #see(column, row) {
    const at = row * COLUMNS + column;
    if (this.seen[at]) return;
    this.seen[at] = 1;
    this.version++;
  }

  reveal(x, z, radius = 190) {
    const reach = Math.ceil(radius / SQUARE);
    const column = Math.floor((x - SHEET.west) / SQUARE);
    const row = Math.floor((z - SHEET.north) / SQUARE);
    for (let r = Math.max(0, row - reach); r <= Math.min(ROWS - 1, row + reach); r++) {
      for (let c = Math.max(0, column - reach); c <= Math.min(COLUMNS - 1, column + reach); c++) {
        if (Math.hypot(c - column, r - row) * SQUARE <= radius) this.#see(c, r);
      }
    }
  }

  has(x, z) {
    return this.#square(Math.floor((x - SHEET.west) / SQUARE), Math.floor((z - SHEET.north) / SQUARE)) === 1;
  }

  /** True if this square or one beside it is known, so that something may show here. */
  isNear(x, z) {
    return [-SQUARE, 0, SQUARE].some((dz) => [-SQUARE, 0, SQUARE].some((dx) => this.has(x + dx, z + dz)));
  }

  #square(column, row) {
    return column >= 0 && row >= 0 && column < COLUMNS && row < ROWS ? this.seen[row * COLUMNS + column] : 0;
  }

  /** For saving: the squares as runs of equal values, and the places. */
  pack() {
    const runs = [];
    let value = 0;
    let length = 0;
    for (const square of this.seen) {
      if (square === value) length++;
      else {
        runs.push(length);
        value = square;
        length = 1;
      }
    }
    return { runs: [...runs, length], learned: [...this.learned] };
  }

  /** Adds what was saved to what everyone knows. Older journeys hold only the runs, maybe of another country. */
  unpack(saved) {
    const { runs, learned } = Array.isArray(saved) ? { runs: saved, learned: [] } : saved ?? { runs: [], learned: [] };
    this.startAtHome();
    learned.forEach((id) => this.learned.add(id));
    if (runs.reduce((sum, length) => sum + length, 0) !== this.seen.length) return;
    let at = 0;
    runs.forEach((length, i) => {
      if (i % 2) this.seen.fill(1, at, at + length);
      at += length;
    });
  }

  /**
   * A picture of the whole sheet that is solid where you know the land and fades out softly,
   * like a wet brush, where you don't.
   */
  soft() {
    if (this.picture?.version === this.version) return this.picture;
    const [width, height] = [(SHEET.east - SHEET.west) / SOFT_PIXEL, (SHEET.south - SHEET.north) / SOFT_PIXEL];
    this.picture ??= { canvas: new OffscreenCanvas(width, height), noise: brushNoise(width, height) };
    const near = new Float32Array((COLUMNS + 2) * (ROWS + 2));
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLUMNS; c++) {
        let sum = 0;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) sum += this.#square(c + dc, r + dr) * (2 - Math.abs(dr)) * (2 - Math.abs(dc));
        near[(r + 1) * (COLUMNS + 2) + c + 1] = sum / 16;
      }
    }
    const image = new ImageData(width, height);
    for (let row = 0; row < height; row++) {
      const down = (row + 0.5) * (SOFT_PIXEL / SQUARE) + 0.5;
      const r = Math.floor(down);
      for (let column = 0; column < width; column++) {
        const right = (column + 0.5) * (SOFT_PIXEL / SQUARE) + 0.5;
        const c = Math.floor(right);
        const i = r * (COLUMNS + 2) + c;
        const known = lerp(lerp(near[i], near[i + 1], right - c), lerp(near[i + COLUMNS + 2], near[i + COLUMNS + 3], right - c), down - r);
        const at = row * width + column;
        // The brush never ran quite to the edge of the world.
        const edge = Math.min(column, row, width - 1 - column, height - 1 - row) * SOFT_PIXEL;
        const paint = known * smoothstep(0, FRINGE, edge + this.picture.noise[at] * FRINGE);
        image.data[at * 4 + 3] = 255 * smoothstep(0.12, 0.72, paint + this.picture.noise[at] * clamp(paint * 4, 0, 1));
      }
    }
    this.picture.canvas.getContext('2d').putImageData(image, 0, 0);
    this.picture.version = this.version;
    return this.picture;
  }
}

function brushNoise(width, height) {
  const noise = new Float32Array(width * height);
  for (let i = 0; i < noise.length; i++) noise[i] = (fbm((i % width) / 6, Math.floor(i / width) / 6, 52, 2) - 0.5) * 0.5;
  return noise;
}
