/**
 * Lays out the country on the plan: streams, crossings, roads, and where people live.
 *
 * Four roads leave Puddlewick. One goes north-west to the city. The main one crosses the
 * Sill and swings north and south on its way to the mountains, which lie behind a second
 * great river, the Mickle. There are only four ways over that one. From beyond it, roads go
 * on to the three ways through the mountains: the mine, the Cold Stair and the Gap.
 */

import { TAU, lerp, smoothstep } from '../core/math.js';
import { createRng, valueNoise } from '../core/rng.js';
import { CITY_STREETS, cityGate } from './city.js';
import { Farms } from './farms.js';
import {
  BOUNDS, BRIDGE, BRIDGES, CITY, CREEPWOOD, FALLS, FERRY, FORDS, LAND, TOWN, bog, creep, height, inland, isSea,
  SILL_SPRING, onCrossing, riverDistance, riverGap, riverX, roadEdge, sillWidth, spanRiver, wilds, woodland,
} from './land.js';
import { DENS, PADDOCK, WAITING, beside, placeById, settle } from './places.js';
import { MICKLE, MICKLE_WAYS } from './plan.js';
import { SPACING } from './lines.js';
import { CLEFT_MOUTH_X, DOOR_X, DOOR_Z, FOOT, GAP_Z, STAIR, cleftZ, crest, gapZ, lean } from './range.js';
import { Rivers, acrossRiver, crossingsOf, digMickle, digSill, digStreams, splitRiver } from './rivers.js';
import { Roads, Surveyor } from './roads.js';

/** For a road that should go on rather than turn back along itself. */
const ONWARD = 1.6;
/** From the middle of a river to where its bridge meets the road. */
const LANDING = { sill: 56, ferry: 78, mickle: 56, stream: 50 };

/** The first steps out of Puddlewick, between the houses. */
const GATES = {
  east: [[12, 0], [30, -2], [48, -4], [66, -4], [96, -4], [124, -4]],
  north: [[0, -12], [-4, -30], [-5, -62], [-5, -96], [-5, -124]],
  west: [[-12, 0], [-30, 3], [-46, 4], [-66, 4], [-96, 4], [-124, 4]],
  south: [[1, 12], [-1, 26], [-6, 40], [-10, 54], [-10, 66], [-10, 96], [-10, 124]],
};

/** What goes over each kind of water: a model, half its length and width, and how high it arches. */
const SPANS = {
  gate: { model: 'bridge', halfLength: 23, halfWidth: 2.3, rise: 2.4 },
  stream: { model: 'footbridge', halfLength: 12, halfWidth: 1.5, rise: 1 },
  wood: { model: 'logBridge', halfLength: 19, halfWidth: 0.95, rise: 0.5 },
};
SPANS.bandits = SPANS.goblins = SPANS.gate;
/** Streams narrower than this are waded, not bridged. */
const WADED = 0.4;

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function createCountry(seed) {
  const rng = createRng(Math.imul(seed, 7919) + 13);
  Object.assign(LAND, { salt: seed * 101, roads: null, rivers: null, sill: null, farms: null, pads: [] });
  BRIDGES.length = 1;
  spanRiver(BRIDGE, rng.range(-130, 130));
  spanRiver(FERRY, rng.range(500, 640));
  LAND.rivers = digRivers(rng);

  const layout = new Layout(rng);
  const gates = layout.leaveTown();
  const home = layout.homeCountry(gates);
  layout.cityRoads(gates, home);
  const ways = layout.overMickle();
  const east = layout.towardMountains(ways);
  Object.assign(east, layout.throughMountains(east));
  layout.tidy();
  LAND.roads = layout.roads;

  settlePeople(rng, home, ways, east);
  LAND.farms = layFarms(rng);
  digDens(rng);
}

