/**
 * Threshers: scarecrows on straw horses. They are looking for you from the first day,
 * mostly along the road, about one a night, and more when moths gather. You hear them long
 * before they see you. Nothing outruns one, but thickets hide you and water stops it:
 * wet straw falls apart, so they never cross the river. They keep away from Puddlewick.
 */

import { TAU, clamp, damp, dampAngle, distance } from '../core/math.js';
import { STRIDE, poseMount } from '../actors/figures.js';
import { inThicket, screen } from '../world/cover.js';
import { TOWN, creep, ground, laneX, onBridge, riverBank, riverDistance, roadZ } from '../world/land.js';

/** Metres per second. A galloping pony does 13.5. */
const RIDER_SPEED = { roam: 8.5, search: 7, seek: 12, chase: 16.5 };
const TOWN_PEACE = 150;
const REACH = 2;
/** How far a rider sees across open ground. */
const SIGHT = { day: 95, night: 62 };
const EXPOSURE = { still: 0.7, sneak: 0.5, walk: 1, run: 1.2, trot: 1.3, gallop: 1.5 };
/** How far off it finds you in a thicket: on foot, and on a pony that sticks out. */
const COVER = { foot: 4.5, pony: 24 };
/** The same, once it is already chasing you. */
const COVER_CHASED = { foot: 42, pony: 75 };
/** How far off it hears you, whatever you hide behind. */
const LOUDNESS = { still: 0, sneak: 2, walk: 8, run: 18, trot: 22, gallop: 40 };
/** How far off you hear it. */
export const HOOFBEATS = 300;
const WARNING = 260;
const LOSE_SECONDS = 4;
const SEARCH_SECONDS = 14;
/** Average seconds until the next rider comes, and the least. A night lasts 370 seconds. */
const COMES_EVERY = { day: 1100, night: 370, moths: 15 };
const OFF_ROAD = 3;
const QUIET_SECONDS = 50;
/** How long one rider stays around if it finds nothing. */
const PATROL_SECONDS = 80;

const passable = (x, z) =>
  ground(x, z) > 0.7 && ground(x, z) < 330 && !onBridge(x, z) && riverDistance(x, z) > 18
  && Math.hypot(x - TOWN.x, z - TOWN.z) > TOWN_PEACE && creep(x, z) < 0.15;

/** A point on the road east (`road`) or on the lane north and south (`lane`). */
const pointOn = (way, along) => (way === 'road' ? { x: along, z: roadZ(along) } : { x: laneX(along), z: along });
const isOn = (way, along) => (way === 'road' ? along > 20 && along < 4690 : Math.abs(along) > 20 && Math.abs(along) < 1490);

/** The way you are on or close to, if any. */
const nearestWay = ({ x, z }) =>
  (Math.abs(z - roadZ(x)) < 160 && x > 20 ? 'road' : Math.abs(x - laneX(z)) < 160 && Math.abs(z) < 1500 ? 'lane' : null);

export class Threshers {
  riders = [];
  rest = 30;

  /**
   * @param {{x,y,z}} hero
   * @param {{night:boolean, hidden:boolean, beckons:boolean, betrays:boolean, pace:string, riding:boolean, safe:boolean}} sense
   * @returns {{hit:object|null, heard:boolean, sighted:boolean, chasing:boolean, balked:boolean, beats:{x,z,gap:number}[]}}
   *   `heard` is true once per rider, when it comes within earshot. `beats` are this step's hoofbeats.
   */
  update(dt, hero, sense) {
    this.#spawn(dt, hero, sense);
    const news = { hit: null, heard: false, sighted: false, chasing: false, balked: false, beats: [] };
    for (const rider of this.riders) {
      const gap = distance(rider, hero);
      this.#decide(rider, hero, sense, gap, dt);
      const beat = Math.floor(rider.stride / Math.PI);
      this.#ride(rider, hero, dt);
      if (Math.floor(rider.stride / Math.PI) !== beat && gap < HOOFBEATS) news.beats.push({ x: rider.x, z: rider.z, gap });
      if (gap < WARNING && !rider.heard) news.heard = rider.heard = true;
      if (rider.mood === 'chase') news.chasing = news.sighted = true;
      if (rider.mood === 'balk' && gap < 60 && riverDistance(rider.x, rider.z) < 30) {
        news.balked = true;
        this.rest = Math.max(this.rest, 60);
      }
      rider.wait = Math.max(0, rider.wait - dt);
      if (rider.mood === 'chase' && gap < REACH && !rider.wait && Math.abs(hero.y - rider.y) < 2.5) {
        rider.wait = 2.6;
        news.hit = rider;
      }
    }
    this.riders = this.riders.filter((rider) => {
      const gap = distance(rider, hero);
      return gap < 430 && !(rider.mood === 'roam' && rider.age > PATROL_SECONDS && gap > 140);
    });
    return news;
  }

  /** Distance to the closest rider, for sound and music. */
  nearest(hero) {
    return Math.min(Infinity, ...this.riders.map((rider) => distance(rider, hero)));
  }

  scatter() {
    this.riders = [];
    this.rest = 40;
  }

  draw(batches, lights) {
    for (const rider of this.riders) {
      poseMount(batches, 'thresher', rider);
      lights.push({ x: rider.x, y: rider.y + 2.9, z: rider.z, reach: 8, color: [1.3, 0.5, 0.15] });
    }
  }

