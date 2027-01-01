/**
 * Threshers: scarecrows on straw horses. They hunt by sight and follow moths. Water
 * ruins straw, so they never cross the river, and they keep away from Puddlewick.
 */

import { TAU, clamp, damp, dampAngle, distance } from '../core/math.js';
import { STRIDE, poseMount } from '../actors/figures.js';
import { TOWN, creep, ground, onBridge, riverBank, riverDistance, woodland } from '../world/land.js';

const RIDE_SPEED = { roam: 3.4, seek: 7.2, chase: 9, balk: 0 };
const TOWN_PEACE = 150;
const REACH = 2;

const passable = (x, z) =>
  ground(x, z) > 0.7 && ground(x, z) < 330 && !onBridge(x, z) && riverDistance(x, z) > 18
  && Math.hypot(x - TOWN.x, z - TOWN.z) > TOWN_PEACE && creep(x, z) < 0.15;

export class Threshers {
  riders = [];
  rest = 30;

  /**
   * @param {{x,z}} hero
   * @param {{night:boolean, hidden:boolean, beckons:boolean, betrays:boolean, pace:string, safe:boolean}} sense
   * @returns {{hit:object|null, sighted:boolean, chasing:boolean, balked:boolean}}
   */
  update(dt, hero, sense) {
    this.#spawn(dt, hero, sense);
    const news = { hit: null, sighted: false, chasing: false, balked: false };
    for (const rider of this.riders) {
      const gap = distance(rider, hero);
      this.#decide(rider, hero, sense, gap, dt);
      this.#ride(rider, hero, dt);
      if (gap < 70 && !sense.hidden) news.sighted = true;
      if (rider.mood === 'chase') news.chasing = true;
      if (rider.mood === 'balk' && gap < 60) news.balked = true;
      rider.wait = Math.max(0, rider.wait - dt);
      if (rider.mood === 'chase' && gap < REACH && !rider.wait && Math.abs(hero.y - rider.y) < 2.5) {
        rider.wait = 2.6;
        news.hit = rider;
      }
    }
    this.riders = this.riders.filter((rider) => distance(rider, hero) < 430);
    return news;
  }

  /** Closest rider, for sound and music. */
  nearest(hero) {
    return Math.min(Infinity, ...this.riders.map((rider) => distance(rider, hero)));
  }

  scatter() {
    this.riders = [];
    this.rest = 25;
  }

  draw(batches, lights) {
    for (const rider of this.riders) {
      poseMount(batches, 'thresher', rider);
      lights.push({ x: rider.x, y: rider.y + 2.9, z: rider.z, reach: 8, color: [1.3, 0.5, 0.15] });
    }
  }

  #spawn(dt, hero, sense) {
    const abroad = Math.hypot(hero.x - TOWN.x, hero.z - TOWN.z) > TOWN_PEACE + 60 && !sense.safe;
    const wanted = abroad ? (sense.night ? 3 : 1) + (sense.beckons ? 1 : 0) : 0;
    this.rest -= dt;
    if (this.riders.length >= wanted || this.rest > 0) return;
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * TAU;
      const far = 170 + Math.random() * 90;
      const [x, z] = [hero.x + Math.sin(a) * far, hero.z + Math.cos(a) * far];
      if (!passable(x, z) || riverBank(x, z) !== riverBank(hero.x, hero.z)) continue;
      this.riders.push({ x, z, y: ground(x, z), yaw: a + Math.PI, stride: 0, swing: 0, speed: 0, mood: 'roam', goal: null, wait: 0, lost: 0, stuck: 0 });
      this.rest = sense.night ? 14 : 45;
      return;
    }
    this.rest = 4;
  }

  #decide(rider, hero, sense, gap, dt) {
    const exposure = { still: 0.7, sneak: 0.5, walk: 1, run: 1.2, trot: 1.3, gallop: 1.5 }[sense.pace];
    const sight = (sense.night ? 46 : 62) * exposure * (1 - 0.45 * woodland(hero.x, hero.z));
    const sees = (!sense.hidden && gap < sight) || (sense.betrays && gap < 60);
    if (sees && !sense.safe) {
      rider.mood = 'chase';
      rider.lost = 0;
      rider.goal = { x: hero.x, z: hero.z };
    } else if (rider.mood === 'chase' || rider.mood === 'balk') {
      rider.lost += dt;
      if (rider.lost > 2.2) rider.mood = 'seek';
    } else if (sense.beckons && gap < 600) {
      rider.mood = 'seek';
      rider.goal = { x: hero.x, z: hero.z };
    }
    if (rider.mood === 'roam' && !rider.goal) {
      const a = Math.random() * TAU;
      const near = Math.random() < 0.6 ? 70 : 190;
      rider.goal = { x: hero.x + Math.sin(a) * near, z: hero.z + Math.cos(a) * near };
    }
    if (rider.goal && rider.mood !== 'chase' && distance(rider, rider.goal) < 5) {
      rider.goal = null;
      rider.mood = 'roam';
    }
  }

  #ride(rider, hero, dt) {
    const goal = rider.goal ?? rider;
    const want = Math.atan2(goal.x - rider.x, goal.z - rider.z);
    const top = RIDE_SPEED[rider.mood === 'balk' ? 'chase' : rider.mood];
    rider.yaw = dampAngle(rider.yaw, want, rider.mood === 'chase' ? 3.2 : 1.8, dt);
    rider.speed = damp(rider.speed, top, 1.6, dt);
    const before = { x: rider.x, z: rider.z };
    const step = rider.speed * dt;
    let moved = false;
    for (const turn of [0, 0.5, -0.5, 1, -1]) {
      const [x, z] = [rider.x + Math.sin(rider.yaw + turn) * step, rider.z + Math.cos(rider.yaw + turn) * step];
      if (!passable(x, z)) continue;
      Object.assign(rider, { x, z });
      moved = true;
      break;
    }
    if (!moved) {
      rider.speed = 0;
      rider.stuck += dt;
      if (rider.mood === 'chase') rider.mood = 'balk';
      else if (rider.stuck > 1.5) Object.assign(rider, { goal: null, mood: 'roam', stuck: 0 });
      rider.yaw = dampAngle(rider.yaw, Math.atan2(hero.x - rider.x, hero.z - rider.z), 4, dt);
    }
    const travelled = distance(before, rider);
    rider.y = damp(rider.y, ground(rider.x, rider.z), 12, dt);
    rider.stride += travelled / STRIDE.thresher + (rider.mood === 'balk' ? dt * 5 : 0);
    rider.swing = damp(rider.swing, rider.mood === 'balk' ? 0.35 : clamp(travelled / Math.max(dt, 0.001) / 8, 0, 1), 8, dt);
  }
}
