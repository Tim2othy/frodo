/** How fast the land lets you go. Greenery and bog hold you up, and horses most of all. */

import { lerp, smoothstep } from '../core/math.js';
import { thicket } from './cover.js';
import { bog, height, onBridge, roadEdge, woodland } from './land.js';
import { underground } from './caves.js';
import { snowAt } from './range.js';

/** What is left of full speed in a thicket, between the trees of a deep wood, and in a bog. */
const GOING = {
  foot: { thicket: 0.72, woods: 0.94, bog: 0.45 },
  pony: { thicket: 0.48, woods: 0.72, bog: 0.3 },
  rider: { thicket: 0.55, woods: 0.68, bog: 0.25 },
};

/** From 0 to 1. @param {'foot'|'pony'|'rider'} how */
export function going(x, z, how) {
  if (underground(x)) return 1;
  // Snow holds everybody back, path or no path.
  const firm = 1 - 0.35 * snowAt(height(x, z));
  const path = smoothstep(-0.5, 1.5, roadEdge(x, z));
  if (!path || onBridge(x, z)) return firm;
  const slow = GOING[how];
  const held = lerp(1, slow.thicket, smoothstep(0.3, 0.6, thicket(x, z))) * lerp(1, slow.woods, woodland(x, z)) * lerp(1, slow.bog, smoothstep(0.2, 0.7, bog(x, z)));
  return firm * lerp(1, held, path);
}
