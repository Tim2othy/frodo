/**
 * Threshers: scarecrows on straw horses. They are looking for you from the first day,
 * mostly along the big roads, about one a night, and more when moths gather. You hear them
 * long before they see you. If one hears you, it slows down and comes to look, but it only
 * has a rough idea where you are. Once it sees you nothing outruns it. Thickets hide you
 * and water stops it: wet straw falls apart, so they never cross the river, and bogs are
 * not for them either. They keep away from people's houses, and often one of them waits at
 * the gate on the Mickle, where every road ends.
 */

import { TAU, clamp, damp, dampAngle, distance } from '../core/math.js';
import { STRIDE, poseMount } from '../actors/figures.js';
import { inThicket, screen } from '../world/cover.js';
import { going } from '../world/going.js';
import { placeById } from '../world/places.js';
import { CITY, LAND, TOWN, bog, creep, ground, onBridge, riverGap, roadEdge, waterBetween, woodland } from '../world/land.js';

/** Metres per second. A galloping pony does 13.5. */
const RIDER_SPEED = { roam: 8.5, listen: 3.6, search: 7, seek: 12, chase: 16.5 };
/** Riders stay this far away from the fence of Puddlewick and the walls of the city. */
const PEACE = 70;
const REACH = 2;
/** How far a rider sees across open ground. */
const SIGHT = { day: 95, night: 62 };
const EXPOSURE = { still: 0.7, sneak: 0.5, walk: 1, run: 1.2, trot: 1.3, gallop: 1.5 };
/** How far off it finds you in a thicket: on foot, and on a pony that sticks out. */
const COVER = { foot: 4.5, pony: 24 };
/** The same, once it is already chasing you. */
const COVER_CHASED = { foot: 42, pony: 75 };
/** How far off it may hear you, whatever you hide behind. Undergrowth rustles. */
const LOUDNESS = { still: 0, sneak: 5, walk: 24, run: 42, trot: 46, gallop: 75 };
const RUSTLE = 1.3;
/** Average seconds of noise before it notices, and how far its guess can be from you. */
const NOTICES_AFTER = 1.6;
const GUESS = 20;
/** It stands and listens this long first, and gives up this long after the last sound. */
const PRICKS_UP = 1.8;
const LISTEN_SECONDS = 15;
/** How far off you hear it. */
export const HOOFBEATS = 300;
const WARNING = 260;
const LOSE_SECONDS = 4;
const SEARCH_SECONDS = 14;
/** Average seconds until the next rider comes, and the least. A night lasts 370 seconds. */
const COMES_EVERY = { day: 1100, night: 370, moths: 15 };
/** Riders are this many times as rare away from big roads. */
const RARER = { small: 2.5, offRoad: 4, forest: 8, bog: 20 };
/** The chance that a rider turns off at a crossing. */
const TAKES_TURNING = 0.35;
const QUIET_SECONDS = 50;
/** How long one rider stays around if it finds nothing. */
const PATROL_SECONDS = 80;

const nearPeople = (spot, room = 0) => [TOWN, CITY].some((place) => distance(spot, place) < place.radius + PEACE + room);

/** A rider at the gate: how likely one is there when you come, how far it strays, and how long it stays. */
const WATCH = { day: 0.55, night: 0.85, far: 34, seconds: 260 };
/** The post is filled, or not, when you come this close, and decided anew once you have been further away. */
const WATCH_ZONE = { near: 330, far: 480 };
const SEEN_WATCHING = 190;

const passable = (x, z) =>
  ground(x, z) > 0.7 && ground(x, z) < 330 && !onBridge(x, z) && riverGap(x, z) > 18
  && !nearPeople({ x, z }) && creep(x, z) < 0.15;

/** How much rarer riders are where you stand: 1 near a big road. */
function remoteness({ x, z }) {
  if (bog(x, z) > 0.3) return RARER.bog;
  const close = (size) => LAND.roads.list.some((road) => road.size === size && road.points.some((p) => Math.abs(p.x - x) < 140 && Math.abs(p.z - z) < 140));
  return close('big') ? 1 : close('small') ? RARER.small : woodland(x, z) > 0.6 ? RARER.forest : RARER.offRoad;
}

export class Threshers {
  riders = [];
  rest = 30;
  posted = false;

