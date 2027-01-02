/** Keyboard and mouse, turned into named actions. Keys can be rebound, mouse buttons stay. */

const KEYS_STORED_AT = 'mothwander.keys';
const DOUBLE_TAP_MS = 320;
/** For an action whose own keys are all in use elsewhere. */
const SPARE_KEYS = [...'RTGXCVBZUIOPHJKLNMY'].map((letter) => `Key${letter}`);

export const ACTIONS = {
  up: { label: 'Walk forward', keys: ['ArrowUp', 'KeyW'] },
  down: { label: 'Walk back', keys: ['ArrowDown', 'KeyS'] },
  left: { label: 'Walk left', keys: ['ArrowLeft', 'KeyA'] },
  right: { label: 'Walk right', keys: ['ArrowRight', 'KeyD'] },
  jump: { label: 'Jump', keys: ['Space'] },
  run: { label: 'Run', keys: ['ShiftLeft', 'ShiftRight'] },
  interact: { label: 'Talk or use', keys: ['KeyE', 'Enter'] },
  swing: { label: 'Strike', keys: ['KeyF'], button: 0 },
  block: { label: 'Block', keys: ['KeyR'], button: 2 },
  wheel: { label: 'Choices', keys: ['KeyQ'] },
  speak: { label: 'Microphone on or off', keys: ['KeyT'] },
  pause: { label: 'Pause', keys: ['Escape'] },
};

const BUTTONS = { 0: 'Left click', 2: 'Right click' };
/** A click that moves the mouse further than this was meant to turn the camera. */
const CLICK_SLIP = 6;

const buttonCode = (button) => `Mouse${button}`;

export function keyName(code) {
  return code
    .replace(/^Key|^Digit/, '')
    .replace(/^Arrow(.+)/, '$1 arrow')
    .replace(/^(Shift|Control|Alt|Meta)(Left|Right)$/, '$1');
}

/**
 * Keys for every action, with no key used twice. Actions named in `wanted` go first and keep
 * what they ask for. Names that are not actions, such as those of older versions, are ignored.
 * @param {Object<string, string[]>} wanted
 */
export function settleKeys(wanted) {
  const asked = (id) => (Array.isArray(wanted[id]) ? wanted[id].filter((code) => typeof code === 'string') : []);
  const order = [...Object.keys(wanted).filter((id) => ACTIONS[id]), ...Object.keys(ACTIONS).filter((id) => !(id in wanted))];
  const used = new Set();
  const settled = {};
  for (const id of order) {
    const free = (codes) => codes.filter((code) => !used.has(code));
    let keys = free(asked(id));
    if (!keys.length) keys = free(ACTIONS[id].keys);
    if (!keys.length) keys = free(SPARE_KEYS).slice(0, 1);
    keys.forEach((code) => used.add(code));
    settled[id] = keys;
  }
  return Object.fromEntries(Object.keys(ACTIONS).map((id) => [id, settled[id]]));
}

