/** You, your three friends and the ponies. */

import { clamp, damp, dampAngle, distance, smoothstep } from '../core/math.js';
import { creep, deepWater, ground, keepInside, onBridge } from '../world/land.js';
import { HOME } from '../world/places.js';
import { STRIDE, poseFigure, poseMount } from './figures.js';

const PACE = { sneak: 2.2, walk: 4.6, run: 7.6, trot: 8.5, gallop: 13.5 };
/** Seconds of running from fresh to worn out, and seconds to recover. */
const RUN_SECONDS = 120;
const RECOVER_SECONDS = 300;
/** Worn out, you walk until this much breath is back. */
const SECOND_WIND = 0.04;
const GRAVITY = 15;
const JUMP = 5.6;
const CRUMB = 0.25;
const RADIUS = 0.34;
const DOOR_HALF = 0.22;

export const FRIENDS = ['tansy', 'brindle', 'fig'];
/** Where each friend walks: metres back along your trail, and metres to the side. */
const FORMATION = [[1.1, -0.85], [1.6, 0.9], [2.5, -1.35]];
const PONY_SPREAD = 2;
const PONIES = ['ponyA', 'ponyB', 'ponyC', 'ponyD'];

export class Party {
  /** @param {(x:number, z:number) => Iterable<{x,z,solid}>} solidsNear */
  constructor(solidsNear) {
    this.solidsNear = solidsNear;
    this.hero = { x: 0, y: 0, z: 0, yaw: 0, vy: 0, stride: 0, swing: 0, grounded: true, breath: 1, winded: false, pace: 'still', speed: 0 };
    this.friends = FRIENDS.map((name) => ({ name, x: 0, y: 0, z: 0, yaw: 0, stride: 0, swing: 0, side: 0 }));
    this.trail = [];
    this.riding = false;
    this.push = { x: 0, z: 0 };
    this.stepped = 0;
  }

  moveTo(x, z, yaw = this.hero.yaw) {
    Object.assign(this.hero, { x, z, y: ground(x, z), yaw, vy: 0, grounded: true });
    this.trail = [];
    for (let i = 60; i >= 0; i--) {
      const back = { x: x - Math.sin(yaw + 0.5) * i * CRUMB * 0.6, z: z - Math.cos(yaw + 0.5) * i * CRUMB * 0.6 };
      this.trail.push({ ...back, up: 0 });
    }
    this.friends.forEach((friend, i) => {
      const { x: fx, z: fz } = this.#post(friend, i, 1);
      Object.assign(friend, { x: fx, z: fz, y: ground(fx, fz), yaw });
    });
  }

  /** @param {{x:number, y:number}} wish stick direction @param {number} cameraYaw */
  update(dt, wish, cameraYaw, { run, sneak, jump }) {
    const { hero } = this;
    const moving = Math.hypot(wish.x, wish.y) > 0.1;
    const running = run && moving && (this.riding || !hero.winded) && !sneak;
    hero.breath = clamp(hero.breath + (running && !this.riding ? -dt / RUN_SECONDS : dt / RECOVER_SECONDS), 0, 1);
    hero.winded = hero.breath <= 0 || (hero.winded && hero.breath < SECOND_WIND);
    hero.pace = !moving ? 'still' : this.riding ? (running ? 'gallop' : 'trot') : sneak ? 'sneak' : running ? 'run' : 'walk';
    const wading = hero.grounded && hero.y < -0.05 ? 0.55 : 1;
    hero.speed = damp(hero.speed, moving ? PACE[hero.pace] * wading : 0, 9, dt);

    const before = { x: hero.x, z: hero.z };
    if (moving) {
      const sin = Math.sin(cameraYaw);
      const cos = Math.cos(cameraYaw);
      const to = { x: -sin * wish.y + cos * wish.x, z: -cos * wish.y - sin * wish.x };
      hero.yaw = dampAngle(hero.yaw, Math.atan2(to.x, to.z), this.riding ? 5 : 11, dt);
    }
    this.#walk(Math.sin(hero.yaw) * hero.speed * dt + this.push.x * dt, Math.cos(hero.yaw) * hero.speed * dt + this.push.z * dt);
    this.push.x = damp(this.push.x, 0, 5, dt);
    this.push.z = damp(this.push.z, 0, 5, dt);

    this.#fall(dt, jump);
    const moved = distance(before, hero);
    this.#animate(hero, moved, dt);
    this.stepped += moved;
    this.#dropCrumbs();
    this.#follow(dt);
  }

  knock(fromX, fromZ, force) {
    const length = Math.hypot(this.hero.x - fromX, this.hero.z - fromZ) || 1;
    this.push = { x: ((this.hero.x - fromX) / length) * force, z: ((this.hero.z - fromZ) / length) * force };
    this.hero.vy = 3;
    this.hero.grounded = false;
  }

  draw(batches, { heroAlpha = 1, talkingTo = null, time = 0 }) {
    const riders = [{ name: 'pell', ...this.hero, alpha: heroAlpha }, ...this.friends];
    riders.forEach((rider, i) => {
      if (!this.riding) {
        poseFigure(batches, rider.name, { ...rider, wave: rider.name === talkingTo ? time : 0 });
        return;
      }
      poseMount(batches, PONIES[i], { ...rider, size: 0.95 });
      const bounce = Math.abs(Math.sin(rider.stride)) * 0.1 * rider.swing;
      poseFigure(batches, rider.name, { ...rider, y: rider.y + 0.72 + bounce, stride: 0, swing: 0, seated: true });
    });
  }

