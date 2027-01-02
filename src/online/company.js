/** Playing with friends: opening your journey to them, joining theirs, and what everyone tells the others. */

import { Line } from './line.js';
import { Others } from './others.js';
import { Voice } from './voice.js';
import { ROLES, codeOf, isCode, packFigure } from './wire.js';

const KEY_STORED_AT = 'mothwander.host';
const TELL_EVERY = 0.1;
/** Somebody who stands still says so this often. */
const STILL_EVERY = 3;
/** The host tells the time this often. */
const WORLD_EVERY = 5;
const MOUTH = 1.3;

/** Stays the same in this browser, so your link does too. */
function hostKey() {
  let key = localStorage.getItem(KEY_STORED_AT);
  if (!key) {
    key = crypto.randomUUID() + crypto.randomUUID();
    localStorage.setItem(KEY_STORED_AT, key);
  }
  return key;
}

/** Whose journey the link in the address bar leads to, if any. */
export function invitation() {
  const code = new URLSearchParams(location.search).get('join');
  return code && isCode(code) ? code : null;
}

export class Company {
  role = 'pell';
  /** Everyone who is connected, without you. */
  players = [];
  others = new Others();
  #line = null;
  #sinceTold = 0;
  #sinceWorld = Infinity;
  #told = '';

  /**
   * @param {{onWorld:(world:object) => void, onArrive:(name:string) => void, onLeave:(name:string) => void,
   *   onLost:(why:string|null) => void, onProblem:(text:string) => void}} calls
   */
  constructor(calls) {
    this.calls = calls;
    this.voice = new Voice((frame) => this.#line?.sendVoice(frame), calls.onProblem);
  }

  /** Online needs the website: a file on your disk has nobody to meet at. */
  static get possible() {
    return location.protocol.startsWith('http') && window.isSecureContext;
  }

  get on() {
    return this.#line !== null;
  }

  get guest() {
    return this.on && this.role !== 'pell';
  }

  /** @returns {Promise<string>} the link for your friends */
  async host() {
    const key = hostKey();
    const code = await codeOf(key);
    if (!this.on) this.#open(code, key);
    return `${location.origin}/?join=${code}`;
  }

  join(code) {
    this.#open(code);
  }

  close() {
    this.#line?.close();
    this.#line = null;
    this.voice.close();
    Object.assign(this, { role: 'pell', players: [], others: new Others() });
  }

  toggleVoice() {
    this.voice.listen();
    if (this.voice.on) this.voice.mute();
    else this.voice.speak();
  }

  /**
   * @param {object[]} figures you first, then the companions you lead @param {() => object} world what guests need to know
   * @param {{at:number[], look:number[]}} ears
   */
  update(dt, figures, world, ears) {
    if (!this.on) return;
    this.others.update(dt);
    this.voice.place(ears.at, ears.look, (role) => {
      const one = this.others.figures.find(({ name }) => name === ROLES[role]);
      return one ? [one.x, one.y + MOUTH, one.z] : null;
    });
    this.#sinceTold += dt;
    this.#sinceWorld += dt;
    if (this.#sinceTold < TELL_EVERY || !this.players.length) return;
    const all = figures.map(packFigure);
    const text = JSON.stringify(all);
    if (text !== this.#told || this.#sinceTold > STILL_EVERY) {
      this.#told = text;
      this.#sinceTold = 0;
      this.#line.send({ t: 'at', all });
    }
    if (!this.guest && this.#sinceWorld > WORLD_EVERY) {
      this.#sinceWorld = 0;
      this.#line.send({ t: 'world', world: world() });
    }
  }

  #open(code, key) {
    this.#line = new Line(code, key, {
      onMessage: (message) => this.#hear(message),
      onVoice: (frame) => this.voice.hear(frame),
      onLost: (why) => {
        for (const who of this.players) this.#left(who);
        if (why) this.close();
        this.calls.onLost(why);
      },
    });
  }

  #hear({ t, who, all, world, you, here }) {
    if (t === 'welcome') Object.assign(this, { role: you, players: here });
    if (t === 'join') this.players = [...this.players.filter((one) => one !== who), who];
    if (t === 'welcome' || t === 'join') {
      this.#sinceWorld = Infinity;
      this.#told = '';
    }
    if (t === 'leave') this.#left(who);
    if (t === 'world' && this.guest) this.calls.onWorld(world);
    if (t === 'at') for (const name of this.others.hear(who, all, [...this.players, this.role])) this.calls.onArrive(name);
  }

  #left(who) {
    this.players = this.players.filter((one) => one !== who);
    this.calls.onLeave(who);
    this.others.forget(who);
    this.voice.forget(ROLES.indexOf(who));
  }
}
