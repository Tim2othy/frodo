/** Small moving dots: smoke, sparks, fireflies, drifting seeds, spray. */

import { hash2 } from '../core/rng.js';
import { FALLS, desolation, height, woodland } from './land.js';

const near = (a, x, z, reach) => Math.abs(a.x - x) < reach && Math.abs(a.z - z) < reach;

export function drawMotes(dots, { x, z }, time, night, { chimneys, fires }) {
  for (const chimney of chimneys) {
    if (!near(chimney, x, z, 150)) continue;
    for (let i = 0; i < 9; i++) {
      const t = (time * 0.11 + i / 9 + hash2(Math.round(chimney.x), 7)) % 1;
      const grey = 0.72 - night * 0.45;
      dots.add(chimney.x + t * 2.6 + Math.sin(time * 0.6 + i) * 0.35 * t, chimney.y + t * 5.5, chimney.z + t, 0.2 + t * 0.65, grey, grey, grey * 1.04, 0.75 * (1 - t));
    }
  }
  for (const fire of fires) {
    if (!near(fire, x, z, 120)) continue;
    for (let i = 0; i < 12; i++) {
      const t = (time * (0.5 + hash2(i, 3) * 0.5) + i / 12) % 1;
      dots.add(fire.x + Math.sin(i * 9 + time * 2) * 0.35 * t, fire.y + t * 2.4, fire.z + Math.cos(i * 7 + time * 2) * 0.35 * t, 0.07, 1, 0.75 - t * 0.5, 0.25, 1 - t);
    }
  }

  const bare = desolation(x, z);
  const fireflies = night > 0.5 && bare < 0.5;
  const count = fireflies ? 46 : 30;
  for (let i = 0; i < count; i++) {
    const span = 34;
    const wrap = (from, at) => at + ((((from - at) % span) + span * 1.5) % span) - span / 2;
    const drift = fireflies ? 0.25 : 1.1;
    const mx = wrap(hash2(i, 11) * 900 + time * drift, x);
    const mz = wrap(hash2(i, 12) * 900 + Math.sin(time * 0.4 + i) * 2, z);
    const my = height(mx, mz) + 0.4 + hash2(i, 13) * 2.4 + Math.sin(time * 0.7 + i * 2) * 0.3;
    if (fireflies) {
      const blink = Math.sin(time * (1 + hash2(i, 14)) + i * 5);
      if (blink > 0.1) dots.add(mx, my, mz, 0.075, 0.85, 1, 0.45);
    } else if (bare > 0.5) dots.add(mx, my, mz, 0.045, 0.75, 0.66, 0.52, 0.8);
    else dots.add(mx, my, mz, 0.04, 1, 0.97, 0.86, 0.5 + woodland(mx, mz) * 0.4);
  }

  if (Math.hypot(x - FALLS.x, z - FALLS.z) < 130) {
    for (let i = 0; i < 40; i++) {
      const t = (time * 0.6 + hash2(i, 21)) % 1;
      dots.add(FALLS.x + 3 + hash2(i, 22) * 5 * (0.5 + t), 0.2 + Math.sin(t * 3.1) * (1 + hash2(i, 23) * 2.5), FALLS.z + (hash2(i, 24) - 0.5) * 10, 0.16, 0.92, 0.97, 1, 1 - t);
    }
  }
}
