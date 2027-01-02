/**
 * One journey and the up to four people in it. It only passes things on; the game itself runs in
 * their browsers. Nothing is stored, and voices go only to those close enough to hear them.
 */

import { EARSHOT_OF_VOICES, ROLES, VOICE_HEAD, codeOf, unpackFigure } from '../src/online/wire.js';

const MAX_TEXT = 8000;
const MAX_VOICE = 1500;
/** People walk while their voice travels. */
const WALKING = 5;
/** More messages than this in a second are dropped. */
const MAX_PER_SECOND = 90;
/** Closing codes that tell a page not to come back by itself. */
export const CLOSED = { elsewhere: 4001, full: 4002, wrong: 4003 };

export class Room {
  /** Everyone here by their socket: `role`, `tab` and `at`. */
  people = new Map();

  /** @param {string} code @param {(socket, person) => void} remember keeps who somebody is while the server sleeps */
  constructor(code, remember = () => {}) {
    Object.assign(this, { code, remember });
  }

  /** @param {string|ArrayBuffer} data */
  async hear(socket, data) {
    const person = this.people.get(socket);
    if (!this.#allowed(socket)) return;
    if (typeof data !== 'string') {
      if (person) this.#pass(person, new Uint8Array(data));
      return;
    }
    if (data.length > MAX_TEXT) return;
    let message;
    try {
      message = JSON.parse(data);
    } catch {
      return;
    }
    if (message?.t === 'hello' && !person) await this.#seat(socket, message);
    if (!person) return;
    if (message?.t === 'at' && Array.isArray(message.all)) {
      const figure = unpackFigure(message.all[0]);
      if (figure) person.at = figure;
      this.#tell({ t: 'at', who: person.role, all: message.all.slice(0, ROLES.length) }, socket);
    } else if (message?.t === 'world' && person.role === ROLES[0]) this.#tell({ t: 'world', world: message.world }, socket);
  }

  leave(socket) {
    const person = this.people.get(socket);
    if (!person) return;
    this.people.delete(socket);
    this.#tell({ t: 'leave', who: person.role });
  }

  /** Somebody who comes back from the same page gets their old place, even if the old line still looks alive. */
  async #seat(socket, { key, tab }) {
    const host = typeof key === 'string';
    if (host && (await codeOf(key)) !== this.code) {
      socket.close(CLOSED.wrong, 'This is somebody else\'s journey');
      return;
    }
    const before = [...this.people].find(([, one]) => (host ? one.role === ROLES[0] : one.tab === String(tab) && one.role !== ROLES[0]));
    if (before) {
      this.people.delete(before[0]);
      before[0].close(CLOSED.elsewhere, 'Opened somewhere else');
    }
    const taken = [...this.people.values()].map((one) => one.role);
    const role = host ? ROLES[0] : before?.[1].role ?? ROLES.slice(1).find((one) => !taken.includes(one));
    if (!role) {
      socket.close(CLOSED.full, 'This journey is full');
      return;
    }
    const person = { role, tab: String(tab).slice(0, 40), at: null };
    this.people.set(socket, person);
    this.remember(socket, { role, tab: person.tab });
    socket.send(JSON.stringify({ t: 'welcome', you: role, here: taken }));
    this.#tell({ t: 'join', who: role }, socket);
  }

  #pass(person, frame) {
    if (frame.length <= VOICE_HEAD || frame.length > MAX_VOICE || !person.at) return;
    const out = new Uint8Array(frame);
    out[0] = ROLES.indexOf(person.role);
    for (const [socket, { at }] of this.people) {
      if (at && at !== person.at && Math.hypot(at.x - person.at.x, at.y - person.at.y, at.z - person.at.z) < EARSHOT_OF_VOICES + WALKING) this.#send(socket, out);
    }
  }

  #tell(message, except = null) {
    const text = JSON.stringify(message);
    for (const socket of this.people.keys()) if (socket !== except) this.#send(socket, text);
  }

  /** A line that broke a moment ago must not stop the others from hearing. */
  #send(socket, data) {
    try {
      socket.send(data);
    } catch {
      // Its own closing follows.
    }
  }

  #counts = new WeakMap();

  #allowed(socket) {
    const second = Math.floor(Date.now() / 1000);
    const count = this.#counts.get(socket);
    if (count?.second !== second) this.#counts.set(socket, { second, many: 1 });
    else count.many++;
    return this.#counts.get(socket).many <= MAX_PER_SECOND;
  }
}
