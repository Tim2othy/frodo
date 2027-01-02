/**
 * The map: ink and watercolour on old paper. It starts with what people in Puddlewick know,
 * and a little hearsay in faint ink. The rest is drawn in as you walk.
 *
 * In src/ui/map/: `known.js` holds what you know, `lay.js` what the land looks like from far
 * away, `growth.js` which plant stands where, `ink.js` and `icons.js` how things are drawn,
 * `names.js` finds room for the lettering, and `paper.js` makes the sheet.
 */

import { clamp, lerp } from '../core/math.js';
import { hash2 } from '../core/rng.js';
import { BRIDGES, FERRY, FORDS, LAND, onCrossing, riverDistance, riverX } from '../world/land.js';
import { evenly, rounded } from '../world/lines.js';
import { HOME, PLACES, placeById } from '../world/places.js';
import { Growth } from './map/growth.js';
import { drawBeast, drawCross, drawFord, drawHorseshoe, drawIcon, drawShip, drawSmudge, drawSpan, extentOf, inkCity, inkHouse, inkVillage } from './map/icons.js';
import { BLUE, INK, RED, drawCoast, drawField, drawGlyph, drawRoads, drawWater, stroke } from './map/ink.js';
import { Known, SHEET } from './map/known.js';
import { Lay, allRivers } from './map/lay.js';
import { Names } from './map/names.js';
import { Paper } from './map/paper.js';

/** Places everyone in Puddlewick can point to. */
const KNOWN = new Set(['town', 'city', 'bridge', 'ferry', 'cottage', 'sitters', 'bench', 'falls']);
/** Who gets room for a name first, and the size of the letters. */
const RANKS = [['town', 21], ['city', 21], ['creepwood', 20], ['bridge', 15], ['cottage', 15], ['ferry', 15], ['gate', 15], ['halfway', 15], ['forge', 15]];
const COMMON = 14;

/** Pixels around what the map shows first. The top needs room for a name and a note. */
const FRAMING = { sides: 62, top: 92, bottom: 40 };
const REGION_INK = '#5f3219';
const ZOOM = { most: 3, first: [0.25, 0.64] };
/** How far the country may be drawn in from the edge of the sheet, in pixels. */
const EDGE = 70;
/** From this scale on you see single houses. */
const CLOSE = { town: 0.58, city: 0.42, farms: 0.26, spans: 0.2 };
/** What is drawn in the sea, and how large in metres. */
const AT_SEA = [{ draw: drawShip, x: -2620, z: -900, size: 210 }, { draw: drawBeast, x: -2590, z: 930, size: 300 }];
/** Names of wide stretches of land, along lines. */
const REGIONS = [
  { name: 'THE GRINDSTONES', size: 23, spread: 15, line: [[3690, 1900], [3600, 900], [3640, -200], [3600, -1400], [3660, -3000], [3640, -4000]] },
  { name: 'THE COLD SOUP', size: 15, spread: 9, line: [[-2580, 740], [-2640, 0], [-2580, -720]], seen: true },
];

