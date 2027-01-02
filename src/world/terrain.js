/**
 * The land as a tree of square tiles. Near tiles are small and detailed, far ones
 * are huge and coarse, so mountains 5 km away cost almost nothing to draw.
 */

import { bog, creep, height, wilds, woodland } from './land.js';
import { underground } from './caves.js';

const CELLS = 32;
const ROOT_LEVEL = 6;
const SMALLEST = 64;
const SPLIT = 1.15;
const KEEP_TILES = 460;
const ROOTS = [-1, 0, 1].flatMap((x) => [-2, -1, 0, 1].map((z) => [x, z]));

const sizeOf = (level) => SMALLEST * 2 ** level;

function tileIndices() {
  const row = CELLS + 1;
  const out = [];
  for (let z = 0; z < CELLS; z++) {
    for (let x = 0; x < CELLS; x++) {
      const i = z * row + x;
      out.push(i, i + row, i + 1, i + 1, i + row, i + row + 1);
    }
  }
  // A skirt hangs from each edge and hides gaps between tiles of different sizes.
  const edges = [(i) => i, (i) => CELLS * row + i, (i) => i * row, (i) => i * row + CELLS];
  edges.forEach((top, side) => {
    const low = row * row + side * row;
    for (let i = 0; i < CELLS; i++) {
      const quad = [top(i), top(i + 1), low + i, low + i, top(i + 1), low + i + 1];
      out.push(...quad, ...[...quad].reverse());
    }
  });
  return new Uint16Array(out);
}

export class Terrain {
  constructor(gl) {
    this.gl = gl;
    this.tiles = new Map();
    this.frame = 0;
    this.indices = gl.createBuffer();
    const indices = tileIndices();
    this.indexCount = indices.length;
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    this.visible = [];
  }

  /** Drops every tile, for when the land itself changes. */
  clear() {
    for (const tile of this.tiles.values()) this.#free(tile);
    this.tiles.clear();
    this.visible.length = 0;
  }

  /**
   * Chooses the tiles to draw and builds up to `budget` missing ones.
   * @returns {boolean} true once nothing is missing
   */
  update(eye, budget) {
    this.frame++;
    this.visible.length = 0;
    this.budget = budget;
    this.complete = true;
    for (const [x, z] of ROOTS) this.#visit(ROOT_LEVEL, x, z, eye);
    if (this.tiles.size > KEEP_TILES) this.#forget();
    return this.complete;
  }

  draw(program, eye, planes) {
    const { gl } = this;
    for (const tile of this.visible) {
      if (!isInView(tile, eye, planes)) continue;
      program.use({ uOrigin: [tile.x, 0, tile.z] });
      gl.bindVertexArray(tile.vao);
      gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
    }
  }

  #visit(level, ix, iz, eye) {
    const tile = this.#tile(level, ix, iz);
    if (!tile) return false;
    const gap = Math.hypot(
      Math.max(tile.x - eye[0], eye[0] - tile.x - tile.size, 0),
      Math.max(tile.z - eye[2], eye[2] - tile.z - tile.size, 0),
    );
    if (level > 0 && gap < tile.size * SPLIT) {
      const children = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, z]) => [ix * 2 + x, iz * 2 + z]);
      const ready = children.map(([x, z]) => this.#tile(level - 1, x, z)).every(Boolean);
      if (ready) {
        for (const [x, z] of children) this.#visit(level - 1, x, z, eye);
        return true;
      }
    }
    this.visible.push(tile);
    return true;
  }

  #tile(level, ix, iz) {
    const key = `${level},${ix},${iz}`;
    let tile = this.tiles.get(key);
    if (!tile) {
      this.complete = false;
      if (this.budget <= 0) return null;
      this.budget--;
      tile = this.#build(level, ix, iz);
      this.tiles.set(key, tile);
    }
    tile.used = this.frame;
    return tile;
  }

  #build(level, ix, iz) {
    const { gl } = this;
    const size = sizeOf(level);
    const [x0, z0] = [ix * size, iz * size];
    const row = CELLS + 1;
    const step = size / CELLS;
    const buffer = new ArrayBuffer((row * row + row * 4) * 16);
    const floats = new Float32Array(buffer);
    const bytes = new Uint8Array(buffer);
    let low = Infinity;
    let high = -Infinity;
    for (let z = 0; z < row; z++) {
      for (let x = 0; x < row; x++) {
        const at = z * row + x;
        const [wx, wz] = [x0 + x * step, z0 + z * step];
        const y = height(wx, wz);
        low = Math.min(low, y);
        high = Math.max(high, y);
        floats.set([x * step, y, z * step], at * 4);
        bytes.set(underground(wx) ? [0, 255, 255, 0] : [woodland(wx, wz) * 255, wilds(wx, wz) * 255, creep(wx, wz) * 255, bog(wx, wz) * 255], at * 16 + 12);
      }
    }
    const drop = size * 0.05;
    [(i) => i, (i) => CELLS * row + i, (i) => i * row, (i) => i * row + CELLS].forEach((top, side) => {
      for (let i = 0; i < row; i++) {
        const from = top(i) * 16;
        const to = (row * row + side * row + i) * 16;
        bytes.copyWithin(to, from, from + 16);
        floats[to / 4 + 1] -= drop;
      }
    });
    const vao = gl.createVertexArray();
    const vertices = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.bufferData(gl.ARRAY_BUFFER, buffer, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 16, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
    gl.bindVertexArray(null);
    return { x: x0, z: z0, size, low: low - drop, high, vao, vertices, level, used: this.frame };
  }

  #forget() {
    for (const [key, tile] of this.tiles) {
      if (tile.level === ROOT_LEVEL || this.frame - tile.used < 300) continue;
      this.#free(tile);
      this.tiles.delete(key);
    }
  }

  #free(tile) {
    this.gl.deleteVertexArray(tile.vao);
    this.gl.deleteBuffer(tile.vertices);
  }
}

function isInView(tile, eye, planes) {
  const half = tile.size / 2;
  const middle = [tile.x + half - eye[0], (tile.low + tile.high) / 2 - eye[1], tile.z + half - eye[2]];
  const reach = [half, (tile.high - tile.low) / 2, half];
  return planes.every((p) => {
    const center = p[0] * middle[0] + p[1] * middle[1] + p[2] * middle[2] + p[3];
    return center + Math.abs(p[0]) * reach[0] + Math.abs(p[1]) * reach[1] + Math.abs(p[2]) * reach[2] > 0;
  });
}
