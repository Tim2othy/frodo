/** Ties the systems together. Rules live in the systems, not here. */

import { clamp, damp, distance, placed } from './core/math.js';
import { Input } from './core/input.js';
import { FRIEND_TALK, HERMIT, INTRO, REMARKS, SCENES, VILLAGERS } from './content/talk.js';
import { FIGURES, poseFigure } from './actors/figures.js';
import { Party } from './actors/party.js';
import { Renderer } from './gfx/renderer.js';
import { nightAt, skyAt } from './gfx/sky.js';
import { Clock } from './systems/clock.js';
import { Creepwood } from './systems/creepwood.js';
import { Necklace } from './systems/necklace.js';
import { Bandits, Grubkins } from './systems/rascals.js';
import { loadJourney, loadSettings, saveJourney, saveSettings } from './systems/save.js';
import { Sound } from './systems/sound.js';
import { HOOFBEATS, Threshers } from './systems/threshers.js';
import { Dialogue, Hud, Menus } from './ui/hud.js';
import { WorldMap } from './ui/map.js';
import { furnish } from './world/furnish.js';
import { inThicket } from './world/cover.js';
import { BOUNDS, desolation, ground, onBridge, riverDistance } from './world/land.js';
import { NO_SHADOW, SCENERY } from './world/models.js';
import { drawMotes } from './world/motes.js';
import { BED, HOME, placeAt, placeById } from './world/places.js';
import { Scatter } from './world/scatter.js';
import { Terrain } from './world/terrain.js';

