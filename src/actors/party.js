/** You, the friends who are with you, and riding. */

import { clamp, damp, dampAngle, distance, smoothstep } from '../core/math.js';
import { creep, deepWater, ground, keepInside, onBridge, tooSteep } from '../world/land.js';
import { underground } from '../world/caves.js';
import { going } from '../world/going.js';
import { inWall, offWalls, roomGap } from '../world/walls.js';
import { STRIDE, poseFigure, poseMount } from './figures.js';
import { Herd } from './ponies.js';
import { flatness, getUp, topple } from './tumble.js';

const PACE = { sneak: 2.2, walk: 4.6, run: 7.6, trot: 8.5, gallop: 13.5 };
/** Seconds of running from fresh to worn out, and seconds to recover. */
const RUN_SECONDS = 120;
const RECOVER_SECONDS = 300;
/** Worn out, you walk until this much breath is back. */
const SECOND_WIND = 0.04;
/** The steepest rock you can climb, in metres up per metre along, on foot and on a pony. */
const CLIMBS = { foot: 1.35, pony: 0.75 };
const GRAVITY = 15;
const JUMP = 5.6;
const CRUMB = 0.25;
const RADIUS = 0.34;
/** How much of each step a bush turns aside, and how much it takes away, on foot and on a pony. */
const BRUSH = { foot: { aside: 0.85, drag: 0.3 }, pony: { aside: 0.4, drag: 0.12 } };

export const FRIENDS = ['tansy', 'brindle', 'fig'];
/** Where each friend walks: metres back along your trail, and metres to the side. */
const FORMATION = [[1.1, -0.85], [1.6, 0.9], [2.5, -1.35]];
const PONY_SPREAD = 2;
/** Ponies that haven't come by then are stuck behind something. */
const CALL_SECONDS = 16;
/** Friends catch up at this pace when you are far ahead. */
const CATCH_UP = 8.5;

export class Party {
  /** @param {(x:number, z:number) => Iterable<{x,z,solid,soft}>} solidsNear `soft` things only turn you aside */
  constructor(solidsNear) {
    this.solidsNear = solidsNear;
    /** Who you are. Only somebody who joins a friend's journey isn't Pell. */
    this.self = 'pell';
    /** Companions whom other players have taken over, and would give back. */
    this.lent = [];
    this.hero = { x: 0, y: 0, z: 0, yaw: 0, vy: 0, stride: 0, swing: 0, grounded: true, breath: 1, winded: false, pace: 'still', speed: 0, sunk: 0 };
    this.everyone = FRIENDS.map((name) => ({ name, x: 0, y: 0, z: 0, yaw: 0, stride: 0, swing: 0, side: 0 }));
    /** The friends who walk with you. */
    this.friends = [];
    /** Places to stand instead of following, one for each friend. */
    this.stations = null;
    this.herd = new Herd(solidsNear);
    this.calling = 0;
    this.trail = [];
    this.riding = false;
    this.push = { x: 0, z: 0 };
    this.stepped = 0;
  }

  /** You and your friends, by name. */
  get members() {
    return [this.self, ...this.friends.map((friend) => friend.name)];
  }

  /** From now on exactly these friends walk with you. */
  setOut(names) {
    this.friends = this.everyone.filter((friend) => names.includes(friend.name));
  }

  /** A friend joins you from where they stand. */
  join(name, { x, z, yaw }) {
    const friend = this.everyone.find((one) => one.name === name);
    Object.assign(friend, { x, z, y: ground(x, z), yaw });
    this.friends.push(friend);
  }

  /** Another player is now this friend. */
  lend(name) {
    if (!this.friends.some((one) => one.name === name)) return;
    this.friends = this.friends.filter((one) => one.name !== name);
    this.lent.push(name);
  }

  /** The player has left, and the friend walks with you again. */
  takeBack(name) {
    if (!this.lent.includes(name)) return;
    this.lent = this.lent.filter((one) => one !== name);
    this.join(name, { x: this.hero.x, z: this.hero.z, yaw: this.hero.yaw });
  }

  /** Calls the ponies of everyone here. You mount when they have come. Returns those out of earshot. */
  call() {
    const missing = this.herd.tooFar(this.members, this.hero);
    if (!missing.length) this.calling = CALL_SECONDS;
    return missing;
  }

