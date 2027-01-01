/** Lanthorn, the city: where its gates and streets are. */

import { TAU } from '../core/math.js';
import { CITY } from './land.js';

/** Streets run from the square to three gates, and one goes round in a ring. Headings from the middle. */
const GATE_HEADINGS = { south: 0, east: TAU / 4, west: -TAU / 4 };
export const CITY_SQUARE = 24;
const RING_STREET = 62;
const OUTSIDE = CITY.radius + 34;

const fromMiddle = (heading, far) => ({ x: CITY.x + Math.sin(heading) * far, z: CITY.z + Math.cos(heading) * far });

/** Where the road outside a gate begins. */
export const cityGate = (way) => fromMiddle(GATE_HEADINGS[way], OUTSIDE);

export const CITY_STREETS = [
  ...Object.values(GATE_HEADINGS).map((heading) => ({ size: 'big', points: [CITY_SQUARE - 4, 60, 95, OUTSIDE].map((far) => fromMiddle(heading, far)) })),
  { size: 'small', points: Array.from({ length: 33 }, (_, i) => fromMiddle((i / 32) * TAU, RING_STREET)) },
];
