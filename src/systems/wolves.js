/**
 * Wolves. The deeper and wilder the forest, the likelier they are, and more so at night.
 * You hear them first. Then they pace around you, far off, and make up their minds: being
 * few, tired or hurt draws them in, and so does running. Four who stay close, a fire, and
 * open land put them off. They go by smell, so the necklace is no help. They are only ever
 * driven off.
 */

import { TAU, clamp, damp, dampAngle, distance, lerp } from '../core/math.js';
import { STRIDE, poseWolf } from '../actors/figures.js';
import { inThicket, screen } from '../world/cover.js';
import { creep, deepWood, ground, height, onBridge, waterBetween, woodland } from '../world/land.js';
import { snowAt } from '../world/range.js';

/** Metres per second. You run at 7.6; a pony gallops at 13.5 on a road, and at half that in the woods. */
const LOPE = { creep: 1.8, walk: 2.4, trot: 6.5, run: 10.5 };
/** No pack lives where `deepWood` is below this. */
const SHALLOW = 0.15;
/** Average seconds until a pack finds you in the deepest forest, and the rest after one has left. */
const PACK_EVERY = { day: 260, night: 130 };
const PACK_REST = 100;
/** Average seconds between howls that mean nothing, where deep forest is near. */
const IDLE_HOWL = { day: 260, night: 110 };
/** From the first howl until they are there. */
const WARNING_SECONDS = 13;
const EARSHOT_OF = { howl: 600, yelp: 90, growl: 45 };
/** How far off they pace: at first, and just before one darts in. */
const PACING = { wary: 28, bold: 12, least: 11 };
/** They never come this close to a fire, and never step out of the trees. */
const FIRE_PEACE = 14;
const WOODS_EDGE = 0.2;
const OPEN_SECONDS = 5;
const LOST_TRACK = 75;
/** Friends this close count as company. */
const COMPANY = 9;
/** What a pack's nerve gains each second. At 1 a wolf darts in, at 0 they give up. `friends` goes by how many are close. */
const NERVE = { day: 0.004, night: 0.012, hunger: 0.03, fast: 0.05, friends: [0.03, -0.012, -0.02, -0.028], still: -0.008, hurt: 0.008, weary: 0.04, fire: -0.035 };
const CROUCH_SECONDS = 1;
const DART_SECONDS = 6;
const BITE_REACH = 1.15;
const SWORD_REACH = 2.8;
/** One swing keeps them off this long. */
const PARRY_SECONDS = 0.35;
/** The chance that one armed friend meets a wolf that darts in. */
const FRIEND_PARRY = 0.15;

const around = ({ x, z }, a, far) => ({ x: x + Math.sin(a) * far, z: z + Math.cos(a) * far });
const bearing = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
/** True where undergrowth hides a wolf from you. */
const covered = (from, to) => [0.03, 0.2, 0.4].some((t) => inThicket(lerp(from.x, to.x, t), lerp(from.z, to.z, t)));
const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const snowy = (x, z) => snowAt(height(x, z));
/** Deep forest, or the snow up in the mountains, which is theirs too. */
const wolfCountry = (x, z) => Math.max(deepWood(x, z), snowy(x, z) * 0.95);
const inCover = (x, z) => woodland(x, z) > WOODS_EDGE || snowy(x, z) > 0.4;

export class Wolves {
  /** quiet, calling, hunting, leaving */
  mood = 'quiet';
  pack = [];
  rest = 40;
  idle = 60;
  nerve = 0;
  nearest = Infinity;
  parry = 0;
  /** How each of you holds a sword while they are close, you first. Null without swords. */
  guards = null;

  /** @param {(x:number, z:number) => Iterable<{x,z,solid}>} solidsNear */
  constructor(solidsNear) {
    this.solidsNear = solidsNear;
  }

  /** True while a pack is around you. */
  get near() {
    return this.mood === 'hunting' && this.nearest < 50;
  }

  /** From 0 to 1, for sound and the edges of the picture. */
  get threat() {
    return this.near ? 0.15 + this.nerve * 0.3 : 0;
  }

