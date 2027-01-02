/** Small trouble: the Ha'penny bandits by the road, and grubkins after dark. */

import { TAU, damp, dampAngle, distance } from '../core/math.js';
import { STRIDE, poseFigure } from '../actors/figures.js';
import { TOWN, creep, deepWater, ground } from '../world/land.js';
import { placeById } from '../world/places.js';
import { Skirmish } from './skirmish.js';

function walk(who, to, speed, dt) {
  const gap = distance(who, to);
  const step = Math.min(speed * dt, gap);
  if (gap > 0.05) {
    who.yaw = dampAngle(who.yaw, Math.atan2(to.x - who.x, to.z - who.z), 10, dt);
    const [x, z] = [who.x + ((to.x - who.x) / gap) * step, who.z + ((to.z - who.z) / gap) * step];
    if (!deepWater(x, z)) Object.assign(who, { x, z });
  }
  who.stride += step / STRIDE.folk;
  who.swing = damp(who.swing, step > 0.001 ? 1 : 0, 10, dt);
}

/** Each keeps up with you a little worse than the one before, so that you can draw them apart. */
const FIGHT_PACE = [5.4, 4.6, 3.9];

export class Bandits {
  /** waiting, talking, chasing, fighting, fleeing, friendly */
  mood = 'waiting';
  timer = 0;
  wait = 0;
  skirmish = null;

  /** @param {boolean} [friendly] whether you have paid them, or beaten them, before */
  constructor(friendly = false) {
    if (friendly) this.mood = 'friendly';
    const camp = placeById('camp');
    this.camp = camp;
    this.gang = [0, 1, 2].map((i) => {
      const a = i * 1.9 + 2.2;
      const seat = { x: camp.x + Math.sin(a) * 2.3, z: camp.z + Math.cos(a) * 2.3 };
      return { ...seat, seat, yaw: a + Math.PI, stride: 0, swing: 0 };
    });
  }

  /** @returns {null|'stop'|'hit'|'wounded'|'won'} */
  update(dt, hero, hidden) {
    this.wait = Math.max(0, this.wait - dt);
    const gap = distance(hero, this.camp);
    if (gap > 160) {
      if (['chasing', 'fleeing', 'fighting'].includes(this.mood)) this.#sitDown();
      return null;
    }
    if (this.mood === 'fighting') return this.#fight(dt, hero, gap);
    if (this.mood === 'waiting' && gap < 19 && !hidden) {
      this.mood = 'talking';
      return 'stop';
    }
    let news = null;
    this.gang.forEach((bandit, i) => {
      if (this.mood === 'chasing') {
        walk(bandit, hidden ? bandit : hero, 6.1 + i * 0.35, dt);
        if (!this.wait && !hidden && distance(bandit, hero) < 0.9) {
          this.wait = 2;
          news = 'hit';
        }
      } else if (this.mood === 'fleeing') {
        const away = { x: bandit.x * 2 - hero.x, z: bandit.z * 2 - hero.z };
        walk(bandit, away, 7.5, dt);
      } else {
        walk(bandit, bandit.seat, 3, dt);
        if (distance(bandit, bandit.seat) < 0.2) bandit.yaw = dampAngle(bandit.yaw, Math.atan2((gap < 22 && !hidden ? hero : this.camp).x - bandit.x, (gap < 22 && !hidden ? hero : this.camp).z - bandit.z), 4, dt);
      }
    });
    if (this.mood === 'chasing') {
      this.timer += dt;
      if (this.timer > 16 || gap > 75) this.#sitDown();
    }
    return news;
  }

  chase() {
    this.mood = 'chasing';
    this.timer = 0;
  }

  /** @param {{x,z}[]} people you first, then your friends @param {Guard} guard yours */
  fight(people, guard) {
    this.mood = 'fighting';
    this.skirmish = new Skirmish(people, this.gang, guard);
  }