const DETAIL = { low: [3, 0.35], medium: [5, 0.75], high: [7, 1] };
const TALES = {
  thresher: ['Straw on the Wind', 'A rider of bound straw came hunting after the moths.'],
  river: ['Wet Straw', 'It chased us to the water and could go no further.'],
  pruned: ['Snip', 'The Creepwood closed in. Marrable the Pruner cut us out of it.'],
  bandits: ["The Ha'penny Toll", 'Three bandits, one stick, and a matter of apples.'],
  grubkins: ['Potatoes With Teeth', 'Grubkins came out of the grass for the apples.'],
  hermit: ['The Last Lit Window', 'Quill of Halfway knew the necklace, and knew my aunt.'],
  mine: ['A Moth-Shaped Keyhole', 'We found the copper door. It was warm, and it was locked.'],
};
const EYE_HEIGHT = 0.85;
/** The edges of the picture turn blue below this much breath. */
const TIRED = 0.2;
/** How long each loading frame may take. */
const LOAD_MS = 60;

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
    this.fixtures = furnish(this.batches);
    this.scatter = new Scatter(this.batches);
    this.terrain = new Terrain(this.renderer.gl);
    this.party = new Party((x, z) => this.#solidsNear(x, z));
    this.hud = new Hud();
    this.dialogue = new Dialogue(() => this.sound.talk());
    this.map = new WorldMap(document.querySelector('#map canvas'));
    this.menus = new Menus({
      input: this.input, settings: this.settings,
      onNew: () => this.begin(null), onContinue: () => this.begin(loadJourney()),
      onResume: () => this.#setMode('play'), onQuit: () => this.#quit(),
      onSettings: (change) => this.#applySettings(change),
    });
    this.#reset();
    this.#applySettings({});
    addEventListener('resize', () => {
      this.renderer.resize();
      if (this.mode === 'map') this.map.draw();
    });
    addEventListener('pagehide', () => this.save());
  }

  /** Builds land for a moment. Returns true when the first view is complete. */
  load() {
    const until = performance.now() + LOAD_MS;
    let ready = false;
    while (!ready && performance.now() < until) ready = this.terrain.update(this.#eye(), 4);
    this.menus.loading(ready ? '' : `Growing the world: ${this.terrain.tiles.size} fields`, ready);
    if (ready) this.menus.title(true, Boolean(loadJourney()));
    return ready;
  }

  begin(journey) {
    this.sound.start();
    this.sound.setVolume(this.settings.volume);
    this.#reset();
    if (journey) this.#restore(journey);
    this.menus.title(false);
    this.hud.show(true);
    this.#setMode('play');
    this.hintsUntil = this.time + 45;
    if (!journey) this.#say(INTRO);
  }

  save() {
    if (this.mode === 'title') return;
    const { hero } = this.party;
    saveJourney({
      x: hero.x, z: hero.z, yaw: hero.yaw, hour: this.clock.hour, day: this.clock.day, hearts: this.hearts, apples: this.apples,
      wake: this.wake, camp: this.camp, flags: this.story.flags, found: [...this.story.found], heard: [...this.story.heard],
      tales: this.story.tales, map: this.map.pack(),
    });
  }

  update(dt) {
    this.time += dt;
    const { input, party } = this;
    this.terrain.update(this.#eye(), 1);
    this.scatter.update(party.hero.x, party.hero.z);
    this.#menuKeys();
    if (this.dialogue.open) this.dialogue.update(dt, input);
    if (this.mode === 'play') this.#play(dt);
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

    const indoors = this.mode !== 'title' && distance(hero, HOME) < HOME.radius;
    if (!indoors) batches.homeRoof.add(placed(HOME.x, ground(HOME.x, HOME.z), HOME.z, HOME.door));
    if (this.mode !== 'title') {
      party.draw(batches, { heroAlpha: 1 - necklace.veil * 0.62, talkingTo: this.dialogue.speaker, time: this.time });
    }
    this.#drawFolk();
    this.threshers.draw(batches, lamps);
    this.creepwood.draw(batches, this.time, lamps);
    this.bandits.draw(batches, hero);
    this.grubkins.draw(batches);
    if (this.camp) this.#drawCamp(lamps);
    necklace.draw(renderer.dots, hero, this.time);
    if (necklace.moths > 0.05) lamps.push({ x: hero.x, y: hero.y + 1.2, z: hero.z, reach: 4 + necklace.moths * 7, color: [0.5, 0.55, 0.9].map((c) => c * necklace.moths) });
    drawMotes(renderer.dots, hero, this.time, night, { chimneys: this.fixtures.chimneys, fires: this.#fires() });

    const sky = skyAt(hour);
    renderer.draw({ eye: this.#eye(), forward: this.look }, sky, {
      terrain: this.terrain, focus: [hero.x, hero.y + 1, hero.z], feet: [hero.x, hero.y, hero.z], lamps, time: this.time,
      mist: this.creepwood.gloom * 0.016 + this.creepwood.dread * 0.05,
      seeThrough: this.mode !== 'title',
      effects: { uHidden: necklace.veil, uDread: Math.max(this.creepwood.dread, this.fear), uHurt: this.hurtGlow, uTired: this.tired, uShade: this.fadeUp },
    });
  }

  // ---- one step of play

  #play(dt) {
    const { input, party, necklace, clock } = this;
    const { hero } = party;
    const talking = this.dialogue.open;
    const held = talking || this.busy || this.creepwood.mood === 'caught';
    if (!held) {
      clock.update(dt);
      if (input.wasPressed('necklace')) this.#toggleNecklace();
      if (input.wasPressed('pony')) this.#togglePonies();
      if (input.wasPressed('rest')) this.#makeCamp();
    }
    const wasUp = !hero.grounded;
    const jump = !held && input.wasPressed('jump');
    if (jump && hero.grounded) this.sound.jump();
    party.update(dt, held ? { x: 0, y: 0 } : input.direction(), this.camera.yaw, { run: input.isHeld('run') || input.dashing, sneak: input.isHeld('sneak'), jump });
    if (wasUp && hero.grounded) this.sound.land();
    if (party.stepped > (party.riding ? 1.5 : 0.95)) {
      party.stepped = 0;
      if (hero.grounded) this.sound.step(hero.pace, party.riding);
    }
    if (party.riding && party.poniesRefuse()) {
      party.riding = false;
      this.#remark('ponies');
    }
    necklace.update(dt);
    this.map.reveal(hero.x, hero.z);
    if (!held) this.#dangers(dt);
    this.#places();
    this.#offer(held);
    this.#recover(dt);
    this.tired = damp(this.tired, clamp(1 - hero.breath / TIRED, 0, 1), 3, dt);
    this.hud.update({ clock, apples: this.apples, necklace, input });
    this.hud.hints(input, this.time < this.hintsUntil && !talking);
    this.sound.update(dt, {
      river: riverDistance(hero.x, hero.z), height: hero.y, thresher: this.threshers.nearest(hero), dread: this.creepwood.dread,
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
    this.chased = rode.chasing;
    this.fear = damp(this.fear, rode.chasing ? 0.45 : 0, 2, dt);
    this.#hear(rode, safe);
    if (rode.sighted) this.#first('thresher', 'thresher');
    if (rode.balked) this.#first('river', 'balked');
    if (rode.hit) this.#hurt(rode.hit, 11, 'A rake, a rush of straw, and then nothing.');
    if (necklace.betrays && necklace.worn && !this.warned) this.#remark('betrayed');
    this.warned = necklace.betrays;

    const wood = this.creepwood.update(dt, hero, this.look, story.flags.pruned);
    if (wood === 'closing') this.#say(SCENES.creepClosing);
    if (wood === 'caught') this.hud.remark(null, 'The branches close.');

    const robbed = this.bandits.update(dt, hero, necklace.worn);
    if (robbed === 'stop') this.#meetBandits();
    if (robbed === 'hit') this.#hurt(this.bandits.gang[0], 6, 'Robbed, bruised, and out of apples.');

    const grub = this.grubkins.update(dt, hero, { night: clock.isNight, apples: this.apples, hidden: necklace.worn, safe });
    if (grub === 'seen') this.#first('grubkins', 'grubkins');
    if (grub === 'stole') {
      this.apples--;
      this.#remark('stole');
    }
    if (grub === 'squashed') {
      this.apples += 2;
      hero.vy = 4.5;
      this.sound.pick();
      this.#remark('squashed');
    }
    const danger = rode.chasing || this.creepwood.mood !== 'quiet' || this.bandits.mood === 'chasing' || this.grubkins.pack.length;
    this.calmFor = danger ? 0 : this.calmFor + dt;
  }

  /** Hoofbeats, and what your friends make of them. */
  #hear(rode, safe) {
    const { hero, riding } = this.party;
    for (const { x, z, gap } of rode.beats) {
      const right = ((x - hero.x) * Math.cos(this.camera.yaw) - (z - hero.z) * Math.sin(this.camera.yaw)) / Math.max(gap, 1);
      this.sound.hooves(1 - gap / HOOFBEATS, clamp(right, -1, 1) * 0.8);
    }
    if (safe || rode.chasing) return;
    if (rode.heard) this.#remark('hooves');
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
    this.party.riding = false;
    hero.yaw = Math.atan2(marrable.x - hero.x, marrable.z - hero.z);
    this.camera.yaw = hero.yaw + Math.PI - 0.5;
    await this.#say(SCENES.rescue);
  }

  async #meetBandits() {
    const effect = await this.#say(SCENES.bandits);
    this.#tell('bandits');
    if (effect === 'payToll' && this.apples >= 3) {
      this.apples -= 3;
      this.bandits.befriend();
    } else if (effect === 'payToll') {
      await this.#say(SCENES.noApples);
      this.bandits.chase();
    } else if (effect === 'spookBandits') {
      if (!this.necklace.worn) this.#toggleNecklace();
      this.bandits.flee();
    } else this.bandits.chase();
  }

  #hurt(from, force, ending) {
    this.hearts--;
    this.hurtGlow = 1;
    this.sound.hurt();
    this.party.riding = false;
    this.party.knock(from.x, from.z, force);
    if (this.hearts > 0) this.#remark('hit');
    else this.#wakeUp(ending);
  }

  async #wakeUp(text) {
    this.busy = true;
    await this.hud.fade(`${text} You wake where you last slept.`);
    this.threshers.scatter();
    this.hearts = 3;
    this.apples = Math.max(0, this.apples - 2);
    this.necklace.worn = false;
    this.necklace.moths = 0;
    this.clock.sleepUntilMorning();
    this.party.moveTo(this.wake.x, this.wake.z);
    await new Promise((done) => setTimeout(done, 1700));
    this.hud.clearFade();
    this.busy = false;
  }

  #recover(dt) {
    this.fadeUp = damp(this.fadeUp, 1, 2, dt);
    if (this.creepwood.mood === 'freed' && !this.story.flags.pruned) this.#rescue();
    if (this.creepwood.mood === 'caught') this.creepwood.update(dt, this.party.hero, this.look, false);
    this.munch = this.hearts < 3 && this.calmFor > 6 && this.apples > 0 ? (this.munch ?? 0) + dt : 0;
    if (this.munch > 3) {
      this.munch = 0;
      this.apples--;
      this.hearts++;
      this.sound.pick();
      this.#remark('apple');
    }
  }

  // ---- things to do

  #offer(held) {
    const option = held ? null : this.#nearestOption();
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
    for (const villager of this.#folk()) offer(villager, 2.4, `Talk to ${villager.id === 'hermit' ? 'the hermit' : villager.id[0].toUpperCase() + villager.id.slice(1)}`, () => this.#talkTo(villager));
    if (this.creepwood.marrable) offer(this.creepwood.marrable, 3.4, 'Talk to Marrable', () => this.#say(SCENES.marrable));
    if (this.bandits.mood === 'friendly') offer(this.bandits.camp, 5, "Talk to Ha'penny Joss", () => this.#say(SCENES.banditsFriendly));
    offer(BED, 1.7, 'Sleep until morning', () => this.#sleep('Your own bed.'));
    const mine = placeById('mine');
    offer(mine, 6, 'Try the copper door', async () => {
      await this.#say(SCENES.mine);
      this.#tell('mine');
    });
    offer(placeById('sitters'), 6, 'Sleep among the Sitters', () => this.#sleep('Five rocks keep watch.'));
    offer(placeById('bench'), 3, 'Sit and look at the sea', () => this.#say(FRIEND_TALK.find((t) => t.id === 'bench')));
    if (this.camp) offer(this.camp, 4, 'Sleep until morning', () => this.#sleep('The fire burns low.'));
    for (const tree of this.scatter.near(hero.x, hero.z, 3)) {
      if (tree.name === 'apple' && this.picked.get(tree.id) !== this.clock.day) offer(tree, 2.6, 'Shake the apple tree', () => this.#shake(tree));
    }
    if (!options.length && !riding) {
      const friend = friends.reduce((a, b) => (distance(a, hero) < distance(b, hero) ? a : b));
      const idle = hero.pace === 'still' || this.chased;
      if (idle) offer(friend, 3, 'Talk to your friends', () => this.#chat());
    }
    return options.sort((a, b) => a.gap - b.gap)[0] ?? null;
  }

  #shake(tree) {
    this.picked.set(tree.id, this.clock.day);
    this.apples += 2;
    this.sound.pick();
    this.hud.remark(null, 'Two apples fall. You catch one. Fig catches the other, with the hat.');
  }

  async #talkTo(villager) {
    const context = this.#context();
    const fitting = villager.talk.filter((t) => !t.when || t.when(context));
    const count = this.told.get(villager.id) ?? 0;
    const special = fitting.find((t) => t.when && !this.toldSpecial.has(t));
    const plain = fitting.filter((t) => !t.when);
    const script = special ?? plain[count % plain.length];
    if (special) this.toldSpecial.add(special);
    else this.told.set(villager.id, count + 1);
    await this.#say(script);
    if (script.effect === 'giveApples') {
      this.apples += 4;
      this.sound.pick();
    }
    if (script.effect === 'metHermit') {
      this.story.flags.hermit = true;
      this.#tell('hermit');
    }
  }

  #chat() {
    const context = this.#context();
    const fresh = FRIEND_TALK.find((t) => t.when?.(context) && (t.repeat || !this.story.heard.has(t.id)));
    const idle = FRIEND_TALK.filter((t) => t.idle);
    this.idleAt = (this.idleAt ?? -1) + 1;
    const script = fresh ?? idle[this.idleAt % idle.length];
    this.story.heard.add(script.id);
    this.#say(script);
  }

  #context() {
    const { hero } = this.party;
    return {
      night: this.clock.isNight, apples: this.apples, hearts: this.hearts, flags: this.story.flags, moths: this.necklace.moths,
      place: placeAt(hero.x, hero.z)?.id, desolation: desolation(hero.x, hero.z), x: hero.x, chased: this.chased,
    };
  }

  #toggleNecklace() {
    this.necklace.worn = !this.necklace.worn;
    this.sound.necklace(this.necklace.worn);
  }

  #togglePonies() {
    const { party } = this;
    if (!party.riding && party.poniesRefuse()) this.#remark('ponies');
    else if (party.hero.grounded) party.riding = !party.riding;
  }

  async #makeCamp() {
    const { hero } = this.party;
    if (this.calmFor < 4 || this.threshers.nearest(hero) < 90) {
      this.hud.remark('tansy', 'Not here. Not with that about.');
      return;
    }
    if (hero.y < 0.6 || onBridge(hero.x, hero.z) || distance(hero, HOME) < HOME.radius + 1) {
      this.hud.remark('tansy', 'Not here. Somewhere flat and dry.');
      return;
    }
    this.camp = { x: hero.x + Math.sin(hero.yaw) * 2.2, z: hero.z + Math.cos(hero.yaw) * 2.2, yaw: hero.yaw };
    this.party.riding = false;
    this.hud.remark('brindle', 'Fire up, pot on. Say when you want to sleep.');
  }

  async #sleep(text) {
    this.busy = true;
    await this.hud.fade(text);
    this.clock.sleepUntilMorning();
    this.hearts = 3;
    this.party.hero.breath = 1;
    const { hero } = this.party;
    this.wake = { x: hero.x, z: hero.z };
    this.threshers.scatter();
    this.save();
    await new Promise((done) => setTimeout(done, 1500));
    this.hud.clearFade();
    this.busy = false;
  }

  // ---- small helpers

  async #say(script) {
    this.input.pressed.clear();
    return this.dialogue.play(script);
  }

  #remark(id) {
    const [who, text] = REMARKS[id][Math.floor(Math.random() * REMARKS[id].length)];
    this.hud.remark(who, text);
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
    }
    this.at = at?.id ?? null;
    const edge = hero.x < BOUNDS.west + 1 || hero.x > BOUNDS.east - 1 || Math.abs(hero.z) > BOUNDS.south - 1;
    if (edge && !this.atEdge) this.hud.remark('tansy', "The map stops here, and so do my feet. Let's turn round.");
    this.atEdge = edge;
  }

  #isSafe() {
    const { hero } = this.party;
    return ['town', 'sitters', 'halfway'].includes(placeAt(hero.x, hero.z)?.id);
  }

  #folk() {
    const hermit = placeById('halfway');
    const all = [...VILLAGERS, { ...HERMIT, x: hermit.x + 3.6, z: hermit.z + 4.8, yaw: 1.6 }];
    return all.filter((f) => !(this.clock.isNight && ['orrin', 'sedge'].includes(f.id)));
  }

  #drawFolk() {
    const { hero } = this.party;
    for (const f of this.#folk()) {
      const gap = distance(f, hero);
      if (gap > 200) continue;
      const yaw = gap < 5 ? Math.atan2(hero.x - f.x, hero.z - f.z) : f.yaw;
      poseFigure(this.batches, f.look, { x: f.x, y: ground(f.x, f.z), z: f.z, yaw, stride: this.time * 1.3 + f.x, swing: 0.07, size: 1.05 });
    }
  }

  #drawCamp(lamps) {
    const { x, z, yaw } = this.camp;
    const y = ground(x, z);
    this.batches.campFire.add(placed(x, y, z));
    for (const a of [yaw - 0.75, yaw + 0.75]) {
      const [tx, tz] = [x + Math.sin(a) * 3.1, z + Math.cos(a) * 3.1];
      this.batches.bedroll.add(placed(tx, ground(tx, tz), tz, a + Math.PI));
    }
    lamps.push({ x, y: y + 0.9, z, reach: 12, color: [2.6, 1.2, 0.4].map((c) => c * (1 + Math.sin(this.time * 11) * 0.06)) });
  }

  #fires() {
    return this.camp ? [...this.fixtures.fires, { ...this.camp, y: ground(this.camp.x, this.camp.z) + 0.5 }] : this.fixtures.fires;
  }

  *#solidsNear(x, z) {
    yield* this.scatter.near(x, z);
    yield* this.fixtures.solids;
    yield* this.creepwood.solids;
    for (const f of this.#folk()) yield { x: f.x, z: f.z, solid: 0.35 };
  }

  #menuKeys() {
    const { input, mode } = this;
    if (mode === 'play' && !this.dialogue.open && !this.busy) {
      if (input.wasPressed('map')) this.#setMode('map');
      else if (input.wasPressed('pause')) this.#setMode('pause');
    } else if (mode === 'map') {
      if (input.wasPressed('map') || input.wasPressed('pause')) this.#setMode('play');
      const way = input.direction();
      if (way.x || way.y) this.map.pan((way.x * 9) / this.map.view.scale, (-way.y * 9) / this.map.view.scale);
    } else if (mode === 'pause' && input.wasPressed('pause')) this.#setMode('play');
  }

  #setMode(mode) {
    this.mode = mode;
    this.input.pressed.clear();
    this.menus.pause(mode === 'pause');
    document.querySelector('#map').hidden = mode !== 'map';
    if (mode === 'map') {
      this.hud.journal(this.story.found, this.story.tales.map((id) => TALES[id]));
      this.map.open(this.party.hero, this.story.found);
    }
    if (mode === 'pause') this.save();
  }

  #quit() {
    this.save();
    this.#setMode('title');
    this.hud.show(false);
    this.menus.title(true, true);
  }

  #reset() {
    this.map.forget();
    this.clock = new Clock();
    this.necklace = new Necklace();
    this.threshers = new Threshers();
    this.creepwood = new Creepwood();
    this.bandits = new Bandits();
    this.grubkins = new Grubkins();
    this.creepwood.gloom = 0;
    this.story = { flags: {}, found: new Set(), heard: new Set(), tales: [] };
    Object.assign(this, { hearts: 3, apples: 2, fear: 0, tired: 0, hushed: false, chased: false, camp: null, at: undefined, busy: false, calmFor: 20, picked: new Map(), told: new Map(), toldSpecial: new Set() });
    this.wake = { x: HOME.x, z: HOME.z };
    Object.assign(this.party.hero, { breath: 1, winded: false });
    this.party.riding = false;
    this.party.moveTo(HOME.x + 0.2, HOME.z + 0.2, HOME.door);
    const circle = [[1.3, 1.4], [-0.6, 1.9], [0.1, -1.3]];
    this.party.friends.forEach((friend, i) => Object.assign(friend, { x: HOME.x + circle[i][0], z: HOME.z + circle[i][1], yaw: Math.atan2(-circle[i][0], -circle[i][1]) }));
    this.party.trail = circle.flatMap(([x, z]) => Array.from({ length: 5 }, () => ({ x: HOME.x + x, z: HOME.z + z, up: 0 }))).reverse();
    this.camera.yaw = HOME.door + Math.PI;
    this.look = [0, 0, -1];
  }

  #restore(journey) {
    const { flags, found, heard, tales } = journey;
    this.story = { flags, found: new Set(found), heard: new Set(heard), tales };
    Object.assign(this, { hearts: journey.hearts, apples: journey.apples, wake: journey.wake, camp: journey.camp });
    this.clock = new Clock(journey.hour, journey.day);
    this.map.unpack(journey.map);
    this.party.moveTo(journey.x, journey.z, journey.yaw);
    this.camera.yaw = journey.yaw + Math.PI;
  }

  #applySettings(change) {
    Object.assign(this.settings, change);
    saveSettings(this.settings);
    this.sound.setVolume(this.settings.volume);
    this.renderer.setLines(this.settings.pixels);
    this.scatter.setDetail(...DETAIL[this.settings.detail]);
  }

  #makeBatches() {
    const { renderer } = this;
    this.batches = {};
    for (const [name, shape] of Object.entries(SCENERY)) this.batches[name] = renderer.batch(shape, { castsShadow: !NO_SHADOW.has(name), scenery: true });
    const moving = { stalker: SCENERY.creep, loot: SCENERY.apples, campFire: SCENERY.campfire };
    for (const [name, figure] of Object.entries(FIGURES)) {
      for (const part of ['body', 'arm', 'leg']) if (figure[part]) moving[`${name}.${part}`] = figure[part];
    }
    for (const [name, shape] of Object.entries(moving)) this.batches[name] = renderer.batch(shape, { scenery: name === 'stalker' });
    /** Batches that are filled again every frame. */
    this.moving = [...Object.keys(moving), 'homeRoof', 'bedroll'].map((name) => this.batches[name]);
  }

  // ---- camera

  #moveCamera(dt) {
    const { camera, input, party: { hero } } = this;
    const drag = input.takeDrag();
    if (this.mode === 'play') {
      camera.yaw -= drag.x * 0.006 + (Number(input.isHeld('turnRight')) - Number(input.isHeld('turnLeft'))) * 1.9 * dt;
      camera.pitch = clamp(camera.pitch + drag.y * 0.004, -0.12, 1.2);
      camera.far = clamp(camera.far * (1 + input.wheel * 0.0011), 3.5, 16);
      if (!this.dialogue.open) camera.yaw -= input.direction().x * 0.95 * dt;
    }
    const indoors = distance(hero, HOME) < HOME.radius && this.mode !== 'title';
    const pitch = this.mode === 'title' ? 0.16 : indoors ? Math.max(camera.pitch, 0.78) : camera.pitch;
    const far = this.mode === 'title' ? 30 : (indoors ? 6.6 : camera.far) + (this.party.riding ? 3.5 : 0);
    camera.shown = damp(camera.shown, far, 4, dt);
    camera.shownPitch = damp(camera.shownPitch ?? pitch, pitch, 5, dt);
    camera.height = damp(camera.height ?? hero.y, hero.y, 9, dt);
    const flat = Math.cos(camera.shownPitch);
    this.look = [-Math.sin(camera.yaw) * flat, -Math.sin(camera.shownPitch), -Math.cos(camera.yaw) * flat];
  }

  #eye() {
    const { camera, party: { hero } } = this;
    const rise = EYE_HEIGHT + (this.party.riding ? 0.7 : 0) + (this.mode === 'title' ? 7 : 0);
    const look = this.look ?? [0, 0, -1];
    const at = [hero.x, (camera.height ?? hero.y) + rise, hero.z];
    const eye = at.map((v, i) => v - look[i] * camera.shown);
    eye[1] = Math.max(eye[1], ground(eye[0], eye[2]) + 0.7, 0.8);
    return eye;
  }
}