function digRivers(rng) {
  const rivers = new Rivers(BOUNDS);
  // Where you cross, and where people live, rivers keep close to the course that was drawn.
  const calm = [BRIDGE, FERRY, FALLS, TOWN, CITY, CREEPWOOD, ...FORDS.map((z) => ({ x: riverX(z), z }))];
  const room = (x, z) => Math.min(...calm.map((spot) => smoothstep(40, 230, Math.hypot(x - spot.x, z - spot.z) - (spot.radius ?? 0))));
  const ways = (x, z) => 0.1 + 0.9 * Math.min(...MICKLE_WAYS.map((way) => smoothstep(60, 260, Math.abs(way.z - z))));
  const mickle = digMickle(rivers, ways);
  LAND.sill = digSill(rivers, riverX, SILL_SPRING, sillWidth, room);
  LAND.rivers = rivers;
  const closeTo = (list, far) => (x, z) => list.some((p) => Math.hypot(p.x - x, p.z - z) < far);
  const crossed = closeTo([BRIDGE, FERRY, FALLS, ...FORDS.map((z) => ({ x: riverX(z), z }))], 230);
  const settled = (x, z) => closeTo([TOWN], TOWN.radius + 130)(x, z) || closeTo([CITY], CITY.radius + 70)(x, z) || nearCreepwood(x, z);
  digStreams(rivers, { sill: LAND.sill.points, spring: (z) => crest(z) - 730 * lean(z), room: (x, z) => 0.25 + 0.75 * room(x, z) });

  // Side channels keep away from every place where you cross.
  const streams = rivers.list.slice(1);
  const free = (x, z) => !crossed(x, z) && !settled(x, z) && !isSea(x, z);
  splitRiver(rivers, rng, mickle.points, { name: MICKLE.name, many: 7, thin: 0.55, free: (x, z) => free(x, z) && MICKLE_WAYS.every((way) => Math.abs(way.z - z) > 210) });
  const sill = LAND.sill.points.filter((point) => point.z > SILL_SPRING + 900).map(({ x, z }) => ({ x, z, wide: 1 }));
  splitRiver(rivers, rng, sill, { name: 'the Sill', many: 6, thin: 0.5, free });
  for (const { name, points } of streams) splitRiver(rivers, rng, points, { name, many: 1, thin: 0.8, free });
  return rivers;
}

/** Builds the roads, one stretch after the other. */
class Layout {
  constructor(rng) {
    this.rng = rng;
    this.roads = new Roads(BOUNDS);
    this.surveyor = new Surveyor(this.roads, surveyed);
    /** Roads that only lead over a stream. */
    this.stubs = [];
    for (const river of LAND.rivers.list.slice(1)) if (!river.arm) this.#bridgeStream(river);
  }

  lay(points, size) {
    this.surveyor.lay(points, size, inland);
  }

  connect(from, to, size, share) {
    return this.surveyor.connect(from, to, size, inland, share);
  }

  near(x, z, reach = 90) {
    return levelSpot({ x, z }, reach, this.rng);
  }

  /** A spot for a house. No road may run over it or round its back. */
  site(x, z) {
    const place = this.near(x, z, 85);
    this.surveyor.close(place, 46);
    return place;
  }

  /** A track that ends at the door of such a house. */
  approach(from, place, door) {
    place.yaw = Math.atan2(from.x - place.x, from.z - place.z);
    const end = beside(place, 0, 52);
    this.lay([beside(place, 0, door), end], 'small');
    this.connect(from, end, 'small');
  }

