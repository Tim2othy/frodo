/** Ties the systems together. Rules live in the systems, not here. */

import { TAU, clamp, damp, dampAngle, distance, placed } from './core/math.js';
import { Input } from './core/input.js';
import { NEAR_WAYS, RIVER_REMARKS } from './content/river.js';
import { NEIGHBOURS, SIGNED, SIGNS } from './content/village.js';
import { MOUNTAIN_FOLK } from './content/mountains.js';
import { TEST_SPOTS } from './systems/testing.js';
import { CAVE_ENTRY, CAVE_EXIT, CAVE_RUBBLE, underground } from './world/caves.js';
import { FRIEND_TALK, HERMIT, INTRO, NAMES, REMARKS, SCENES, SMITH, VILLAGERS } from './content/talk.js';
import { FIGURES, poseFigure } from './actors/figures.js';
import { FRIENDS, Party } from './actors/party.js';
import { ROLES } from './online/wire.js';
import { Renderer } from './gfx/renderer.js';
import { nightAt, skyAt } from './gfx/sky.js';
import { Bag } from './systems/bag.js';
import { CAMP_REACH, Camp, FIREWOOD } from './systems/camp.js';
import { choicesNow } from './systems/choices.js';
import { Citizens } from './systems/citizens.js';
import { Clock } from './systems/clock.js';
import { Creepwood } from './systems/creepwood.js';
import { Farmhands } from './systems/farmhands.js';
import { Ferry } from './systems/ferry.js';
import { GOBLIN_PRICE, Goblins } from './systems/goblins.js';
import { Guard } from './systems/guard.js';
import { bearings } from './systems/hearsay.js';
import { Hunger } from './systems/hunger.js';
import { CREAK, Mickle } from './systems/mickle.js';
import { Mire, firmGround } from './systems/mire.js';
import { Necklace } from './systems/necklace.js';
import { Bandits, Grubkins } from './systems/rascals.js';
import { STRIKE_AGAIN, SWING_TIME } from './systems/skirmish.js';
import { loadJourney, loadSettings, saveJourney, saveSettings } from './systems/save.js';
import { Sound } from './systems/sound.js';
import { HOOFBEATS, Threshers } from './systems/threshers.js';
import { Tread } from './systems/tread.js';
import { Trolls } from './systems/trolls.js';
import { Travellers } from './systems/travellers.js';
import { VillageLife } from './systems/villagelife.js';
import { Weariness } from './systems/weariness.js';
import { Wolves } from './systems/wolves.js';
import { Company, invitation } from './online/company.js';
import { Dialogue, Hud, Menus } from './ui/hud.js';
import { WorldMap } from './ui/map.js';
import { Wheel, wheelWords } from './ui/wheel.js';
import { furnish } from './world/furnish.js';
import { BUNDLE, goblinHeap } from './world/hollow.js';
import { SIGNPOSTS } from './world/village.js';
import { inThicket } from './world/cover.js';
import { INN_DOOR } from './world/city.js';
import { createCountry } from './world/country.js';
import { BOUNDS, CITY, FERRY, LAND, SQUARES, bog, deepWood, ground, isSea, onBridge, riverDistance, riverX, wilds } from './world/land.js';
import { TOOLS } from './actors/chores.js';
import { NO_SHADOW, SCENERY, WARP, WEAPONS } from './world/models.js';
import { drawMotes } from './world/motes.js';
import { BED, HOME, PADDOCK, PLACES, WAITING, beside, placeAt, placeById } from './world/places.js';
import { EDITION, SEED } from './world/plan.js';
import { inRange } from './world/range.js';
import { DECKS } from './world/raft.js';
import { paintWater } from './world/rivers.js';
import { Scatter } from './world/scatter.js';
import { Terrain } from './world/terrain.js';
import { ROOMS, roomAt, roomGap } from './world/walls.js';

const DETAIL = { low: [3, 0.35], medium: [5, 0.75], high: [7, 1] };
const TALES = {
  together: ['Four of Us', 'Brindle and Fig were waiting at Kettle Cottage, with all four ponies.'],
  thresher: ['Straw on the Wind', 'A rider of bound straw came hunting after the moths.'],
  river: ['Wet Straw', 'It chased us to the water and could go no further.'],
  pruned: ['Snip', 'The Creepwood closed in. Marrable the Pruner cut us out of it.'],
  bandits: ["The Ha'penny Toll", 'Three bandits, one stick, and a matter of apples.'],
  grubkins: ['Potatoes With Teeth', 'Grubkins came out of the grass for the apples.'],
  wolves: ['Teeth Between the Trees', 'Wolves walked round us in the deep forest, and thought about it.'],
  swords: ['Four Short Swords', 'Wendle Clinker lent us iron, and some arithmetic.'],
  fight: ['Cutlery', "We stood our ground against Ha'penny Joss."],
  hermit: ['The Last Lit Window', 'Quill of Halfway knew the necklace, and knew my aunt.'],
  ferry: ['Hand Over Hand', 'We pulled ourselves across the Sill on a raft. Nobody fell in.'],
  mire: ['Ground That Is Not', 'We found out which parts of a bog are bog.'],
  city: ['Four Hundred Lamps', 'We queued at the gate of Lanthorn. There was nobody else in the queue.'],
  map: ['The Country, by Hearsay', 'Ottoline Quire has drawn all of it and been to none of it. She gave us her good copy.'],
  trolls: ['A Boulder That Snores', 'Trolls sleep by day and walk by night. This one had moss on it, and opinions about cheese.'],
  goblins: ['Twelve Hands', 'The goblins of Gnawbone Hollow took an interest in our bags.'],
  mine: ['A Moth-Shaped Keyhole', 'We found the copper door, and the necklace opened it.'],
  caves: ['Under the Mountain', 'We went in by torchlight. Two caves, and a fall of rock.'],
  withy: ['Seven Roofs', 'There is a town in the middle of the southern forest, and it has bread.'],
  stair: ['Snow and Teeth', 'We went up the Cold Stair, where the ponies would not look down.'],
  gap: ['The Low Way', 'We went round by the Gap, where the mountains sit down.'],
};
const EYE_HEIGHT = 0.85;
/** How far the camera stays above the ground. */
const CAMERA_ABOVE = 0.7;
/** The edges of the picture turn blue below this much breath. */
const TIRED = 0.2;
/** Mats in the colours of their owners. */
const MAT_COLORS = { pell: [0.36, 0.62, 0.58], tansy: [0.85, 0.58, 0.3], brindle: [0.5, 0.43, 0.65], fig: [0.55, 0.68, 0.36] };
/** A pony's bags can be reached from this far. */
const SADDLE_REACH = 7;
/** Close enough to a fire to warm your food. */
const FIRESIDE = 6;
/** Metres between complaints about the distance. */
const LONG_TRIP = 1100;
/** How wrong your idea of where the smith lives can be, in metres. */
const HUNCH = { off: 190, far: 270 };
/** Where the ponies graze when everyone is at home. */
const HOME_PADDOCK = { x: 20, z: 78 };
/** How the camera treats a cave: like a small room. */
const CAVERN = { radius: 3.6 };
/** Seconds one torch burns. */
const TORCH_SECONDS = 180;
/** Until your friends have joined you, ponies further away than this are not worth calling. */
const PONIES_APART = 60;
/** A click this long before you can strike again still counts. */
const EARLY_CLICK = 0.3;
/** With swords out, nobody who is after you gets closer than this without a fight. */
const DRAW_AT = 5;
/** How many blocks a troll's fists count for. */
const FISTS = 3;
/** A sword stays in your hand this long after a swing. */
const SHEATHE = 4;
/** Hours your clock may differ from the host's. */
const CLOCK_SLIP = 0.05;
/** How long each loading frame may take. */
const LOAD_MS = 60;
/** Metres per pixel in the pictures of the country that the land shader reads. */
const ROAD_PIXEL = 2.5;
const WATER_PIXEL = 5;

function newHunch() {
  const a = Math.random() * TAU;
  const off = Math.sqrt(Math.random()) * HUNCH.off;
  return [Math.round(Math.sin(a) * off), Math.round(Math.cos(a) * off)];
}

const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

export class Game {
  mode = 'title';
  time = 0;
  fadeUp = 1;
  hurtGlow = 0;
  calmFor = 20;
  camera = { yaw: -Math.PI / 2, pitch: 0.2, far: 8.5, shown: 8.5 };
  story = { flags: {}, found: new Set(), heard: new Set(), tales: [] };

