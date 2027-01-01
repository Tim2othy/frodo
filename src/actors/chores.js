/** Tools, and how people hold them while they work, walk and rest. */

import { jointed, placed } from '../core/math.js';
import { Shape } from '../gfx/shapes.js';
import { poseFigure } from './figures.js';

const SHAFT = '#8d6a4a';
const HOE_IRON = '#8a8f94';

/** Each is held at the origin, and its handle points up. */
export const TOOLS = {
  hoe: new Shape().tube(0, -0.5, 0, 0.028, 0.03, 1.25, 5, SHAFT).box(0, 0.72, 0.09, 0.2, 0.05, 0.24, HOE_IRON, { pitch: 0.35 }),
  scythe: new Shape().tube(0, -0.45, 0, 0.028, 0.03, 1.35, 5, SHAFT).tube(0, 0.15, 0, 0.022, 0.022, 0.18, 4, SHAFT, { pitch: -1.3 })
    .box(-0.24, 0.88, 0, 0.5, 0.11, 0.035, '#c9d0d4', { roll: 0.06 }).box(-0.6, 0.83, 0, 0.32, 0.08, 0.03, '#c9d0d4', { roll: 0.32 }),
  basket: new Shape().tube(0, -0.12, 0, 0.2, 0.27, 0.24, 8, '#b08d50').tube(0, 0.1, 0, 0.29, 0.28, 0.05, 8, '#8a6a3c'),
  harvest: new Shape().ball(-0.09, 0.15, 0.05, 0.13, 0.12, 0.13, '#8fb06a', { rows: 4, sides: 6 }).ball(0.11, 0.15, 0.04, 0.12, 0.11, 0.12, '#a9c488', { rows: 4, sides: 6 }).ball(0, 0.16, -0.11, 0.12, 0.11, 0.12, '#a5708f', { rows: 4, sides: 6 }),
  bucket: new Shape().tube(0, -0.42, 0, 0.11, 0.15, 0.22, 8, '#8d6a4a').tube(0, -0.24, 0, 0.13, 0.13, 0.01, 8, '#5f9aa8').box(0, -0.1, 0, 0.02, 0.2, 0.02, '#4a4448'),
  staff: new Shape().tube(0, -0.42, 0, 0.026, 0.032, 1.02, 5, SHAFT, { bendX: 0.04 }).ball(0.04, 0.62, 0, 0.05, 0.05, 0.05, '#6b4c36', { rows: 3, sides: 5 }),
  lantern: new Shape().box(0, -0.06, 0, 0.02, 0.12, 0.02, '#4a4448').box(0, -0.22, 0, 0.15, 0.2, 0.15, '#ffd98a', { glow: 1.2 }).tube(0, -0.13, 0, 0.13, 0.03, 0.08, 4, '#4d4440').box(0, -0.33, 0, 0.18, 0.04, 0.18, '#4d4440'),
  handcart: handcart(),
};

/** Pulled along behind: two wheels, two shafts, and cheeses under a cloth. */
function handcart() {
  const s = new Shape().box(0, 0.52, -1.15, 0.8, 0.1, 1.15, SHAFT);
  for (const side of [-1, 1]) {
    s.box(side * 0.4, 0.66, -1.15, 0.06, 0.26, 1.15, '#9a7650').tube(side * 0.34, 0.5, -0.6, 0.03, 0.03, 0.8, 4, '#6b4c36', { pitch: 1.5 })
      .tube(side * 0.46, 0.36, -1.2, 0.36, 0.36, 0.08, 9, '#6b4c36', { roll: -side * Math.PI / 2 }).tube(side * 0.5, 0.36, -1.2, 0.24, 0.24, 0.07, 9, '#b08d60', { roll: -side * Math.PI / 2 });
  }
  return s.tube(-0.17, 0.56, -0.85, 0.2, 0.2, 0.16, 9, '#e6c25a').tube(0.18, 0.56, -1, 0.19, 0.19, 0.15, 9, '#e0b04a').tube(-0.1, 0.72, -1, 0.18, 0.18, 0.14, 9, '#edd07a').ball(0, 0.62, -1.5, 0.36, 0.22, 0.24, '#d8806a', { lump: 0.2 });
}

