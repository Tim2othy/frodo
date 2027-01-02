/**
 * People on the roads. Up to three are about near you, more on big roads than on small ones
 * and mostly by day. They walk somewhere, step aside for you, and stop when you come up to
 * them. What they tell you is true, and they would rather tell you something new. When a
 * straw rider comes they leave the road and sit in a bush until it has gone.
 */

import { TAU, clamp, distance } from '../core/math.js';
import { TRAVELLERS } from '../content/road.js';
import { poseChore } from '../actors/chores.js';
import { standFacing, stroll, walker } from '../actors/stroll.js';
import { inThicket, screen } from '../world/cover.js';
import { LAND, TOWN, creep, deepWater, deepWood, ground, onBridge, wilds } from '../world/land.js';
import { SPACING } from '../world/lines.js';
import { placeById } from '../world/places.js';
import { isFitting, isNews, mineWay, spoken } from './hearsay.js';

/** At once, where people live. Out in the wilds there is hardly ever more than one. */
const MOST = { day: 3, night: 1, wilds: 1 };
/** They appear this far off: where nobody can see it, or else out of sight behind you or behind trees. */
const APPEARS = { least: 95, unseen: 215, most: 330 };
const GONE = 350;
const TRAVELLER_SEEN = 230;
/** Seconds until the next one sets out. */
const NEXT_ONE = [8, 40];
/** How likely somebody takes a small road, compared with a big one. */
const ON_SMALL_ROAD = 0.3;
const TURNS_OFF = 0.3;
/** They turn back before the forest is this deep, and this far from camps and from the gate where riders wait. */
const TOO_DEEP = 0.4;
const SHUNNED = { camp: 110, goblins: 110, gapcamp: 110, gate: 190 };
/** From one road's end to the beginning of the next, such as across a village square. */
const SQUARE_ACROSS = 32;
/** They stop for you at this distance and wait so many seconds. Later they stop again. */
const MEETS = { near: 5.5, seconds: 7, afterTalk: 2.5, forgets: 20 };
const STEPS_ASIDE = 9;
const AFRAID = { sees: 150, calm: 185, seconds: 5, pace: 5.4, shouts: 50 };
/** The sister who walks beside. */
const BESIDE = 1.05;

const between = ([least, most]) => least + Math.random() * (most - least);

export class Travellers {
  /** Everyone on the road near you, companions too. */
  people = [];
  walkers = [];
  wait = 0;
  /** Who was here last, so that the same faces don't come back at once. */
  lately = [];

  /** @param {(x:number, z:number) => Iterable<{x,z,solid}>} solidsNear */
  constructor(solidsNear) {
    this.solidsNear = solidsNear;
  }

  /**
   * @param {{x,z,yaw,pace}} hero
   * @param {{night:boolean, riders:{x,z}[], look:number[], heard:Set<string>, talkingTo:string|null}} sense
   * @returns {{who:string, text:string}|null} what somebody shouts
   */
  update(dt, hero, sense) {
    this.#setOut(dt, hero, sense);
    let shout = null;
    for (const one of this.walkers) shout = this.#live(one, hero, sense, dt) ?? shout;
    this.walkers = this.walkers.filter((one) => {
      const far = distance(one, hero);
      const late = sense.night && !one.night && far > APPEARS.least && isUnseen(one, hero, sense.look);
      return far < GONE && !late;
    });
    this.people = this.walkers.flatMap((one) => (one.companion ? [one, one.companion] : [one]));
    return shout;
  }

  draw(batches, hero, lamps, night) {
    for (const one of this.people) {
      if (distance(one, hero) > TRAVELLER_SEEN) continue;
      const lit = night && !one.leads;
      const crouched = one.mood === 'hide' && one.arrived;
      const y = ground(one.x, one.z) - (crouched ? 0.16 : 0);
      poseChore(batches, one.look, { ...one, y, bow: crouched ? 0.5 : 0 }, { tool: crouched ? null : lit ? 'lantern' : one.tool, full: one.tool !== 'basket' });
      if (lit && !crouched) lamps.push({ x: one.x + Math.sin(one.yaw) * 0.5, y: y + 0.6, z: one.z + Math.cos(one.yaw) * 0.5, reach: 9, color: [1.5, 0.95, 0.45] });
    }
  }