  #spawn(dt, hero, sense) {
    const abroad = Math.hypot(hero.x - TOWN.x, hero.z - TOWN.z) > TOWN_PEACE + 60 && !sense.safe;
    const most = abroad ? (sense.beckons ? 3 : 1) : 0;
    this.rest -= dt * (sense.beckons ? 4 : 1);
    if (this.riders.length >= most || this.rest > 0) return;
    const way = nearestWay(hero);
    const every = sense.beckons ? COMES_EVERY.moths : (sense.night ? COMES_EVERY.night : COMES_EVERY.day) * (way ? 1 : OFF_ROAD);
    if (Math.random() > dt / every) return;
    const start = (way && this.#startOnRoad(way, hero)) ?? this.#startAnywhere(hero);
    if (!start) return;
    this.riders.push({
      ...start, y: ground(start.x, start.z), yaw: Math.atan2(hero.x - start.x, hero.z - start.z),
      stride: 0, swing: 0, speed: RIDER_SPEED.roam, mood: 'roam', goal: null, wait: 0, lost: 0, stuck: 0, age: 0, heard: false,
    });
    this.rest = QUIET_SECONDS;
  }

  /** Far along the road or lane, riding toward you. */
  #startOnRoad(way, hero) {
    const here = way === 'road' ? hero.x : hero.z;
    const first = Math.random() < 0.5 ? 1 : -1;
    for (let far = 330; far > 210; far -= 20) {
      for (const side of [first, -first]) {
        const at = pointOn(way, here + side * far);
        if (isOn(way, here + side * far) && this.#canStart(at, hero)) return { ...at, way, heading: -side };
      }
    }
    return null;
  }

  #startAnywhere(hero) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * TAU;
      const far = 230 + Math.random() * 90;
      const at = { x: hero.x + Math.sin(a) * far, z: hero.z + Math.cos(a) * far };
      if (this.#canStart(at, hero)) return { ...at, way: null, heading: 1 };
    }
    return null;
  }

  #canStart({ x, z }, hero) {
    return passable(x, z) && riverBank(x, z) === riverBank(hero.x, hero.z);
  }

  /** How close a rider must be to find you. */
  #range(rider, hero, sense) {
    if (sense.hidden) return sense.betrays ? 60 : 0;
    const chasing = rider.mood === 'chase' || rider.mood === 'balk';
    const open = (sense.night ? SIGHT.night : SIGHT.day) * EXPOSURE[sense.pace];
    const as = sense.riding ? 'pony' : 'foot';
    let sight = open * (chasing ? 1.3 : 1 - 0.75 * screen(rider, hero));
    if (inThicket(hero.x, hero.z)) sight = chasing ? COVER_CHASED[as] : COVER[as] * (rider.mood === 'search' ? 1.6 : 1);
    return Math.max(sight, LOUDNESS[sense.pace]);
  }

  #decide(rider, hero, sense, gap, dt) {
    rider.age += dt;
    const here = { x: hero.x, z: hero.z };
    if (!sense.safe && gap < this.#range(rider, hero, sense)) {
      Object.assign(rider, { mood: 'chase', lost: 0, goal: here });
    } else if (rider.mood === 'chase' || rider.mood === 'balk') {
      rider.lost += dt;
      if (rider.lost > LOSE_SECONDS) Object.assign(rider, { mood: 'search', lost: 0, last: rider.goal ?? here });
    } else if (sense.beckons && gap < 600) {
      Object.assign(rider, { mood: 'seek', goal: here });
    } else if (rider.mood === 'search') {
      rider.lost += dt;
      if (!rider.goal || distance(rider, rider.goal) < 4) rider.goal = this.#somewhereNear(rider.last, 20);
      if (rider.lost > SEARCH_SECONDS) Object.assign(rider, { mood: 'roam', goal: null, age: PATROL_SECONDS });
    } else if (rider.mood === 'seek' && (!rider.goal || distance(rider, rider.goal) < 5)) {
      Object.assign(rider, { mood: 'search', lost: 0, last: { x: rider.x, z: rider.z } });
    }
    if (rider.mood !== 'roam') return;
    if (rider.way) this.#patrol(rider);
    else if (!rider.goal || distance(rider, rider.goal) < 5) rider.goal = this.#somewhereNear(here, Math.random() < 0.5 ? 70 : 200);
  }

  /** Follows the road, and turns back where it can't go on. */
  #patrol(rider) {
    const along = rider.way === 'road' ? rider.x : rider.z;
    const ahead = (heading) => pointOn(rider.way, along + heading * 16);
    const open = (heading) => isOn(rider.way, along + heading * 16) && passable(ahead(heading).x, ahead(heading).z);
    if (!open(rider.heading)) rider.heading *= -1;
    rider.goal = ahead(rider.heading);
  }

  #somewhereNear({ x, z }, far) {
    const a = Math.random() * TAU;
    return { x: x + Math.sin(a) * far, z: z + Math.cos(a) * far };
  }

  #ride(rider, hero, dt) {
    const goal = rider.goal ?? rider;
    const want = Math.atan2(goal.x - rider.x, goal.z - rider.z);
    const top = RIDER_SPEED[rider.mood === 'balk' ? 'chase' : rider.mood];
    rider.yaw = dampAngle(rider.yaw, want, rider.mood === 'chase' ? 4.5 : 2.2, dt);
    rider.speed = damp(rider.speed, rider.wait ? 5 : top, 1.8, dt);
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
      else if (rider.mood !== 'balk' && rider.stuck > 1.5) Object.assign(rider, { goal: null, mood: 'roam', stuck: 0 });
      rider.yaw = dampAngle(rider.yaw, Math.atan2(hero.x - rider.x, hero.z - rider.z), 4, dt);
    }
    const travelled = distance(before, rider);
    rider.y = damp(rider.y, ground(rider.x, rider.z), 12, dt);
    rider.stride += travelled / STRIDE.thresher + (rider.mood === 'balk' ? dt * 5 : 0);
    rider.swing = damp(rider.swing, rider.mood === 'balk' ? 0.35 : clamp(travelled / Math.max(dt, 0.001) / 8, 0, 1), 8, dt);
  }
}