  /**
   * @param {{x,y,z}} hero
   * @param {{night:boolean, hidden:boolean, beckons:boolean, betrays:boolean, pace:string, riding:boolean, safe:boolean}} sense
   * @returns {{hit:object|null, heard:boolean, listens:boolean, sighted:boolean, chasing:boolean, balked:boolean, beats:{x,z,gap:number}[], watched:boolean}}
   *   `heard` is true once per rider, when it comes within your earshot. `listens` is true when
   *   one has just heard you. `beats` are this step's hoofbeats. `watched` is true once, when
   *   you can make out a rider at the gate.
   */
  update(dt, hero, sense) {
    this.#watchGate(hero, sense);
    this.#spawn(dt, hero, sense);
    const news = { hit: null, heard: false, listens: false, sighted: false, chasing: false, balked: false, beats: [], watched: false };
    for (const rider of this.riders) {
      const gap = distance(rider, hero);
      const before = rider.mood;
      this.#decide(rider, hero, sense, gap, dt);
      if (rider.mood === 'listen' && before !== 'listen') news.listens = true;
      const beat = Math.floor(rider.stride / Math.PI);
      this.#ride(rider, hero, dt);
      if (Math.floor(rider.stride / Math.PI) !== beat && gap < HOOFBEATS) news.beats.push({ x: rider.x, z: rider.z, gap });
      if (gap < WARNING && !rider.heard) news.heard = rider.heard = true;
      if (rider.watch && !rider.noticed && gap < SEEN_WATCHING) news.watched = rider.noticed = true;
      if (rider.mood === 'chase') news.chasing = news.sighted = true;
      if (rider.mood === 'balk' && gap < 60 && riverGap(rider.x, rider.z) < 30) {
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
      return gap < (rider.watch ? WATCH_ZONE.far : 430) && !(rider.mood === 'roam' && rider.age > PATROL_SECONDS && gap > 140);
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
    const abroad = !nearPeople(hero, 50) && !sense.safe;
    const most = abroad ? (sense.beckons ? 3 : 1) : 0;
    this.rest -= dt * (sense.beckons ? 4 : 1);
    if (this.riders.length >= most || this.rest > 0) return;
    const every = sense.beckons ? COMES_EVERY.moths : (sense.night ? COMES_EVERY.night : COMES_EVERY.day) * remoteness(hero);
    if (Math.random() > dt / every) return;
    const start = this.#startOnRoad(hero) ?? this.#startAnywhere(hero);
    if (!start) return;
    this.#add(start, hero);
    this.rest = QUIET_SECONDS;
  }

  /** Somebody opened something that creaks. Riders in earshot come and look. */
  hark({ x, z }, far) {
    for (const rider of this.riders) {
      if (distance(rider, { x, z }) > far || ['chase', 'balk'].includes(rider.mood)) continue;
      Object.assign(rider, { mood: 'listen', lost: 0, still: PRICKS_UP, last: { x, z }, goal: this.#somewhereNear({ x, z }, GUESS) });
    }
    this.rest = Math.min(this.rest, 4);
  }

  /** Often a rider waits on your side of the gate. */
  #watchGate(hero, sense) {
    const gate = placeById('gate');
    const gap = distance(gate, hero);
    if (gap > WATCH_ZONE.far) this.posted = false;
    if (this.posted || gap > WATCH_ZONE.near) return;
    this.posted = true;
    if (gap < 150 || this.riders.length || Math.random() > (sense.night ? WATCH.night : WATCH.day)) return;
    const post = Array.from({ length: 30 }, () => this.#somewhereNear(gate, 75)).filter((spot) => distance(spot, gate) > 30 && this.#canStart(spot, hero))
      .sort((a, b) => roadEdge(a.x, a.z) - roadEdge(b.x, b.z))[0];
    if (post) this.#add({ ...post, road: null, at: 0, heading: 1, watch: post }, hero);
  }

  #add(start, hero) {
    this.riders.push({
      ...start, y: ground(start.x, start.z), yaw: Math.atan2(hero.x - start.x, hero.z - start.z),
      stride: 0, swing: 0, speed: RIDER_SPEED.roam, mood: 'roam', goal: null, wait: 0, lost: 0, stuck: 0, age: 0, heard: false,
    });
  }

  /** Out of sight on a road near you, riding your way. Big roads are likelier. */
  #startOnRoad(hero) {
    const starts = [];
    for (const road of LAND.roads.list) {
      road.points.forEach((point, at) => {
        const gap = distance(point, hero);
        if (gap > 210 && gap < 340 && Math.random() < (road.size === 'big' ? 1 : 0.3)) starts.push({ road, at, point });
      });
    }
    for (let i = 0; i < 12 && starts.length; i++) {
      const { road, at, point } = starts[Math.floor(Math.random() * starts.length)];
      if (!this.#canStart(point, hero)) continue;
      const ahead = road.points[Math.min(at + 3, road.points.length - 1)];
      return { x: point.x, z: point.z, road, at, heading: distance(ahead, hero) < distance(point, hero) ? 1 : -1 };
    }
    return null;
  }

  #startAnywhere(hero) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * TAU;
      const far = 230 + Math.random() * 90;
      const at = { x: hero.x + Math.sin(a) * far, z: hero.z + Math.cos(a) * far };
      if (this.#canStart(at, hero)) return { ...at, road: null, at: 0, heading: 1 };
    }
    return null;
  }

  #canStart({ x, z }, hero) {
    return passable(x, z) && !waterBetween({ x, z }, hero);
  }

  /** How close a rider must be to see you. */
  #range(rider, hero, sense) {
    if (sense.hidden) return sense.betrays ? 60 : 0;
    const chasing = rider.mood === 'chase' || rider.mood === 'balk';
    const open = (sense.night ? SIGHT.night : SIGHT.day) * EXPOSURE[sense.pace];
    const as = sense.riding ? 'pony' : 'foot';
    let sight = open * (chasing ? 1.3 : 1 - 0.75 * screen(rider, hero));
    if (inThicket(hero.x, hero.z)) sight = chasing ? COVER_CHASED[as] : COVER[as] * (rider.mood === 'search' ? 1.6 : 1);
    return sight;
  }

