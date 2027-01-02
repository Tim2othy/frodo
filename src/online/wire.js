/** What travels between players. The game and the server in `server/` both read this file. */

/** Whoever opens the journey is Pell. Friends who join become these, in this order. */
export const ROLES = ['pell', 'tansy', 'brindle', 'fig'];

/** Voice frames: [whose voice, as a place in ROLES (filled in by the server), ...opus] */
export const VOICE_HEAD = 1;
/** Voices fade to nothing over this distance, in metres. */
export const EARSHOT_OF_VOICES = 20;

export function packVoice(role, sound) {
  const frame = new Uint8Array(VOICE_HEAD + sound.length);
  frame[0] = role;
  frame.set(sound, VOICE_HEAD);
  return frame;
}

/** The code in the link follows from the host's secret key, so nobody else can open a journey under it. */
export async function codeOf(key) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`mothwander ${key}`));
  return [...new Uint8Array(hash).slice(0, 6)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export const isCode = (code) => /^[0-9a-f]{12}$/.test(code);

const FLAGS = ['riding', 'armed', 'drawn', 'slash', 'hidden'];
const AMOUNTS = ['swing', 'blow', 'guard', 'flinch', 'fallen'];
/** Nothing in the country, the caves included, is further out than this. */
const NO_FURTHER = 1e5;

const round = (v) => Math.round(v * 100) / 100;

/** One figure as a short list: name, place, heading, yes-or-no things in one number, and amounts from 0 to 1. */
export function packFigure(figure) {
  const flags = FLAGS.reduce((sum, name, i) => sum + (figure[name] ? 1 << i : 0), 0);
  return [figure.name, round(figure.x), round(figure.y), round(figure.z), round(figure.yaw), flags, ...AMOUNTS.map((name) => round(figure[name] ?? 0))];
}

/** Null for anything that isn't a figure. What others send is never trusted. */
export function unpackFigure(list) {
  if (!Array.isArray(list) || list.length !== 6 + AMOUNTS.length || !ROLES.includes(list[0])) return null;
  const numbers = list.slice(1);
  if (!numbers.every((v) => Number.isFinite(v) && Math.abs(v) < NO_FURTHER)) return null;
  const [x, y, z, yaw, flags, ...amounts] = numbers;
  return {
    name: list[0], x, y, z, yaw,
    ...Object.fromEntries(FLAGS.map((name, i) => [name, Boolean(flags & (1 << i))])),
    ...Object.fromEntries(AMOUNTS.map((name, i) => [name, Math.min(1.2, Math.max(0, amounts[i]))])),
  };
}