  /** The road over a crossing. Later roads may use it. */
  #span(crossing, landing, size) {
    const ends = [-1, 1].map((side) => onCrossing(crossing, side * landing));
    this.lay([ends[0], onCrossing(crossing, 0), ends[1]], size);
    this.surveyor.link(...ends);
    return { west: ends[0], east: ends[1] };
  }

  #bridgeStream(river) {
    for (const crossing of crossingsOf(river, { every: 430, landing: LANDING.stream, rough: roughCrossing })) {
      this.#span(crossing, LANDING.stream, 'small');
      const road = this.roads.list[this.roads.list.length - 1];
      const bridge = crossing.wide > WADED ? { ...crossing, ...SPANS.stream } : null;
      if (bridge) BRIDGES.push(bridge);
      this.stubs.push({ road, bridge });
    }
  }

  /** Takes away the bridges that no road came to use. */
  tidy() {
    for (const { road, bridge } of this.stubs) {
      const ends = [road.points[0], road.points[road.points.length - 1]];
      const half = Math.floor(road.points.length / 2);
      const used = [[0, half - 1], [half + 1, road.points.length - 1]].every(([from, to]) => road.points.slice(from, to + 1).some((point) => this.roads.meeting(road, point).length));
      if (used && ends.length) continue;
      this.roads.drop(road);
      if (bridge) BRIDGES.splice(BRIDGES.indexOf(bridge), 1);
    }
  }

  // ---- out of the village, and over the Sill

  leaveTown() {
    const gates = {};
    for (const [way, points] of Object.entries(GATES)) {
      const corners = points.map(([x, z]) => ({ x, z }));
      this.lay(corners, way === 'west' ? 'small' : 'big');
      gates[way] = corners[corners.length - 1];
    }
    this.surveyor.close(TOWN, TOWN.radius + 16);
    gates.bridge = this.#span(BRIDGE, LANDING.sill, 'big');
    const ends = [-1, 1].map((side) => onCrossing(FERRY, side * LANDING.ferry));
    ends.forEach((end, i) => this.lay([end, onCrossing(FERRY, (i * 2 - 1) * FERRY.halfLength)], 'big'));
    gates.ferry = { west: ends[0], east: ends[1] };
    const fords = FORDS.map((z) => ({ x: riverX(z), z, yaw: TAU / 4 }));
    [gates.farFord, gates.ford] = fords.slice(0, 2).map((ford) => this.#span(ford, LANDING.sill, 'small'));
    return gates;
  }

  /** This side of the Sill, and on to the house where your friends are. */
  homeCountry(gates) {
    const { rng } = this;
    const east = this.near(rng.range(260, 340), rng.range(-70, 90), 50);
    const north = this.near(rng.range(-130, 60), rng.range(-460, -380));
    const south = this.near(rng.range(90, 230), rng.range(360, 440));
    const west = this.near(rng.range(-680, -520), rng.range(-170, 190));
    const sitters = this.site(rng.range(60, 300), rng.range(640, 730));
    const bench = coastAt(130);
    this.connect(gates.east, east, 'big');
    this.connect(east, gates.bridge.west, 'big');
    this.connect(gates.south, south, 'big', ONWARD);
    this.connect(south, gates.ferry.west, 'big');
    this.connect(gates.north, north, 'big');
    this.connect(north, gates.ford.west, 'small');
    this.connect(gates.west, west, 'small');
    this.connect(west, { x: bench.x + 17, z: bench.z }, 'small');
    this.approach(south, sitters, 11);
    this.connect(east, rng.chance(0.5) ? south : north, 'small');
    this.connect(west, rng.chance(0.5) ? south : north, 'small');
    this.connect(north, { x: FALLS.x - 50, z: FALLS.z + 40 }, 'small');
    this.connect(west, this.near(rng.range(-1250, -900), rng.range(700, 1300), 160), 'small');

    const first = this.near(rng.range(790, 850), BRIDGE.z + rng.range(-70, 70), 60);
    const ferryside = this.near(rng.range(830, 930), FERRY.z + rng.range(-60, 60), 60);
    this.connect(gates.bridge.east, first, 'big', ONWARD);
    this.connect(gates.ferry.east, ferryside, 'big');
    this.connect(ferryside, first, 'big');
    this.connect(gates.ford.east, first, 'small');
    this.home = { north, west, first, ferryside, sitters, bench, bridge: gates.bridge };
    return this.home;
  }

  /** The road to the city, and ways on from there. */
  cityRoads(gates, { north, west }) {
    const { rng } = this;
    for (const { points, size } of CITY_STREETS) this.lay(points, size);
    this.surveyor.close(CITY, CITY.radius + 16);
    const stops = [[0.3, 160], [0.68, 160]].map(([t, aside]) => this.near(lerp(north.x, CITY.x, t) + rng.range(-aside, aside), lerp(north.z, CITY.z, t) + rng.range(-aside, aside)));
    const line = [north, ...stops, cityGate('south')];
    for (let i = 0; i + 1 < line.length; i++) this.connect(line[i], line[i + 1], 'big', ONWARD);
    const moorZ = rng.range(-2900, -2500);
    const moorside = this.near(riverX(moorZ) - rng.range(450, 750), moorZ, 140);
    this.connect(cityGate('east'), moorside, 'small');
    this.connect(moorside, gates.farFord.west, 'small');
    const shore = coastAt(CITY.z + rng.range(-120, 120));
    this.connect(cityGate('west'), { x: shore.x + 25, z: shore.z }, 'small');
    this.connect(west, stops[0], 'small');
    this.farFord = gates.farFord.east;
  }

  // ---- over the Mickle

  /** The four ways over, each as `{kind, crossing, west, east}`. */
  overMickle() {
    const mickle = LAND.rivers.list[0];
    return Object.fromEntries(MICKLE_WAYS.map(({ kind, z }) => {
      const spots = mickle.points.map((_, i) => i).filter((i) => Math.abs(mickle.points[i].z - z) < 130).map((i) => acrossRiver(mickle.points, i));
      const rough = (spot) => roughCrossing(spot, LANDING.mickle);
      const best = spots.reduce((a, b) => (rough(a) < rough(b) ? a : b));
      const crossing = { ...best, ...SPANS[kind], kind };
      BRIDGES.push(crossing);
      // Nobody ever made a path to the fallen tree.
      const ends = kind === 'wood' ? {} : this.#span(crossing, LANDING.mickle, kind === 'gate' ? 'big' : 'small');
      return [kind, { kind, crossing, ...ends }];
    }));
  }

  /** The main road swings from side to side on its way to the mountains, and quieter ways run north and south of it. */
  towardMountains({ bandits, gate, goblins }) {
    const { rng } = this;
    const { first, ferryside } = this.home;
    const forge = this.site(rng.range(1080, 1240), rng.range(660, 820));
    const turn = rng.chance(0.5) ? 1 : -1;
    const swing = [[1290, 260, 400], [1740, 200, 420], [2520, 240, 620], [3060, 260, 620]];
    const stops = swing.map(([x, least, most], i) => this.near(x + rng.range(-60, 60), turn * (i % 2 ? -1 : 1) * rng.range(least, most)));
    // The road to the mine stops short of the cleft.
    const mouth = { x: CLEFT_MOUTH_X - 60, z: cleftZ(CLEFT_MOUTH_X - 60) };
    const main = [[first, stops[0]], [stops[0], stops[1]], [stops[1], gate.west], [gate.east, stops[2]], [stops[2], stops[3]], [stops[3], mouth]];
    for (const [from, to] of main) this.connect(from, to, 'big', ONWARD);

    const [low, lowFar, lowLast] = [[1540, 800, 1050], [2520, 900, 1250], [2950, 750, 1150]].map(([x, a, b]) => this.near(x + rng.range(-70, 70), rng.range(a, b)));
    this.connect(ferryside, low, 'small');
    this.connect(low, goblins.west, 'small');
    this.connect(goblins.east, lowFar, 'small');
    this.connect(lowFar, lowLast, 'small');
    this.connect(lowLast, stops[3], 'small');
    this.approach(ferryside, forge, 15);

    const [high, highFar, highLast] = [[1780, -1000, -760], [2560, -1100, -700], [3000, -1150, -700]].map(([x, a, b]) => this.near(x + rng.range(-60, 60), rng.range(a, b)));
    const moor = this.near(rng.range(850, 1100), rng.range(-2300, -1900), 140);
    this.connect(stops[1], high, 'small');
    this.connect(high, bandits.west, 'small');
    this.connect(bandits.east, highFar, 'small');
    this.connect(highFar, highLast, 'small');
    this.connect(highLast, stops[3], 'small');
    this.connect(high, moor, 'small');
    this.connect(moor, this.farFord, 'small');
    for (const [a, b] of [[stops[0], low], [stops[2], lowFar], [stops[2], highFar], [stops[1], low]]) if (rng.chance(0.6)) this.connect(a, b, 'small');
    // Tracks that lead nowhere in particular
    for (let i = 0; i < 5; i++) {
      const from = rng.pick([...stops, low, lowFar, lowLast, high, highFar, highLast, moor]);
      this.connect(from, this.near(from.x + rng.range(-420, 420), from.z + rng.range(-420, 420), 120), 'small');
    }
    return { stops, forge, main, lowLast };
  }

  // ---- into and over the mountains

  /** South through the forest to the Gap, over the Cold Stair, and down the far side of both. */
  throughMountains({ lowLast }) {
    const { rng } = this;
    const spot = (x, z) => this.near(x + rng.range(-70, 70), z + rng.range(-70, 70), 90);
    const withy = this.site(rng.range(2800, 2950), rng.range(4300, 4450));
    const door = { x: withy.x, z: withy.z - 52 };
    const [first, second, last] = [spot(2750, 2200), spot(3100, 3300), spot(3150, 5000)];
    this.connect(lowLast, first, 'big');
    this.connect(first, second, 'big');
    this.connect(second, door, 'big');
    this.lay([door, { x: withy.x, z: withy.z + 52 }], 'big');
    this.connect({ x: withy.x, z: withy.z + 52 }, last, 'big');

    const ends = [-1, 1].map((side) => crest(GAP_Z) + side * 980 * lean(GAP_Z));
    const gapRoad = Array.from({ length: 50 }, (_, i) => lerp(ends[0], ends[1], i / 49)).map((x) => ({ x, z: gapZ(x) }));
    this.lay(gapRoad, 'small');
    const [west, east] = [gapRoad[0], gapRoad[gapRoad.length - 1]];
    this.surveyor.link(west, east);
    this.connect(last, west, 'big');

    const stair = this.#climb(STAIR);
    const [foot, down] = [stair[0], stair[stair.length - 1]];
    const goatherd = this.site(foot.x - 110, foot.z - 70);
    this.approach(lowLast, goatherd, 12);
    this.connect(beside(goatherd, 0, 52), foot, 'small');
    this.connect(first, beside(goatherd, 0, 52), 'small');

    const beyond = this.near(crest(DOOR_Z) + 1120, DOOR_Z, 120);
    this.connect(east, down, 'small');
    this.connect(down, beyond, 'small');
    return { withy, goatherd, beyond };
  }

  /** A narrow path with its own heights, cut into the mountain. */
  #climb(corners) {
    const level = corners.map(({ x, z, y }) => ({ x, z, y: y ?? height(x, z) }));
    const points = level.slice(1).flatMap((b, i) => {
      const a = level[i];
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / SPACING);
      return Array.from({ length: steps }, (_, k) => ({ x: lerp(a.x, b.x, k / steps), z: lerp(a.z, b.z, k / steps), y: lerp(a.y, b.y, k / steps) }));
    });
    points.push(level[level.length - 1]);
    this.roads.add(points, 'small').shoulder = 11;
    return points;
  }
}