  /** Everyone gets down. Each pony stays where it stands. */
  dismount() {
    this.calling = 0;
    if (!this.riding) return;
    this.riding = false;
    for (const rider of [{ name: this.self, ...this.hero }, ...this.friends]) this.herd.put(rider.name, rider);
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
  update(dt, wish, cameraYaw, { run, sneak, jump, vigour = 1, recovery = 1 }) {
    const { hero } = this;
    for (const one of [hero, ...this.friends]) getUp(one, dt);
    if (hero.down) {
      wish = { x: 0, y: 0 };
      jump = false;
    }
    const moving = Math.hypot(wish.x, wish.y) > 0.1;
    const running = run && moving && (this.riding || !hero.winded) && !sneak;
    hero.breath = clamp(hero.breath + (running && !this.riding ? -dt / RUN_SECONDS : (dt * recovery) / RECOVER_SECONDS), 0, 1);
    hero.winded = hero.breath <= 0 || (hero.winded && hero.breath < SECOND_WIND);
    hero.pace = !moving ? 'still' : this.riding ? (running ? 'gallop' : 'trot') : sneak ? 'sneak' : running ? 'run' : 'walk';
    const wading = hero.grounded && hero.y < -0.05 ? 0.55 : 1;
    hero.speed = damp(hero.speed, moving ? PACE[hero.pace] * Math.min(wading, going(hero.x, hero.z, this.riding ? 'pony' : 'foot')) * (this.riding ? Math.sqrt(vigour) : vigour) : 0, 9, dt);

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
    this.#ponies(dt);
  }

  #ponies(dt) {
    if (this.riding) {
      for (const rider of [{ name: this.self, ...this.hero }, ...this.friends]) this.herd.put(rider.name, rider);
    }
    const called = this.calling > 0;
    this.calling = Math.max(0, this.calling - dt);
    const ready = this.herd.update(dt, called ? { owners: this.members, to: this.hero } : null);
    if (!ready || !this.hero.grounded) return;
    this.calling = 0;
    this.riding = true;
  }

  /** @param {number} [hop] how fast you go up, and you land on your back. Without it you keep your feet. */
  knock(fromX, fromZ, force, hop = 3) {
    const length = Math.hypot(this.hero.x - fromX, this.hero.z - fromZ) || 1;
    this.push = { x: ((this.hero.x - fromX) / length) * force, z: ((this.hero.z - fromZ) / length) * force };
    if (!hop) return;
    topple(this.hero);
    this.hero.vy = hop;
    this.hero.grounded = false;
  }

  /**
   * You and the friends you lead, the way they look now.
   * @param {{armed:boolean, drawn:boolean, pose:object, facing:number|null, fighters:object[]|null}} arms who has a sword
   *   out, how you hold yours, which way you turn in a fight, and how it goes for your friends
   */
  figures(arms) {
    return [this.hero, ...this.friends].map((one, i) => {
      const fighter = arms.fighters?.find(({ body }) => body === one);
      const beaten = Boolean(fighter) && fighter.health <= 0;
      return {
        name: i ? one.name : this.self, x: one.x, y: one.y - (one.sunk ?? 0), z: one.z, yaw: i || this.riding ? one.yaw : arms.facing ?? one.yaw,
        stride: one.stride, swing: one.swing, riding: this.riding, armed: arms.armed, fallen: beaten && !this.riding ? 1 : flatness(one),
        drawn: !beaten && (Boolean(fighter) || (i === 0 && arms.drawn)), ...(i ? fighter?.pose : arms.pose),
      };
    });
  }

  /** @param {object[]} figures from `figures`, and those that other players move @param {string|null} talkingTo who waves */
  draw(batches, figures, talkingTo, time) {
    this.herd.draw(batches, this.hero, figures.filter((one) => one.riding).map((one) => one.name));
    for (const figure of figures) {
      const { name, riding, armed, y, stride, swing } = figure;
      const weapon = armed ? 'sword' : null;
      if (!riding) {
        poseFigure(batches, name, { ...figure, weapon, wave: name === talkingTo ? time : 0 });
        continue;
      }
      poseMount(batches, this.herd.of(name).look, { ...figure, size: 0.95 });
      const bounce = Math.abs(Math.sin(stride)) * 0.1 * swing;
      poseFigure(batches, name, { ...figure, y: y + 0.72 + bounce, stride: 0, swing: 0, seated: true, weapon, drawn: false, blow: 0, guard: 0, fallen: 0 });
    }
  }

  #walk(dx, dz) {
    const { hero } = this;
    [dx, dz] = this.#pushAside(dx, dz);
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