const WALK = [-1.2, 0.25];

/**
 * Adds a figure that holds a tool.
 * @param {object} pose as for `poseFigure`
 * @param {{tool?:string, task?:'walk'|'rest'|'work', beat?:number, full?:boolean}} chore `beat` is the phase of
 *   the work: one blow of a hoe or one stroke of a scythe takes a full turn. `full` is for a basket.
 */
export function poseChore(batches, look, pose, { tool = null, task = 'walk', beat = 0, full = false }) {
  const give = (name, matrix) => batches[name].add(matrix);
  const size = pose.size ?? 1;
  const step = Math.sin(pose.stride ?? 0) * (pose.swing ?? 0);
  const working = task === 'work';
  if (tool === 'hoe' && working) {
    // Up slowly, and down at once
    const t = (beat / (Math.PI * 2)) % 1;
    const up = t < 0.65 ? Math.sin((t / 0.65) * Math.PI / 2) : Math.max(0, 1 - ((t - 0.65) / 0.14) ** 2);
    const { body } = poseFigure(batches, look, { ...pose, bow: 0.3 - up * 0.28, arms: [-0.75 - up * 0.95, -0.95 - up * 0.95], spread: -0.3 });
    give('hoe', jointed(body, 0, 0.5 + up * 0.16, 0.3, 2.12 - up * 1.25));
  } else if (tool === 'scythe' && working) {
    const swing = Math.sin(beat) * 0.72;
    const { body } = poseFigure(batches, look, { ...pose, yaw: pose.yaw + swing, bow: 0.16, arms: [-0.95, -0.7], spread: -0.25 });
    give('scythe', jointed(body, 0.02, 0.48, 0.26, 2.28));
  } else if (tool === 'basket') {
    const bent = working ? 0.5 + Math.sin(beat) * 0.12 : 0.05;
    const { body } = poseFigure(batches, look, { ...pose, bow: bent, arms: [-1.1, -1.1], spread: -0.12 });
    const hold = jointed(body, 0, 0.5, 0.38, -bent);
    give('basket', hold);
    if (full) give('harvest', hold);
  } else if (tool === 'hoe' || tool === 'scythe') {
    if (task === 'rest') {
      const { root } = poseFigure(batches, look, { ...pose, bow: 0.1, arms: [-1.35, -1.25], spread: -0.2 });
      give(tool, jointed(root, 0.05, 0.5, 0.33, 0.06));
      return;
    }
    const { body } = poseFigure(batches, look, { ...pose, arms: [step * 0.75, -1.9], spread: 0.1 });
    give(tool, jointed(body, 0.2, 0.72, 0.02, -0.75));
  } else if (tool === 'staff') {
    const { root } = poseFigure(batches, look, { ...pose, arms: [step * 0.75, WALK[0] + step * WALK[1]], spread: 0.15 });
    give('staff', jointed(root, 0.3, 0.42, 0.28 - step * 0.1, step * 0.3));
  } else if (tool === 'lantern' || tool === 'bucket') {
    const lift = tool === 'lantern' ? -1.15 : -0.1;
    const { root } = poseFigure(batches, look, { ...pose, arms: [step * 0.75, lift], spread: 0.15 });
    give(tool, tool === 'lantern' ? jointed(root, 0.27, 0.55, 0.3, 0, step * 0.15) : jointed(root, 0.27, 0.42, 0.04, step * 0.1));
  } else if (tool === 'handcart') {
    poseFigure(batches, look, { ...pose, arms: [0.35, 0.35], spread: 0.3 });
    give('handcart', placed(pose.x, pose.y, pose.z, pose.yaw, size));
  } else poseFigure(batches, look, pose);
}