  /**
   * @param {{x,y,z,yaw}} hero
   * @param {{night:boolean, safe:boolean, trouble:boolean, hidden:boolean, pace:string, vigour:number, hearts:number,
   *   armed:boolean, friends:{x,z}[], fires:{x,z}[]}} sense
   * @returns {{cries:{kind:string,x,z,near:number,delay:number}[], heard:boolean, seen:boolean, smelled:boolean, bite:object|null, gone:boolean}}
   *   `heard` is true for a howl worth a remark, `seen` and `gone` once per pack. `bite` is the wolf that bit you.
   */
  update(dt, hero, sense) {
    const news = { cries: [], heard: false, seen: false, smelled: false, bite: null, gone: false };
    this.parry = Math.max(0, this.parry - dt);
    this.fires = sense.fires;
    if (this.mood === 'quiet') this.#listen(dt, hero, sense, news);
    else if (this.mood === 'calling') this.#gather(dt, hero, sense);
    else if (this.mood === 'hunting') this.#hunt(dt, hero, sense, news);
    for (const wolf of this.pack) this.#move(wolf, hero, dt);
    this.pack = this.pack.filter((wolf) => wolf.mood !== 'flee' || (distance(wolf, hero) < LOST_TRACK && wolf.timer < 25));
    this.nearest = Math.min(Infinity, ...this.pack.filter((wolf) => wolf.mood !== 'flee').map((wolf) => distance(wolf, hero)));
    if (this.mood === 'leaving' && !this.pack.length) this.mood = 'quiet';
    if (!sense.armed || !this.near) this.guards = null;
    else {
      this.guards ??= [hero, ...sense.friends].map((body) => ({ body, health: 1, pose: { blow: 0 } }));
      for (const { pose } of this.guards) if (pose.blow) pose.blow = pose.blow + dt * 2 < 1 ? pose.blow + dt * 2 : 0;
    }
    return news;
  }

  /** You swing your sword. Whatever comes within reach now thinks better of it. */
  strike() {
    this.parry = PARRY_SECONDS;
  }

  /** Sends them all away at once. */
  scatter() {
    Object.assign(this, { mood: 'quiet', pack: [], rest: PACK_REST, guards: null, nearest: Infinity });
  }

  draw(batches, dots, hero, night) {
    for (const wolf of this.pack) {
      const eyes = poseWolf(batches, wolf);
      // Eyes catch the light when they look your way.
      if (night < 0.3 || Math.abs(turnTo(wolf.yaw + wolf.turn, bearing(wolf, hero))) > 1) continue;
      const size = 0.03 + Math.min(distance(wolf, hero), 22) * 0.003;
      for (const [x, y, z] of eyes) dots.add(x, y, z, size, 0.8 * night, 0.88 * night, 0.48 * night);
    }
  }

  // ---- before they come

