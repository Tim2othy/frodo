/** The line to the other players. It connects again by itself. Adapted from Gather Island, with its author's leave. */

const PING_SECONDS = 5;
/** Without an answer for this long the line is dead, even if the browser hasn't noticed. */
const SILENT_MS = 16000;
/** Speech that would arrive late is left out. */
const BUSY_BYTES = 30000;
/** The server closes with a number from here on when coming back is no use. */
const FINAL = 4000;

export class Line {
  open = false;
  #socket = null;
  #wait = 400;
  #heard = 0;
  #done = false;
  #tab = crypto.randomUUID();

  /**
   * @param {string} code of the journey @param {string} [key] the host's secret
   * @param {{onMessage:(message:object) => void, onVoice:(frame:Uint8Array) => void, onLost:(why:string|null) => void}} ears
   *   `onLost` gets a reason if the line won't come back
   */
  constructor(code, key, ears) {
    Object.assign(this, { code, key, ears });
    this.timer = setInterval(() => this.#ping(), PING_SECONDS * 1000);
    this.#connect();
  }

  send(message) {
    if (this.open) this.#socket.send(JSON.stringify(message));
  }

  sendVoice(frame) {
    if (this.open && this.#socket.bufferedAmount < BUSY_BYTES) this.#socket.send(frame);
  }

  close() {
    this.#done = true;
    clearInterval(this.timer);
    this.open = false;
    this.#socket?.close();
  }

  #connect() {
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/room/${this.code}`);
    socket.binaryType = 'arraybuffer';
    this.#socket = socket;
    this.#heard = performance.now();
    socket.onopen = () => {
      this.#wait = 400;
      this.open = true;
      this.send({ t: 'hello', key: this.key, tab: this.#tab });
    };
    socket.onmessage = ({ data }) => {
      if (this.#socket !== socket || this.#done) return;
      this.#heard = performance.now();
      if (typeof data !== 'string') this.ears.onVoice(new Uint8Array(data));
      else if (data !== 'pong') this.ears.onMessage(JSON.parse(data));
    };
    socket.onclose = ({ code, reason }) => {
      if (this.#socket === socket) this.#lost(code >= FINAL ? reason : null);
    };
  }

  #ping() {
    if (!this.open) return;
    if (performance.now() - this.#heard < SILENT_MS) {
      this.#socket.send('ping');
      return;
    }
    const socket = this.#socket;
    this.#lost(null);
    socket.close();
  }

  #lost(why) {
    if (this.#done) return;
    const was = this.open;
    this.open = false;
    this.#socket = null;
    if (why) {
      this.#done = true;
      clearInterval(this.timer);
    } else {
      setTimeout(() => this.#done || this.#connect(), this.#wait);
      this.#wait = Math.min(5000, this.#wait * 1.6);
    }
    if (was || why) this.ears.onLost(why);
  }
}
