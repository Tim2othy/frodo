/** What people know about places: which way they lie, how far off they are, and what is worth telling you. */

import { TAU, distance } from '../core/math.js';
import { placeById } from '../world/places.js';

const WINDS = ['South', 'South-east', 'East', 'North-east', 'North', 'North-west', 'West', 'South-west'];
const METRES_A_MILE = 1609;
const DISTANCES = [[0.3, 'not far'], [0.75, 'half a mile'], [1.25, 'a mile'], [1.75, 'a mile and a half'], [2.5, 'two miles'], [Infinity, 'a long way off']];
/** Nobody tells you the way to a place this close. */
const ALREADY_THERE = 260;

/** For talks: how places lie from where you stand. `low` gives a word for the middle of a sentence. */
export function bearings(from) {
  const to = (id) => placeById(id);
  return {
    way: (id, low = false) => {
      const wind = WINDS[Math.round(Math.atan2(to(id).x - from.x, to(id).z - from.z) / (TAU / 8) + 8) % 8];
      return low ? wind.toLowerCase() : wind;
    },
    far: (id) => DISTANCES.find(([most]) => distance(from, to(id)) / METRES_A_MILE < most)[1],
    isHere: (id) => distance(from, to(id)) < ALREADY_THERE,
  };
}

/** What somebody on the road says about the way to the copper door, from where you stand. */
export function mineWay({ x, z, heading }) {
  const door = placeById('mine');
  const off = door.z - z;
  if (x > door.x + 200) return 'The copper door? That is back on the other side of all this rock.';
  if (Math.abs(off) < 230) return 'The copper door? You are on the right road. East till the rock stops you, then look for a crack in it. It is not where you would look.';
  const north = off < 0;
  const turn = heading === 'east' ? `Turn ${north ? 'left' : 'right'}` : heading === 'west' ? `Turn ${north ? 'right' : 'left'}` : 'Go on';
  return `The copper door? Not this way. ${turn} at the next fork, and get ${Math.abs(off) > 900 ? 'a good deal ' : ''}further ${north ? 'north' : 'south'}.`;
}

/** True if somebody could say this now. */
export function isFitting(script, context) {
  const about = script.about ?? script.learn?.[0];
  return (!script.when || script.when(context)) && !(about && context.isHere(about));
}

/** True if it would put something new on your map. */
export const isNews = (script, context) => Boolean(script.learn?.some((id) => !context.knows(id)));

/** The script as it is said here and now, with `who` in place of the speaker called `role`. */
export function spoken(script, context, role, who) {
  const lines = typeof script.lines === 'function' ? script.lines(context) : script.lines;
  return { ...script, lines: lines.map(([speaker, text]) => [speaker === role ? who : speaker, text]) };
}