  #walk(dx, dz) {
    const { hero } = this;
    for (const [mx, mz] of [[dx, dz], [dx, 0], [0, dz]]) {
      const next = { x: hero.x + mx, z: hero.z + mz };
      if (!this.#canStand(next, Math.hypot(mx, mz))) continue;
      this.#pushOut(next);
      if (!this.#canStand(next, 0)) continue;
      hero.x = next.x;
      hero.z = next.z;
      return;
    }
  }

  #canStand(next, step) {
    if (deepWater(next.x, next.z)) return false;
    if (step < 0.0001) return true;
    const ahead = 0.6 / step;
    const [x, z] = [this.hero.x + (next.x - this.hero.x) * ahead, this.hero.z + (next.z - this.hero.z) * ahead];
    return ground(x, z) - ground(this.hero.x, this.hero.z) < 1.05;
  }

  #pushOut(next) {
    keepInside(next);
    const radius = this.riding ? 0.55 : RADIUS;
    for (const { x, z, solid } of this.solidsNear(next.x, next.z)) {
      if (!solid) continue;
      const gap = Math.hypot(next.x - x, next.z - z);
      if (gap >= solid + radius || gap < 0.001) continue;
      next.x = x + ((next.x - x) / gap) * (solid + radius);
      next.z = z + ((next.z - z) / gap) * (solid + radius);
    }
    const [hx, hz] = [next.x - HOME.x, next.z - HOME.z];
    const fromHome = Math.hypot(hx, hz);
    const offDoor = Math.atan2(Math.sin(Math.atan2(hx, hz) - HOME.door), Math.cos(Math.atan2(hx, hz) - HOME.door));
    if (Math.abs(fromHome - HOME.radius) < 0.46 && Math.abs(offDoor) > DOOR_HALF) {
      const wasInside = distance(this.hero, HOME) < HOME.radius;
      const to = HOME.radius + (wasInside ? -0.46 : 0.46);
      next.x = HOME.x + (hx / fromHome) * to;
      next.z = HOME.z + (hz / fromHome) * to;
    }
  }

  #fall(dt, jump) {
    const { hero } = this;
    const floor = ground(hero.x, hero.z);
    if (hero.grounded && jump) {
      hero.vy = JUMP;
      hero.grounded = false;
    }
    if (hero.grounded) {
      hero.y = floor;
      return;
    }
    hero.vy -= GRAVITY * dt;
    hero.y += hero.vy * dt;
    if (hero.y <= floor && hero.vy <= 0) Object.assign(hero, { y: floor, vy: 0, grounded: true });
  }

  #animate(walker, moved, dt) {
    const speed = moved / Math.max(dt, 0.001);
    walker.stride += moved / (this.riding ? STRIDE.pony : STRIDE.folk);
    walker.swing = damp(walker.swing, clamp(speed / 5, 0, 1.1), 12, dt);
  }

  #dropCrumbs() {
    const { hero, trail } = this;
    const last = trail[trail.length - 1];
    if (last && distance(last, hero) < CRUMB) return;
    trail.push({ x: hero.x, z: hero.z, up: Math.max(0, hero.y - ground(hero.x, hero.z)) });
    if (trail.length > 90) trail.shift();
  }

  /** The spot where friend `i` should be: beside the trail, or on it where that is blocked. */
  #post(friend, i, dt) {
    const spread = this.riding ? PONY_SPREAD : 1;
    const [back, side] = FORMATION[i];
    const at = Math.max(1, this.trail.length - 1 - Math.round((back * spread) / CRUMB));
    const [crumb, older] = [this.trail[at], this.trail[at - 1]];
    const length = distance(crumb, older) || 1;
    const aside = (by) => ({
      x: crumb.x - ((crumb.z - older.z) / length) * by, z: crumb.z + ((crumb.x - older.x) / length) * by, up: crumb.up,
    });
    const room = smoothstep(HOME.radius + 1, HOME.radius + 4, distance(crumb, HOME));
    const wanted = this.#isFree(aside(side * spread)) ? side * spread * room : 0;
    friend.side = damp(friend.side, wanted, 3, dt);
    return aside(friend.side);
  }

  #isFree({ x, z }) {
    if (deepWater(x, z) || onBridge(x, z)) return false;
    for (const thing of this.solidsNear(x, z)) {
      if (thing.solid && Math.hypot(x - thing.x, z - thing.z) < thing.solid + RADIUS) return false;
    }
    return true;
  }

  #follow(dt) {
    this.friends.forEach((friend, i) => {
      const to = this.#post(friend, i, dt);
      const before = { x: friend.x, z: friend.z };
      friend.x = damp(friend.x, to.x, 9, dt);
      friend.z = damp(friend.z, to.z, 9, dt);
      friend.y = damp(friend.y, ground(friend.x, friend.z) + to.up, 18, dt);
      const moved = distance(before, friend);
      if (moved > 0.4 * dt) friend.yaw = dampAngle(friend.yaw, Math.atan2(friend.x - before.x, friend.z - before.z), 9, dt);
      this.#animate(friend, moved, dt);
    });
  }

  /** True where the ponies refuse to go. */
  poniesRefuse() {
    return creep(this.hero.x, this.hero.z) > 0.2 || distance(this.hero, HOME) < HOME.radius + 1;
  }
}
