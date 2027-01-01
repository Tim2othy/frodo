/** The interface over the game: clock, hearts, prompts, remarks, talking and menus. */

import { TAU } from '../core/math.js';
import { ACTIONS, keyName } from '../core/input.js';
import { NAMES } from '../content/talk.js';
import { PLACES } from '../world/places.js';

const LETTERS_PER_SECOND = 55;
const START_OVER = 'Lose your old journey? Click again';
const $ = (selector) => document.querySelector(selector);

function element(tag, text, className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

export class Hud {
  timers = {};
  last = {};

  show(visible) {
    $('#hud').hidden = !visible;
  }

  update({ clock, hearts, apples, breath, necklace, input }) {
    const turn = (clock.hour / 24) * TAU;
    $('#sun').style.transform = `translate(${-Math.sin(turn) * 14}px, ${Math.cos(turn) * 14}px)`;
    this.#text('#when', clock.name);
    this.#text('#day', `Day ${clock.day}`);
    this.#text('#apples', `${apples}`);
    this.#text('#charm-key', input.label('necklace'));
    if (this.last.hearts !== hearts) {
      this.last.hearts = hearts;
      $('#hearts').replaceChildren(...[0, 1, 2].map((i) => element('i', '', i < hearts ? '' : 'lost')));
    }
    $('#breath').classList.toggle('used', breath < 0.98);
    $('#breath i').style.width = `${breath * 100}%`;
    const charm = $('#charm');
    charm.classList.toggle('worn', necklace.worn);
    charm.classList.toggle('beckons', necklace.beckons && !necklace.betrays);
    charm.classList.toggle('betrays', necklace.betrays);
    $('#charm .fill').style.strokeDashoffset = 163.4 * (1 - necklace.moths);
  }

  prompt(key, text) {
    const value = text ? `${key}|${text}` : '';
    if (this.last.prompt === value) return;
    this.last.prompt = value;
    $('#prompt').replaceChildren(...(text ? [element('kbd', key), text] : []));
  }

  hints(input, visible) {
    const value = visible ? 'on' : 'off';
    if (this.last.hints === value) return;
    this.last.hints = value;
    const rows = [['Walk', 'Arrows'], ['Run', input.label('run')], ['Jump', input.label('jump')], ['Necklace', input.label('necklace')], ['Ponies', input.label('pony')], ['Camp', input.label('rest')], ['Map', input.label('map')]];
    $('#hint').replaceChildren(...(visible ? rows : []).map(([label, key]) => {
      const row = element('div', label);
      row.append(element('kbd', key));
      return row;
    }));
  }

  place(name, text) {
    $('#place strong').textContent = name;
    $('#place span').textContent = text;
    this.#flash('#place', 4200);
  }

  remark(who, text) {
    $('#remark').replaceChildren(...(who ? [element('b', `${NAMES[who]}  `), text] : [text]));
    this.#flash('#remark', 2600 + text.length * 32);
  }

  fade(text) {
    $('#fade p').textContent = text;
    $('#fade').classList.add('show');
    return new Promise((done) => setTimeout(done, 900));
  }

  clearFade() {
    $('#fade').classList.remove('show');
  }

  journal(found, tales) {
    const row = ([title, text]) => {
      const item = element('li', '');
      item.append(element('b', title), text);
      return item;
    };
    $('#places').replaceChildren(...PLACES.filter((p) => found.has(p.id)).map((p) => row([p.name, p.text])));
    const list = tales.length ? tales.map(row) : [element('li', 'Nothing worth telling yet.')];
    $('#tales').replaceChildren(...list);
  }

  #text(selector, value) {
    if (this.last[selector] === value) return;
    this.last[selector] = value;
    $(selector).textContent = value;
  }

  #flash(selector, ms) {
    $(selector).classList.add('show');
    clearTimeout(this.timers[selector]);
    this.timers[selector] = setTimeout(() => $(selector).classList.remove('show'), ms);
  }
}

/** Runs one script at a time and reports the chosen effect. */
export class Dialogue {
  script = null;

  constructor(onLetter) {
    this.onLetter = onLetter;
    this.box = $('#dialogue');
    this.box.addEventListener('click', (event) => {
      if (event.target.tagName !== 'BUTTON') this.advance();
    });
  }

  get open() {
    return this.script !== null;
  }

  get speaker() {
    return this.script?.lines[this.at]?.[0] ?? null;
  }

  /** @returns {Promise<string|undefined>} the effect of the choice, if any */
  play(script) {
    this.script = { lines: [...script.lines], choices: script.choices };
    this.effect = undefined;
    this.at = 0;
    this.box.hidden = false;
    this.#showLine();
    return new Promise((done) => { this.done = done; });
  }