/** Where people live, and what they built. */
function settlePeople(rng, { bridge, first, sitters, bench }, { wood, bandits, gate, goblins }, { stops, forge, withy, goatherd, beyond }) {
  const pad = (at, radius) => LAND.pads.push({ x: at.x, z: at.z, radius, y: Math.max(3, height(at.x, at.z)) });
  const cottage = roadside(rng, bridge.east, first, 0.35, 0.9, 30);
  const halfway = roadside(rng, stops[2], stops[3], 0.3, 0.8, 18);
  // Both camps are on your side of the water, where everyone has to pass.
  const camp = { ...onCrossing(bandits.crossing, -LANDING.mickle - 8, 13), yaw: bandits.crossing.yaw };
  const hollow = { ...onCrossing(goblins.crossing, -LANDING.mickle - 12, 17), yaw: goblins.crossing.yaw };
  settle('bridge', BRIDGE);
  settle('ferry', onCrossing(FERRY, -FERRY.halfLength - 6));
  settle('mine', { x: DOOR_X, z: DOOR_Z });
  settle('beyond', beyond);
  settle('gap', { x: crest(GAP_Z), z: gapZ(crest(GAP_Z)) });
  settle('coldstair', STAIR[9]);
  // The goblins of the Gap sit beside the only way through.
  const gapCamp = { x: crest(GAP_Z) - 120, z: gapZ(crest(GAP_Z) - 120) + 26, yaw: Math.PI };
  settle('bench', bench);
  settle('gate', gate.crossing);
  settle('fallen', wood.crossing);
  for (const [id, at, radius] of [['sitters', sitters, 11], ['forge', forge, 12], ['cottage', cottage, 12], ['camp', camp, 9], ['goblins', hollow, 13], ['halfway', halfway, 11], ['withy', withy, 46], ['goatherd', goatherd, 11], ['gapcamp', gapCamp, 13]]) {
    settle(id, at);
    pad(at, radius);
  }
  Object.assign(WAITING[0], beside(cottage, 2.2, 5.2), { yaw: cottage.yaw + 0.5 });
  Object.assign(WAITING[1], beside(cottage, 4.4, 4.2), { yaw: cottage.yaw - 0.9 });
  Object.assign(PADDOCK, beside(cottage, 14, 4));
}