  #setOut(dt, hero, sense) {
    this.wait -= dt;
    const most = sense.night ? MOST.night : wilds(hero.x, hero.z) > 0.6 ? MOST.wilds : MOST.day;
    if (this.wait > 0 || this.walkers.length >= most) return;
    this.wait = between(NEXT_ONE);
    const start = this.#start(hero, sense.look);
    const who = start && this.#choose(sense);
    if (!who) return;
    const spot = LAND.roads.pointOn(start.road, start.at);
    const one = {
      ...who, ...walker(spot.x, spot.z), ...start, tale: who, mood: 'walk', side: 1, patience: 0, calm: 0, size: 1.08, talk: true, label: who.name, met: false, greeted: false, told: 0,
      next: (context) => this.#speak(one, context),
    };
    one.yaw = Math.atan2(hero.x - one.x, hero.z - one.z);
    if (who.pair) one.companion = { ...who.pair, ...walker(one.x, one.z, one.yaw), size: 1.08, leads: one, talk: true, label: who.name, next: one.next };
    this.walkers.push(one);
    this.lately = [who.id, ...this.lately].slice(0, 4);
  }

  /** People you have not met come first. */
  #choose({ night, heard }) {
    const free = TRAVELLERS.filter(({ id, night: late }) => (!night || late) && !this.walkers.some((one) => one.id === id) && (night || !this.lately.includes(id)));
    const fresh = free.filter(({ id }) => !heard.has(`met:${id}`));
    const list = fresh.length && Math.random() < 0.7 ? fresh : free;
    return list[Math.floor(Math.random() * list.length)] ?? null;
  }

  /** A spot on a road near you that you can't see, and which way to go from there: mostly yours. */
  #start(hero, look) {
    const starts = [];
    for (const road of LAND.roads.list) {
      if (road.points.length < 6) continue;
      road.points.forEach((point, at) => {
        const gap = distance(point, hero);
        if (gap > APPEARS.least && gap < APPEARS.most && Math.random() < (road.size === 'big' ? 1 : ON_SMALL_ROAD)) starts.push({ road, at, point });
      });
    }
    for (let i = 0; i < 14 && starts.length; i++) {
      const { road, at, point } = starts[Math.floor(Math.random() * starts.length)];
      if (!isPleasant(point) || onBridge(point.x, point.z) || !isUnseen(point, hero, look)) continue;
      const ahead = LAND.roads.pointOn(road, at + 3);
      const toward = distance(ahead, hero) < distance(point, hero) ? 1 : -1;
      return { road, at, heading: Math.random() < 0.8 ? toward : -toward };
    }
    return null;
  }

  #live(one, hero, sense, dt) {
    const gap = distance(one, hero);
    const talking = sense.talkingTo === one.id || (one.companion && sense.talkingTo === one.companion.id);
    const shout = this.#fear(one, sense.riders, gap, talking, dt);
    if (one.mood === 'hide') this.#hide(one, dt);
    else if (talking || one.patience > 0) {
      one.patience = talking ? MEETS.afterTalk : one.patience - dt;
      standFacing(one, hero, dt);
    } else {
      if (gap > MEETS.forgets) one.met = false;
      if (gap < MEETS.near && !one.met && !['run', 'gallop'].includes(hero.pace)) Object.assign(one, { met: true, patience: MEETS.seconds });
      this.#walk(one, hero, gap, dt);
    }
    if (one.companion) this.#accompany(one, hero, dt);
    return shout;
  }

  /** Straw riders. Nobody minds them while they are talking, and then they mind very much. */
  #fear(one, riders, gap, talking, dt) {
    const close = Math.min(Infinity, ...riders.map((rider) => distance(rider, one)));
    if (one.mood === 'hide') {
      one.calm = close > AFRAID.calm ? one.calm + dt : 0;
      if (one.calm > AFRAID.seconds) Object.assign(one, { mood: 'walk', arrived: false });
      return null;
    }
    if (talking || close > AFRAID.sees || Math.hypot(one.x - TOWN.x, one.z - TOWN.z) < TOWN.radius) return null;
    Object.assign(one, { mood: 'hide', calm: 0, arrived: false, patience: 0, refuge: refugeFrom(one) });
    return gap < AFRAID.shouts ? { who: one.id, text: one.flee } : null;
  }

  #hide(one, dt) {
    const left = stroll(one, one.refuge, AFRAID.pace, dt, this.solidsNear);
    one.stuck = left > 0.5 ? (one.stuck ?? 0) + dt : 0;
    one.arrived = left < 0.5 || one.stuck > 9;
  }

  /** Along the road on the right-hand side, or off it on the side where you are not. */
  #walk(one, hero, gap, dt) {
    const { roads } = LAND;
    const here = roads.pointOn(one.road, one.at);
    const ahead = roads.pointOn(one.road, one.at + one.heading * 0.6);
    const long = distance(here, ahead) || 1;
    const [dx, dz] = [(ahead.x - here.x) / long, (ahead.z - here.z) / long];
    const coming = (hero.x - one.x) * dx + (hero.z - one.z) * dz;
    const heroSide = (hero.z - here.z) * dx - (hero.x - here.x) * dz;
    const aside = gap < STEPS_ASIDE && coming > -1 ? (one.road.half + 0.7) * (heroSide > 0.5 ? -1 : 1) : one.road.half * 0.42;
    one.side += clamp((onBridge(one.x, one.z) || onBridge(here.x, here.z) ? 0.7 : aside) - one.side, -dt * 1.4, dt * 1.4);
    const to = { x: here.x - dz * one.side, z: here.z + dx * one.side };
    const behind = distance(one, to);
    stroll(one, to, one.pace * clamp(0.6 + behind, 0.8, 1.7), dt, this.solidsNear);
    if (behind > 2.5) return;
    const before = Math.round(one.at);
    one.at += (one.heading * one.pace * dt) / SPACING;
    if (Math.round(one.at) !== before || one.at < 0 || one.at > one.road.points.length - 1) this.#decide(one);
  }

  /** At each point of the road: go on, take a turning, or turn back. */
  #decide(one) {
    const { roads } = LAND;
    const last = one.road.points.length - 1;
    const end = one.heading > 0 ? one.at >= last - 0.5 : one.at <= 0.5;
    const here = roads.pointOn(one.road, one.at);
    if (end || Math.random() < TURNS_OFF) {
      let turnings = roads.meeting(one.road, here);
      if (end && !turnings.length) turnings = acrossTheSquare(one.road, here);
      const turning = turnings.find(({ road }) => road.size === 'big' && Math.random() < 0.7) ?? turnings[Math.floor(Math.random() * turnings.length)];
      if (turning) {
        const far = turning.road.points.length - 1;
        const heading = turning.at <= 1 ? 1 : turning.at >= far - 1 ? -1 : Math.random() < 0.5 ? 1 : -1;
        if (isPleasant(roads.pointOn(turning.road, turning.at + heading * 4))) {
          Object.assign(one, turning, { heading });
          return;
        }
      }
    }
    if (end || !isPleasant(roads.pointOn(one.road, one.at + one.heading * 4))) one.heading *= -1;
    one.at = clamp(one.at, 0, last);
  }

  /** The other sister keeps to her left. */
  #accompany(one, hero, dt) {
    const { companion } = one;
    const a = one.yaw + TAU / 4;
    const beside = { x: one.x + Math.sin(a) * BESIDE - Math.sin(one.yaw) * 0.25, z: one.z + Math.cos(a) * BESIDE - Math.cos(one.yaw) * 0.25 };
    const standing = one.mood !== 'hide' && one.patience > 0;
    Object.assign(companion, { mood: one.mood, arrived: one.arrived });
    if (standing && distance(companion, beside) < 1.6) standFacing(companion, hero, dt);
    else if (one.mood === 'hide') stroll(companion, one.refuge.behind, AFRAID.pace, dt, this.solidsNear);
    else stroll(companion, beside, one.pace * clamp(0.5 + distance(companion, beside), 0.6, 2.4), dt, this.solidsNear);
  }

  /** What to say: who they are, then that they remember you, then stories, and those with news first. */
  #speak(one, context) {
    const { tale } = one;
    const say = (script) => spoken(script, context, one.id, one.id);
    const { heard } = context;
    const met = heard.has(`met:${one.id}`);
    heard.add(`met:${one.id}`);
    if (!one.greeted) {
      one.greeted = true;
      return say({ lines: met ? tale.again : tale.hello });
    }
    // Out toward the mountains, everybody has a view on the way to the door.
    if (!context.knows('mine') && !heard.has(`way:${one.id}`) && context.x > 900) {
      heard.add(`way:${one.id}`);
      return say({ lines: [[one.id, mineWay(context)]] });
    }
    const untold = tale.stories.map((story, i) => ({ story, key: `road:${one.id}:${i}` })).filter(({ story, key }) => !heard.has(key) && isFitting(story, context));
    const pick = untold.find(({ story }) => isNews(story, context)) ?? untold[0];
    if (pick) {
      heard.add(pick.key);
      return say(pick.story);
    }
    return say({ lines: tale.idle[one.told++ % tale.idle.length] });
  }
}

