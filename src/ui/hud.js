/** The interface over the game: necklace, prompts, remarks, talking, the bag and menus. */

import { clamp, distance } from '../core/math.js';
import { ACTIONS } from '../core/input.js';
import { NAMES } from '../content/talk.js';
import { GOODS, STORES } from '../systems/bag.js';
import { PLACES } from '../world/places.js';

const LETTERS_PER_SECOND = 55;
/** For so many seconds after a talk, and when choices appear, one press too many does nothing. */
const TALK_PAUSE = 0.3;
/** Metres you can walk away from somebody before they stop talking to you. */
const TALK_REACH = 7;
const SHORT_NAMES = { pockets: 'pockets', packs: 'packs', saddle: 'saddlebags' };
const START_OVER = 'Lose your old journey? Click again';
/** With friends in your journey nothing is paused. */
const MENU_ONLINE = 'The road goes on';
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

  update({ necklace, soft }) {
    $('#softly').classList.toggle('show', soft);
    const charm = $('#charm');
    charm.classList.toggle('worn', necklace.worn);
    charm.classList.toggle('beckons', necklace.beckons && !necklace.betrays);
    charm.classList.toggle('betrays', necklace.betrays);
    $('#charm .fill').style.strokeDashoffset = 163.4 * (1 - necklace.moths);
  }

  /** Who plays with you, and whether they can hear you. */
  company({ on, players, voice }, key) {
    $('#company').classList.toggle('speaking', on && voice.talking);
    const friends = players.length === 1 ? '1 friend here' : `${players.length || 'No'} friends here`;
    const value = on ? `${friends}. Microphone ${voice.on ? 'on' : 'off'} (${key})` : '';
    if (this.last.company === value) return;
    this.last.company = value;
    $('#company').hidden = !on;
    $('#company').textContent = value;
  }

  prompt(key, text) {
    const value = text ? `${key}|${text}` : '';
    if (this.last.prompt === value) return;
    this.last.prompt = value;
    $('#prompt').replaceChildren(...(text ? [...(key ? [element('kbd', key)] : []), text] : []));
  }

  hints(input, visible, armed) {
    const value = visible ? `on ${armed}` : 'off';
    if (this.last.hints === value) return;
    this.last.hints = value;
    const rows = [['Walk', 'Arrows'], ['Run', `${input.label('up')} twice`], ['Jump', input.label('jump')], ['Talk', input.label('interact')], ...(armed ? [['Strike', input.label('swing')], ['Block', input.label('block')]] : []), ['Choices', input.label('wheel')]];
    $('#hint').replaceChildren(...(visible ? rows : []).map(([label, key]) => {
      const row = element('div', label);
      row.append(element('kbd', key));
      return row;
    }));
  }

  /** Says under the map and the bag which key closes them. */
  wayBack(input) {
    for (const node of document.querySelectorAll('.way-back')) node.textContent = `${input.label('wheel')} closes`;
  }

  place(name, text) {
    $('#place strong').textContent = name;
    $('#place span').textContent = text;
    this.#flash('#place', 4200);
  }

  /** A line that doesn't stop the game: in a bubble over the speaker, or below if nobody says it. */
  remark(who, text) {
    const at = who ? '#bubble' : '#remark';
    this.speaker = who ?? this.speaker;
    $(at).replaceChildren(...(who ? [element('b', NAMES[who]), text] : [text]));
    this.#flash(at, 2600 + text.length * 45);
  }

  get speaking() {
    return $('#bubble').classList.contains('show');
  }

  /** Keeps the bubble over the speaker's head, and always inside the picture. */
  follow(spot) {
    const bubble = $('#bubble');
    const [w, h] = [bubble.offsetWidth, bubble.offsetHeight];
    const [x, y] = spot ?? [0.5, 0.3];
    const left = clamp(x * innerWidth - w / 2, 14, innerWidth - w - 14);
    const top = clamp(y * innerHeight - h - 16, 84, innerHeight - h - 190);
    bubble.style.translate = `${Math.round(left)}px ${Math.round(top)}px`;
  }

  /**
   * The open bag. Each thing can be eaten or moved to another store.
   * @param {{words:string, canEat:(item:string) => boolean, onEat:Function, onMove:Function}} table
   */
  bag(bag, { words, canEat, onEat, onMove }) {
    const button = (label, enabled, run, className) => {
      const node = element('button', label, className);
      node.disabled = !enabled;
      node.addEventListener('click', run);
      return node;
    };
    for (const store of STORES) {
      const near = bag.size(store) > 0;
      const rows = Object.entries(GOODS).filter(([item]) => bag[store][item]).map(([item, { name, text, food }]) => {
        const row = element('div', name, 'thing');
        const deeds = element('div', '');
        if (near && food) deeds.append(button('Eat', canEat(item), () => onEat(item, store), 'eat'));
        for (const to of STORES) {
          if (near && to !== store && bag.suits(to, item)) deeds.append(button(`To ${SHORT_NAMES[to]}`, bag.space(to, item), () => onMove(item, store, to)));
        }
        row.append(element('b', `${bag[store][item]}`), element('span', text), deeds);
        return row;
      });
      $(`#${store}`).classList.toggle('away', !near);
      $(`#${store}`).replaceChildren(...(rows.length ? rows : [element('p', 'Empty')]));
      $(`#${store}-room`).textContent = near ? `${bag.used(store)} of ${bag.size(store)}` : 'out of reach';
    }
    $('#bag-hint').textContent = `${words}${bag.ponies ? '' : ' The saddlebags are with the ponies. Stand next to one to reach them.'}`;
  }

  fade(text) {
    $('#fade p').textContent = text;
    $('#fade').classList.add('show');
    return new Promise((done) => setTimeout(done, 900));
  }

  clearFade() {
    $('#fade').classList.remove('show');
  }

  journal(found, tales, day) {
    $('#day').textContent = `Day ${day}`;
    const row = ([title, text]) => {
      const item = element('li', '');
      item.append(element('b', title), text);
      return item;
    };
    $('#places').replaceChildren(...PLACES.filter((p) => found.has(p.id)).map((p) => row([p.name, p.text])));
    const list = tales.length ? tales.map(row) : [element('li', 'Nothing worth telling yet.')];
    $('#tales').replaceChildren(...list);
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
  pause = 0;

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

  /**
   * The game goes on meanwhile. Walk far enough away from `from`, and the talk ends by itself.
   * A talk that is still open ends too.
   * @param {{x,z}|null} from who or what is talking, if it stays behind when you walk off
   * @returns {Promise<string|undefined>} the effect of the choice, if any
   */
  play(script, from, hero) {
    if (this.open) this.#close();
    Object.assign(this, { left: false, from, far: from ? distance(from, hero) + TALK_REACH : Infinity });
    this.script = { lines: [...script.lines], choices: script.choices };
    this.effect = undefined;
    this.at = 0;
    this.box.hidden = false;
    this.#showLine();
    return new Promise((done) => { this.done = done; });
  }

  /** Also runs for a moment after a talk, to keep its last key press from starting another. */
  update(dt, input, hero) {
    if (this.open && this.from && distance(this.from, hero) > this.far) {
      this.left = true;
      this.#close();
    }
    if (this.open && !this.ready) this.#type(dt);
    this.pause = Math.max(0, this.pause - dt);
    if (this.pause) input.wasPressed('interact');
    if (!this.open) return;
    // The walking keys walk, so choices have numbers.
    const buttons = [...this.box.querySelectorAll('.choices button')];
    const numbered = buttons.find((_, i) => input.pressed.delete(`Digit${i + 1}`));
    if (numbered) numbered.click();
    else if (input.wasPressed('interact')) {
      if (buttons.length) buttons[0].click();
      else this.advance();
    }
  }

  /** Ends a talk as if it had never been. */
  drop() {
    this.script = null;
    this.box.hidden = true;
  }

  #type(dt) {
    const before = Math.floor(this.letters);
    this.letters += dt * LETTERS_PER_SECOND;
    const text = this.script.lines[this.at][1];
    this.box.querySelector('.line').textContent = text.slice(0, Math.floor(this.letters));
    if (Math.floor(this.letters / 3) > Math.floor(before / 3)) this.onLetter();
    if (this.letters >= text.length) this.#finishLine();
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
    this.pause = TALK_PAUSE;
    this.box.querySelector('.choices').replaceChildren(...this.script.choices.map((choice, i) => {
      const button = element('button', `${i + 1}. ${choice.label}`);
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
    this.pause = TALK_PAUSE;
    this.box.hidden = true;
    this.done(this.effect);
  }
}

/** Title and pause menus, with settings that are remembered. */
export class Menus {
  constructor({ input, settings, onNew, onContinue, onResume, onQuit, onSettings, spots, onTest, onInvite, onJoin }) {
    Object.assign(this, { input });
    $('#new').addEventListener('click', () => {
      // A new journey replaces the saved one, so ask for a second click.
      const sure = $('#continue').hidden || $('#new').textContent === START_OVER;
      if (sure) onNew();
      else $('#new').textContent = START_OVER;
    });
    $('#continue').addEventListener('click', onContinue);
    const testing = (open) => {
      $('#testing').hidden = !open;
      $('#title').hidden = open;
    };
    $('#test').addEventListener('click', () => testing(true));
    $('#test-back').addEventListener('click', () => testing(false));
    $('#testing .spots').replaceChildren(...spots.map(({ id, label }) => {
      const button = element('button', label);
      button.addEventListener('click', () => onTest(id, { map: $('#test-map').checked, night: $('#test-night').checked }));
      return button;
    }));
    $('#join').hidden = !onJoin;
    $('#join').addEventListener('click', onJoin);
    $('#invite-open').disabled = !onInvite;
    if (!onInvite) $('#invite-words').textContent = 'Only on the website, not from a file on your computer.';
    $('#invite-open').addEventListener('click', async () => {
      const link = await onInvite();
      const copied = await navigator.clipboard.writeText(link).then(() => true, () => false);
      $('#invite-words').textContent = `${copied ? 'Copied. ' : ''}Your friends can come in while you play. The link stays the same: ${link}`;
      $('#pause h2').textContent = MENU_ONLINE;
    });
    $('#resume').addEventListener('click', onResume);
    $('#home').addEventListener('click', onQuit);
    for (const id of ['volume', 'voices', 'detail', 'pixels']) {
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
    $('#testing').hidden = true;
    $('#title').hidden = !visible;
    $('#continue').hidden = !canContinue;
    $('#new').textContent = canContinue ? 'Start over' : 'Set out';
  }

  /** Says on the title screen how joining goes. */
  knocking(text) {
    $('#loading').textContent = text ?? 'The line broke. Trying again.';
  }

  loading(text, ready) {
    $('#loading').textContent = text;
    for (const id of ['new', 'continue', 'test', 'join']) $(`#${id}`).disabled = !ready;
  }

  /** @param {boolean} [online] the game then goes on behind the menu */
  pause(visible, online = false) {
    $('#pause h2').textContent = online ? MENU_ONLINE : 'Paused';
    $('#pause').hidden = !visible;
    if (visible) this.#listKeys();
  }

  #listKeys() {
    $('#bindings').replaceChildren(...Object.entries(ACTIONS).map(([action, { label }]) => {
      const button = element('button', label);
      const key = element('kbd', this.input.names(action).slice(0, 2).join(' / '));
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
