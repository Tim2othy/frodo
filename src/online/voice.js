/**
 * Voices of the players close to you, from where they stand. Speech travels as small Opus packets
 * through the server and is never stored. Adapted from Gather Island, with its author's leave.
 */

import { clamp } from '../core/math.js';
import { EARSHOT_OF_VOICES, VOICE_HEAD, packVoice } from './wire.js';

/** Sound waits this long, so that small hiccups of the line stay inaudible, and is skipped if it is later than that. */
const CUSHION = 0.09;
const MAX_LAG = 0.5;
/** How loud counts as talking, and how many chunks of 20 ms are still sent after it drops. */
const TALKING = 0.002;
const TAIL_CHUNKS = 25;
/** Three chunks travel together: fewer messages, hardly later. In microseconds. */
const PACKET_US = 60000;
const CHUNK_US = 20000;
/** Up to this many metres a voice is as loud as it gets. */
const FACE_TO_FACE = 2;

/** Runs on the audio thread: hands over the microphone in chunks of 20 ms. */
const CAPTURE = `registerProcessor('capture', class extends AudioWorkletProcessor {
  constructor() { super(); this.chunk = new Float32Array(Math.round(sampleRate / 50)); this.filled = 0; }
  process([input]) {
    for (const sample of input[0] ?? []) {
      this.chunk[this.filled++] = sample;
      if (this.filled === this.chunk.length) { this.port.postMessage(this.chunk); this.filled = 0; }
    }
    return true;
  }
});`;

/** How loud a voice is, from 0 to 1. Every doubling of the distance takes the same step down, and it ends at earshot. */
export function voiceGain(metres) {
  const t = metres / EARSHOT_OF_VOICES;
  return t >= 1 ? 0 : (FACE_TO_FACE / Math.max(metres, FACE_TO_FACE)) ** 0.75 * (1 - t * t);
}

/** Far voices are duller too: what lies above this many Hz fades. */
const voiceTone = (metres) => 20000 * 0.25 ** clamp((metres - FACE_TO_FACE) / (EARSHOT_OF_VOICES - FACE_TO_FACE), 0, 1);

export class Voice {
  /** off, starting, on */
  state = 'off';
  talking = false;
  volume = 1;
  #speakers = new Map();
  #out = null;
  #master = null;
  #attempt = 0;
  #undo = [];

  /** @param {(frame:Uint8Array) => void} send @param {(text:string) => void} onProblem */
  constructor(send, onProblem) {
    Object.assign(this, { send, onProblem });
  }

  get on() {
    return this.state !== 'off';
  }

  setVolume(volume) {
    this.volume = volume;
    if (this.#master) this.#master.gain.value = volume;
  }

  /** Browsers only play sound after a click, so call this from one. */
  listen() {
    if (!this.#out) {
      this.#out = new AudioContext({ sampleRate: 48000 });
      this.#master = this.#out.createGain();
      this.#master.gain.value = this.volume;
      this.#master.connect(this.#out.destination);
    }
    this.#out.resume();
  }

  mute() {
    this.#attempt++;
    for (const undo of this.#undo.splice(0)) undo();
    Object.assign(this, { state: 'off', talking: false });
  }

  async speak() {
    if (this.on) return;
    if (!navigator.mediaDevices || !('AudioEncoder' in window)) {
      this.onProblem('This browser can\'t send your voice. Chrome can.');
      return;
    }
    const attempt = ++this.#attempt;
    const gone = () => attempt !== this.#attempt;
    const undo = [];
    this.#undo = undo;
    this.state = 'starting';
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      undo.push(() => stream.getTracks().forEach((track) => track.stop()));
      const context = new AudioContext();
      undo.push(() => context.close());
      const url = URL.createObjectURL(new Blob([CAPTURE], { type: 'text/javascript' }));
      await context.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
      await context.resume();
      // Muted again in the meantime
      if (gone()) {
        for (const one of undo.splice(0)) one();
        return;
      }
      const encoder = this.#encoder(context.sampleRate, gone);
      undo.push(() => encoder.state !== 'closed' && encoder.close());
      const node = new AudioWorkletNode(context, 'capture', { numberOfOutputs: 0 });
      node.port.onmessage = this.#sorter(encoder, context.sampleRate, gone);
      context.createMediaStreamSource(stream).connect(node);
      stream.getAudioTracks()[0].onended = () => gone() || this.#fail({ name: 'unplugged' });
      this.state = 'on';
    } catch (error) {
      for (const one of undo.splice(0)) one();
      if (!gone()) this.#fail(error);
    }
  }

  #encoder(sampleRate, gone) {
    const encoder = new AudioEncoder({
      output: (chunk) => {
        const sound = new Uint8Array(chunk.byteLength);
        chunk.copyTo(sound);
        if (!gone()) this.send(packVoice(0, sound));
      },
      error: (error) => gone() || this.#fail(error),
    });
    encoder.configure({ codec: 'opus', sampleRate, numberOfChannels: 1, bitrate: 32000, opus: { frameDuration: PACKET_US } });
    return encoder;
  }