export class WorldMap {
  constructor(canvas) {
    this.canvas = canvas;
    this.known = new Known();
    this.view = { x: 0, z: 0, scale: 0.72 };
    this.ink = new OffscreenCanvas(1, 1);
    this.washed = new OffscreenCanvas(1, 1);
    this.forget();
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.zoom(Math.exp(-clamp(event.deltaY, -60, 60) * 0.0025), event.offsetX, event.offsetY);
    }, { passive: false });
    canvas.addEventListener('pointermove', (event) => {
      if (!event.buttons) return;
      this.pan(-event.movementX / this.view.scale, -event.movementY / this.view.scale);
    });
  }

  /** Back to what everyone in Puddlewick knows. */
  forget() {
    this.#survey();
    this.known.startAtHome();
  }

  /** Looks the country over once, which takes a moment. */
  #survey() {
    if (this.lay?.roads === LAND.roads) return;
    this.lay = new Lay();
    this.growth = new Growth(this.lay);
    this.rivers = allRivers();
    // Nobody at home has seen the Mickle. They draw it roughly where it must be.
    const mickle = LAND.rivers.list[0].points;
    const guess = mickle.filter((_, i) => i % 55 === 0).map(({ x, z }, i) => ({ x: x + (hash2(i, 1, 60) - 0.5) * 420, z }));
    this.hearsay = evenly(rounded(guess));
  }

  reveal(x, z, radius) {
    this.known.reveal(x, z, radius);
  }

  knows(x, z) {
    return this.known.has(x, z);
  }

  /** Marks places you were told about, such as `['forge']`. */
  learn(ids) {
    this.known.learn(ids);
  }

  /** Copies everything from a mapmaker's good map. */
  study() {
    this.known.study();
  }

  pack() {
    return this.known.pack();
  }

  unpack(saved) {
    this.known.unpack(saved);
  }

  /** @param {number} [px] @param {number} [py] the point on the canvas that stays where it is */
  zoom(factor, px = this.size[0] / 2, py = this.size[1] / 2) {
    const { view } = this;
    const before = view.scale;
    view.scale = clamp(before * factor, this.#widest(), ZOOM.most);
    const shift = 1 / before - 1 / view.scale;
    this.pan((px - this.size[0] / 2) * shift, (py - this.size[1] / 2) * shift);
  }

  /** The scale at which the whole country fits on the sheet. */
  #widest() {
    const [left, top, right, bottom] = this.paper.window;
    return Math.min((right - left) / (SHEET.east - SHEET.west), (bottom - top) / (SHEET.south - SHEET.north)) * 0.97;
  }

  pan(x, z) {
    const { view, size } = this;
    // The sheet stays in the window: where it is narrower than that, it stays in the middle.
    const held = (at, least, most, across) => {
      const half = Math.min(across / 2 / view.scale - EDGE / view.scale, (most - least) / 2);
      return clamp(at, least + half, most - half);
    };
    view.x = held(view.x + x, SHEET.west, SHEET.east, size[0]);
    view.z = held(view.z + z, SHEET.north, SHEET.south, size[1]);
    this.draw();
  }

  /** @param {{hero, found:Set<string>, friendsWait:boolean, ponies:{x,z}|null, hunch:{x,z,far:number}|null}} marks what to show besides the land */
  open(marks) {
    Object.assign(this, marks);
    this.#survey();
    const { hero } = marks;
    Object.assign(this.view, { x: hero.x + 120, z: hero.z });
    if (marks.friendsWait && this.#fitSheet()) {
      // Show the whole way to them, whether you take the bridge or the ferry.
      const [left, top, right, bottom] = this.paper.window;
      const ends = [hero, { x: 0, z: 0 }, FERRY, placeById('cottage')];
      const [west, east] = [Math.min, Math.max].map((most) => most(...ends.map(({ x }) => x)));
      const [north, south] = [Math.min, Math.max].map((most) => most(...ends.map(({ z }) => z)));
      const scale = clamp(Math.min((right - left - FRAMING.sides * 2) / (east - west), (bottom - top - FRAMING.top - FRAMING.bottom) / (south - north)), ...ZOOM.first);
      Object.assign(this.view, { scale, x: (west + east) / 2, z: (north + south) / 2 - (FRAMING.top - FRAMING.bottom) / 2 / scale });
    }
    this.draw();
  }

  /** Keeps the canvas and the paper as large as they look on screen. Returns false while they are hidden. */
  #fitSheet() {
    const { canvas } = this;
    const { width, height } = canvas.getBoundingClientRect();
    if (width < 80 || height < 80) return false;
    const ratio = Math.min(2, devicePixelRatio || 1);
    this.size = [width, height];
    if (this.paper?.width === width && this.paper.height === height && this.paper.ratio === ratio) return true;
    this.paper = new Paper(width, height, ratio);
    for (const sheet of [canvas, this.ink]) Object.assign(sheet, { width: Math.round(width * ratio), height: Math.round(height * ratio) });
    return true;
  }

  draw() {
    if (!this.#fitSheet()) return;
    const { canvas, paper, size: [width, height] } = this;
    this.view.scale = Math.max(this.view.scale, this.#widest());
    const g = canvas.getContext('2d');
    g.setTransform(paper.ratio, 0, 0, paper.ratio, 0, 0);
    Object.assign(g, { lineCap: 'round', lineJoin: 'round', textAlign: 'center' });
    g.clearRect(0, 0, width, height);
    g.drawImage(paper.sheet, 0, 0, width, height);

    const [left, top, right, bottom] = paper.window;
    g.save();
    g.beginPath();
    g.rect(left, top, right - left, bottom - top);
    g.clip();
    this.#drawWashes(g);
    const places = this.#shownPlaces();
    const names = this.#letter(g, places);
    const growth = this.#growthInView(names);
    this.#drawHearsay(g, growth);
    this.#drawInk(growth);
    g.drawImage(this.ink, 0, 0, width, height);
    this.#drawMarks(g, places);
    names.write();
    g.restore();

    paper.drawFurniture(g, this.view);
    g.drawImage(paper.wear, 0, 0, width, height);
    this.#drawHero(g);
  }

  #at(x, z) {
    return [this.size[0] / 2 + (x - this.view.x) * this.view.scale, this.size[1] / 2 + (z - this.view.z) * this.view.scale];
  }

  /** The land in view, and some metres more on all sides. */
  #inView(more = 0) {
    const { size: [width, height], view: { x, z, scale } } = this;
    return { west: x - width / 2 / scale - more, east: x + width / 2 / scale + more, north: z - height / 2 / scale - more, south: z + height / 2 / scale + more };
  }

  /** Puts a picture of the whole country where it belongs. */
  #spread(g, picture) {
    const { scale } = this.view;
    g.drawImage(picture, ...this.#at(SHEET.west, SHEET.north), (SHEET.east - SHEET.west) * scale, (SHEET.south - SHEET.north) * scale);
  }

  #drawWashes(g) {
    const soft = this.known.soft();
    if (this.washedFrom !== soft.version || this.washedLay !== this.lay) {
      const { wash } = this.lay;
      Object.assign(this.washed, { width: wash.width, height: wash.height });
      const w = this.washed.getContext('2d');
      w.drawImage(wash, 0, 0);
      w.globalCompositeOperation = 'destination-in';
      w.drawImage(soft.canvas, 0, 0, wash.width, wash.height);
      Object.assign(this, { washedFrom: soft.version, washedLay: this.lay });
    }
    g.globalCompositeOperation = 'multiply';
    this.#spread(g, this.washed);
    g.globalCompositeOperation = 'source-over';
  }

  // ---- what is written where

  #shownPlaces() {
    const { known, found, friendsWait, view: { scale } } = this;
    const shown = PLACES.filter(({ id, x, z }) => found.has(id) || known.learned.has(id) || (KNOWN.has(id) && known.has(x, z)) || id === 'creepwood' || (id === 'cottage' && friendsWait));
    const grown = clamp(0.8 + scale * 0.3, 0.82, 1.25);
    return shown.map((place) => {
      const rank = RANKS.findIndex(([id]) => id === place.id);
      const close = scale > (CLOSE[place.id] ?? Infinity);
      // The raft belongs in the middle of the river.
      const [x, y] = this.#at(...(place.id === 'ferry' ? [FERRY.x, FERRY.z] : [place.x, place.z]));
      const [half, tall] = extentOf(place.icon).map((length) => length * grown);
      const around = close ? place.radius * scale * 0.8 : 0;
      return { place, x, y, close, grown, half: Math.max(half, around), tall: Math.max(tall, around), rank: rank < 0 ? RANKS.length : rank, letters: RANKS[rank]?.[1] ?? COMMON };
    }).sort((a, b) => a.rank - b.rank);
  }

  #letter(g, places) {
    const { view: { scale }, friendsWait, ponies, hunch, known } = this;
    const names = new Names(g, this.paper.window.map((edge, i) => edge + (i < 2 ? 3 : -3)));
    for (const box of this.paper.furniture) names.take(...box);
    for (const { place, x, y, half, tall } of places) if (place.icon !== 'wood') names.take(x - half, y - tall, x + half, y + Math.max(10, tall * 0.7));
    // Everything that is drawn takes its room before the first name.
    const notes = [];
    if (friendsWait) notes.push({ text: 'your friends are here', at: this.#crossAt(), half: 9, size: 15, below: -14, color: RED });
    if (ponies) notes.push({ text: 'ponies', at: this.#horseshoeAt(), half: 10, size: 14, below: 22, color: RED });
    if (hunch && !known.learned.has('forge')) notes.push({ text: 'a smith, about here?', at: this.#at(hunch.x, hunch.z), half: 12, size: COMMON, below: 24 });
    for (const { at: [x, y], half } of notes) names.take(x - half, y - half, x + half, y + half);
    const putPlace = ({ place, x, y, close, half, tall, letters }) => {
      const wood = place.icon === 'wood';
      const below = wood ? 6 : close ? place.radius * scale + 14 : Math.max(10, tall * 0.7) + letters * 0.9;
      names.put(place.name, x, y, letters, { below, beside: place.id === 'ferry' ? 34 * scale + 8 : half + 5, spread: wood ? 2 : 0 });
    };
    const first = places.filter(({ place }) => place.id === 'town' || place.id === 'cottage');
    first.forEach(putPlace);
    for (const { text, at, half, size, below, color } of notes) names.put(text, ...at, size, { below, beside: half + 5, color });
    places.filter((entry) => !first.includes(entry)).forEach(putPlace);
    if (scale > 1.2) names.put('home', ...this.#at(HOME.x, HOME.z + 7), 13, { below: 8 });
    this.#letterWater(names);
    for (const { name, size, spread, line, seen } of REGIONS) {
      const path = evenly(rounded(line.map(([x, z]) => ({ x, z })))).map(({ x, z }) => [...this.#at(x, z), 0, !seen || known.has(x, z)]);
      const letters = clamp(size * (0.75 + scale * 0.5), 13, 30);
      // On a small sheet the letters move together.
      [1, 0.5, 0.15].some((tight) => names.along(name, path, letters, { color: REGION_INK, spread: spread * tight * clamp(0.6 + scale, 0.7, 1.6) }));
    }
    if (this.found.has('halfway')) {
      const { x, z } = placeById('halfway');
      names.put('THE UNHEDGED', ...this.#at(x + 300, z - 330), 17, { below: 0, spread: 7, color: REGION_INK });
    }
    return names;
  }

  #letterWater(names) {
    const { view: { scale }, known } = this;
    if (scale > 0.3) for (const z of FORDS) if (known.has(riverX(z), z)) names.put('ford', ...this.#at(riverX(z), z), 13, { below: NaN, beside: 16 * scale + 6, color: BLUE });
    for (const { name, points, wide, arm } of this.rivers) {
      if (arm) continue;
      const great = name === 'the Sill' || name === 'the Mickle';
      const letters = great ? clamp(13 + scale * 5, 14, 19) : clamp(11 + scale * 4, 11.5, 15);
      const path = this.#pathOf(points, (i) => this.#waterWidth(wide(i)));
      if (!names.along(name, path, letters, { color: BLUE, spread: great ? 3 : 1.5 }) && name === 'the Mickle') {
        const guess = this.hearsay.map(({ x, z }) => [...this.#at(x, z), 6, !known.isNear(x, z)]);
        names.along(name, guess, letters, { color: 'rgba(61, 97, 115, 0.62)', spread: 3 });
      }
    }
  }

  // ---- the land

  #waterWidth = (wide) => Math.max(26 * wide * this.view.scale, 1.2 + 2.2 * wide);

  /** A river or road on the sheet: `[x, y, width, known]`, without points that are too close to matter. */
  #pathOf(points, widthAt = () => 0) {
    const every = Math.max(1, Math.round(3 / (8 * this.view.scale)));
    const path = [];
    for (let i = 0; i < points.length; i += every) {
      const { x, z } = points[i];
      path.push([...this.#at(x, z), widthAt(i), this.known.has(x, z)]);
    }
    const last = points.length - 1;
    if (last % every) path.push([...this.#at(points[last].x, points[last].z), widthAt(last), this.known.has(points[last].x, points[last].z)]);
    return path;
  }

  /** Cuts a path into the stretches that are in view. */
  #stretches(path) {
    const [width, height] = this.size;
    const far = 40;
    const runs = [];
    let run = null;
    path.forEach((point, i) => {
      const inside = [point, path[i + 1] ?? point, path[i - 1] ?? point].some(([x, y]) => x > -far && y > -far && x < width + far && y < height + far);
      if (!inside) run = null;
      else if (run) run.push(point);
      else runs.push(run = [point]);
    });
    return runs.filter((points) => points.length > 1);
  }

  /** Everything that grows or rises from the land in view, from north to south. It keeps clear of names. */
  #growthInView(names) {
    const { lay, known, view: { scale } } = this;
    const area = this.#inView(60 / scale);
    const within = ({ x, z }) => x > area.west && x < area.east && z > area.north && z < area.south + 60 / scale;
    const all = this.growth.in(area, scale);
    for (const { x, z, up, reign, rise } of [...lay.peaks, ...lay.hills].filter(within)) {
      const mountain = up > 130 && x > 3500;
      const wide = Math.min(reign, 900) * scale;
      if (wide < (mountain ? 15 : 34) || (!mountain && riverDistance(x, z) * scale < 18)) continue;
      const size = mountain ? clamp(wide * 0.85, 17, 88) * lerp(0.55, 1.1, clamp(up / 900, 0, 1)) : clamp(wide * 0.13, 6, 16) * lerp(0.7, 1.1, clamp(rise / 30, 0, 1));
      all.push({ kind: mountain ? 'peak' : 'hill', x, z: z + (size * 0.35) / scale, seed: hash2(x, z, 61), size });
    }
    return all.sort((a, b) => a.z - b.z).map((glyph) => {
      const [px, py] = this.#at(glyph.x, glyph.z);
      return { ...glyph, px, py, known: known.has(glyph.x, glyph.z), near: known.isNear(glyph.x, glyph.z) };
    }).filter(({ kind, px, py, size }) => !names.covers(px, py - (kind === 'peak' ? size * 0.5 : 0), Math.min(size, 16) * 0.45));
  }

  /** In faint ink: what everyone has heard of and nobody has seen. */
  #drawHearsay(g, growth) {
    for (const run of this.#stretches(this.hearsay.map(({ x, z }) => [...this.#at(x, z), 0, !this.known.isNear(x, z)]))) {
      let part = [];
      const flush = () => {
        if (part.length > 3) {
          stroke(g, part, 'rgba(96, 150, 165, 0.2)', 9);
          stroke(g, part, 'rgba(61, 97, 115, 0.45)', 1.5, [9, 7]);
        }
        part = [];
      };
      for (const point of run) {
        if (point[3]) part.push(point);
        else flush();
      }
      flush();
    }
    for (const glyph of growth) if (!glyph.known && glyph.z < SHEET.south && (glyph.kind === 'peak' || glyph.kind === 'gnarled')) drawGlyph(g, glyph, glyph.px, glyph.py, glyph.size, true);
  }

  /** Everything you know for certain goes on a layer of its own, which then fades out where your knowledge ends. */
  #drawInk(growth) {
    const { ink, paper, lay, view: { scale } } = this;
    const g = ink.getContext('2d');
    g.setTransform(paper.ratio, 0, 0, paper.ratio, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, ...this.size);
    g.lineCap = g.lineJoin = 'round';
    for (const run of this.#stretches(lay.coast.map(({ x, z }) => this.#at(x, z)))) drawCoast(g, run);
    if (scale > CLOSE.farms * 0.6) this.#drawFields(g);
    drawWater(g, this.rivers.flatMap(({ points, wide }) => this.#stretches(this.#pathOf(points, (i) => this.#waterWidth(wide(i))))));
    for (const z of FORDS) drawFord(g, this.#at(riverX(z), z), scale);
    g.lineCap = 'butt';
    drawRoads(g, LAND.roads.list.flatMap(({ points, size }) => this.#stretches(this.#pathOf(points)).map((path) => ({ path, size }))), scale);
    if (scale > CLOSE.spans) {
      for (const bridge of BRIDGES) {
        const ends = [-1, 1].map((side) => onCrossing(bridge, side * Math.max(bridge.halfLength, 7 / scale))).map(({ x, z }) => this.#at(x, z));
        drawSpan(g, ends, Math.max(2.6, (bridge.halfWidth + 0.6) * scale), bridge.kind === 'wood');
      }
    }
    g.lineCap = 'round';
    stroke(g, [-38, 38].map((along) => onCrossing(FERRY, along)).map(({ x, z }) => this.#at(x, z)), INK, 1);
    for (const { draw, x, z, size } of AT_SEA) draw(g, ...this.#at(x, z), clamp((size * scale) / 60, 0.55, 2.2));
    for (const glyph of growth) if (glyph.near) drawGlyph(g, glyph, glyph.px, glyph.py, glyph.size);
    if (scale > CLOSE.farms) {
      for (const { x, z, barn } of LAND.farms.list) {
        inkHouse(g, ...this.#at(barn.x, barn.z), clamp(4 * scale, 2.4, 14), '#8f6a48');
        inkHouse(g, ...this.#at(x, z), clamp(4.2 * scale, 2.8, 15), '#cba765');
      }
    }
    g.globalCompositeOperation = 'destination-in';
    this.#spread(g, this.known.soft().canvas);
  }

  #drawFields(g) {
    const { west, east, north, south } = this.#inView(40);
    for (const field of LAND.farms.fields) {
      if (field.x < west || field.x > east || field.z < north || field.z > south) continue;
      const [s, c] = [Math.sin(field.yaw), Math.cos(field.yaw)];
      const inside = (side, out) => this.#at(field.x + c * side * field.halfWide + s * out * field.halfDeep, field.z - s * side * field.halfWide + c * out * field.halfDeep);
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([side, out]) => inside(side, out));
      drawField(g, corners, field.crop, inside, field.halfWide * 2 * this.view.scale, field.halfDeep * 2 * this.view.scale);
    }
  }

  // ---- marks

  #drawMarks(g, places) {
    const { view: { scale }, hunch, known } = this;
    if (hunch && !known.learned.has('forge')) drawSmudge(g, ...this.#at(hunch.x, hunch.z), hunch.far * scale);
    for (const { place, x, y, close, grown } of [...places].reverse()) {
      if (!close) drawIcon(g, place.icon, x, y, grown);
      else (place.id === 'town' ? inkVillage : inkCity)(g, (...spot) => this.#at(...spot), scale);
    }
    if (this.friendsWait) drawCross(g, ...this.#crossAt());
    if (this.ponies) drawHorseshoe(g, ...this.#horseshoeAt());
  }

  #crossAt() {
    const { x, z } = placeById('cottage');
    const [px, py] = this.#at(x, z);
    return [px, py - 27];
  }

  /** Close to the cottage the ponies stand beside it. */
  #horseshoeAt() {
    const [x, y] = this.#at(this.ponies.x, this.ponies.z);
    const cottage = placeById('cottage');
    const [hx, hy] = this.#at(cottage.x, cottage.z);
    return Math.hypot(x - hx, y - hy) < 30 ? [hx + (x < hx ? -28 : 28), hy] : [x, y];
  }

  #drawHero(g) {
    const [x, y] = this.#at(this.hero.x, this.hero.z);
    const [left, top, right, bottom] = this.paper.window;
    if (x < left || y < top || x > right || y > bottom) return;
    g.save();
    g.translate(x, y);
    g.rotate(Math.PI - this.hero.yaw);
    g.setLineDash([]);
    g.fillStyle = RED;
    g.strokeStyle = '#f7ecd0';
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(0, -11);
    g.lineTo(7, 8);
    g.lineTo(0, 4);
    g.lineTo(-7, 8);
    g.closePath();
    g.stroke();
    g.fill();
    g.restore();
  }
}