  constructor(canvas) {
    this.renderer = new Renderer(canvas);
    this.input = new Input(canvas);
    this.settings = loadSettings();
    this.sound = new Sound();
    this.#makeBatches();
    this.scatter = new Scatter(this.batches);
    this.terrain = new Terrain(this.renderer.gl);
    this.grow(SEED);
    this.party = new Party((x, z) => this.#solidsNear(x, z));
    this.hud = new Hud();
    this.dialogue = new Dialogue(() => this.sound.talk());
    this.map = new WorldMap(document.querySelector('#map canvas'));
    this.company = new Company({
      onWorld: (world) => this.#arrive(world), onArrive: (name) => this.#joined(name), onLeave: (name) => this.#parted(name),
      onLost: (why) => this.#cutOff(why), onProblem: (text) => this.hud.remark(null, text),
    });
    this.wheel = new Wheel((id) => this.#choose(id));
    this.menus = new Menus({
      input: this.input, settings: this.settings,
      onNew: () => this.begin(null), onContinue: () => this.begin(loadJourney()),
      onResume: () => this.#setMode('play'), onQuit: () => this.#quit(),
      spots: TEST_SPOTS, onTest: (id, options) => this.test(id, options),
      onSettings: (change) => this.#applySettings(change),
      onInvite: Company.possible ? () => this.#invite() : null, onJoin: invitation() && Company.possible ? () => this.#knock() : null,
    });
    this.#reset();
    this.#applySettings({});
    addEventListener('resize', () => {
      this.renderer.resize();
      if (this.mode === 'map') this.map.draw();
    });
    addEventListener('pagehide', () => this.save());
  }

  /** Lays out the country. The land itself is built by `load`. Other seeds are only for testing. */
  grow(seed) {
    this.seed = seed;
    this.ready = false;
    createCountry(seed);
    const { roads, rivers, farms } = LAND;
    this.renderer.setCountry({
      roads: roads.paint(ROAD_PIXEL, SQUARES), bounds: BOUNDS, city: CITY,
      water: paintWater(rivers, WATER_PIXEL, { sill: LAND.sill.points, sea: isSea, fields: farms.fields, fieldAt: (x, z) => farms.at(x, z) }),
    });
    this.fixtures = furnish(this.batches);
    this.terrain.clear();
    this.scatter.clear();
  }

  /** Builds land for a moment. Returns true when the first view is complete. */
  load() {
    const until = performance.now() + LOAD_MS;
    let ready = false;
    while (!ready && performance.now() < until) ready = this.terrain.update(this.#eye(), 4);
    this.menus.loading(ready ? '' : `Growing the world: ${this.terrain.tiles.size} fields`, ready);
    this.ready = ready;
    if (!ready) return false;
    this.menus.title(true, Boolean(loadJourney()));
    return true;
  }

  /** `quiet` leaves out the opening talk. */
  begin(journey, quiet = false) {
    this.sound.start();
    this.sound.setVolume(this.settings.volume);
    this.#reset();
    if (journey) this.#restore(journey);
    this.menus.title(false);
    this.hud.show(true);
    this.#setMode('play');
    this.hintsUntil = this.time + 45;
    if (!journey && !quiet) this.#say(INTRO);
  }

  /** A journey from the Test menu: everyone together at one spot. It is never saved. */
  test(id, { map, night }) {
    this.begin(null, true);
    this.testing = true;
    const { party, bag } = this;
    Object.assign(this.story.flags, { together: true, swords: true, wheel: true, ate: true });
    for (const { name } of WAITING) {
      party.join(name, { x: HOME.x, z: HOME.z, yaw: 0 });
      bag.unpack(name);
    }
    for (const [item, many] of [['apple', 4], ['bread', 4], ['cheese', 3], ['wood', 6]]) bag.add(item, many);
    this.clock = new Clock(night ? 23 : 11);
    const { at, look } = TEST_SPOTS.find((spot) => spot.id === id).go();
    const yaw = Math.atan2(look.x - at.x, look.z - at.z);
    const mine = placeById('mine');
    const graze = underground(at.x) ? { x: mine.x - 8, z: mine.z } : { x: at.x - Math.sin(yaw) * 5, z: at.z - Math.cos(yaw) * 5 };
    party.herd.settle(graze);
    party.moveTo(at.x, at.z, yaw);
    this.camera.yaw = yaw + Math.PI;
    this.wake = underground(at.x) ? graze : { x: at.x, z: at.z };
    if (!map) return;
    this.map.study();
    this.#learn(PLACES.map((place) => place.id));
  }

  save() {
    if (this.mode === 'title' || this.testing || this.visiting) return;
    const { hero } = this.party;
    // From the caves you come back to the door.
    const mine = placeById('mine');
    const { x, z } = underground(hero.x) ? { x: mine.x - 3, z: mine.z } : hero;
    saveJourney({
      seed: this.seed, edition: EDITION, x, z, yaw: hero.yaw, hour: this.clock.hour, day: this.clock.day, hearts: this.hearts,
      pockets: this.bag.pockets, packs: this.bag.packs, saddle: this.bag.saddle, awake: this.weariness.awake, hunger: this.hunger, friends: [...this.party.friends.map((f) => f.name), ...this.party.lent],
      ponies: this.party.herd.ponies.map(({ owner, x, z, yaw }) => ({ owner, x, z, yaw })),
      wake: this.wake, camp: this.camp?.pack() ?? null, flags: this.story.flags, found: [...this.story.found], heard: [...this.story.heard],
      tales: this.story.tales, map: this.map.pack(), ferry: this.ferry.pack(), mickle: this.mickle.pack(),
      bandits: this.bandits.mood === 'friendly', trolls: this.trolls.pack(), goblins: this.goblins.pack(), gapGoblins: this.gapGoblins.pack(),
    });
  }

  update(dt) {
    this.time += dt;
    const { input, party } = this;
    this.terrain.update(this.#eye(), 1);
    this.scatter.update(party.hero.x, party.hero.z);
    this.fixtures.city.show(party.hero);
    this.#menuKeys(dt);
    if (this.mode === 'play') this.dialogue.update(dt, input, party.hero);
    if (!['title', this.company.on ? null : 'pause'].includes(this.mode)) this.#play(dt);
    this.#keepCompany(dt);
    if (this.mode === 'title') this.camera.yaw += dt * 0.03;
    this.hurtGlow = damp(this.hurtGlow, 0, 1.6, dt);
    this.#moveCamera(dt);
    input.endFrame();
  }

  render() {
    const { renderer, batches, party, necklace } = this;
    const { hero } = party;
    const hour = this.mode === 'title' ? 18.3 : this.clock.hour;
    const night = nightAt(hour);
    for (const batch of this.moving) batch.clear();
    renderer.dots.clear();
    const lamps = this.fixtures.lights.filter((l) => (!l.night || night > 0.3) && Math.hypot(l.x - hero.x, l.z - hero.z) < 90)
      .map((l) => ({ ...l, color: l.color.map((c) => c * (l.night ? night : 1) * (1 + Math.sin(this.time * 9 + l.x) * 0.04)) }));

    if (this.torch > 0) {
      const flicker = 1 + Math.sin(this.time * 13) * 0.07;
      const [x, z] = [hero.x + Math.sin(hero.yaw + 0.9) * 0.45, hero.z + Math.cos(hero.yaw + 0.9) * 0.45];
      lamps.unshift({ x, y: hero.y + 2.2, z, reach: 17, color: [2.5, 1.5, 0.65].map((c) => c * flicker) });
      renderer.dots.add(x, hero.y + 1.5, z, 0.12 * flicker, 1, 0.65, 0.2);
    }

    const indoors = this.mode === 'title' ? null : roomAt(hero);
    for (const room of ROOMS) if (room !== indoors) batches[room.roof].add(placed(room.x, ground(room.x, room.z), room.z, room.door));
    if (this.mode !== 'title') {
      const [you, ...friends] = this.#figures();
      party.draw(batches, [{ ...you, alpha: 1 - necklace.veil * 0.62 }, ...friends, ...this.company.others.figures], this.dialogue.speaker, this.time);
    }
    this.#drawFolk();
    for (const life of this.#company()) life.draw(batches, hero, lamps, night > 0.3);
    this.threshers.draw(batches, lamps);
    this.creepwood.draw(batches, this.time, lamps);
    this.ferry.draw(batches, lamps, night);
    this.mickle.draw(batches);
    this.bandits.draw(batches, hero);
    this.grubkins.draw(batches);
    this.trolls.draw(batches, hero);
    this.goblins.draw(batches, hero);
    this.gapGoblins.draw(batches, hero);
    this.wolves.draw(batches, renderer.dots, hero, night);
    if (this.camp) this.#drawCamp(lamps);
    necklace.draw(renderer.dots, hero, this.time);
    if (necklace.moths > 0.05) lamps.push({ x: hero.x, y: hero.y + 1.2, z: hero.z, reach: 4 + necklace.moths * 7, color: [0.5, 0.55, 0.9].map((c) => c * necklace.moths) });
    this.fixtures.city.glimmer(renderer.dots, hero, this.time, night);
    drawMotes(renderer.dots, hero, this.time, night, { chimneys: this.fixtures.chimneys, fires: this.#fires() });

    this.hud.follow(this.#headOf(this.hud.speaker));
    const dark = underground(hero.x);
    const black = [0, 0, 0];
    const sky = dark ? { ...skyAt(12), uSunColor: black, uZenith: black, uFogColor: black, uFogSun: black, uSky: [0.035, 0.035, 0.055], uBounce: [0.025, 0.022, 0.02], uFog: 1 / 90, uNight: 0, uGlow: 0.5 } : skyAt(hour);
    renderer.draw({ eye: this.#eye(), forward: this.look }, sky, {
      terrain: this.terrain, focus: [hero.x, hero.y + 1, hero.z], feet: [hero.x, hero.y, hero.z], lamps, time: this.time,
      mist: this.creepwood.gloom * 0.016 + this.creepwood.dread * 0.05,
      seeThrough: this.mode !== 'title',
      effects: { uHidden: necklace.veil, uDread: Math.max(this.creepwood.dread, this.fear), uHurt: this.hurtGlow, uTired: this.tired, uHungry: this.hungry, uShade: this.fadeUp },
    });
  }

  /** The fight that goes on now, whoever it is with. */
  get skirmish() {
    return this.bandits.skirmish ?? this.goblins.skirmish ?? this.gapGoblins.skirmish ?? this.trolls.skirmish;
  }

  get swinging() {
    return this.time - this.swungAt < SWING_TIME;
  }

  /** You and the friends you lead, ready to be drawn or told to other players. */
  #figures() {
    const { guard, skirmish } = this;
    const figures = this.party.figures({
      armed: Boolean(this.story.flags.swords), fighters: skirmish?.people ?? this.wolves.guards,
      drawn: this.time - this.swungAt < SHEATHE || guard.shown > 0.05, facing: this.facing,
      pose: { blow: this.swinging ? (this.time - this.swungAt) / SWING_TIME : 0, slash: this.slash, guard: guard.shown, flinch: skirmish?.people[0].flinch ?? 0 },
    });
    figures[0].hidden = this.necklace.worn;
    return figures;
  }

  /** The two lots of goblins. */
  get bands() {
    return [this.goblins, this.gapGoblins];
  }

  /** True while somebody is after you who could be right behind you. Threshers and wolves have rules of their own. */
  get hunted() {
    return ['chasing', 'fighting'].includes(this.bandits.mood) || this.bands.some((band) => band.hunting) || this.trolls.hunting;
  }

  // ---- one step of play

  /** Only Esc stops time. Behind the map, the bag, the ring and every talk the game goes on. */
  #play(dt) {
    const { input, party, necklace, clock } = this;
    const { hero } = party;
    const talking = this.dialogue.open;
    const held = this.busy || this.creepwood.mood === 'caught';
    /** Whether keys move you. With the map in your hands you stand still. */
    const free = !held && this.mode === 'play';
    if (!held) {
      const hours = clock.update(dt);
      this.weariness.update(hours);
      this.hunger.update(hours, clock.hour);
    }
    /** In the caves nothing from outside can reach you. */
    const below = underground(hero.x);
    if (this.torch > 0) {
      this.torch -= dt;
      if (this.torch <= 0) this.#remark('torchOut');
    }
    this.#wield(dt, free);
    const wasUp = !hero.grounded;
    const jump = free && input.wasPressed('jump');
    if (jump && hero.grounded) this.sound.jump();
    this.bag.ponies = party.riding || party.herd.gapTo(hero) < SADDLE_REACH;
    this.bag.friends = party.friends.length + party.lent.length;
    if (!held) this.#camping(dt);
    this.#ferrying(dt);
    this.citizens.update(dt, hero, clock.isNight);
    const way = free ? input.direction() : { x: 0, y: 0 };
    const run = input.isHeld('run') || input.dashing;
    this.tread.update(run && Boolean(way.x || way.y), party.riding);
    party.update(dt, way, this.camera.yaw, { run: run && !this.guard.up, sneak: this.tread.soft, jump, vigour: this.weariness.vigour * this.hunger.vigour * this.mire.ease, recovery: this.hunger.recovery });
    this.#turnToFoe(dt);
    if (wasUp && hero.grounded) this.sound.land();
    if (party.stepped > (party.riding ? 1.5 : 0.95)) {
      party.stepped = 0;
      if (hero.grounded) this.sound.step(hero.pace, party.riding);
    }
    if (party.riding && party.poniesRefuse()) {
      party.dismount();
      this.#remark('ponies');
    }
    necklace.update(dt);
    if (!below) this.map.reveal(hero.x, hero.z);
    if (!held && !below) this.#dangers(dt);
    this.#passers(dt);
    if (!held && !below) this.#wade(dt);
    if (!held && !below) this.#atRivers(dt);
    this.#places();
    this.#offer(free && !talking);
    if (!held && !talking) this.#mutter(dt);
    this.#recover(dt);
    this.tired = damp(this.tired, clamp(1 - hero.breath / TIRED, 0, 1), 3, dt);
    this.hungry = damp(this.hungry, this.hunger.edge, 1.5, dt);
    this.hud.update({ necklace, soft: this.tread.soft });
    this.hud.hints(input, this.time < this.hintsUntil && !talking, Boolean(this.story.flags.swords));
    this.sound.update(dt, {
      river: riverDistance(hero.x, hero.z), height: hero.y, thresher: this.threshers.nearest(hero), dread: Math.max(this.creepwood.dread, this.wolves.threat),
      veil: necklace.veil, night: clock.isNight, calm: this.calmFor > 12 && this.creepwood.mood === 'quiet',
    });
    this.lastSave = (this.lastSave ?? 0) + dt;
    if (this.lastSave > 20 && this.calmFor > 5) {
      this.lastSave = 0;
      this.save();
    }
  }

  #dangers(dt) {
    const { party: { hero }, necklace, clock, story } = this;
    const safe = this.#isSafe();
    const sense = { night: clock.isNight, hidden: necklace.worn, beckons: necklace.beckons, betrays: necklace.betrays, pace: hero.pace, riding: this.party.riding, safe };
    const rode = this.threshers.update(dt, hero, sense);
    this.chased = rode.chasing || this.trolls.hunting || this.bands.some((band) => band.hunting);
    this.fear = damp(this.fear, rode.chasing ? 0.45 : this.trolls.hunting ? 0.25 : this.wolves.threat * 0.5, 2, dt);
    this.#hear(rode, safe);
    if (rode.watched) this.#remark('watched');
    if (rode.sighted) this.#first('thresher', 'thresher');
    if (rode.balked) this.#first('river', 'balked');
    if (rode.hit) this.#hurt(rode.hit, 11, 'A rake, a rush of straw, and then nothing.');
    if (necklace.betrays && necklace.worn && !this.warned) this.#remark('betrayed');
    this.warned = necklace.betrays;

    const wood = this.creepwood.update(dt, hero, this.look, story.flags.pruned);
    if (wood === 'closing') this.#say(SCENES.creepClosing);
    if (wood === 'caught') {
      this.#putAway();
      this.hud.remark(null, 'The branches close.');
    }

    this.#drawOn();
    const fight = this.skirmish;
    const robbed = this.bandits.update(dt, hero, necklace.worn);
    if (robbed === 'stop') this.#meetBandits();
    if (robbed === 'hit') this.#hurt(this.bandits.gang[0], 6, 'Robbed, bruised, and out of apples.');
    if (robbed === 'wounded') this.#wound('Too many sticks, and not enough of you.');
    if (robbed === 'won') {
      this.bag.add('apple', 3);
      this.#remark('won');
      this.#tell('fight');
    }

    const grub = this.grubkins.update(dt, hero, { night: clock.isNight, apples: this.bag.count('apple'), hidden: necklace.worn, safe: safe || this.wolves.near });
    if (grub === 'seen') this.#first('grubkins', 'grubkins');
    if (grub === 'stole') {
      this.bag.take('apple');
      this.#remark('stole');
    }
    if (grub === 'squashed') {
      this.bag.add('apple', 2);
      hero.vy = 4.5;
      this.sound.pick();
      this.#remark('squashed');
    }
    Object.assign(sense, { thicket: inThicket(hero.x, hero.z), vigour: this.weariness.vigour * this.hunger.vigour });
    this.#meetTrolls(dt, { ...sense, now: clock.day * 24 + clock.hour });
    for (const band of this.bands) this.#meetGoblins(band, dt, { ...sense, things: this.bag.things, bites: this.bag.bites, fires: this.camp?.lit ? [this.camp] : [] });
    if (fight) this.#blows(fight.takeNews());
    const trouble = rode.chasing || this.creepwood.mood !== 'quiet' || this.hunted;
    this.#meetWolves(dt, { ...sense, trouble: trouble || this.threshers.nearest(hero) < 90 });
    this.calmFor = trouble || this.grubkins.bother(hero) || this.wolves.near ? 0 : this.calmFor + dt;
  }

  #meetTrolls(dt, sense) {
    const { trolls, party, party: { hero } } = this;
    const news = trolls.update(dt, hero, sense);
    this.#cries(news.cries);
    if (news.remark) {
      this.#remark(news.remark);
      this.story.flags.trolls = true;
      this.#tell('trolls');
    }
    if (party.riding && trolls.scares(hero)) {
      party.dismount();
      this.#remark('trollPonies');
    }
    if (news.hit && !this.#blocked(news.hit, FISTS)) this.#hurt(news.hit, 17, 'Two fists like boulders, and then the sky, and then nothing.', 'trollHit');
    if (news.wounded) this.#wound('You can wear down a hill, but not today.');
    if (news.won) {
      this.bag.add('cheese', 2);
      this.#remark('trollBeaten');
    }
  }

  #meetGoblins(goblins, dt, sense) {
    const { bag, party: { hero } } = this;
    const news = goblins.update(dt, hero, sense);
    this.#cries(news.cries);
    if (news.remark) this.#remark(news.remark);
    if (goblins.hunting) this.#tell('goblins');
    if (news.hail) this.#greetGoblins(goblins);
    if (news.stole) {
      bag.take(news.stole);
      this.sound.pick();
      this.#remark('goblinsStole');
    }
    if (news.pinch) {
      this.party.knock(news.pinch.x, news.pinch.z, 3.5);
      this.#remark('goblinsPinch');
    }
    if (news.hit) this.#hurt(news.hit, 5, 'Twelve small hands, and a good many elbows.', 'goblinsPinch');
    if (news.wounded) this.#wound('Brought down by a heap of ears.');
    if (news.won) this.#remark('goblinsBeaten');
  }

  async #greetGoblins(goblins) {
    const effect = await this.#say(SCENES[goblins === this.goblins ? 'goblins' : 'gapGoblins'], goblins.camp);
    if (effect === 'tradeGoblins' && this.bag.share(GOBLIN_PRICE)) {
      goblins.befriend('traded');
      this.#remark('goblinsTraded');
    } else if (effect === 'fightGoblins') this.#fight(goblins);
    else if (effect === 'spookGoblins') {
      if (!this.necklace.worn) this.#toggleNecklace();
      goblins.spook();
    } else goblins.chase();
  }

  /** What they stole lies on the heap. */
  #takeBack(goblins) {
    if (goblins.takeBack((item, many) => this.bag.add(item, many))) {
      this.sound.pick();
      this.#remark('tookBack');
    } else this.#remark('full');
  }

  #feedTroll(troll) {
    if (!this.bag.take('cheese')) return;
    this.trolls.feed(troll);
    this.sound.munch();
    this.#remark('trollFed');
  }

  #cries(cries) {
    for (const { kind, x, z, near } of cries) this.sound[kind](near, this.#sideOf({ x, z }));
  }

  #meetWolves(dt, sense) {
    const { party: { hero }, story: { flags } } = this;
    const friends = [...this.party.friends, ...this.company.others.figures];
    const pack = this.wolves.update(dt, hero, { ...sense, friends, hearts: this.hearts, vigour: this.weariness.vigour, armed: Boolean(flags.swords), fires: this.#fires() });
    for (const { kind, x, z, near, delay } of pack.cries) this.sound[kind](near, this.#sideOf({ x, z }), delay);
    if (pack.heard) this.#remark('howl');
    if (pack.seen) {
      this.#remark('wolves');
      this.#tell('wolves');
    }
    if (pack.smelled && !flags.smelled) {
      flags.smelled = true;
      this.#remark('smelled');
    }
    if (pack.gone) this.#remark('wolvesGone');
    if (pack.bite && !this.#blocked(pack.bite)) this.#hurt(pack.bite, 5, 'Something grey has you by the coat, and the ground comes up.', 'bitten');
  }

  /** People who go about their own business, also while you talk to one of them. */
  #passers(dt) {
    const { party: { hero }, clock, story } = this;
    const now = { hour: clock.hour, night: clock.isNight, riders: this.threshers.riders, look: this.look, heard: story.heard, talkingTo: this.talkingTo };
    for (const life of this.#company()) {
      const shout = life.update(dt, hero, now);
      if (shout) this.hud.remark(shout.who, shout.text);
    }
  }

  /** Which side of you a sound comes from: -1 left, 1 right. */
  #sideOf({ x, z }) {
    const { hero } = this.party;
    const right = ((x - hero.x) * Math.cos(this.camera.yaw) - (z - hero.z) * Math.sin(this.camera.yaw)) / Math.max(distance({ x, z }, hero), 1);
    return clamp(right, -1, 1) * 0.8;
  }

  /** Soft ground. If you sink all the way, your friends pull you out, and that costs you. */
  #wade(dt) {
    const { party, mire } = this;
    const news = mire.update(dt, party.hero, party.riding);
    if (news === 'soft' && !this.story.flags.mire) this.#first('mire', 'softGround');
    if (news === 'sinking') this.#remark('sinking');
    if (news !== 'stuck') return;
    party.dismount();
    const { x, z } = firmGround(party.hero);
    party.moveTo(x, z);
    Object.assign(party.hero, { breath: 0, winded: true });
    if (this.#wound('Cold black water, and then hands on your collar.')) this.#remark('pulledOut');
  }

  /** Rivers you can't wade, and the gate. */
  #atRivers(dt) {
    const { mickle, party: { hero }, story: { found } } = this;
    const calm = !this.chased && this.calmFor >= 6 && !this.dialogue.open;
    const news = mickle.update(dt, hero, found, calm);
    if (news.creak) {
      this.sound.creak();
      this.threshers.hark(hero, CREAK);
      this.#remark('creak');
    }
    if (!calm) return;
    if (news.near) this.#remark(NEAR_WAYS[news.near]);
    if (news.stream && this.time > (this.streamAgain ?? 0)) {
      this.streamAgain = this.time + 240;
      this.#remark('stream');
    }
    const puzzle = hero.grounded && mickle.puzzle(hero, found);
    if (puzzle) this.#say(puzzle);
  }

  /** Hoofbeats, and what your friends make of them. */
  #hear(rode, safe) {
    const { hero, riding } = this.party;
    for (const beat of rode.beats) this.sound.hooves(1 - beat.gap / HOOFBEATS, this.#sideOf(beat));
    if (safe || rode.chasing) return;
    if (rode.heard) this.#remark('hooves');
    if (rode.listens) this.#remark('listens');
    const near = this.threshers.nearest(hero) < 130;
    if (near && inThicket(hero.x, hero.z) && !this.hushed) this.#remark(riding ? 'ponyCover' : 'hush');
    this.hushed = near && inThicket(hero.x, hero.z);
  }

  async #rescue() {
    const { story } = this;
    this.sound.snip();
    this.hurtGlow = 0;
    this.fadeUp = 2.4;
    story.flags.pruned = true;
    this.#tell('pruned');
    const { hero } = this.party;
    const { marrable } = this.creepwood;
    this.party.dismount();
    hero.yaw = Math.atan2(marrable.x - hero.x, marrable.z - hero.z);
    this.camera.yaw = hero.yaw + Math.PI - 0.5;
    await this.#say(SCENES.rescue, marrable);
  }