  #fight(dt, hero, gap) {
    const { skirmish } = this;
    const { wounded } = skirmish.update(dt);
    for (const one of skirmish.gang) {
      const foe = skirmish.foeOf(one)?.body ?? hero;
      const beaten = one.health <= 0;
      if (beaten) walk(one.body, { x: one.body.x * 2 - hero.x, z: one.body.z * 2 - hero.z }, 6.5, dt);
      else {
        const spot = skirmish.footing(one, 1.25);
        if (distance(one.body, spot) > 0.3) walk(one.body, spot, FIGHT_PACE[skirmish.gang.indexOf(one)], dt);
        else one.body.swing = damp(one.body.swing, 0, 8, dt);
        // Close by they never take their eyes off you, even on the way round.
        if (distance(one.body, foe) < 4) one.body.yaw = dampAngle(one.body.yaw, Math.atan2(foe.x - one.body.x, foe.z - one.body.z), 18, dt);
      }
    }
    if (skirmish.won) {
      this.skirmish = null;
      this.flee();
      return 'won';
    }
    if (gap > 60) this.#sitDown();
    return wounded ? 'wounded' : null;
  }

  flee() {
    this.mood = 'fleeing';
  }

  /** Ends any chase or fight. */
  calm() {
    if (['chasing', 'fighting'].includes(this.mood)) this.#sitDown();
  }

  befriend() {
    this.mood = 'friendly';
  }

  draw(batches, hero) {
    if (distance(hero, this.camp) > 260) return;
    this.gang.forEach((bandit, i) => {
      poseFigure(batches, 'bandit', { ...bandit, y: ground(bandit.x, bandit.z), size: 1.12, weapon: 'stick', drawn: this.mood === 'fighting' || this.mood === 'chasing', ...this.skirmish?.gang[i].pose });
    });
  }

  #sitDown() {
    this.mood = this.mood === 'fleeing' ? 'friendly' : 'waiting';
    for (const bandit of this.gang) Object.assign(bandit, bandit.seat);
    this.skirmish = null;
    this.wait = 30;
  }
}

const BOTHER = 12;

export class Grubkins {
  pack = [];
  rest = 20;

  /** @returns {null|'seen'|'stole'|'squashed'} */
  update(dt, hero, { night, apples, hidden, safe }) {
    this.rest -= dt;
    const abroad = Math.hypot(hero.x - TOWN.x, hero.z - TOWN.z) > 120 && !safe && creep(hero.x, hero.z) < 0.1;
    if (night && abroad && !this.pack.length && this.rest < 0) this.#spawn(hero);
    let news = null;
    for (const grub of this.pack) {
      const gap = distance(grub, hero);
      if (!grub.fleeing && hero.vy < -0.5 && gap < 0.8) {
        grub.gone = true;
        news = 'squashed';
      } else if (!grub.fleeing && gap < 0.7 && hero.grounded) {
        grub.fleeing = true;
        if (apples > 0 && news !== 'stole') {
          grub.loot = true;
          news = 'stole';
        }
      } else if (gap < 14 && !this.noticed) {
        this.noticed = true;
        news ??= 'seen';
      }
      const shy = grub.fleeing || !night || safe;
      const goal = shy ? { x: grub.x * 2 - hero.x, z: grub.z * 2 - hero.z } : hidden ? grub.home : hero;
      walk(grub, goal, shy ? 6.6 : gap > 9 ? 3.6 : 2.5, dt);
    }
    this.pack = this.pack.filter((grub) => !grub.gone && distance(grub, hero) < 60);
    if (!this.pack.length && this.noticed) {
      this.noticed = false;
      this.rest = 70;
    }
    return news;
  }

  /** True while one is close enough to bother you. They may trail along behind you half the night. */
  bother(hero) {
    return this.pack.some((grub) => !grub.fleeing && distance(grub, hero) < BOTHER);
  }

  /** Swats one that is close in front of you. */
  strike(hero) {
    const grub = this.pack.find((one) => distance(one, hero) < 1.9);
    if (grub) this.pack = this.pack.filter((one) => one !== grub);
    return Boolean(grub);
  }

  draw(batches) {
    for (const grub of this.pack) {
      const y = ground(grub.x, grub.z);
      poseFigure(batches, 'grubkin', { ...grub, y });
      if (grub.loot) batches.loot.add([1, 0, 0, grub.x, 0, 1, 0, y + 0.66, 0, 0, 1, grub.z]);
    }
  }

  #spawn(hero) {
    const a = Math.random() * TAU;
    this.pack = [0, 1, 2].map((i) => {
      const home = { x: hero.x + Math.sin(a + i * 0.12) * (30 + i * 2), z: hero.z + Math.cos(a + i * 0.12) * (30 + i * 2) };
      return { ...home, home, yaw: a, stride: i, swing: 0, size: 0.85 + i * 0.15 };
    }).filter((grub) => ground(grub.x, grub.z) > 0.5);
    this.rest = 60;
  }
}