  #listen(dt, hero, sense, news) {
    const time = sense.night ? 'night' : 'day';
    this.rest -= dt;
    this.idle -= dt;
    if (this.idle < 0) {
      this.idle = IDLE_HOWL[time] * (0.5 + Math.random());
      const far = around(hero, Math.random() * TAU, 260 + Math.random() * 160);
      if (!sense.trouble && wolfCountry(far.x, far.z) > 0.45) {
        this.#howl(far, hero, news);
        news.heard = !sense.safe && Math.random() < 0.4;
      }
    }
    const depth = (wolfCountry(hero.x, hero.z) - SHALLOW) / (1 - SHALLOW);
    if (depth <= 0 || this.rest > 0 || sense.safe || sense.trouble || Math.random() > (dt * depth) / PACK_EVERY[time]) return;
    const many = sense.night || depth > 0.6 ? (Math.random() < 0.3 + depth * 0.4 ? 4 : 3) : 2;
    Object.assign(this, { mood: 'calling', timer: WARNING_SECONDS, many, from: Math.random() * TAU });
    this.#howl(around(hero, this.from, 190), hero, news);
    news.heard = true;
  }

  /** One howls, and another answers from somewhere else. */
  #howl(at, hero, news) {
    this.#cry(news, 'howl', at, hero);
    this.#cry(news, 'howl', around(hero, bearing(hero, at) + 0.8 + Math.random(), distance(hero, at) * 1.3), hero, 2.8 + Math.random() * 1.5);
  }

  #cry(news, kind, { x, z }, hero, delay = 0) {
    const near = 1 - distance({ x, z }, hero) / EARSHOT_OF[kind];
    if (near > 0) news.cries.push({ kind, x, z, near, delay });
  }

  #gather(dt, hero, sense) {
    this.timer -= dt;
    const gone = sense.safe || sense.trouble || wolfCountry(hero.x, hero.z) < SHALLOW * 0.6;
    const lair = !gone && this.timer < 0 ? this.#lair(hero) : null;
    if (lair) this.#arrive(lair, hero);
    else if (gone || this.timer < -5) Object.assign(this, { mood: 'quiet', rest: PACK_REST / 2 });
  }

  /** The best hidden spot among the trees, roughly where the howl came from. */
  #lair(hero) {
    return Array.from({ length: 14 }, () => around(hero, this.from + (Math.random() - 0.5) * 3, 50 + Math.random() * 12))
      .filter((at) => this.#allows(at.x, at.z) && inCover(at.x, at.z) && !waterBetween(at, hero))
      .sort((a, b) => screen(b, hero) - screen(a, hero))[0];
  }

  #arrive(lair, hero) {
    const a = bearing(hero, lair);
    this.pack = Array.from({ length: this.many }, (_, i) => {
      const { x, z } = around(lair, i * 2.1, i * 1.6);
      return {
        x, z, y: ground(x, z), yaw: a + Math.PI, stride: i, swing: 0, run: 0, low: 0, turn: 0, size: 0.94 + Math.random() * 0.14, coat: i % 2,
        mood: 'pace', timer: 0, at: a + (i - (this.many - 1) / 2) * 0.5, way: i % 2 ? 1 : -1, off: (i % 3) * 2.5 - 2, covered: true, closer: 0, goal: null, speed: 0, met: -1,
      };
    });
    Object.assign(this, {
      mood: 'hunting', nerve: 0.3 + Math.random() * 0.25, hunger: Math.random(), stay: 80 + Math.random() * 50,
      open: 0, wait: 4, mutter: 3, bites: 0, driven: 0, sated: false, known: 0,
    });
  }

  // ---- while they are around you

  #hunt(dt, hero, sense, news) {
    const byFire = sense.fires.some((fire) => distance(fire, hero) < FIRE_PEACE);
    this.nerve = clamp(this.nerve + this.#courage(hero, sense, byFire) * dt, 0, 1);
    this.open = inCover(hero.x, hero.z) ? 0 : this.open + dt;
    this.stay -= dt;
    this.wait -= dt;
    this.mutter -= dt;
    for (const wolf of this.pack) this.#decide(wolf, hero, sense, news, dt);
    const left = this.pack.filter((wolf) => wolf.mood !== 'flee');
    const closest = left.sort((a, b) => distance(a, hero) - distance(b, hero))[0];
    const gap = closest ? distance(closest, hero) : Infinity;
    if (this.known || gap < 16 || left.some((wolf) => !wolf.covered && distance(wolf, hero) < 33)) {
      news.seen = !this.known;
      this.known += dt;
    }
    news.smelled = sense.hidden && this.known > 4 && gap < 30;
    const sated = this.sated && left.every((wolf) => wolf.mood !== 'back');
    if (sense.safe || sense.trouble || this.stay < 0 || this.open > OPEN_SECONDS || this.nerve <= 0 || gap > LOST_TRACK || sated || this.driven >= Math.min(2, this.many - 1)) {
      this.#leave(news);
      return;
    }
    if (gap < 16 && this.mutter < 0) {
      this.#cry(news, 'growl', closest, hero);
      this.mutter = 4 + Math.random() * 4;
    }
    if (this.nerve < 1 || this.wait > 0 || byFire || left.some((wolf) => wolf.mood !== 'pace')) return;
    // The one that darts in comes from behind, if it can.
    const cost = (wolf) => distance(wolf, hero) + 6 * Math.cos(bearing(hero, wolf) - hero.yaw);
    const bold = left.sort((a, b) => cost(a) - cost(b))[0];
    if (distance(bold, hero) > 26) return;
    const armed = sense.armed ? sense.friends.findIndex((friend) => distance(friend, hero) < COMPANY && Math.random() < FRIEND_PARRY) : -1;
    Object.assign(bold, { mood: 'crouch', timer: 0, met: armed });
    this.wait = 4;
    this.mutter = 5;
    this.#cry(news, 'growl', bold, hero);
  }

  #courage(hero, sense, byFire) {
    if (byFire) return NERVE.fire;
    const fast = sense.pace === 'run' || sense.pace === 'gallop';
    const friends = sense.friends.filter((friend) => distance(friend, hero) < COMPANY).length;
    return NERVE[sense.night ? 'night' : 'day'] + this.hunger * NERVE.hunger + NERVE.friends[friends] + (fast ? NERVE.fast : 0)
      + (sense.pace === 'still' || sense.pace === 'sneak' ? NERVE.still : 0) + (3 - sense.hearts) * NERVE.hurt + (1 - sense.vigour) * NERVE.weary;
  }

  #decide(wolf, hero, sense, news, dt) {
    const gap = distance(wolf, hero);
    wolf.timer += dt;
    if (wolf.mood === 'flee') return;
    if (this.parry && gap < SWORD_REACH) {
      this.#driveOff(wolf, news, hero);
      return;
    }
    if (wolf.mood === 'crouch') {
      Object.assign(wolf, { goal: hero, speed: LOPE.creep });
      // Nobody creeps up on someone who runs.
      if (wolf.timer > CROUCH_SECONDS || sense.pace === 'run' || sense.pace === 'gallop') Object.assign(wolf, { mood: 'dart', timer: 0 });
    } else if (wolf.mood === 'dart') {
      Object.assign(wolf, { goal: hero, speed: LOPE.run });
      if (gap < SWORD_REACH && wolf.met >= 0) {
        if (this.guards?.[wolf.met + 1]) this.guards[wolf.met + 1].pose.blow = 0.4;
        this.#driveOff(wolf, news, hero);
      } else if (gap < BITE_REACH && Math.abs(hero.y - wolf.y) < 0.8) {
        news.bite = wolf;
        this.bites++;
        this.nerve = 0.5;
        // They want you out of their wood more than they want you.
        this.sated = Math.random() < 0.45 * this.bites;
        Object.assign(wolf, { mood: 'back', timer: 0 });
      } else if (wolf.timer > DART_SECONDS) {
        this.nerve = 0.7;
        Object.assign(wolf, { mood: 'back', timer: 0 });
      }
    } else this.#pace(wolf, hero, dt);
    if (wolf.mood === 'back' && wolf.timer > 3) Object.assign(wolf, { mood: 'pace', timer: 9 });
  }

  /** Trots up and down around you, stops, stares, and turns round. */
  #pace(wolf, hero, dt) {
    const ring = Math.max(PACING.least, lerp(PACING.wary, PACING.bold, this.nerve) + wolf.off - wolf.closer) + (wolf.mood === 'back' ? 6 : 0);
    if (wolf.timer > 3 && wolf.mood === 'pace') {
      wolf.timer = Math.random() * 1.5;
      // They want to see you, and so you see them.
      wolf.covered = covered(wolf, hero);
      wolf.closer = wolf.covered ? Math.min(wolf.closer + 4, 10) : Math.max(wolf.closer - 1, 0);
      // Spread out: away from the closest other wolf, most of the time.
      const other = this.pack.filter((one) => one !== wolf).sort((a, b) => Math.abs(turnTo(a.at, wolf.at)) - Math.abs(turnTo(b.at, wolf.at)))[0];
      const apart = other && Math.abs(turnTo(other.at, wolf.at)) < 1 ? Math.sign(turnTo(other.at, wolf.at)) || 1 : 0;
      wolf.way = Math.random() < 0.3 ? 0 : apart && Math.random() < 0.7 ? apart : Math.random() < 0.5 ? 1 : -1;
    }
    wolf.at += (wolf.way * LOPE.walk * dt) / ring;
    wolf.goal = around(hero, wolf.at, ring);
    const off = distance(wolf, wolf.goal);
    wolf.speed = off > 9 || wolf.mood === 'back' ? LOPE.run : off > 2.5 ? LOPE.trot : off > 0.5 ? LOPE.walk : 0;
  }

  #driveOff(wolf, news, hero) {
    Object.assign(wolf, { mood: 'flee', timer: 0 });
    this.driven++;
    this.nerve = Math.max(0.05, this.nerve - 0.4);
    this.wait = 3;
    this.#cry(news, 'yelp', wolf, hero);
  }

  #leave(news) {
    Object.assign(this, { mood: 'leaving', rest: PACK_REST });
    for (const wolf of this.pack) if (wolf.mood !== 'flee') Object.assign(wolf, { mood: 'flee', timer: 0 });
    news.gone = this.known > 0;
  }

  // ---- how they move

  /** Where a wolf will step. One that flees also crosses open land. */
  #allows(x, z, fleeing = false) {
    return ground(x, z) > 0.1 && !onBridge(x, z) && creep(x, z) < 0.1 && (fleeing || inCover(x, z))
      && this.fires.every((fire) => Math.hypot(x - fire.x, z - fire.z) > FIRE_PEACE);
  }

  #move(wolf, hero, dt) {
    const fleeing = wolf.mood === 'flee';
    const fire = this.fires.find((one) => distance(one, wolf) < FIRE_PEACE + 0.5);
    if (fleeing || fire) {
      wolf.goal = around(wolf, bearing(fire ?? hero, wolf), 10);
      wolf.speed = fleeing ? LOPE.run * 0.9 : LOPE.trot;
    }
    wolf.pace = damp(wolf.pace ?? 0, wolf.speed, 5, dt);
    const before = { x: wolf.x, z: wolf.z };
    const way = wolf.goal ? bearing(wolf, wolf.goal) : wolf.yaw;
    const step = Math.min(wolf.pace * dt, wolf.goal ? distance(wolf, wolf.goal) : 0);
    for (const turn of step > 0.0001 ? [0, 0.5, -0.5, 1, -1, 1.7, -1.7] : []) {
      const next = around(wolf, way + turn, step);
      if (!this.#allows(next.x, next.z, fleeing) && !(fire && distance(next, fire) > distance(wolf, fire))) continue;
      this.#roundTrunks(next);
      Object.assign(wolf, next);
      break;
    }
    const moved = distance(before, wolf);
    const speed = moved / Math.max(dt, 0.001);
    const toHero = bearing(wolf, hero);
    if (speed > 0.4) wolf.yaw = dampAngle(wolf.yaw, bearing(before, wolf), 7, dt);
    else wolf.yaw = dampAngle(wolf.yaw, toHero, 2, dt);
    wolf.y = damp(wolf.y, ground(wolf.x, wolf.z), 14, dt);
    wolf.run = damp(wolf.run, clamp((speed - 4) / 5, 0, 1), 6, dt);
    wolf.swing = damp(wolf.swing, clamp(speed / 3, 0, 1), 9, dt);
    wolf.stride += moved / lerp(STRIDE.wolf, STRIDE.wolf * 2.2, wolf.run);
    wolf.low = damp(wolf.low, wolf.mood === 'crouch' ? 1 : wolf.mood === 'pace' ? 0.35 + this.nerve * 0.3 : 0.3, 5, dt);
    wolf.turn = damp(wolf.turn, fleeing ? 0 : clamp(turnTo(wolf.yaw, toHero), -1.2, 1.2), 6, dt);
  }

  #roundTrunks(next) {
    for (const { x, z, solid } of this.solidsNear(next.x, next.z)) {
      const gap = Math.hypot(next.x - x, next.z - z);
      if (!solid || gap >= solid + 0.3 || gap < 0.001) continue;
      next.x = x + ((next.x - x) / gap) * (solid + 0.3);
      next.z = z + ((next.z - z) / gap) * (solid + 0.3);
    }
  }
}