/** Farms line the roads around Puddlewick as far as Kettle Cottage, and the last mile to the city. */
function layFarms(rng) {
  const farms = new Farms();
  const cottage = placeById('cottage');
  const points = LAND.roads.list.filter(({ size }) => size === 'big').flatMap((road) => road.points.map((point, i) => ({ ...point, road, i })));
  const suits = (x, z) => roadEdge(x, z) > 3.2 && riverGap(x, z) > 30 && riverDistance(x, z) > 26 && bog(x, z) < 0.05 && height(x, z) > 2.5
    && Math.hypot(x - TOWN.x, z - TOWN.z) > TOWN.radius + 10 && Math.hypot(x - CITY.x, z - CITY.z) > CITY.radius + 12 && gap({ x, z }, cottage) > 34 && gap({ x, z }, placeById('sitters')) > 40;
  const plots = [
    [TOWN, 105, 330, 7], [BRIDGE, 60, 260, 4], [FERRY, 70, 300, 4], [TOWN, 330, 800, 4], [CITY, 150, 700, 6],
  ];
  for (const [middle, least, most, many] of plots) {
    const along = points.filter((point) => gap(point, middle) > least && gap(point, middle) < most);
    for (let n = 0; n < many && along.length; n++) {
      let [best, lowest] = [null, 9];
      for (let i = 0; i < 70; i++) {
        const { road, i: at, x, z } = rng.pick(along);
        const [a, b] = [road.points[Math.max(0, at - 1)], road.points[Math.min(road.points.length - 1, at + 1)]];
        const out = Math.atan2(b.x - a.x, b.z - a.z) + (rng.chance(0.5) ? 1 : -1) * TAU / 4;
        const spot = { x: x + Math.sin(out) * 19, z: z + Math.cos(out) * 19, yaw: out + TAU / 2 };
        const side = rng.chance(0.5) ? 1 : -1;
        if (!suits(spot.x, spot.z) || farms.list.some((farm) => gap(farm, spot) < 75)) continue;
        const farm = farms.plan(spot, side, suits);
        if (!farm) continue;
        const bad = farm.fields.reduce((sum, field) => sum + unevenness(field.x, field.z, field.halfDeep), 0) / farm.fields.length + unevenness(spot.x, spot.z, 6) - farm.fields.length * 2;
        if (bad < lowest) [best, lowest] = [farm, bad];
      }
      if (!best) continue;
      farms.add(best);
      LAND.pads.push({ x: best.x, z: best.z, radius: 7, y: Math.max(3, height(best.x, best.z)) });
    }
  }
  farms.trim((x, z) => roadEdge(x, z) > 2.6);
  for (const { barn } of farms.list) LAND.pads.push({ ...barn, radius: 5.5, y: Math.max(3, height(barn.x, barn.z)) });
  return farms;
}