export class Input {
  /** @param {HTMLElement} dragSurface element that turns the camera when dragged */
  constructor(dragSurface) {
    this.bindings = this.#load();
    this.held = new Set();
    this.pressed = new Set();
    this.drag = { x: 0, y: 0 };
    this.lastForward = -Infinity;
    this.dash = false;
    /** Set while the menu waits for a key. Receives the key's code. */
    this.capture = null;
    /** Set while somebody is after you: the left button then works at once, and not only as a click. */
    this.eager = false;
    this.slip = 0;

    addEventListener('keydown', (event) => this.#onKeyDown(event));
    addEventListener('keyup', (event) => this.held.delete(event.code));
    addEventListener('blur', () => this.held.clear());
    this.wheel = 0;
    dragSurface.addEventListener('wheel', (event) => { this.wheel += event.deltaY; }, { passive: true });
    dragSurface.addEventListener('pointerdown', (event) => {
      dragSurface.setPointerCapture(event.pointerId);
    });
    dragSurface.addEventListener('pointermove', (event) => {
      if (!event.buttons) return;
      this.slip += Math.abs(event.movementX) + Math.abs(event.movementY);
      this.drag.x += event.movementX;
      this.drag.y += event.movementY;
    });
    // Pointer events tell only of the first of two buttons, mouse events of both.
    dragSurface.addEventListener('mousedown', ({ button }) => {
      this.slip = 0;
      this.held.add(buttonCode(button));
      if (this.eager) this.pressed.add(buttonCode(button));
    });
    addEventListener('mouseup', ({ button }) => {
      const began = this.held.delete(buttonCode(button));
      if (began && !this.eager && this.slip < CLICK_SLIP) this.pressed.add(buttonCode(button));
    });
    addEventListener('contextmenu', (event) => event.preventDefault());
  }

  isHeld(action) {
    return this.#codes(action).some((code) => this.held.has(code));
  }

  /** True once per key press. Whoever asks first gets the press, so it never does two things. */
  wasPressed(action) {
    const codes = this.#codes(action).filter((code) => this.pressed.has(code));
    for (const code of codes) this.pressed.delete(code);
    return codes.length > 0;
  }

  #codes(action) {
    const { button } = ACTIONS[action];
    return button === undefined ? this.bindings[action] : [...this.bindings[action], buttonCode(button)];
  }

  /** Movement as `x` (right) and `y` (forward), at most 1 long. */
  direction() {
    const x = Number(this.isHeld('right')) - Number(this.isHeld('left'));
    const y = Number(this.isHeld('up')) - Number(this.isHeld('down'));
    const length = Math.hypot(x, y) || 1;
    return { x: x / length, y: y / length };
  }

  /** True from a double tap on forward until forward is let go. */
  get dashing() {
    this.dash &&= this.isHeld('up');
    return this.dash;
  }

  /** What was pressed until now no longer counts as the first half of a double tap. */
  forgetTaps() {
    this.lastForward = -Infinity;
  }

  takeDrag() {
    const drag = this.drag;
    this.drag = { x: 0, y: 0 };
    return drag;
  }

  endFrame() {
    this.pressed.clear();
    this.wheel = 0;
  }

  label(action) {
    return this.names(action)[0];
  }

  /** Everything that does this, the mouse first. */
  names(action) {
    const { button } = ACTIONS[action];
    return [...(button === undefined ? [] : [BUTTONS[button]]), ...new Set(this.bindings[action].map(keyName))];
  }

  /** Gives `action` one new key. An action that loses its only key gets the old one of `action`. */
  rebind(action, code) {
    const before = this.bindings[action];
    const wanted = { [action]: [code, ...before.filter((key) => key.startsWith('Arrow') && key !== code)] };
    for (const [other, keys] of Object.entries(this.bindings)) {
      if (other === action) continue;
      const left = keys.filter((key) => key !== code);
      wanted[other] = left.length ? left : before;
    }
    this.bindings = settleKeys(wanted);
    this.#store();
  }

  resetBindings() {
    this.bindings = settleKeys({});
    this.#store();
  }

  #onKeyDown(event) {
    if (this.capture) {
      event.preventDefault();
      const capture = this.capture;
      this.capture = null;
      capture(event.code);
      return;
    }
    if (event.metaKey || event.ctrlKey) return;
    // These click a button that has the focus. That is enough for one press.
    if (event.target.tagName === 'BUTTON' && ['Enter', 'Space'].includes(event.code)) return;
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
    if (!event.repeat) {
      this.pressed.add(event.code);
      if (this.bindings.up.includes(event.code)) {
        this.dash = event.timeStamp - this.lastForward < DOUBLE_TAP_MS;
        this.lastForward = event.timeStamp;
      }
    }
    this.held.add(event.code);
  }

  #load() {
    try {
      return settleKeys(JSON.parse(localStorage.getItem(KEYS_STORED_AT)) ?? {});
    } catch {
      return settleKeys({});
    }
  }

  #store() {
    localStorage.setItem(KEYS_STORED_AT, JSON.stringify(this.bindings));
  }
}
