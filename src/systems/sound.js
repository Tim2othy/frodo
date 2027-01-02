/** All sound is made live with Web Audio. There are no sound files. */

import { clamp } from '../core/math.js';

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];

export class Sound {
  volume = 0.7;
  context = null;
  nextNote = 4;
  steps = 0;

  /** Browsers only allow sound after a click or key press. */
  start() {
    if (this.context) {
      this.context.resume();
      return;
    }
    const ac = new AudioContext();
    this.context = ac;
    this.master = ac.createGain();
    this.master.gain.value = this.volume;
    this.muffle = ac.createBiquadFilter();
    this.muffle.frequency.value = 18000;
    this.muffle.connect(this.master).connect(ac.destination);
    const length = ac.sampleRate * 3;
    this.noise = ac.createBuffer(1, length, ac.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
    this.wind = this.#bed('lowpass', 320);
    this.river = this.#bed('bandpass', 750);
    this.straw = this.#bed('highpass', 3800);
    this.dread = this.#drone([55, 58.3, 82.4]);
    this.hum = this.#drone([392, 587.3, 783.9]);
  }

  setVolume(volume) {
    this.volume = volume;
    if (this.master) this.master.gain.value = volume;
  }

  /** @param {{river:number, height:number, thresher:number, dread:number, veil:number, night:boolean, calm:boolean}} scene */
  update(dt, scene) {
    if (!this.context) return;
    const now = this.context.currentTime;
    const ease = (gain, value) => gain.gain.setTargetAtTime(value, now, 0.25);
    ease(this.wind, 0.05 + clamp(scene.height / 400, 0, 1) * 0.16);
    ease(this.river, 0.2 * clamp(1 - scene.river / 75, 0, 1) ** 2);
    ease(this.straw, 0.09 * clamp(1 - scene.thresher / 55, 0, 1));
    ease(this.dread, 0.07 * Math.max(scene.dread, clamp(1 - scene.thresher / 60, 0, 1) * 0.9));
    ease(this.hum, 0.012 * scene.veil);
    this.muffle.frequency.setTargetAtTime(scene.veil > 0.5 ? 1100 : 18000, now, 0.15);
    this.nextNote -= dt;
    if (this.nextNote > 0) return;
    if (scene.calm) this.#phrase(scene.night);
    else if (scene.night) this.chirp();
    this.nextNote = scene.calm ? 3 + Math.random() * 6 : 2;
  }

  step(pace, riding) {
    const loud = { sneak: 0.05, walk: 0.12, run: 0.2, trot: 0.09, gallop: 0.13 }[pace] ?? 0;
    if (!riding) this.#thud(480, loud, 0.06);
    // Small hooves: a light, dry clip-clop.
    else for (const at of [0, 0.1]) {
      this.#tone(at ? 620 : 780, loud * 0.32, 0.05, 'triangle', 420, at);
      this.#thud(900, loud, 0.04, at);
    }
  }

  /**
   * One pair of a straw horse's hoofbeats: deep, heavy, and heard from far away.
   * @param {number} near 1 beside you, 0 out of earshot @param {number} pan -1 left, 1 right
   */
  hooves(near, pan) {
    const loud = near ** 1.4;
    for (const at of [0, 0.11]) {
      this.#tone(at ? 118 : 138, 0.85 * loud, 0.17, 'triangle', 58, at, pan);
      this.#thud(260 + 900 * near * near, 1.7 * loud, 0.13, at, pan);
    }
  }

  /** A wolf far off: up, a long held note, and down again, with an echo. */
  howl(near, pan, delay = 0) {
    const pitch = 330 + Math.random() * 90;
    const notes = [[0, pitch * 0.62], [0.55, pitch], [2, pitch * 1.03], [3.1, pitch * 0.66]];
    for (const [late, share] of [[0, 1], [0.45, 0.3], [0.95, 0.14]]) {
      const loud = (0.02 + 0.13 * near ** 1.5) * share;
      this.#cry(notes, loud, { wobble: [5.2, 5], shade: 500 + 1500 * near, delay: delay + late, pan });
    }
  }
  yelp(near, pan) { for (const at of [0, 0.2]) this.#cry([[0, 820], [0.05, 1350 - at * 900], [0.16, 560]], 0.13 * near, { shade: 3200, delay: at, pan }); }
  growl(near, pan) { this.#cry([[0, 74], [0.5, 92], [1.3, 66]], 0.3 * near, { type: 'sawtooth', wobble: [27, 16], shade: 420, pan }); }

  /** A troll asleep: one long rattle in, and a sigh out. */
  snore(near, pan) {
    this.#cry([[0, 44], [0.8, 62], [1.5, 50]], 0.3 * near, { type: 'sawtooth', wobble: [19, 11], shade: 300, pan });
    this.#thud(420, 0.22 * near, 1.3, 1.9, pan);
  }
  /** A troll that has noticed something. */
  grunt(near, pan) { this.#cry([[0, 82], [0.12, 108], [0.42, 58]], 0.5 * near, { type: 'sawtooth', wobble: [31, 9], shade: 520, pan }); }
  roar(near, pan) { this.#cry([[0, 58], [0.35, 118], [0.9, 96], [1.5, 46]], 0.6 * near, { type: 'sawtooth', wobble: [24, 22], shade: 700, pan }); }
  /** A troll that is pleased. */
  purr(near, pan) { this.#cry([[0, 70], [0.3, 92], [0.7, 78], [1.1, 104]], 0.42 * near, { type: 'triangle', wobble: [6, 4], shade: 600, pan }); }
  stomp(near, pan) { this.#tone(74, 0.8 * near, 0.28, 'triangle', 34, 0, pan); this.#thud(190, 1.5 * near, 0.22, 0, pan); }
  /** Goblins, all talking at once. */
  chatter(near, pan) {
    const many = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < many; i++) {
      const pitch = 520 + Math.random() * 520;
      this.#tone(pitch, 0.05 * near, 0.07, 'square', pitch * (Math.random() < 0.5 ? 1.5 : 0.7), i * 0.085 + Math.random() * 0.03, pan);
    }
  }

  jump() { this.#tone(260, 0.06, 0.16, 'triangle', 420); }
  land() { this.#thud(300, 0.25, 0.1); }
  pick() { this.#tone(660, 0.09, 0.14, 'triangle', 990); }
  munch() { [0, 0.17, 0.33].forEach((at) => this.#thud(1300 - at * 1500, 0.22, 0.07, at)); }
  talk() { this.#tone(330 + Math.random() * 120, 0.018, 0.05, 'triangle'); }
  hurt() { this.#thud(140, 0.9, 0.3); this.#tone(190, 0.2, 0.35, 'sawtooth', 70); }
  found() { [0, 4, 7, 12].forEach((n, i) => this.#tone(392 * 2 ** (n / 12), 0.07, 1.2, 'triangle', null, i * 0.13)); }
  necklace(on) { [0, 7, 14].forEach((n, i) => this.#tone(587 * 2 ** ((on ? n : 14 - n) / 12), 0.05, 0.9, 'sine', null, i * 0.07)); }
  /** One pull on the ferry's rope: it creaks, and water slaps the logs. @param {number} near 0 to 1 */
  heave(near) {
    const pitch = 92 + Math.random() * 26;
    this.#tone(pitch, 0.05 * near, 0.5, 'sawtooth', pitch * 1.5, 0.05);
    this.#tone(pitch * 2.9, 0.016 * near, 0.34, 'square', pitch * 3.7, 0.16);
    [0.3, 0.62, 0.8].forEach((at) => this.#thud(500 + Math.random() * 500, 0.2 * near, 0.2, at + Math.random() * 0.1));
  }
  /** The hinges of the gate on the Mickle. */
  creak() {
    [0, 0.9, 1.5, 2.6].forEach((at, i) => {
      const pitch = 210 + Math.random() * 90 + i * 40;
      this.#tone(pitch, 0.06, 0.8, 'sawtooth', pitch * (i % 2 ? 0.7 : 1.6), at);
      this.#tone(pitch * 3.1, 0.025, 0.6, 'square', pitch * 4.2, at + 0.08);
    });
    this.#thud(180, 0.5, 0.3, 3.9);
  }
  snip() { [0, 0.28, 0.5].forEach((t) => { this.#thud(5200, 0.5, 0.05, t); this.#tone(2300, 0.09, 0.12, 'square', 1500, t); }); }
  swish() { this.#thud(2600, 0.16, 0.09); }
  /** A blow that lands on somebody. */
  thwack() { this.#thud(700, 0.5, 0.08); this.#tone(150, 0.12, 0.1, 'triangle', 80); }
  clash() { this.#tone(1500 + Math.random() * 500, 0.035, 0.12, 'square', 900); this.#thud(3200, 0.25, 0.05); }
  chirp() { for (let i = 0; i < 4; i++) this.#tone(4300, 0.008, 0.04, 'sine', null, i * 0.07); }

  #phrase(night) {
    const root = night ? 146.8 : 196;
    const count = 3 + Math.floor(Math.random() * 4);
    let at = Math.floor(Math.random() * 4);
    for (let i = 0; i < count; i++) {
      at = clamp(at + Math.round(Math.random() * 4 - 2), 0, SCALE.length - 1);
      this.#tone(root * 2 ** (SCALE[at] / 12), 0.045, 2.2, 'triangle', null, i * 0.42 + Math.random() * 0.05);
      if (i % 3 === 0) this.#tone((root / 2) * 2 ** (SCALE[at % 3] / 12), 0.04, 2.8, 'sine', null, i * 0.42);
    }
  }

  #bed(type, frequency) {
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    Object.assign(filter, { type });
    filter.frequency.value = frequency;
    const gain = this.context.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.muffle);
    source.start();
    return gain;
  }

  #drone(frequencies) {
    const gain = this.context.createGain();
    gain.gain.value = 0;
    gain.connect(this.master);
    for (const frequency of frequencies) {
      const voice = this.context.createOscillator();
      voice.type = frequency < 200 ? 'sawtooth' : 'sine';
      voice.frequency.value = frequency;
      const filter = this.context.createBiquadFilter();
      filter.frequency.value = frequency * 3;
      voice.connect(filter).connect(gain);
      voice.start();
    }
    return gain;
  }

  /** Where a sound goes: straight on, or to one side. */
  #out(pan) {
    if (!pan) return this.muffle;
    const panner = this.context.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(this.muffle);
    return panner;
  }

  #tone(frequency, loud, seconds, type, glideTo = null, delay = 0, pan = 0) {
    if (!this.context) return;
    const at = this.context.currentTime + delay;
    const voice = this.context.createOscillator();
    const gain = this.context.createGain();
    voice.type = type;
    voice.frequency.setValueAtTime(frequency, at);
    if (glideTo) voice.frequency.exponentialRampToValueAtTime(glideTo, at + seconds);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(loud, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    voice.connect(gain).connect(this.#out(pan));
    voice.start(at);
    voice.stop(at + seconds + 0.02);
  }

  /** A voice that glides through `notes`, each `[seconds, frequency]`. `wobble` is how fast and how far it shakes. */
  #cry(notes, loud, { type = 'triangle', wobble = [0, 0], shade, delay = 0, pan = 0 }) {
    if (!this.context) return;
    const at = this.context.currentTime + delay;
    const end = at + notes[notes.length - 1][0];
    const [voice, shake] = [this.context.createOscillator(), this.context.createOscillator()];
    const [gain, depth] = [this.context.createGain(), this.context.createGain()];
    const filter = this.context.createBiquadFilter();
    voice.type = type;
    filter.frequency.value = shade;
    shake.frequency.value = wobble[0];
    depth.gain.value = wobble[1];
    voice.frequency.setValueAtTime(notes[0][1], at);
    for (const [after, frequency] of notes.slice(1)) voice.frequency.exponentialRampToValueAtTime(frequency, at + after);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(loud, at + (end - at) * 0.2);
    gain.gain.setValueAtTime(loud, at + (end - at) * 0.6);
    gain.gain.linearRampToValueAtTime(0.0001, end);
    shake.connect(depth).connect(voice.frequency);
    voice.connect(filter).connect(gain).connect(this.#out(pan));
    for (const part of [voice, shake]) {
      part.start(at);
      part.stop(end + 0.02);
    }
  }

  #thud(frequency, loud, seconds, delay = 0, pan = 0) {
    if (!this.context) return;
    const at = this.context.currentTime + delay;
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    const filter = this.context.createBiquadFilter();
    filter.type = frequency > 2000 ? 'highpass' : 'lowpass';
    filter.frequency.value = frequency;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(loud, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    source.connect(filter).connect(gain).connect(this.#out(pan));
    source.start(at, Math.random() * 2);
    source.stop(at + seconds + 0.02);
  }
}