  async #meetBandits() {
    const effect = await this.#say(SCENES.bandits, this.bandits.camp);
    this.#tell('bandits');
    if (effect === 'payToll' && this.bag.take('apple', 3)) {
      this.bandits.befriend();
    } else if (effect === 'payToll') {
      await this.#say(SCENES.noApples, this.bandits.camp);
      this.bandits.chase();
    } else if (effect === 'fight') this.#fight(this.bandits);
    else if (effect === 'spookBandits') {
      if (!this.necklace.worn) this.#toggleNecklace();
      this.bandits.flee();
    } else this.bandits.chase();
  }

  /** Everyone here against a gang, or against one troll. */
  #fight(gang, troll) {
    const people = [this.party.hero, ...this.party.friends];
    this.party.dismount();
    if (troll) gang.fight(troll, people, this.guard);
    else gang.fight(people, this.guard);
  }

  /** Whoever chases you while you have a sword gets a fight, not a pocket to pick. */
  #drawOn() {
    const { party, story } = this;
    if (!story.flags.swords || party.riding || this.necklace.worn || this.skirmish) return;
    const gang = [this.bandits, ...this.bands].find(({ mood, gang: all }) => mood === 'chasing' && all.some((one) => distance(one, party.hero) < DRAW_AT));
    if (gang) this.#fight(gang);
  }

  /** What the mouse does with your sword: left strikes, right holds it up. */
  #wield(dt, free) {
    const { input, guard, party } = this;
    const armed = Boolean(this.story.flags.swords) && !party.riding;
    input.eager = armed && Boolean(this.skirmish || this.trolls.hunting || [this.bandits, ...this.bands].some(({ mood }) => mood === 'chasing') || this.wolves.near || this.grubkins.bother(party.hero));
    this.wish = free && input.wasPressed('swing') ? EARLY_CLICK : Math.max(0, this.wish - dt);
    if (this.wish && this.time - this.swungAt > STRIKE_AGAIN && !party.hero.down) {
      this.wish = 0;
      this.#swing();
    }
    guard.up = free && armed && !this.swinging && !party.hero.down && input.isHeld('block');
    guard.update(dt);
  }

  /** In a fight you look at whoever you strike or block, wherever you walk. */
  #turnToFoe(dt) {
    const { hero } = this.party;
    const foe = this.guard.up || this.swinging ? this.skirmish?.facing() : null;
    if (!foe && this.facing === null) return;
    const goal = foe ? Math.atan2(foe.x - hero.x, foe.z - hero.z) : hero.yaw;
    this.facing = dampAngle(this.facing ?? hero.yaw, goal, 16, dt);
    if (!foe && Math.cos(this.facing - goal) > 0.995) this.facing = null;
  }

  /** What the last moment of a fight sounds and feels like. */
  #blows({ parried, struck, blocked, hitBy }) {
    if (parried) this.sound.clash();
    if (struck) this.sound.thwack();
    if (blocked) this.party.knock(blocked.x, blocked.z, 1.5, 0);
    if (!hitBy) return;
    this.party.knock(hitBy.x, hitBy.z, 5, 1.6);
    this.hurtGlow = Math.max(this.hurtGlow, 0.5);
  }

  /** True if your sword was up in time, outside of a fight. */
  #blocked({ x, z }, weight = 1) {
    if (!this.guard.stops(weight)) return false;
    this.sound.clash();
    this.party.knock(x, z, 2 * weight, 0);
    return true;
  }

  /** One blow with your sword, if you have one. */
  #swing() {
    const { bandits, trolls, party } = this;
    if (!this.story.flags.swords) {
      if (this.hunted) this.#remark('noSword');
      return;
    }
    if (party.riding) return;
    this.swungAt = this.time;
    this.slash = !this.slash;
    this.sound.swish();
    if (bandits.mood === 'chasing' && bandits.gang.some((one) => distance(one, party.hero) < 5)) this.#fight(bandits);
    for (const goblins of this.bands) {
      if (['chasing', 'curious'].includes(goblins.mood) && goblins.gang.some((one) => distance(one, party.hero) < 6)) this.#fight(goblins);
      else goblins.startle(party.hero);
      goblins.rouse(party.hero);
    }
    trolls.rouse(party.hero);
    const troll = trolls.foe(party.hero);
    if (troll) {
      this.#fight(trolls, troll);
      this.#remark(party.friends.length === FRIENDS.length ? 'trollFight' : 'trollTooFew');
    }
    this.skirmish?.strike();
    this.wolves.strike();
    if (this.threshers.nearest(party.hero) < 5) this.#remark('strawSword');
    if (this.grubkins.strike(party.hero)) {
      this.bag.add('apple', 2);
      this.#remark('squashed');
    }
  }

  #hurt(from, force, ending, remark = 'hit') {
    this.party.dismount();
    this.party.knock(from.x, from.z, force);
    if (this.#wound(ending)) this.#remark(remark);
  }

  /** You can take three. Returns false after the last. */
  #wound(ending) {
    this.hearts--;
    this.hurtGlow = 1;
    this.sound.hurt();
    this.#putAway();
    if (this.hearts > 0) return true;
    this.bandits.calm();
    this.#wakeUp(ending);
    return false;
  }

  async #wakeUp(text) {
    this.busy = true;
    this.dialogue.drop();
    this.talkingTo = null;
    await this.hud.fade(`${text} You wake where you last slept.`);
    this.threshers.scatter();
    this.wolves.scatter();
    this.#endChases();
    this.hearts = 3;
    this.bag.pockets.apple = Math.max(0, this.bag.pockets.apple - 2);
    this.necklace.worn = false;
    this.necklace.moths = 0;
    this.#passNight(1);
    this.party.moveTo(this.wake.x, this.wake.z);
    await new Promise((done) => setTimeout(done, 1700));
    this.hud.clearFade();
    this.busy = false;
  }

  #endChases() {
    this.bandits.calm();
    this.trolls.scatter();
    for (const band of this.bands) band.scatter();
  }

  #recover(dt) {
    this.fadeUp = damp(this.fadeUp, 1, 2, dt);
    if (this.creepwood.mood === 'freed' && !this.story.flags.pruned) this.#rescue();
    if (this.creepwood.mood === 'caught') this.creepwood.update(dt, this.party.hero, this.look, false);
    this.munch = this.hearts < 3 && this.calmFor > 6 && this.bag.count('apple') > 0 ? (this.munch ?? 0) + dt : 0;
    if (this.munch > 3) {
      this.munch = 0;
      this.#serve('apple');
    }
  }

  // ---- things to do

  #offer(free) {
    const option = free ? this.#nearestOption() : null;
    this.hud.prompt(this.input.label('interact'), option?.label);
    if (option && this.input.wasPressed('interact')) option.run();
  }

  #nearestOption() {
    const { party: { hero, friends, riding } } = this;
    const options = [];
    const offer = (at, reach, label, run) => {
      const gap = distance(at, hero);
      if (gap < reach) options.push({ gap: gap / reach, label, run });
    };
    for (const villager of this.#everyone()) if (villager.talk) offer(villager, villager.reach ?? 2.4, `Talk to ${villager.called ?? villager.label ?? (['hermit', 'smith'].includes(villager.id) ? `the ${villager.id}` : villager.id[0].toUpperCase() + villager.id.slice(1))}`, () => this.#talkTo(villager));
    for (const post of SIGNPOSTS) offer(post, 2.3, 'Read the signpost', () => this.#readSign(post));
    if (this.creepwood.marrable) offer(this.creepwood.marrable, 3.4, 'Talk to Marrable', () => this.#say(SCENES.marrable, this.creepwood.marrable));
    if (this.bandits.mood === 'friendly') offer(this.bandits.camp, 5, "Talk to Ha'penny Joss", () => this.#say(SCENES.banditsFriendly, this.bandits.camp));
    const { trolls } = this;
    const beggar = this.bag.count('cheese') ? trolls.beggar(hero) : null;
    if (beggar) options.push({ gap: 0, label: 'Give the troll some cheese', run: () => this.#feedTroll(beggar) });
    for (const goblins of this.bands) {
      if (goblins.host(hero)) offer(goblins.host(hero), 2.6, 'Talk to the goblins', () => this.#say(SCENES[goblins.peace === 'beaten' ? 'goblinsBeaten' : 'goblinsTraded'], goblins.camp));
      if (goblins.lenient && goblins.loot) offer(goblinHeap(goblins.campId), 3, 'Take back your things', () => this.#takeBack(goblins));
    }
    const way = this.ferry.offer(hero);
    if (way === 'pull') offer(hero, 1, 'Pull the ferry across', () => this.ferry.pull());
    if (way === 'haul') offer(hero, 1, 'Haul the ferry over', () => {
      this.ferry.haul();
      this.#remark('ferryHaul');
    });
    if (this.mickle.atGate(hero)) offer(hero, 1, 'Push the gate open', () => this.mickle.push());
    offer(BED, 1.7, 'Sleep until morning', () => this.#sleep('Your own bed.'));
    offer(INN_DOOR, 2, 'Sleep at the Singed Moth', () => this.#sleep('Clean sheets, and a street lamp that means well.'));
    const mine = placeById('mine');
    const open = this.story.flags.doorOpen;
    offer(mine, 6, open ? 'Go into the mine' : 'Try the copper door', () => this.#openDoor());
    if (underground(hero.x)) {
      offer(CAVE_EXIT, 4.5, 'Go back outside', () => this.#goThrough({ x: mine.x - 3, z: mine.z, yaw: -TAU / 4 }, 'Out into the air.'));
      offer(CAVE_RUBBLE, 4.5, 'Look at the fallen rock', () => this.#say(SCENES.rubble));
    }
    if (this.torch <= 0 && this.bag.count('wood') && (underground(hero.x) || distance(mine, hero) < 14)) options.push({ gap: 0.98, label: 'Light a torch (1 wood)', run: () => this.#lightTorch() });
    offer(beside(placeById('withy'), -9, -15), 3.5, 'Sleep in the loft', () => this.#sleep('Straw, a blanket, and a ladder between you and the forest.'));
    offer(placeById('sitters'), 6, 'Sleep among the Sitters', () => this.#sleep('Five rocks keep watch.'));
    offer(placeById('bench'), 3, 'Sit and look at the sea', () => this.#say(FRIEND_TALK.find((t) => t.id === 'bench')));
    const { camp, bag } = this;
    if (camp?.ready) {
      if (!camp.lit && bag.count('wood') >= FIREWOOD) offer(camp, 5, 'Light a fire', () => this.#lightFire());
      if (!this.wolves.near && !this.hunted) offer(camp, 4, camp.lit ? 'Sleep until morning' : 'Sleep in the cold', () => this.#sleep(camp.lit ? 'The fire burns low.' : 'No fire. It is a long night.', camp.comfort));
    }
    if (!this.story.flags.together) offer(WAITING[0], 5, 'Talk to Brindle and Fig', () => this.#meetFriends());
    offer(placeById('cottage'), 4.4, "Sleep by Brindle's stove", () => this.#sleep('The kettle ticks as it cools.'));
    for (const tree of this.scatter.near(hero.x, hero.z, 3)) {
      if (this.picked.get(tree.id) === this.clock.day) continue;
      if (tree.kind === 'apple') offer(tree, 2.6, 'Shake the apple tree', () => this.#shake(tree));
      else if (tree.kind && hero.pace === 'still') offer(tree, 2.2, 'Gather firewood', () => this.#gather(tree));
    }
    if (!options.length && friends.length && !riding && !this.skirmish) {
      const friend = friends.reduce((a, b) => (distance(a, hero) < distance(b, hero) ? a : b));
      const idle = hero.pace === 'still' || this.chased;
      if (idle) offer(friend, 3, 'Talk to your friends', () => this.#chat());
    }
    return options.sort((a, b) => a.gap - b.gap)[0] ?? null;
  }

  async #openDoor() {
    const mine = placeById('mine');
    if (!this.story.flags.doorOpen) {
      this.talkingTo = null;
      await this.#say(SCENES.mine, mine);
      this.#tell('mine');
      // Walk off in the middle of it, and the door stays shut.
      if (this.dialogue.left) return;
      this.story.flags.doorOpen = true;
    }
    await this.#goThrough(CAVE_ENTRY, 'Down into the dark.');
    this.#tell('caves');
    if (this.torch <= 0) this.#remark('noTorch');
  }

  /** In or out of the mine. */
  async #goThrough({ x, z, yaw }, text) {
    this.busy = true;
    this.#putAway();
    this.party.dismount();
    this.#endChases();
    this.threshers.scatter();
    this.wolves.scatter();
    await this.hud.fade(text);
    this.party.moveTo(x, z, yaw);
    this.camera.yaw = yaw + Math.PI;
    await new Promise((done) => setTimeout(done, 900));
    this.hud.clearFade();
    this.busy = false;
  }

  #lightTorch() {
    if (!this.bag.take('wood', 1)) return;
    this.torch = TORCH_SECONDS;
    this.sound.pick();
    this.#remark('torch');
  }

  #shake(tree) {
    if (!this.#pocket('apple', 2)) return;
    this.picked.set(tree.id, this.clock.day);
    this.hud.remark(null, this.#present('fig') ? 'Two apples fall. You catch one. Fig catches the other, with the hat.' : 'Two apples fall. You catch one. The other finds your head.');
  }

  #gather(tree) {
    if (!this.#pocket('wood', tree.kind === 'dead' ? 2 : 1)) return;
    this.picked.set(tree.id, this.clock.day);
    this.hud.remark(null, tree.kind === 'dead' ? 'Two dry sticks.' : 'One good stick.');
  }

  /** Packs something away. Returns false, and says so, if nothing fits. */
  #pocket(item, many) {
    if (!this.bag.add(item, many)) {
      this.#remark('full');
      return false;
    }
    this.sound.pick();
    return true;
  }

  /** The ring of choices, as things are now. */
  #choices() {
    const { party, hunger, necklace, tread } = this;
    return choicesNow({
      item: hunger.choose(this.bag), noMeal: this.#noMeal(), noCamp: this.#noCamp(), noRide: this.#noRide(),
      worn: necklace.worn, soft: tread.soft, riding: party.riding, calling: party.calling > 0,
    });
  }

  /** The keys for one of the choices, in words. */
  #howTo(choice) {
    return wheelWords(this.input, this.#choices().findIndex(({ id }) => id === choice));
  }

  #choose(id) {
    this.#setMode('play');
    if (id === 'map' || id === 'bag') this.#setMode(id);
    if (id === 'menu') this.#setMode('pause');
    if (id === 'eat') this.#eat();
    if (id === 'tread') this.#toggleTread();
    if (id === 'camp') this.#makeCamp();
    if (id === 'necklace') this.#toggleNecklace();
    if (id === 'ponies') this.#togglePonies();
  }

  #toggleTread() {
    if (this.party.riding) this.hud.remark('tansy', 'You can tread as softly as you like up there. The pony will not.');
    else this.tread.soft = !this.tread.soft;
  }

  /** Why nobody can eat now: the name of a remark, or null. */
  #noMeal() {
    if (this.calmFor < 4) return 'noTime';
    if (!this.hunger.peckish) return 'notHungry';
    return this.hunger.choose(this.bag) ? null : 'noFood';
  }

  /** A meal of the most sensible thing at hand. */
  #eat() {
    const no = this.#noMeal();
    if (no) this.#remark(no);
    else this.#serve(this.hunger.choose(this.bag));
  }

  /** Everyone here shares one thing. `from` is the store it comes out of, if that matters. */
  #serve(item, from) {
    const warm = this.#fires().some((fire) => distance(fire, this.party.hero) < FIRESIDE);
    const remark = this.hunger.famished ? 'relief' : warm ? 'fireside' : item;
    this.bag.take(item, 1, from && [from]);
    this.hunger.eat(item, warm);
    if (item === 'apple') this.hearts = Math.min(3, this.hearts + 1);
    this.story.flags.ate = true;
    this.sound.munch();
    this.#remark(remark);
  }

  async #meetFriends() {
    await this.#say(SCENES.together, WAITING[0]);
    for (const friend of WAITING) {
      if (this.#withYou(friend.name)) continue;
      this.party.join(friend.name, friend);
      this.bag.unpack(friend.name);
    }
    this.story.flags.together = true;
    this.#tell('together');
  }

  /** A person either has a list of talks, or decides with `next` what to say. */
  async #talkTo(villager) {
    const context = this.#context();
    const script = villager.next?.(context) ?? this.#pickTalk(villager, context);
    this.talkingTo = villager.id;
    const choice = await this.#say(script, villager);
    this.talkingTo = null;
    // Whoever walks off gets everything except what they had to choose.
    if (!villager.next && !(this.dialogue.left && script.choices)) this.#rememberTalk(villager, script);
    for (const [item, many] of Object.entries(script.gift ?? {})) this.#pocket(item, many);
    if (script.learn) this.#learn(script.learn);
    if (choice === 'swapApples') this.#swapApples();
    if (script.effect === 'giveMap') this.#takeMap();
    if (script.effect === 'giveSwords') {
      this.story.flags.swords = true;
      this.#tell('swords');
      this.hud.remark(null, `${this.input.label('swing')} strikes. Hold ${this.input.label('block').toLowerCase()} to block. Blocks get less sure the more of them you need.`);
    }
    if (script.effect === 'metHermit') {
      this.story.flags.hermit = true;
      this.#tell('hermit');
    }
  }

  /** Three apples for a loaf and a cheese. */
  #swapApples() {
    if (!this.bag.take('apple', 3)) return;
    for (const item of ['bread', 'cheese']) this.#pocket(item, 1);
  }

  /** The mapmaker's gift. */
  #takeMap() {
    this.story.flags.goodMap = true;
    this.map.study();
    this.#tell('map');
    this.hud.remark(null, `Press ${this.#howTo('map')}, to open the map.`);
  }

  #pickTalk(villager, context) {
    const fitting = villager.talk.filter((t) => !t.when || t.when(context));
    const count = this.told.get(villager.id) ?? 0;
    const special = fitting.find((t) => t.when && (t.daily ? this.toldSpecial.get(t) !== this.clock.day : !this.toldSpecial.has(t)));
    const plain = fitting.filter((t) => !t.when);
    return special ?? plain[count % plain.length];
  }

  #rememberTalk(villager, script) {
    if (script.when) this.toldSpecial.set(script, this.clock.day);
    else this.told.set(villager.id, (this.told.get(villager.id) ?? 0) + 1);
  }

  /** Somebody told you where a place is. It goes on your map. */
  #learn(ids) {
    const fresh = ids.filter((id) => !this.#knows(id));
    for (const id of ids) this.story.heard.add(`place:${id}`);
    if (!fresh.length) return;
    this.map.learn(fresh);
    // The goatherd draws the whole path for you.
    if (fresh.includes('coldstair')) for (const { x, z } of LAND.roads.list.find((road) => road.shoulder).points) this.map.reveal(x, z, 45);
    this.sound.found();
    this.hud.remark(null, `New on your map: ${fresh.map((id) => placeById(id).name).join(', ')}.`);
  }

  #knows(id) {
    return this.story.found.has(id) || this.story.heard.has(`place:${id}`);
  }

  async #readSign(post) {
    const { way } = post;
    await this.#say({ lines: SIGNS[way] }, post);
    this.#learn(SIGNED[way]);
  }

  #chat() {
    const context = this.#context();
    const here = FRIEND_TALK.filter((t) => t.lines.every(([who]) => this.#present(who)) && (!t.needs || this.#present(t.needs)));
    const fresh = here.find((t) => t.when?.(context) && !t.repeat && !this.story.heard.has(t.id));
    const urgent = here.find((t) => t.repeat && t.id !== 'fetch' && t.when(context));
    const nudge = here.find((t) => t.id === 'fetch' && t.when(context) && !this.nudged);
    this.nudged = Boolean(nudge);
    const idle = here.filter((t) => t.idle);
    this.idleAt = (this.idleAt ?? -1) + 1;
    const script = urgent ?? fresh ?? nudge ?? idle[this.idleAt % idle.length];
    this.story.heard.add(script.id);
    this.#say(script);
  }

  #context() {
    const { hero } = this.party;
    return {
      ...bearings(hero), z: hero.z, heading: Math.sin(hero.yaw) > 0.7 ? 'east' : Math.sin(hero.yaw) < -0.7 ? 'west' : null, knows: (id) => this.#knows(id), heard: this.story.heard, hour: this.clock.hour, day: this.clock.day,
      present: (who) => this.#present(who), night: this.clock.isNight, apples: this.bag.count('apple'), meals: this.bag.meals, hearts: this.hearts, flags: this.story.flags, moths: this.necklace.moths,
      bites: this.bag.bites, troll: this.trolls.hunting, goblins: this.bands.some((band) => band.hunting),
      place: placeAt(hero.x, hero.z)?.id, wilds: wilds(hero.x, hero.z), bog: bog(hero.x, hero.z), deepWood: deepWood(hero.x, hero.z), x: hero.x, chased: this.chased, wolves: this.wolves.near,
    };
  }

  #toggleNecklace() {
    this.necklace.worn = !this.necklace.worn;
    this.sound.necklace(this.necklace.worn);
  }

  /** Why you can't get on the ponies now, or off them: a name in `choices.js`, or null. */
  #noRide() {
    const { party } = this;
    const { hero, herd } = party;
    if (underground(hero.x)) return 'refuse';
    if (party.riding) return hero.grounded ? null : 'airborne';
    if (party.calling) return null;
    if (!this.story.flags.together && herd.gapTo(hero) > PONIES_APART) return 'apart';
    if (this.trolls.scares(hero)) return 'troll';
    if (party.poniesRefuse()) return 'refuse';
    return herd.tooFar(party.members, hero).length ? 'far' : null;
  }

  #togglePonies() {
    const { party } = this;
    const no = this.#noRide();
    if (no === 'airborne') this.hud.remark('tansy', 'Land first, Pell.');
    else if (no === 'apart') this.hud.remark('tansy', 'The ponies are at Kettle Cottage, over the river.');
    else if (no === 'troll') this.#remark('trollPonies');
    else if (no === 'refuse') this.#remark('ponies');
    else if (party.riding) party.dismount();
    else if (party.calling) party.calling = 0;
    else {
      const missing = party.call();
      if (!missing.length) this.#remark('callPonies');
      else this.hud.remark(null, `${missing.map((pony) => pony.name).join(' and ')} can't hear you from here. Your map shows where they are.`);
    }
  }

  /** Why you can't camp here: a name in `choices.js`, or null. */
  #noCamp() {
    const { hero } = this.party;
    if (this.calmFor < 4 || this.threshers.nearest(hero) < 160 || this.trolls.about(hero, 60)) return 'danger';
    if (distance(hero, CITY) < CITY.radius) return 'inCity';
    if (underground(hero.x)) return 'indoors';
    if (hero.y < 0.6 || onBridge(hero.x, hero.z)) return 'wet';
    return roomGap(hero) < 1 ? 'indoors' : null;
  }

  #makeCamp() {
    const { hero } = this.party;
    const no = this.#noCamp();
    if (no) {
      this.hud.remark('tansy', { danger: 'Not here. Not with that about.', inCity: 'On the cobbles? There is an inn by the square.' }[no] ?? 'Not here. Somewhere flat and dry.');
      return;
    }
    this.party.dismount();
    this.camp = new Camp({ x: hero.x + Math.sin(hero.yaw) * 2.2, z: hero.z + Math.cos(hero.yaw) * 2.2, yaw: hero.yaw + Math.PI });
    this.scatter.keepClear(this.camp);
    this.#remark(!this.camp.sheltered ? 'windy' : this.bag.count('wood') < FIREWOOD ? 'noWood' : 'campStart');
  }

  /** Friends lay out their mats and stay by them while you do. */
  #camping(dt) {
    const { camp, party } = this;
    const near = camp && !party.riding && distance(party.hero, camp) < CAMP_REACH;
    const { skirmish } = this;
    if (skirmish) {
      party.stations = party.friends.map((body) => {
        const one = skirmish.people.find((fighter) => fighter.body === body);
        const foe = one?.up && skirmish.foeOf(one)?.body;
        if (!foe) return { x: body.x, z: body.z, yaw: body.yaw, pace: 0 };
        return { ...skirmish.footing(one, skirmish.might.reach - 0.7), yaw: Math.atan2(foe.x - body.x, foe.z - body.z), pace: 5.5 };
      });
      return;
    }
    party.stations = near ? party.friends.map((_, i) => camp.mat(i + 1)) : null;
    if (camp?.update(dt, party.hero)) this.#remark(!camp.lit && this.bag.count('wood') < FIREWOOD ? 'noWood' : 'campDone');
  }

  /** The raft goes on while you talk. */
  #ferrying(dt) {
    const { ferry, party: { hero } } = this;
    const { left, landed, heaved } = ferry.update(dt, this.party);
    if (ferry.stations) this.party.stations = ferry.stations;
    if (heaved) this.sound.heave(clamp(1 - ferry.gapTo(hero) / 90, 0, 1));
    if (left) this.#remark(this.threshers.nearest(hero) < 120 ? 'ferryChased' : 'ferryOff');
    if (!landed) return;
    this.sound.land();
    if (!this.story.tales.includes('ferry')) this.#remark('ferryLanded');
    this.#tell('ferry');
  }

  #lightFire() {
    if (!this.bag.take('wood', FIREWOOD)) return;
    this.camp.lit = true;
    this.sound.pick();
    this.#remark('fire');
  }

  /** @param {number} comfort how much of a full rest this is, from 0 to 1 */
  async #sleep(text, comfort = 1) {
    this.busy = true;
    await this.hud.fade(text);
    this.#passNight(comfort);
    this.hearts = 3;
    const { hero } = this.party;
    this.wake = { x: hero.x, z: hero.z };
    this.threshers.scatter();
    this.wolves.scatter();
    this.#endChases();
    if (this.camp) this.camp.lit = false;
    this.save();
    await new Promise((done) => setTimeout(done, 1500));
    this.hud.clearFade();
    this.busy = false;
    this.#remark(comfort > 0.9 ? 'goodNight' : comfort > 0.6 ? 'windyNight' : 'coldNight');
  }

  #passNight(comfort) {
    const hours = this.clock.sleepUntilMorning();
    this.party.herd.drift(hours);
    this.hunger.sleep(hours);
    this.weariness.sleep(comfort);
    Object.assign(this.party.hero, { breath: Math.max(comfort, this.party.hero.breath), winded: false });
  }

  /** Now and then somebody says how they feel. */
  #mutter(dt) {
    const { hero } = this.party;
    this.walked += hero.speed * dt;
    this.mutterIn -= dt;
    const winded = hero.breath < TIRED;
    if (winded && !this.wasWinded && !this.chased) this.#remark('winded');
    this.wasWinded = winded;
    if (this.hud.speaking || this.calmFor < 8) return;
    if (!this.story.flags.wheel && distance(hero, HOME) > HOME.radius + 3) {
      this.story.flags.wheel = true;
      this.hud.remark(null, `Press ${this.input.label('wheel')} for your map, your bag and everything else.`);
      return;
    }
    const { weariness, hunger } = this;
    const meal = hunger.missed(this.clock.hour);
    if (meal) this.#askFor(meal);
    if (meal || this.mutterIn > 0) return;
    const mood = weariness.exhausted ? 'exhausted' : hunger.famished ? 'famished' : weariness.sleepy ? 'sleepy' : this.walked > LONG_TRIP ? 'longTrip' : null;
    this.mutterIn = mood ? 50 + Math.random() * 45 : 5;
    if (!mood) return;
    if (mood === 'longTrip') this.walked = 0;
    this.#remark(mood);
  }

  /** Somebody would like breakfast, lunch or supper. */
  #askFor(meal) {
    this.hunger.asked = meal;
    this.mutterIn = Math.max(this.mutterIn, 25);
    this.#remark(this.hunger.famished ? 'famished' : meal);
    if (!this.story.flags.ate && this.hunger.choose(this.bag)) this.hud.remark(null, `Press ${this.#howTo('eat')}, to eat.`);
  }

  // ---- small helpers

  /** Plays a script. What an absent friend would say, Tansy says. `from` is who stays behind if you walk off. */
  async #say(script, from = null) {
    this.input.pressed.clear();
    const lines = script.lines.map(([who, text]) => [script === SCENES.together || this.#present(who) ? who : 'tansy', text]);
    const choices = script.choices?.filter((choice) => !choice.when || choice.when(this.#context()));
    return this.dialogue.play({ lines, choices }, from, this.party.hero);
  }

  /** @param {string|string[][]} id which remarks to pick from, or the remarks themselves */
  #remark(id) {
    const remarks = Array.isArray(id) ? id : REMARKS[id] ?? RIVER_REMARKS[id];
    const fitting = remarks.filter(([who]) => this.#present(who));
    const [who, text] = pickOne(fitting.length ? fitting : remarks.map(([, line]) => ['tansy', line]));
    this.hud.remark(who, text);
  }

  /** Friends can be elsewhere. Everyone else counts as present. */
  #present(who) {
    return !FRIENDS.includes(who) || this.#withYou(who);
  }

  /** True for you, your friends, and whoever another player is. */
  #withYou(name) {
    return this.party.members.includes(name) || this.company.others.figures.some((one) => one.name === name);
  }

  /** Where a speaker's head is on screen. */
  #headOf(who) {
    const { party } = this;
    const body = who === party.self ? party.hero : [...party.friends, ...this.company.others.figures].find((f) => f.name === who) ?? this.#everyone().find((f) => f.id === who);
    return body ? this.renderer.project([body.x, (body.y ?? ground(body.x, body.z)) + (party.riding ? 2.15 : 1.4), body.z]) : null;
  }

  #first(flag, remark) {
    if (this.story.flags[flag]) return;
    this.story.flags[flag] = true;
    this.#remark(remark);
    this.#tell(flag);
  }

  #tell(id) {
    if (this.story.tales.includes(id)) return;
    this.story.tales.push(id);
    this.sound.found();
  }

  #places() {
    const { hero } = this.party;
    const at = placeAt(hero.x, hero.z);
    if (at && this.at !== at.id) {
      const first = !this.story.found.has(at.id);
      this.story.found.add(at.id);
      if (first || this.at !== undefined) this.hud.place(at.name, at.text);
      if (first && at.id !== 'town') this.sound.found();
      if (at.id === 'city' || at.id === 'withy' || at.id === 'gap') this.#tell(at.id);
      if (at.id === 'coldstair') this.#tell('stair');
    }
    this.at = at?.id ?? null;
    const edge = !underground(hero.x) && (hero.x < BOUNDS.west + 1 || hero.x > BOUNDS.east - 1 || hero.z < BOUNDS.north + 1 || hero.z > BOUNDS.south - 1);
    if (edge && !this.atEdge) this.hud.remark('tansy', "The map stops here, and so do my feet. Let's turn round.");
    this.atEdge = edge;
  }

  #isSafe() {
    const { hero } = this.party;
    return ['town', 'city', 'cottage', 'forge', 'sitters', 'halfway', 'withy', 'goatherd'].includes(placeAt(hero.x, hero.z)?.id);
  }

  #folk() {
    const hermit = placeById('halfway');
    const forge = placeById('forge');
    const waiting = this.story.flags.together ? [] : WAITING.filter((f) => !this.#withYou(f.name)).map((f) => ({ ...f, id: f.name, look: f.name, size: 1 }));
    const all = [...waiting, ...VILLAGERS, ...NEIGHBOURS.filter((one) => 'x' in one), ...MOUNTAIN_FOLK.map((one) => {
      const [id, side, south] = one.at;
      return { ...one, x: placeById(id).x + side, z: placeById(id).z + south };
    }), { ...HERMIT, ...beside(hermit, 2.6, 5.4), yaw: hermit.yaw + 1.4 }, { ...SMITH, ...beside(forge, 3.2, 6), yaw: forge.yaw + 3.5 }, ...this.citizens.out];
    return all.filter((f) => !(this.clock.isNight && ['orrin', 'sedge', 'dill'].includes(f.id)));
  }

  /** Systems full of people. Each has `people`, `update` and `draw`. */
  #company() {
    return [this.village, this.farmhands, this.travellers];
  }

  /** Everyone you could walk up to. */
  #everyone() {
    return [...this.#folk(), ...this.#company().flatMap((life) => life.people)];
  }

  #drawFolk() {
    const { hero } = this.party;
    for (const f of this.#folk()) {
      const gap = distance(f, hero);
      if (gap > 200) continue;
      const yaw = gap < 5 ? Math.atan2(hero.x - f.x, hero.z - f.z) : f.yaw;
      poseFigure(this.batches, f.look, { x: f.x, y: ground(f.x, f.z), z: f.z, yaw, stride: f.stride ?? this.time * 1.3 + f.x, swing: f.swing ?? 0.07, size: f.size ?? 1.05 });
    }
  }

  #drawCamp(lamps) {
    const { camp, party } = this;
    camp.mats(party.members.length).forEach(({ x, z, yaw }, i) => this.batches.mat.add(placed(x, ground(x, z), z, yaw), ...MAT_COLORS[party.members[i]]));
    if (!camp.lit) return;
    const y = ground(camp.x, camp.z);
    this.batches.campFire.add(placed(camp.x, y, camp.z));
    lamps.push({ x: camp.x, y: y + 0.9, z: camp.z, reach: 12, color: [2.6, 1.2, 0.4].map((c) => c * (1 + Math.sin(this.time * 11) * 0.06)) });
  }

  #fires() {
    return this.camp?.lit ? [...this.fixtures.fires, { x: this.camp.x, z: this.camp.z, y: ground(this.camp.x, this.camp.z) + 0.5 }] : this.fixtures.fires;
  }

  /** What stands still: the rest gets out of its own way. */
  *#fixedNear(x, z) {
    yield* this.scatter.near(x, z);
    yield* this.fixtures.solids;
    yield* this.fixtures.city.near(x, z);
    yield* LAND.farms.solidsNear(x, z);
    yield* this.mickle.solids;
  }

  *#solidsNear(x, z) {
    yield* this.#fixedNear(x, z);
    yield* this.creepwood.solids;
    yield* this.trolls.solids();
    for (const f of this.#everyone()) yield { x: f.x, z: f.z, solid: 0.35 };
  }

  #menuKeys(dt) {
    const { input, mode } = this;
    const closes = () => input.wasPressed('pause') || input.wasPressed('wheel');
    if (mode === 'play' && !this.busy) {
      if (input.wasPressed('pause')) this.#setMode('pause');
      else if (this.creepwood.mood !== 'caught' && input.wasPressed('wheel')) this.#setMode('wheel');
    } else if (mode === 'wheel') {
      if (closes()) this.#setMode('play');
      else this.wheel.update(dt, input);
    } else if (mode === 'map') {
      if (closes()) this.#setMode('play');
      const way = input.direction();
      if (way.x || way.y) this.map.pan((way.x * 9) / this.map.view.scale, (-way.y * 9) / this.map.view.scale);
    } else if ((mode === 'bag' || mode === 'pause') && closes()) this.#setMode('play');
  }

  #setMode(mode) {
    this.mode = mode;
    if (mode === 'wheel') this.#openWheel();
    else this.wheel.close();
    this.input.pressed.clear();
    this.input.forgetTaps();
    this.hud.wayBack(this.input);
    this.menus.pause(mode === 'pause', this.company.on);
    document.querySelector('#map').hidden = mode !== 'map';
    if (mode === 'map') {
      this.hud.journal(this.story.found, this.story.tales.map((id) => TALES[id]), this.clock.day);
      const { hero, herd, riding } = this.party;
      const { together } = this.story.flags;
      const mine = placeById('mine');
      this.map.open({ hero: underground(hero.x) ? { ...hero, x: mine.x, z: mine.z } : hero, found: this.story.found, friendsWait: !together, ponies: !together ? PADDOCK : !riding && herd.gapTo(hero) > 12 ? herd.of(this.party.self) : null, hunch: this.#smithHunch() });
    }
    document.querySelector('#bag').hidden = mode !== 'bag';
    if (mode === 'bag') this.#showBag();
    if (mode === 'pause') this.save();
  }

  /** You drop the map, the bag or the ring of choices. */
  #putAway() {
    if (['wheel', 'map', 'bag'].includes(this.mode)) this.#setMode('play');
  }

  #openWheel() {
    this.story.flags.wheel = true;
    this.wheel.open(this.#choices(), this.input);
  }

  /** Your idea of where the smith lives: near the truth, different each journey, until you find it. */
  #smithHunch() {
    if (this.#knows('forge')) return null;
    const forge = placeById('forge');
    const [dx, dz] = this.story.flags.hunch;
    return { x: forge.x + dx, z: forge.z + dz, far: HUNCH.far };
  }

  #showBag() {
    const { bag, hunger } = this;
    const canEat = (item) => this.calmFor > 4 && (hunger.peckish || (item === 'apple' && this.hearts < 3));
    const then = (act) => (...what) => {
      act(...what);
      this.#showBag();
    };
    this.hud.bag(bag, {
      words: hunger.words,
      canEat,
      // Things may have changed since the bag was drawn.
      onEat: then((item, from) => { if (canEat(item) && bag.count(item)) this.#serve(item, from); }),
      onMove: then((item, from, to) => bag.shift(item, from, to)),
    });
  }

  #quit() {
    this.save();
    this.company.close();
    this.dialogue.drop();
    this.#setMode('title');
    this.hud.show(false);
    this.menus.title(true, Boolean(loadJourney()));
  }

  #reset() {
    this.dialogue.drop();
    this.map.forget();
    this.clock = new Clock();
    this.necklace = new Necklace();
    this.threshers = new Threshers();
    this.creepwood = new Creepwood();
    this.bandits = new Bandits();
    this.grubkins = new Grubkins();
    this.ferry = new Ferry();
    this.mickle = new Mickle();
    this.citizens = new Citizens();
    this.trolls = new Trolls((x, z) => this.#fixedNear(x, z));
    this.goblins = new Goblins((x, z) => this.#fixedNear(x, z));
    this.gapGoblins = new Goblins((x, z) => this.#fixedNear(x, z), undefined, 'gapcamp');
    this.torch = 0;
    this.testing = false;
    /** True in a friend's journey, which is theirs to save. */
    this.visiting = false;
    this.farmhands = new Farmhands();
    this.travellers = new Travellers((x, z) => this.#solidsNear(x, z));
    this.village = new VillageLife((x, z) => this.#solidsNear(x, z));
    this.talkingTo = null;
    this.mire = new Mire();
    this.tread = new Tread();
    this.wolves = new Wolves((x, z) => this.#solidsNear(x, z));
    this.bag = new Bag();
    this.weariness = new Weariness();
    this.hunger = new Hunger();
    this.scatter.keepClear(null);
    this.creepwood.gloom = 0;
    this.story = { flags: { hunch: newHunch() }, found: new Set(), heard: new Set(), tales: [] };
    Object.assign(this, { hearts: 3, mutterIn: 60, walked: 0, wasWinded: false, nudged: false, swungAt: -99, slash: false, wish: 0, facing: null, guard: new Guard(), fear: 0, tired: 0, hungry: 0, hushed: false, chased: false, camp: null, at: undefined, busy: false, calmFor: 20, picked: new Map(), told: new Map(), toldSpecial: new Map() });
    this.wake = { x: HOME.x, z: HOME.z };
    Object.assign(this.party.hero, { breath: 1, winded: false, down: 0 });
    this.party.dismount();
    Object.assign(this.party, { self: 'pell', lent: [] });
    this.party.stations = null;
    this.party.setOut(['tansy']);
    this.party.herd.settle(PADDOCK);
    this.party.moveTo(HOME.x + 0.2, HOME.z + 0.2, HOME.door);
    const circle = [[1.3, 1.4], [-0.6, 1.9], [0.1, -1.3]];
    this.party.friends.forEach((friend, i) => Object.assign(friend, { x: HOME.x + circle[i][0], z: HOME.z + circle[i][1], yaw: Math.atan2(-circle[i][0], -circle[i][1]) }));
    this.party.trail = circle.flatMap(([x, z]) => Array.from({ length: 5 }, () => ({ x: HOME.x + x, z: HOME.z + z, up: 0 }))).reverse();
    this.camera.yaw = HOME.door + Math.PI;
    this.look = [0, 0, -1];
  }

  #restore(journey) {
    const { flags, found, heard, tales } = journey;
    // Journeys saved before friends could be elsewhere have everyone along.
    const friends = journey.friends ?? FRIENDS;
    flags.together = friends.length > 1;
    flags.hunch ??= newHunch();
    this.story = { flags, found: new Set(), heard: new Set(heard), tales };
    this.hearts = journey.hearts;
    this.bag.restore({ ...journey, pockets: journey.pockets ?? { apple: Math.min(journey.apples ?? 2, 6) } }, friends);
    this.weariness = new Weariness(journey.awake);
    this.hunger = new Hunger(journey.hunger);
    this.party.setOut(friends);
    this.clock = new Clock(journey.hour, journey.day);
    // Journeys from an older country go on at home, in this one.
    if (journey.seed !== this.seed || journey.edition !== EDITION) {
      this.party.moveTo(this.party.hero.x, this.party.hero.z, HOME.door);
      if (flags.together) this.party.herd.settle(HOME_PADDOCK);
      return;
    }
    this.story.found = new Set(found);
    Object.assign(this, { wake: journey.wake, camp: journey.camp ? new Camp({ done: 1, ...journey.camp }) : null });
    this.scatter.keepClear(this.camp);
    this.map.unpack(journey.map);
    this.map.learn(heard.filter((id) => id.startsWith('place:')).map((id) => id.slice(6)));
    this.ferry = new Ferry(journey.ferry);
    this.mickle = new Mickle(journey.mickle);
    this.bandits = new Bandits(journey.bandits);
    this.trolls = new Trolls((x, z) => this.#fixedNear(x, z), journey.trolls);
    this.goblins = new Goblins((x, z) => this.#fixedNear(x, z), journey.goblins);
    this.gapGoblins = new Goblins((x, z) => this.#fixedNear(x, z), journey.gapGoblins, 'gapcamp');
    this.party.moveTo(journey.x, journey.z, journey.yaw);
    if (journey.ponies) for (const pony of journey.ponies) this.party.herd.put(pony.owner, pony);
    else this.party.herd.settle(journey);
    this.ferry.bringAshore(this.party);
    this.camera.yaw = this.party.hero.yaw + Math.PI;
  }

  #applySettings(change) {
    Object.assign(this.settings, change);
    saveSettings(this.settings);
    this.sound.setVolume(this.settings.volume);
    this.company.voice.setVolume(this.settings.voices);
    this.renderer.setLines(this.settings.pixels);
    this.scatter.setDetail(...DETAIL[this.settings.detail]);
  }

  #makeBatches() {
    const { renderer } = this;
    this.batches = {};
    for (const [name, shape] of Object.entries(SCENERY)) this.batches[name] = renderer.batch(shape, { castsShadow: !NO_SHADOW.has(name), scenery: !DECKS.has(name), warp: WARP[name] });
    const moving = { stalker: SCENERY.creep0, loot: SCENERY.apples, campFire: SCENERY.campfire, bundle: BUNDLE };
    for (const [name, figure] of Object.entries(FIGURES)) {
      for (const part of ['body', 'head', 'arm', 'leg']) if (figure[part]) moving[`${name}.${part}`] = figure[part];
    }
    Object.assign(moving, WEAPONS, TOOLS);
    for (const [name, shape] of Object.entries(moving)) this.batches[name] = renderer.batch(shape, { scenery: name === 'stalker' });
    /** Batches that are filled again every frame. */
    this.moving = [...Object.keys(moving), ...ROOMS.map(({ roof }) => roof), 'mat', 'raft', 'rope', 'gateLeaf'].map((name) => this.batches[name]);
  }

  // ---- other players

  /** Opens your journey to friends. @returns {Promise<string>} the link for them */
  #invite() {
    if (!this.company.voice.on) this.company.toggleVoice();
    return this.company.host();
  }

  /** You followed a friend's link. The journey begins once theirs has answered. */
  #knock() {
    this.sound.start();
    this.company.toggleVoice();
    this.company.join(invitation());
    this.menus.knocking('Waiting for your friend to play');
  }

  /** What the host tells from time to time. The first time it puts you next to them. */
  #arrive({ hour, day, flags, x, z, yaw, ponies }) {
    if (![hour, day, x, z, yaw].every(Number.isFinite) || !Array.isArray(ponies)) return;
    if (!this.visiting) {
      const { party, company } = this;
      this.begin(null, true);
      this.visiting = true;
      Object.assign(this.story.flags, { together: Boolean(flags?.together), swords: Boolean(flags?.swords), wheel: true });
      party.self = company.role;
      party.setOut([]);
      for (const pony of ponies) if (ROLES.includes(pony.owner) && [pony.x, pony.z, pony.yaw].every(Number.isFinite)) party.herd.put(pony.owner, pony);
      party.moveTo(x + Math.cos(yaw) * 1.5, z - Math.sin(yaw) * 1.5, yaw);
      this.camera.yaw = yaw + Math.PI;
      this.wake = { x, z };
      this.hud.remark(null, 'You have joined your friend.');
    }
    if (Math.abs(this.clock.hour - hour) > CLOCK_SLIP || this.clock.day !== day) this.clock = new Clock(hour, day);
    if (flags?.swords) this.story.flags.swords = true;
  }

  #world() {
    const { clock, story: { flags }, party: { hero, herd } } = this;
    return {
      hour: clock.hour, day: clock.day, x: hero.x, z: hero.z, yaw: hero.yaw, flags: { together: flags.together, swords: flags.swords },
      ponies: herd.ponies.map(({ owner, x, z, yaw }) => ({ owner, x, z, yaw })),
    };
  }

  #joined(name) {
    this.party.lend(name);
    if (this.company.players.includes(name)) this.hud.remark(null, name === 'pell' ? 'There is your friend.' : `A friend has joined you. They are ${NAMES[name]}.`);
  }

  #parted(name) {
    this.hud.remark(null, `The friend who was ${NAMES[name]} has left.`);
    this.party.takeBack(name);
  }

  #cutOff(why) {
    if (this.mode === 'title') this.menus.knocking(why);
    else this.hud.remark(null, why ?? 'The line to your friends broke. Trying again.');
  }

  #keepCompany(dt) {
    const { company, party, input } = this;
    if (company.on && this.mode !== 'title') {
      if (input.wasPressed('speak')) company.toggleVoice();
      for (const one of company.others.figures) if (one.riding) party.herd.put(one.name, one);
      const { x, y, z } = party.hero;
      company.update(dt, this.#figures(), () => this.#world(), { at: [x, y + 1.3, z], look: this.look });
    }
    this.hud.company(company, input.label('speak'));
  }

  // ---- camera

  #moveCamera(dt) {
    const { camera, input, party: { hero } } = this;
    const drag = input.takeDrag();
    if (this.mode === 'play') {
      camera.yaw -= drag.x * 0.006;
      camera.pitch = clamp(camera.pitch + drag.y * 0.004, -0.12, 1.2);
      camera.far = clamp(camera.far * (1 + input.wheel * 0.0011), 3.5, 16);
      camera.yaw -= input.direction().x * 0.95 * dt;
    }
    const indoors = this.mode === 'title' ? null : roomAt(hero) ?? (underground(hero.x) ? CAVERN : null);
    const pitch = this.mode === 'title' ? 0.16 : indoors ? Math.max(camera.pitch, indoors === CAVERN ? 0.45 : 0.78) : camera.pitch;
    const far = this.mode === 'title' ? 30 : (indoors ? indoors.radius + 3.1 : camera.far) + (this.party.riding ? 3.5 : 0);
    const below = indoors === CAVERN;
    // Between walls of rock it comes closer, and doesn't tip over to look down.
    const hemmed = below || (inRange(hero.x, hero.z) && hero.y > 60);
    const free = hemmed && this.mode !== 'title' ? this.#rockBehind(far, pitch) : indoors || this.mode === 'title' ? far : this.fixtures.city.roomBehind(hero, camera.yaw, pitch, far);
    camera.shown = damp(camera.shown, free, free < camera.shown ? 12 : 4, dt);
    // Close behind you it looks down over your head.
    const tilt = Math.max(pitch, free < far ? 0.62 - free * 0.06 : -1, this.mode === 'title' || hemmed ? -1 : this.#riseBehind(free));
    camera.shownPitch = damp(camera.shownPitch ?? tilt, tilt, 5, dt);
    camera.height = damp(camera.height ?? hero.y, hero.y, 9, dt);
    const flat = Math.cos(camera.shownPitch);
    this.look = [-Math.sin(camera.yaw) * flat, -Math.sin(camera.shownPitch), -Math.cos(camera.yaw) * flat];
  }

  /** How far back the camera can go, in a cave or a gully, before it is in the rock. */
  #rockBehind(far, pitch) {
    const { camera, party: { hero } } = this;
    for (let d = 1; d <= far; d += 0.5) {
      const back = d * Math.cos(pitch);
      const top = ground(hero.x + Math.sin(camera.yaw) * back, hero.z + Math.cos(camera.yaw) * back);
      if (top > hero.y + EYE_HEIGHT + d * Math.sin(pitch) - 0.5) return Math.max(underground(hero.x) ? 3 : 4.5, d - 0.5);
    }
    return far;
  }

  /** How steeply the camera has to look down to see you over the ground behind you. */
  #riseBehind(far) {
    const { camera, party: { hero } } = this;
    const from = (camera.height ?? hero.y) + EYE_HEIGHT;
    return Math.max(...[0.35, 0.65, 1].map((part) => {
      const back = far * part;
      const rise = ground(hero.x + Math.sin(camera.yaw) * back, hero.z + Math.cos(camera.yaw) * back) + CAMERA_ABOVE - from;
      return Math.min(Math.atan2(rise, back), 1);
    }));
  }

  #eye() {
    const { camera, party: { hero } } = this;
    const rise = EYE_HEIGHT + (this.party.riding ? 0.7 : 0) + (this.mode === 'title' ? 7 : 0);
    const look = this.look ?? [0, 0, -1];
    const at = [hero.x, (camera.height ?? hero.y) + rise, hero.z];
    const eye = at.map((v, i) => v - look[i] * camera.shown);
    eye[1] = Math.max(eye[1], ground(eye[0], eye[2]) + CAMERA_ABOVE, 0.8);
    return eye;
  }
}
