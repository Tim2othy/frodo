/** Colours of the sky and light through the day. */

import { TAU, lerp, smoothstep } from '../core/math.js';

const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

/** hour, zenith, horizon, horizon near the sun, sunlight, its strength, skylight strength */
const HOURS = [
  [0, '#0d1230', '#26305a', '#33406e', '#8fa4e0', 0.46, 0.46],
  [5, '#161c42', '#3d3f6e', '#6a5378', '#8fa4e0', 0.28, 0.42],
  [6.3, '#4a5f96', '#e8a98c', '#ffc07a', '#ffb070', 0.9, 0.5],
  [8.5, '#4f8cc4', '#c6dbe0', '#ffe9c2', '#fff0d0', 1.9, 0.72],
  [13, '#3f82c4', '#bfdcea', '#f0f0e0', '#fff8e8', 2.1, 0.8],
  [17, '#4c80b8', '#ddd6c0', '#ffdf9c', '#ffe2a8', 1.9, 0.7],
  [19.3, '#4b4c8c', '#f09a72', '#ffb060', '#ff9a58', 1.0, 0.5],
  [20.6, '#20244f', '#5a4a78', '#8a5a74', '#8fa4e0', 0.28, 0.46],
  [24, '#0d1230', '#26305a', '#33406e', '#8fa4e0', 0.46, 0.46],
].map(([hour, zenith, fog, fogSun, sun, strength, sky]) => ({
  hour, zenith: linear(zenith), fog: linear(fog), fogSun: linear(fogSun), sun: linear(sun).map((v) => v * strength), sky,
}));

export const nightAt = (hour) => Math.max(1 - smoothstep(5, 6.6, hour), smoothstep(19.4, 20.8, hour));

export function skyAt(hour) {
  const i = HOURS.findIndex((key) => key.hour > hour);
  const [a, b] = [HOURS[i - 1], HOURS[i]];
  const t = (hour - a.hour) / (b.hour - a.hour);
  const mix = (from, to) => from.map((v, k) => lerp(v, to[k], t));
  const zenith = mix(a.zenith, b.zenith);
  const fog = mix(a.fog, b.fog);
  const strength = lerp(a.sky, b.sky, t);
  const byDay = hour > 5.6 && hour < 20.2;
  const turn = byDay ? ((hour - 5.6) / 14.6) * (TAU / 2) : ((((hour + 24 - 20.2) % 24) / 9.4) * TAU) / 2;
  const dir = [Math.cos(turn) * 0.9, Math.sin(turn) * 0.85 + 0.1, 0.42];
  const length = Math.hypot(...dir);
  const night = nightAt(hour);
  return {
    uSunDir: dir.map((v) => v / length),
    uSunColor: mix(a.sun, b.sun),
    uZenith: zenith,
    uFogColor: fog,
    uFogSun: mix(a.fogSun, b.fogSun),
    uSky: zenith.map((v, k) => (v * 0.55 + fog[k] * 0.45 + 0.05) * strength * 1.5),
    uBounce: fog.map((v, k) => (v * 0.3 + [0.05, 0.045, 0.03][k]) * strength),
    uFog: lerp(1 / 6800, 1 / 3200, night),
    uNight: night,
    uGlow: lerp(0.1, 2.6, night),
  };
}
