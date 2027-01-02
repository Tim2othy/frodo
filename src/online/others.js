/** The figures that other players move: themselves, and for friends of the host also the companions. */

import { damp, distance, lerp } from '../core/math.js';
import { STRIDE } from '../actors/figures.js';
import { unpackFigure } from './wire.js';

/** They are shown this many seconds late, so that there is always a next place to walk to. */
const BEHIND = 0.2;
/** Whoever is further from their last place than this was put there, and doesn't walk. */
const LEAP = 12;
const EASED = ['x', 'y', 'z', 'swing', 'guard', 'flinch', 'fallen'];

export class Others {
  /** What to draw now, one for each. */
  figures = [];
  #shots = new Map();
  #clock = 0;

  /** @param {string} who sent this @param {string[]} players everyone who moves themselves @returns {string[]} names that are new */
  hear(who, all, players) {
    const figures = all.map(unpackFigure).filter((one) => one && (one.name === who || (who === 'pell' && !players.includes(one.name))));
    const fresh = [];
    for (const figure of figures) {
      const known = this.#shots.get(figure.name);
      if (!known) fresh.push(figure.name);
      const list = known?.list ?? [];
      if (list.length && distance(list[list.length - 1], figure) > LEAP) list.length = 0;
      list.push({ ...figure, at: this.#clock });
      this.#shots.set(figure.name, { from: who, list: list.slice(-8) });
    }
    for (const [name, { from }] of this.#shots) if (from === who && !figures.some((one) => one.name === name)) this.#shots.delete(name);
    return fresh;
  }

  /** Somebody has gone, and with them everyone they moved. */
  forget(who) {
    for (const [name, { from }] of this.#shots) if (from === who) this.#shots.delete(name);
  }

  update(dt) {
    this.#clock += dt;
    const when = this.#clock - BEHIND;
    this.figures = [...this.#shots].map(([name, { list }]) => {
      while (list.length > 2 && list[1].at <= when) list.shift();
      const [a, b = a] = list;
      const t = b.at > a.at ? Math.min(1, Math.max(0, (when - a.at) / (b.at - a.at))) : 1;
      const before = this.figures.find((one) => one.name === name);
      const now = { ...(t < 1 ? a : b), stride: before?.stride ?? 0 };
      for (const key of EASED) now[key] = lerp(a[key], b[key], t);
      now.yaw = a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * t;
      // A new blow starts from the beginning, it doesn't run backwards from the last one.
      if (b.blow > a.blow) now.blow = lerp(a.blow, b.blow, t);
      if (before) {
        const moved = distance(before, now);
        if (moved < LEAP) now.stride += moved / (now.riding ? STRIDE.pony : STRIDE.folk);
      }
      now.alpha = damp(before?.alpha ?? 1, now.hidden ? 0.38 : 1, 4, dt);
      return now;
    });
  }
}