/** Trolls sleep in the wild country, away from houses, and now and then close to a road. */
function digDens(rng) {
  DENS.length = 0;
  for (let i = 0; i < 1500 && DENS.length < 11; i++) {
    const den = { x: rng.range(700, 3450), z: rng.range(-3600, 2100), yaw: rng.range(0, TAU) };
    if (i % 3 === 0) Object.assign(den, { x: rng.range(-900, 500), z: rng.range(-3300, -1100) });
    if (DENS.length >= 7) Object.assign(den, { x: rng.range(2500, 3450), z: rng.range(2400, 5200) });
    const { x, z } = den;
    const road = roadEdge(x, z);
    const fits = wilds(x, z) > 0.45 && road > 24 && (DENS.length % 2 || road < 44) && riverDistance(x, z) > 55 && creep(x, z) === 0 && !nearCreepwood(x, z) && bog(x, z) < 0.05
      && height(x, z) > 4 && height(x, z) < 150 && unevenness(x, z, 9) < 5 && DENS.every((other) => gap(other, den) > 650) && LAND.pads.every((other) => gap(other, den) > 240);
    if (fits) DENS.push(den);
  }
}

/** How steep and high the banks of a crossing are. */
function roughCrossing(crossing, landing) {
  const at = [-1, -0.6, 0.6, 1].map((t) => onCrossing(crossing, t * landing));
  const ups = at.map(({ x, z }) => height(x, z));
  const blocked = at.some(({ x, z }, i) => (i % 3 === 0 && riverDistance(x, z) < landing * 0.8) || nearCreepwood(x, z) || isSea(x, z));
  return Math.max(...ups) - Math.min(...ups) + Math.max(0, Math.max(...ups) - 12) + (blocked ? 100 : 0);
}

