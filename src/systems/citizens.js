/** People in the streets of Lanthorn. They stroll between a few points, and stop when you come close. */

import { clamp, damp, dampAngle, distance } from '../core/math.js';
import { STRIDE } from '../actors/figures.js';
import { MAPMAKER, TOWNSFOLK } from '../content/city.js';
import { INN_DOOR, MAP_HOUSE, MAP_ROOM, inCity, inMapHouse } from '../world/city.js';
import { CITY } from '../world/land.js';
import { beside } from '../world/places.js';

/** They only move, and only matter, while you are this close to the middle of the city. */
const NEAR_CITY = CITY.radius + 200;
const AWAKE = 200;
/** They stop and look at you from here. */
const POLITE = 4.5;
/** Seconds that they stand at the end of a stretch, and the chance that they do. */
const REST = [1.5, 7];
const RESTS = 0.55;
/** How much somebody sways who stands still. */
const IDLE = 0.07;

const atInn = { ...beside(INN_DOOR, 2, 0.1), yaw: INN_DOOR.yaw };

export class Citizens {
  #here = false;
  #night = null;
  #out = [];

  constructor() {
    this.people = TOWNSFOLK.map((one) => {
      const walk = one.walk === 'inn' ? [atInn] : one.walk.map(([degrees, far]) => inCity(degrees, far));
      return { ...one, size: one.size ?? 1.05, walk, to: 1 % walk.length, x: walk[0].x, z: walk[0].z, yaw: one.yaw ?? walk[0].yaw ?? 0, home: one.yaw ?? walk[0].yaw ?? 0, wait: Math.random() * 4, stride: Math.random() * 9, swing: IDLE };
    });
    this.maker = { ...MAPMAKER, ...inMapHouse(MAP_ROOM.maker), yaw: MAP_HOUSE.door - 0.5 };
  }

  /** Everybody who is about. Nobody, as long as you are far away. */
  get out() {
    return this.#here ? this.#out : [];
  }

  update(dt, hero, night) {
    this.#here = distance(hero, CITY) < NEAR_CITY;
    if (!this.#here) return;
    if (night !== this.#night) this.#out = [this.maker, ...this.people.filter((one) => !night || one.night)];
    this.#night = night;
    for (const one of this.#out) if (one.walk && distance(one, hero) < AWAKE) this.#stroll(one, hero, dt);
  }

  #stroll(one, hero, dt) {
    const goal = one.walk[one.to];
    const gap = distance(one, goal);
    const polite = distance(one, hero) < POLITE;
    one.wait = Math.max(0, one.wait - dt);
    let moved = 0;
    if (!polite && !one.wait && gap > 0.15) {
      moved = Math.min((one.pace ?? 1.2) * dt, gap);
      one.x += ((goal.x - one.x) / gap) * moved;
      one.z += ((goal.z - one.z) / gap) * moved;
      one.yaw = dampAngle(one.yaw, Math.atan2(goal.x - one.x, goal.z - one.z), 7, dt);
    } else if (one.walk.length === 1) one.yaw = dampAngle(one.yaw, one.home, 3, dt);
    else if (gap <= 0.15) {
      one.to = (one.to + 1) % one.walk.length;
      if (one.pace < 2 && Math.random() < RESTS) one.wait = REST[0] + Math.random() * (REST[1] - REST[0]);
    }
    one.stride += moved ? moved / (STRIDE.folk * one.size) : dt * 1.3;
    one.swing = damp(one.swing, moved ? clamp(moved / dt / 5, 0.25, 1) : IDLE, 8, dt);
  }
}
