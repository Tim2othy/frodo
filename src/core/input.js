/** Keyboard and mouse, turned into named actions that can be rebound. */

const KEYS_STORED_AT = 'mothwander.keys';
const DOUBLE_TAP_MS = 320;

export const ACTIONS = {
  up: { label: 'Walk forward', keys: ['ArrowUp', 'KeyW'] },
  down: { label: 'Walk back', keys: ['ArrowDown', 'KeyS'] },
  left: { label: 'Walk left', keys: ['ArrowLeft', 'KeyA'] },
  right: { label: 'Walk right', keys: ['ArrowRight', 'KeyD'] },
  jump: { label: 'Jump', keys: ['Space'] },
  run: { label: 'Run', keys: ['ShiftLeft', 'ShiftRight'] },
  sneak: { label: 'Sneak', keys: ['KeyC'] },
  interact: { label: 'Talk or use', keys: ['KeyE', 'Enter'] },
  swing: { label: 'Swing sword', keys: ['KeyF'] },
  necklace: { label: 'Necklace', keys: ['KeyN'] },
  pony: { label: 'Ponies', keys: ['KeyP'] },
  rest: { label: 'Make camp', keys: ['KeyB'] },
  eat: { label: 'Eat', keys: ['KeyT'] },
  bag: { label: 'Bag', keys: ['KeyI'] },
  map: { label: 'Map', keys: ['KeyM'] },
  turnLeft: { label: 'Camera left', keys: ['KeyQ'] },
  turnRight: { label: 'Camera right', keys: ['KeyR'] },
  pause: { label: 'Pause', keys: ['Escape'] },
};

export function keyName(code) {
  return code
    .replace(/^Key|^Digit/, '')
    .replace(/^Arrow(.+)/, '$1 arrow')
    .replace(/^(Shift|Control|Alt|Meta)(Left|Right)$/, '$1');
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
      this.drag.x += event.movementX;
      this.drag.y += event.movementY;
    });
  }

  isHeld(action) {
    return this.bindings[action].some((code) => this.held.has(code));
  }

  /** True once per key press. Whoever asks first gets the press, so it never does two things. */
  wasPressed(action) {
    const codes = this.bindings[action].filter((code) => this.pressed.has(code));
    for (const code of codes) this.pressed.delete(code);
    return codes.length > 0;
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
    return keyName(this.bindings[action][0]);
  }

  /** Gives `action` one new key and takes that key away from other actions. */
  rebind(action, code) {
    for (const keys of Object.values(this.bindings)) {
      const index = keys.indexOf(code);
      if (index >= 0 && keys.length > 1) keys.splice(index, 1);
    }
    const rest = this.bindings[action].filter((key) => key.startsWith('Arrow'));
    this.bindings[action] = [code, ...rest.filter((key) => key !== code)];
    this.#store();
  }

  resetBindings() {
    this.bindings = defaultKeys();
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
      return { ...defaultKeys(), ...JSON.parse(localStorage.getItem(KEYS_STORED_AT) ?? '{}') };
    } catch {
      return defaultKeys();
    }
  }

  #store() {
    localStorage.setItem(KEYS_STORED_AT, JSON.stringify(this.bindings));
  }
}

function defaultKeys() {
  return Object.fromEntries(Object.entries(ACTIONS).map(([id, action]) => [id, [...action.keys]]));
}