  update(dt, input) {
    if (!this.open) return;
    if (!this.ready) {
      const before = Math.floor(this.letters);
      this.letters += dt * LETTERS_PER_SECOND;
      const text = this.script.lines[this.at][1];
      this.box.querySelector('.line').textContent = text.slice(0, Math.floor(this.letters));
      if (Math.floor(this.letters / 3) > Math.floor(before / 3)) this.onLetter();
      if (this.letters >= text.length) this.#finishLine();
    }
    const buttons = [...this.box.querySelectorAll('.choices button')];
    if (buttons.length) {
      const move = Number(input.wasPressed('down')) - Number(input.wasPressed('up'));
      if (move) this.pick = (this.pick + move + buttons.length) % buttons.length;
      buttons.forEach((button, i) => button.classList.toggle('chosen', i === this.pick));
      if (input.wasPressed('interact')) buttons[this.pick].click();
    } else if (input.wasPressed('interact') || input.wasPressed('jump')) this.advance();
  }

  advance() {
    if (!this.open) return;
    if (!this.ready) {
      this.letters = Infinity;
      this.box.querySelector('.line').textContent = this.script.lines[this.at][1];
      this.#finishLine();
    } else if (!this.box.querySelector('.choices button')) {
      this.at++;
      if (this.at < this.script.lines.length) this.#showLine();
      else this.#close();
    }
  }

  #showLine() {
    this.letters = 0;
    this.ready = false;
    this.pick = 0;
    this.box.classList.remove('ready');
    this.box.querySelector('.speaker').textContent = NAMES[this.speaker];
    this.box.querySelector('.line').textContent = '';
    this.box.querySelector('.choices').replaceChildren();
  }

  #finishLine() {
    this.ready = true;
    const last = this.at === this.script.lines.length - 1;
    if (!last || !this.script.choices) {
      this.box.classList.add('ready');
      return;
    }
    this.box.querySelector('.choices').replaceChildren(...this.script.choices.map((choice) => {
      const button = element('button', choice.label);
      button.addEventListener('click', () => this.#choose(choice));
      return button;
    }));
  }

  #choose(choice) {
    this.effect = choice.effect;
    this.script = { lines: choice.lines ?? [] };
    this.at = 0;
    if (this.script.lines.length) this.#showLine();
    else this.#close();
  }

  #close() {
    this.script = null;
    this.box.hidden = true;
    this.done(this.effect);
  }
}

/** Title and pause menus, with settings that are remembered. */
export class Menus {
  constructor({ input, settings, onNew, onContinue, onResume, onQuit, onSettings }) {
    Object.assign(this, { input });
    $('#new').addEventListener('click', () => {
      // A new journey replaces the saved one, so ask for a second click.
      const sure = $('#continue').hidden || $('#new').textContent === START_OVER;
      if (sure) onNew();
      else $('#new').textContent = START_OVER;
    });
    $('#continue').addEventListener('click', onContinue);
    $('#resume').addEventListener('click', onResume);
    $('#home').addEventListener('click', onQuit);
    for (const id of ['volume', 'detail', 'pixels']) {
      const field = $(`#${id}`);
      field.value = settings[id];
      field.addEventListener('input', () => onSettings({ [id]: id === 'detail' ? field.value : Number(field.value) }));
    }
    $('#reset-keys').addEventListener('click', () => {
      input.resetBindings();
      this.#listKeys();
    });
  }

  title(visible, canContinue = false) {
    $('#title').hidden = !visible;
    $('#continue').hidden = !canContinue;
    $('#new').textContent = canContinue ? 'Start over' : 'Set out';
  }

  loading(text, ready) {
    $('#loading').textContent = text;
    for (const id of ['new', 'continue']) $(`#${id}`).disabled = !ready;
  }

  pause(visible) {
    $('#pause').hidden = !visible;
    if (visible) this.#listKeys();
  }

  #listKeys() {
    $('#bindings').replaceChildren(...Object.entries(ACTIONS).map(([action, { label }]) => {
      const button = element('button', label);
      const key = element('kbd', [...new Set(this.input.bindings[action].map(keyName))].slice(0, 2).join(' / '));
      button.append(key);
      button.addEventListener('click', () => {
        key.textContent = 'press a key';
        button.blur();
        this.input.capture = (code) => {
          if (code !== 'Escape' || action === 'pause') this.input.rebind(action, code);
          this.#listKeys();
        };
      });
      return button;
    }));
  }
}