  /** True when a sound you make catches its attention. */
  #hears(hero, sense, gap, dt) {
    const far = LOUDNESS[sense.pace] * (inThicket(hero.x, hero.z) ? RUSTLE : 1);
    return gap < far && Math.random() < dt / NOTICES_AFTER;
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
    } else if (!sense.safe && this.#hears(hero, sense, gap, dt)) {
      const guess = this.#somewhereNear(here, GUESS * Math.sqrt(Math.random()));
      Object.assign(rider, { mood: 'listen', lost: 0, still: rider.mood === 'listen' ? 0 : PRICKS_UP, last: guess, goal: guess });
    } else if (rider.mood === 'listen') {
      rider.lost += dt;
      rider.still -= dt;
      if (distance(rider, rider.goal) < 3) rider.goal = this.#somewhereNear(rider.last, GUESS * 0.6);
      if (rider.lost > LISTEN_SECONDS) Object.assign(rider, { mood: 'roam', goal: null });
    } else if (rider.mood === 'search') {
      rider.lost += dt;
      if (!rider.goal || distance(rider, rider.goal) < 4) rider.goal = this.#somewhereNear(rider.last, 20);
      if (rider.lost > SEARCH_SECONDS) Object.assign(rider, { mood: 'roam', goal: null, age: PATROL_SECONDS });
    } else if (rider.mood === 'seek' && (!rider.goal || distance(rider, rider.goal) < 5)) {
      Object.assign(rider, { mood: 'search', lost: 0, last: { x: rider.x, z: rider.z } });
    }
    if (rider.mood !== 'roam') return;
    if (rider.watch) {
      if (!rider.goal || (distance(rider, rider.goal) < 4 && Math.random() < dt / 9)) rider.goal = this.#somewhereNear(rider.watch, WATCH.far * Math.random());
      if (rider.age > WATCH.seconds) rider.watch = null;
    } else if (rider.road) this.#patrol(rider);
    else if (!rider.goal || distance(rider, rider.goal) < 5) rider.goal = this.#somewhereNear(here, Math.random() < 0.5 ? 70 : 200);
  }

  /** Follows the road, takes a turning now and then, and turns back where it can't go on. */
  #patrol(rider) {
    const { roads } = LAND;
    const here = roads.pointOn(rider.road, rider.at);
    rider.goal = here;
    if (distance(rider, here) > 10) return;
    const last = rider.road.points.length - 1;
    const next = rider.at + rider.heading;
    const end = next < 0 || next > last;
    const turnings = end || Math.random() < TAKES_TURNING ? roads.meeting(rider.road, here) : [];
    const turning = turnings.find(({ road }) => road.size === 'big') ?? turnings[0];
    let way = { road: rider.road, at: end ? rider.at : next, heading: end ? -rider.heading : rider.heading };
    if (turning) {
      const far = turning.road.points.length - 1;
      way = { ...turning, heading: turning.at === 0 ? 1 : turning.at === far ? -1 : Math.random() < 0.5 ? 1 : -1 };
    }
    const ahead = roads.pointOn(way.road, way.at + way.heading);
    if (passable(ahead.x, ahead.z)) Object.assign(rider, way);
    else rider.heading *= -1;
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
    const pricked = rider.mood === 'listen' && rider.still > 0;
    const waits = rider.watch && rider.mood === 'roam';
    rider.speed = damp(rider.speed, (rider.wait ? 5 : pricked || (waits && distance(rider, goal) < 4) ? 0 : waits ? RIDER_SPEED.listen : top) * going(rider.x, rider.z, 'rider'), rider.mood === 'listen' ? 3 : 1.8, dt);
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