  /** Sends only speech, and the soft start of a word too, which comes just before it is loud enough. */
  #sorter(encoder, sampleRate, gone) {
    let [quiet, timestamp, before] = [TAIL_CHUNKS, 0, []];
    const encode = (data) => {
      const sound = new AudioData({ format: 'f32-planar', sampleRate, numberOfFrames: data.length, numberOfChannels: 1, timestamp, data });
      timestamp += CHUNK_US;
      encoder.encode(sound);
      sound.close();
    };
    return ({ data }) => {
      if (gone() || encoder.state !== 'configured') return;
      quiet = Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length) >= TALKING ? 0 : quiet + 1;
      this.talking = quiet < TAIL_CHUNKS;
      if (!this.talking) {
        before = [...before.slice(-1), data];
        return;
      }
      before.forEach(encode);
      before = [];
      encode(data);
    };
  }

  #fail({ name }) {
    this.mute();
    this.onProblem({
      NotAllowedError: 'The browser blocked the microphone. Allow it next to the address bar.', NotFoundError: 'No microphone found.',
    }[name] ?? 'The microphone stopped working.');
  }

  // ---- hearing

  hear(frame) {
    if (!this.#out || this.#out.state !== 'running' || frame.length <= VOICE_HEAD) return;
    const speaker = this.#speakerAt(frame[0]);
    speaker.decoder.decode(new EncodedAudioChunk({ type: 'key', timestamp: (speaker.at += PACKET_US), data: frame.subarray(VOICE_HEAD) }));
  }

  #speakerAt(role) {
    const known = this.#speakers.get(role);
    if (known && known.decoder.state !== 'closed') return known;
    const tone = this.#out.createBiquadFilter();
    const gain = this.#out.createGain();
    const pan = new PannerNode(this.#out, { panningModel: 'HRTF', rolloffFactor: 0 });
    tone.type = 'lowpass';
    gain.gain.value = 0;
    tone.connect(gain).connect(pan).connect(this.#master);
    const speaker = { tone, gain, pan, next: 0, at: 0, heard: 0 };
    speaker.decoder = new AudioDecoder({ output: (sound) => this.#play(speaker, sound), error: () => {} });
    speaker.decoder.configure({ codec: 'opus', sampleRate: 48000, numberOfChannels: 1 });
    this.#speakers.set(role, speaker);
    return speaker;
  }

  #play(speaker, sound) {
    const out = this.#out;
    const buffer = out.createBuffer(1, sound.numberOfFrames, sound.sampleRate);
    sound.copyTo(buffer.getChannelData(0), { planeIndex: 0, format: 'f32-planar' });
    sound.close();
    speaker.heard = out.currentTime;
    if (speaker.next < out.currentTime + 0.005) speaker.next = out.currentTime + CUSHION;
    if (speaker.next > out.currentTime + MAX_LAG) return;
    const source = out.createBufferSource();
    source.buffer = buffer;
    source.connect(speaker.tone);
    source.start(speaker.next);
    speaker.next += buffer.duration;
  }

  forget(role) {
    const speaker = this.#speakers.get(role);
    if (!speaker) return;
    if (speaker.decoder.state !== 'closed') speaker.decoder.close();
    speaker.pan.disconnect();
    this.#speakers.delete(role);
  }

  /**
   * Puts every voice where its speaker stands.
   * @param {number[]} at your head @param {number[]} look where the camera looks
   * @param {(role:number) => number[]|null} headOf
   */
  place(at, look, headOf) {
    if (!this.#out) return;
    const now = this.#out.currentTime;
    const { listener } = this.#out;
    const set = (names, values) => names.forEach((name, i) => { listener[name].value = values[i]; });
    set(['positionX', 'positionY', 'positionZ'], at);
    set(['forwardX', 'forwardY', 'forwardZ'], [look[0], 0, look[2]]);
    for (const [role, { tone, gain, pan }] of this.#speakers) {
      const head = headOf(role);
      const metres = head ? Math.hypot(...head.map((v, i) => v - at[i])) : Infinity;
      gain.gain.setTargetAtTime(voiceGain(metres), now, 0.04);
      if (!head) continue;
      tone.frequency.setTargetAtTime(voiceTone(metres), now, 0.04);
      ['positionX', 'positionY', 'positionZ'].forEach((name, i) => { pan[name].value = head[i]; });
    }
  }

  close() {
    this.mute();
    for (const role of [...this.#speakers.keys()]) this.forget(role);
    this.#out?.close();
    this.#out = null;
  }
}