/** Dry land just above the beach. */
function coastAt(z) {
  let x = -1300;
  while (x > BOUNDS.west && height(x, z) > 1) x -= 6;
  return { x: x + 24, z };
}

const nearCreepwood = (x, z) => Math.hypot(x - CREEPWOOD.x, z - CREEPWOOD.z) < CREEPWOOD.radius + 40;

/** How close to the middle of the closest river nobody can build. */
const waterside = (x, z) => 24 + 15 * (riverDistance(x, z) / Math.max(riverGap(x, z), 0.01));

/** What the surveyor asks about a spot. */
function surveyed(x, z) {
  const y = height(x, z);
  const blocked = riverDistance(x, z) < waterside(x, z) || y < -1.5 || y > 300 || nearCreepwood(x, z) || (Math.abs(x - crest(z)) < (FOOT - 150) * lean(z) && Math.abs(z - gapZ(x)) > 90);
  // A little whim, so that no road is quite the shortest.
  const whim = valueNoise(x / 190, z / 190, LAND.salt + 61) * 1.6;
  return { y, toil: blocked ? Infinity : 1 + whim + bog(x, z) * 14 + woodland(x, z) * 1.2 };
}

/** How uneven the land is around a spot, in metres. */
function unevenness(x, z, reach = 10) {
  const around = [[reach, 0], [-reach, 0], [0, reach], [0, -reach]].map(([dx, dz]) => height(x + dx, z + dz));
  return Math.max(...around) - Math.min(...around);
}

/** A flat, dry spot close to a point. */
function levelSpot({ x, z }, reach, rng) {
  let [best, least] = [{ x, z }, Infinity];
  // If nothing near is any good, look further afield.
  for (let i = 0; i < 26 || (least > 14 && i < 140); i++) {
    const a = rng.range(0, TAU);
    const far = Math.sqrt(rng.next()) * reach * (1 + Math.floor(i / 26) * 0.5);
    const at = { x: x + Math.sin(a) * far, z: z + Math.cos(a) * far };
    const bad = unevenness(at.x, at.z) + bog(at.x, at.z) * 40 + (height(at.x, at.z) < 2 ? 40 : 0) + woodland(at.x, at.z) * 2
      + 60 * (1 - smoothstep(60, 110, riverDistance(at.x, at.z))) + (nearCreepwood(at.x, at.z) ? 60 : 0);
    if (bad < least) [best, least] = [at, bad];
  }
  return best;
}

/** A spot beside the big road between two of its stops, with `yaw` toward the road. */
function roadside(rng, from, to, least, most, off) {
  let [best, lowest] = [null, Infinity];
  for (let i = 0; i < 60; i++) {
    const t = rng.range(least, most);
    const aim = { x: lerp(from.x, to.x, t), z: lerp(from.z, to.z, t) };
    // The road bends, so look for it around the straight line.
    const points = LAND.roads.list.filter((road) => road.size === 'big').flatMap((road) => road.points);
    const at = points.reduce((a, b) => (Math.hypot(a.x - aim.x, a.z - aim.z) < Math.hypot(b.x - aim.x, b.z - aim.z) ? a : b));
    const a = rng.range(0, TAU);
    const spot = { x: at.x + Math.sin(a) * off, z: at.z + Math.cos(a) * off, yaw: a + TAU / 2 };
    const way = LAND.roads.near(spot.x, spot.z);
    if (!way || way.gap < off * 0.85) continue;
    const bad = unevenness(spot.x, spot.z, 8) + bog(spot.x, spot.z) * 40 + (riverDistance(spot.x, spot.z) < 75 ? 30 : 0) + woodland(spot.x, spot.z) * 3;
    if (bad < lowest) [best, lowest] = [spot, bad];
  }
  return best ?? { ...to, yaw: 0 };
}