  /**
   * Bushes turn a step a little to the side, more so toward their middle, so that you slide
   * round them. They never stop you, and never move you while you stand still.
   */
  #pushAside(dx, dz) {
    const step = Math.hypot(dx, dz);
    if (step < 0.0001) return [dx, dz];
    const { hero } = this;
    const { aside, drag } = BRUSH[this.riding ? 'pony' : 'foot'];
    const [fx, fz] = [dx / step, dz / step];
    let [across, held] = [0, 0];
    for (const { x, z, soft } of this.solidsNear(hero.x, hero.z)) {
      if (!soft) continue;
      const [ox, oz] = [hero.x - x, hero.z - z];
      const ahead = -(ox * fx + oz * fz);
      const deep = (1 - Math.hypot(ox, oz) / (soft + RADIUS)) * smoothstep(-soft, 0, ahead);
      if (deep <= 0) continue;
      // You leave on the side you are on already. Straight at the middle, the bush decides.
      const offset = ox * fz - oz * fx;
      const side = Math.abs(offset) > 0.02 ? Math.sign(offset) : Math.sin(x * 7 + z * 3) < 0 ? -1 : 1;
      across += side * smoothstep(0, 0.75, deep);
      held = Math.max(held, smoothstep(0, 1, deep));
    }
    if (!held) return [dx, dz];
    const turn = clamp(across, -1, 1) * aside;
    const forth = (1 - held * drag) * step;
    const to = [fx * forth + fz * turn * step, fz * forth - fx * turn * step];
    // Not into deep water, and not up a cliff
    return this.#canStand({ x: hero.x + to[0], z: hero.z + to[1] }, Math.hypot(...to)) ? to : [dx, dz];
  }

  #canStand(next, step) {
    if (deepWater(next.x, next.z)) return false;
    if (step < 0.0001) return true;
    const ahead = 0.6 / step;
    const [x, z] = [this.hero.x + (next.x - this.hero.x) * ahead, this.hero.z + (next.z - this.hero.z) * ahead];
    const rise = ground(x, z) - ground(this.hero.x, this.hero.z);
    return rise < 1.05 && (rise <= 0.01 || !tooSteep(next.x, next.z, CLIMBS[this.riding ? 'pony' : 'foot']));
  }

  #pushOut(next) {
    keepInside(next);
    const radius = this.riding ? 0.55 : RADIUS;
    for (const { x, z, solid, low } of this.solidsNear(next.x, next.z)) {
      // You can jump over a fence.
      if (!solid || (low && !this.hero.grounded)) continue;
      const gap = Math.hypot(next.x - x, next.z - z);
      if (gap >= solid + radius || gap < 0.001) continue;
      next.x = x + ((next.x - x) / gap) * (solid + radius);
      next.z = z + ((next.z - z) / gap) * (solid + radius);
    }
    offWalls(next, this.hero, radius);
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
    const room = smoothstep(1, 4, roomGap(crumb));
    const wanted = this.#isFree(aside(side * spread)) ? side * spread * room : 0;
    friend.side = damp(friend.side, wanted, 3, dt);
    const spot = aside(friend.side);
    return deepWater(spot.x, spot.z) ? aside(0) : spot;
  }

  #isFree({ x, z }) {
    if (deepWater(x, z) || onBridge(x, z) || inWall(x, z, RADIUS)) return false;
    for (const thing of this.solidsNear(x, z)) {
      if (thing.solid && Math.hypot(x - thing.x, z - thing.z) < thing.solid + RADIUS) return false;
    }
    return true;
  }

  #follow(dt) {
    this.friends.forEach((friend, i) => {
      if (friend.down) return;
      const post = this.#post(friend, i, dt);
      const to = this.stations?.[i] ?? post;
      const before = { x: friend.x, z: friend.z };
      // Close by they glide into place. From further off they walk or hurry.
      const gap = distance(friend, to);
      const pace = this.stations ? to.pace ?? PACE.walk * 0.6 : Math.max(CATCH_UP, this.hero.speed * 1.5);
      const share = Math.min(1 - Math.exp(-9 * dt), gap ? (pace * dt) / gap : 1);
      friend.x += (to.x - friend.x) * share;
      friend.z += (to.z - friend.z) * share;
      friend.y = damp(friend.y, ground(friend.x, friend.z) + (to.up ?? 0), 18, dt);
      const moved = distance(before, friend);
      if (moved > 0.4 * dt) friend.yaw = dampAngle(friend.yaw, Math.atan2(friend.x - before.x, friend.z - before.z), 9, dt);
      else if (this.stations) friend.yaw = dampAngle(friend.yaw, to.yaw, 4, dt);
      this.#animate(friend, moved, dt);
    });
  }

  /** True where the ponies refuse to go. */
  poniesRefuse() {
    return creep(this.hero.x, this.hero.z) > 0.2 || roomGap(this.hero) < 1 || underground(this.hero.x);
  }
}
