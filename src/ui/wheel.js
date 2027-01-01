/** One key opens a ring of eight choices. Point with the walking keys and let go, or click. */

import { TAU } from '../core/math.js';
import { keyName } from '../core/input.js';

const WAYS = ['up', 'right', 'down', 'left'];
/** Let go of two keys within so many seconds, one after the other, and both still count. */
const ROLL_OFF = 0.2;

/** Line drawings on 32 by 32. */
const ICONS = {
  map: 'M4 8l8-3 8 3 8-3v19l-8 3-8-3-8 3zM12 5v19M20 8v19',
  eat: 'M6 27c-2 0-3-1-3-3v-7c-2-5 3-9 13-9s15 4 13 9v7c0 2-1 3-3 3zM11 13l2 5M16 12l2 5M21 13l2 5',
  bag: 'M8 12h16l3 13c0 2-1 3-3 3H8c-2 0-3-1-3-3zM11 12c0-9 10-9 10 0M7 18h18M16 16v5',
  tread: 'M9 17c-3-4-3-11 1-12 4 0 4 7 2 12zM9 20h3c0 5-3 5-3 0M20 21c-2-5-2-12 2-12 4 1 4 8 1 12zM20 24h3c0 5-3 5-3 0',
  camp: 'M16 4c1 6 7 8 7 14 0 4-3 6-7 6s-7-2-7-6c0-3 2-4 3-7 2 1 2 2 2 4 2-3 3-6 2-11zM5 24l22 5M27 24L5 29',
  necklace: 'M5 4c1 8 5 12 11 13 6-1 10-5 11-13M16 20c-3-4-9-3-9 0s3 4 5 4c-1 4 3 5 4 1 1 4 5 3 4-1 2 0 5-1 5-4s-6-4-9 0z',
  ponies: 'M8 28c1-7 1-12 3-16l1-7 4 4c6 1 9 6 12 12l-3 4c-3 0-5-2-8-3 0 3 2 4 2 6M11 12c-4 3-6 8-6 13M19 14h.1',
  menu: 'M4 9h24M4 16h24M4 23h24M11 6v6M21 13v6M14 20v6',
};

/** Which of the eight the walking keys point at, clockwise from the top, or -1. */
export function spokeOf(ways) {
  const along = (to, from) => Number(ways.includes(to)) - Number(ways.includes(from));
  const x = along('right', 'left');
  const y = along('up', 'down');
  return x || y ? Math.round((Math.atan2(x, y) / TAU) * 8 + 8) % 8 : -1;
}

/** Follows the walking keys while the ring is open. Nothing here knows the screen. */
export class Aim {
  at = -1;
  rolling = 0;

  /** @param {string[]} held keys that were down before the ring opened. They count once they are pressed again. */
  constructor(held = []) {
    this.stale = new Set(held);
  }

  /**
   * @param {string[]} held @param {string[]} pressed ways that are down, and that went down since the last step
   * @returns {number} the choice that was just made, or -1
   */
  step(held, pressed, dt) {
    for (const way of this.stale) if (pressed.includes(way) || !held.includes(way)) this.stale.delete(way);
    const down = WAYS.filter((way) => pressed.includes(way) || (held.includes(way) && !this.stale.has(way)));
    if (!down.length) {
      const chosen = this.at;
      this.at = -1;
      return chosen;
    }
    const slanted = this.at % 2 === 1;
    this.rolling = slanted && down.length === 1 ? this.rolling + dt : 0;
    if (!this.rolling || this.rolling > ROLL_OFF) this.at = spokeOf(down);
    return -1;
  }
}

/** The keys to press for one of the eight, in words. */
export function wheelWords(input, spoke) {
  const word = (way) => {
    const code = input.bindings[way][0];
    return code.startsWith('Arrow') ? way : keyName(code);
  };
  const ways = WAYS.filter((way) => Math.abs(((WAYS.indexOf(way) * 2 - spoke + 12) % 8) - 4) < 2);
  return `${input.label('wheel')}, then ${ways.map(word).join(' and ')}${ways.length > 1 ? ' together' : ''}`;
}

/** The ring on screen. */
export class Wheel {
  choices = [];
  hover = -1;
  aim = new Aim();

  /** @param {(id:string) => void} onChoose */
  constructor(onChoose) {
    this.onChoose = onChoose;
    this.box = document.querySelector('#wheel');
    this.middle = this.box.querySelector('.middle');
    this.buttons = Array.from({ length: 8 }, (_, i) => this.#button(i));
    this.box.append(...this.buttons);
    // Keys that go up while another window is in front are not a choice.
    addEventListener('blur', () => { this.aim = new Aim(); });
  }

  /** @param {{id:string, label:string, reason:string}[]} choices clockwise from the top. A `reason` says why not now. */
  open(choices, input) {
    this.choices = choices;
    this.hover = -1;
    this.aim = new Aim(WAYS.filter((way) => input.isHeld(way)));
    this.help = [`Point with ${input.bindings.up[0] === 'ArrowUp' ? 'the arrow keys' : 'the walking keys'}, then let go`, `${input.label('wheel')} closes`];
    choices.forEach(({ id, label, reason }, i) => {
      const button = this.buttons[i];
      button.querySelector('path').setAttribute('d', ICONS[id]);
      button.classList.toggle('dim', Boolean(reason));
      button.querySelector('b').textContent = label;
      button.querySelector('i').textContent = reason;
    });
    this.#show();
    this.box.classList.add('open');
  }

  close() {
    this.box.classList.remove('open');
  }

  update(dt, input) {
    const pressed = WAYS.filter((way) => input.wasPressed(way));
    const before = this.aim.at;
    const chosen = this.aim.step(WAYS.filter((way) => input.isHeld(way)), pressed, dt);
    if (pressed.length) this.hover = -1;
    if (chosen >= 0) this.onChoose(this.choices[chosen].id);
    else if (this.aim.at !== before || pressed.length) this.#show();
  }

  #show() {
    const at = this.aim.at >= 0 ? this.aim.at : this.hover;
    this.buttons.forEach((button, i) => button.classList.toggle('at', i === at));
    const { label, reason } = this.choices[at] ?? { label: '', reason: this.help.join('\n') };
    this.middle.querySelector('b').textContent = label;
    this.middle.querySelector('span').textContent = reason;
  }

  #button(i) {
    const button = document.createElement('button');
    const [x, y] = [Math.sign(Math.round(Math.sin((i * TAU) / 8) * 9)), -Math.sign(Math.round(Math.cos((i * TAU) / 8) * 9))];
    button.className = x && y ? 'slant' : '';
    button.tabIndex = -1;
    button.style.cssText = `--x: ${x}; --y: ${y}`;
    button.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><path></path></svg><b></b><i></i>`;
    button.addEventListener('click', () => this.onChoose(this.choices[i].id));
    button.addEventListener('pointermove', (event) => {
      // The pointer may just lie where the ring opened. Only moving it points.
      if (this.hover === i || !(event.movementX || event.movementY)) return;
      this.hover = i;
      this.#show();
    });
    button.addEventListener('pointerleave', () => {
      this.hover = -1;
      this.#show();
    });
    return button;
  }
}
