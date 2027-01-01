/**
 * The Creepwood. Once you are deep inside, a ring of trees closes in. They only move
 * while you look away, until they run out of patience. Then Marrable cuts you free.
 */

import { TAU, clamp, damp, distance, placed, smoothstep } from '../core/math.js';
import { creep, ground } from '../world/land.js';
import { poseFigure } from '../actors/figures.js';

const TREES = 24;
const START_RING = 22;
const LOST = 34;
const SECONDS = 48;

export class Creepwood {
  /** quiet, closing, caught, freed */
  mood = 'quiet';
  dread = 0;
  trees = [];
  inside = 0;
  timer = 0;
  marrable = null;

  /**
   * @param {number[]} look direction the camera faces
   * @returns {null|'closing'|'caught'|'rescued'} what just began
   */
  update(dt, hero, look, freed) {
    const depth = creep(hero.x, hero.z);
    this.gloom = smoothstep(0.1, 0.8, depth) * (freed ? 0.5 : 1);
    if (this.marrable && distance(hero, this.marrable) > 70) this.marrable = null;
    let news = null;

    if (this.mood === 'quiet') {
      this.inside = depth > 0.5 && !freed ? this.inside + dt : 0;
      this.dread = damp(this.dread, 0, 0.8, dt);
      if (this.inside > 5) {
        this.#surround(hero);
        news = 'closing';
      }
    } else if (this.mood === 'closing') {
      this.timer += dt;
      this.dread = clamp(this.timer / SECONDS, 0, 1);
      this.#closeIn(dt, hero, look);
      const near = this.trees.filter((tree) => distance(tree, hero) < 4.4).length;
      if (depth < 0.15) this.#calm();
      else if (near >= 13 || this.timer > SECONDS + 14) {
        this.mood = 'caught';
        this.timer = 0;
        news = 'caught';
      }
    } else if (this.mood === 'caught') {
      this.timer += dt;
      this.dread = 1;
      if (this.timer > 3.2) {
        this.mood = 'freed';
        this.timer = 0;
        const a = Math.random() * TAU;
        this.marrable = { x: hero.x + Math.sin(a) * 2.6, z: hero.z + Math.cos(a) * 2.6, yaw: a + Math.PI };
        news = 'rescued';
      }
    } else if (this.mood === 'freed') {
      this.timer += dt;
      this.dread = damp(this.dread, 0, 1.5, dt);
      for (const tree of this.trees) {
        const gap = distance(tree, hero) || 1;
        const shove = Math.max(0, 15 - gap) * dt * 1.6;
        tree.x += ((tree.x - hero.x) / gap) * shove;
        tree.z += ((tree.z - hero.z) / gap) * shove;
        tree.size = damp(tree.size, 0.7, 0.8, dt);
      }
      if (this.timer > 9 && (this.trees.length === 0 || distance(this.trees[0], hero) > 50)) this.#calm();
    }
    return news;
  }

  get solids() {
    return this.trees.map(({ x, z, size }) => ({ x, z, solid: 0.5 * size }));
  }

  draw(batches, time, lights) {
    for (const { x, z, yaw, size } of this.trees) {
      const shiver = Math.sin(time * 9 + x) * 0.03 * this.dread;
      batches.stalker.add(placed(x, ground(x, z) - 0.1, z, yaw + shiver, size, size * (1 + shiver)));
    }
    if (this.marrable) {
      const { x, z, yaw } = this.marrable;
      const y = ground(x, z);
      poseFigure(batches, 'marrable', { x, y, z, yaw, stride: time * 1.2, swing: 0.12 });
      lights.push({ x, y: y + 1.2, z, reach: 11, color: [1.8, 1.2, 0.5] });
    }
  }

  #surround(hero) {
    this.mood = 'closing';
    this.timer = 0;
    this.trees = Array.from({ length: TREES }, (_, i) => {
      const a = ((i + Math.random() * 0.6) / TREES) * TAU;
      const far = START_RING + Math.random() * 7;
      const [x, z] = [hero.x + Math.sin(a) * far, hero.z + Math.cos(a) * far];
      return { x, z, yaw: a + Math.PI, size: 0.9 + Math.random() * 0.5, stop: 2.6 + (i % 3) * 0.9 };
    });
  }

  #closeIn(dt, hero, look) {
    const flat = Math.hypot(look[0], look[2]) || 1;
    const bold = smoothstep(0.55, 1, this.dread);
    for (const tree of this.trees) {
      const gap = distance(tree, hero);
      if (gap < tree.stop) continue;
      const seen = ((tree.x - hero.x) * look[0] + (tree.z - hero.z) * look[2]) / (gap * flat) > 0.55;
      if (gap > LOST && !seen) {
        // You walked away from this one, so it turns up again just out of sight.
        const a = Math.atan2(-look[0], -look[2]) + (Math.random() - 0.5) * 3.6;
        Object.assign(tree, { x: hero.x + Math.sin(a) * START_RING, z: hero.z + Math.cos(a) * START_RING });
        continue;
      }
      const speed = seen ? bold * 0.9 : 0.6 + this.dread * 1.9;
      tree.x += ((hero.x - tree.x) / gap) * speed * dt;
      tree.z += ((hero.z - tree.z) / gap) * speed * dt;
    }
  }

  #calm() {
    this.mood = 'quiet';
    this.trees = [];
    this.inside = 0;
  }
}