/** Not in deep forest, and not where nobody goes who can help it. */
const isPleasant = ({ x, z }) => deepWood(x, z) < TOO_DEEP && creep(x, z) < 0.05 && Object.entries(SHUNNED).every(([id, far]) => distance({ x, z }, placeById(id)) > far);

/** True where nobody can be seen to appear. */
function isUnseen(spot, hero, look) {
  const gap = distance(spot, hero);
  if (gap > APPEARS.unseen) return true;
  const ahead = ((spot.x - hero.x) * look[0] + (spot.z - hero.z) * look[2]) / (gap * (Math.hypot(look[0], look[2]) || 1));
  return gap > APPEARS.least && (ahead < 0.1 || screen(hero, spot) > 0.55);
}

/** Roads that begin a little way off from where this one ends. */
function acrossTheSquare(road, here) {
  return LAND.roads.list.filter((other) => other !== road && other.points.length > 5).flatMap((other) => [0, other.points.length - 1].map((at) => ({ road: other, at })))
    .filter(({ road: other, at }) => distance(other.points[at], here) < SQUARE_ACROSS);
}

/** Inside the closest bush off the road, or else a spot well away from it. `behind` has room for a second one. */
function refugeFrom(one) {
  const turn = Math.random() * TAU;
  for (const far of [7, 11, 16, 22, 28]) {
    for (let i = 0; i < 12; i++) {
      const a = turn + (i / 12) * TAU;
      const [x, z] = [one.x + Math.sin(a) * far, one.z + Math.cos(a) * far];
      if (!inThicket(x, z) || deepWater(x, z)) continue;
      const [dx, dz] = [Math.sin(a), Math.cos(a)];
      const deep = deepWater(x + dx * 3, z + dz * 3) ? 0 : 1.6;
      return { x: x + dx * deep, z: z + dz * deep, behind: { x: x + dx * (deep + 1.1), z: z + dz * (deep + 1.1) } };
    }
  }
  const side = [1, -1].map((s) => ({ x: one.x + Math.sin(one.yaw + (s * TAU) / 4) * 24, z: one.z + Math.cos(one.yaw + (s * TAU) / 4) * 24 })).find(({ x, z }) => !deepWater(x, z));
  const spot = side ?? { x: one.x, z: one.z };
  return { ...spot, behind: { x: spot.x + BESIDE, z: spot.z } };
}
