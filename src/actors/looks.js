/**
 * How farm workers, neighbours and travellers look. Each is a list of colours for `smallFolk` in
 * figures.js; `wear` names extra pieces from this file, and `height` makes somebody tall or short.
 */

const folkOf = (coat, trim, skin, hair, hat, hatColor, more = {}) => ({ coat, trim, skin, hair, hat, hatColor, ...more });

export const LOOKS = {
  // On the farms
  farmerA: folkOf('#6f8a9c', '#d9c7a8', '#c98f68', '#6b4030', 'straw', '#dcb866', { wear: ['braces'] }),
  farmerB: folkOf('#a8683c', '#f2ead8', '#8f5f44', '#2f2328', 'kerchief', '#d8806a', { wear: ['apron'] }),
  farmerC: folkOf('#7d8a4c', '#e8d4a8', '#e3b48e', '#c98a4a', 'straw', '#c9a24c', { wear: ['apron'] }),
  farmerD: folkOf('#8c5a6a', '#d9c7a8', '#7d5240', '#8f8a86', 'straw', '#e6c98a', { wear: ['braces'] }),
  // In the village
  neighbourA: folkOf('#5c7f6a', '#f2ead8', '#e8bd98', '#a5543c', 'kerchief', '#f4f0e0', { wear: ['apron'] }),
  neighbourB: folkOf('#8a6a9c', '#e8c987', '#9c6b4c', '#d9d4cc', 'none', null, { wear: ['shawl'], shawl: '#c9854a' }),
  neighbourC: folkOf('#4f6f8f', '#e8d4a8', '#d9a27a', '#3a2c2c', 'none', null, { wear: ['braces'] }),
  childA: folkOf('#d8806a', '#f2ead8', '#dca882', '#c98a4a', 'none', null),
  childB: folkOf('#5c9a8c', '#e8c987', '#8f5f44', '#2f2328', 'petals', '#e8c23f'),
  childC: folkOf('#c9a24c', '#7c4a30', '#e8bd98', '#6b4030', 'acorn', '#7d8a4c'),
  // On the road
  tinker: folkOf('#7c5c40', '#d8a24c', '#b98058', '#4a3a32', 'kerchief', '#a5543c', { wear: ['pots'], pack: '#5d6068' }),
  singer: folkOf('#a5383c', '#e0b84a', '#8f5f44', '#1f1a20', 'none', null, { wear: ['feather', 'cloak'], cloak: '#3f6f78' }),
  stringSeller: folkOf('#8a8f6a', '#e8d4a8', '#e3b48e', '#d9d4cc', 'straw', '#e6d3b0', { wear: ['string'], height: 0.95 }),
  courier: folkOf('#3f5f8c', '#e0b84a', '#c98f68', '#3a2c2c', 'none', null, { wear: ['cap', 'satchel'], cap: '#3f5f8c' }),
  sisterA: folkOf('#5d7a44', '#f2ead8', '#dca882', '#b5622f', 'kerchief', '#e0b84a', { wear: ['cloak'], cloak: '#48603a', height: 1.1 }),
  sisterB: folkOf('#b5622f', '#f2ead8', '#dca882', '#b5622f', 'kerchief', '#5d7a44', { wear: ['cloak'], cloak: '#8c4a2c', height: 0.94 }),
  surveyor: folkOf('#55606a', '#d9c7a8', '#7d5240', '#2f2328', 'none', null, { wear: ['tallHat', 'rolls'], tallHat: '#2f3a42', height: 1.12 }),
  shaken: folkOf('#9a8a4c', '#4a5a34', '#e8bd98', '#e0c070', 'toadstool', '#7d6aa0', { pack: '#7c5c40' }),
  cheesemonger: folkOf('#e0c070', '#a5543c', '#c98f68', '#6b4030', 'none', null, { wear: ['apron', 'cap'], cap: '#f4f0e0' }),
  lampwright: folkOf('#463f5c', '#e0b84a', '#b98058', '#8f8a86', 'none', null, { wear: ['cloak', 'hood'], cloak: '#35304a', hood: '#35304a' }),
  pilgrim: folkOf('#c9705a', '#f2ead8', '#9c6b4c', '#e6e0d8', 'petals', '#e6c4d8', { wear: ['shawl'], shawl: '#5c9a8c', pack: '#7d8a4c', height: 0.96 }),
  beekeeper: folkOf('#e8dcb8', '#8a6a3c', '#dca882', '#8f8a86', 'straw', '#e6d3b0', { wear: ['veil'], pack: '#dcb866' }),
};

/** What can be added to a body, given the shape and the look. */
const PIECES = {
  braces: (s) => s.box(-0.09, 0.6, 0.17, 0.05, 0.3, 0.05, '#4a3a32', { pitch: -0.2 }).box(0.09, 0.6, 0.17, 0.05, 0.3, 0.05, '#4a3a32', { pitch: -0.2 }),
  apron: (s) => s.box(0, 0.44, 0.235, 0.3, 0.34, 0.04, '#f2ead8', { pitch: -0.26 }).tube(0, 0.58, 0, 0.215, 0.21, 0.05, 8, '#f2ead8'),
  shawl: (s, { shawl }) => s.tube(0, 0.58, 0, 0.27, 0.15, 0.2, 7, shawl).box(0.04, 0.5, 0.2, 0.1, 0.2, 0.04, shawl, { roll: 0.3 }),
  cloak: (s, { cloak }) => s.tube(0, 0.22, -0.06, 0.34, 0.16, 0.55, 7, cloak).ball(0, 0.72, 0.17, 0.045, 0.045, 0.03, '#e0b84a', { rows: 3, sides: 5 }).tube(0, 0.3, 0.17, 0.13, 0.08, 0.34, 4, '#d9c7a8'),
  hood: (s, { hood }) => s.ball(0, 0.99, -0.05, 0.255, 0.25, 0.225, hood, { rows: 5, sides: 8 }).tube(0, 1, -0.2, 0.12, 0, 0.3, 5, hood, { pitch: -2.2 }),
  pots: (s) => s.ball(0.25, 0.62, -0.3, 0.12, 0.12, 0.12, '#b9683e', { rows: 4, sides: 7 }).ball(-0.25, 0.5, -0.32, 0.1, 0.1, 0.1, '#8a8f94', { rows: 4, sides: 7 }).tube(0, 0.88, -0.28, 0.16, 0.19, 0.16, 8, '#8a8f94').tube(-0.27, 0.74, -0.26, 0.015, 0.015, 0.3, 4, '#3a2c2c', { roll: 0.3 }),
  feather: (s) => s.tube(0, 1.04, -0.01, 0.3, 0.26, 0.06, 8, '#3f6f78').tube(0, 1.08, -0.01, 0.2, 0.12, 0.12, 8, '#3f6f78').tube(0.17, 1.1, -0.06, 0.05, 0, 0.42, 4, '#f4f0e0', { roll: -0.5, pitch: -0.5 }),
  string: (s) => {
    for (const [x, y, z, hex] of [[-0.16, 0.7, -0.27, '#d9c7a8'], [0.16, 0.68, -0.27, '#c2704a'], [0, 0.88, -0.27, '#7f9a5a'], [-0.14, 0.48, -0.3, '#5d7f9c'], [0.14, 0.46, -0.3, '#e0b84a']]) s.ball(x, y, z, 0.14, 0.13, 0.13, hex, { rows: 4, sides: 7 });
    return s;
  },
  satchel: (s) => s.box(0.27, 0.42, 0.05, 0.14, 0.26, 0.34, '#8a5a3c').box(0.35, 0.47, 0.05, 0.03, 0.15, 0.36, '#6b4030').box(0, 0.6, 0.18, 0.44, 0.06, 0.04, '#6b4030', { roll: -0.65, pitch: -0.2 }).box(0.27, 0.58, 0.02, 0.1, 0.1, 0.2, '#f4f0e0'),
  cap: (s, { cap }) => s.tube(0, 1.04, -0.02, 0.23, 0.22, 0.1, 8, cap).box(0, 1.05, 0.2, 0.26, 0.03, 0.14, cap, { pitch: 0.15 }),
  tallHat: (s, { tallHat }) => s.tube(0, 1.04, 0, 0.32, 0.31, 0.035, 9, tallHat).tube(0, 1.06, 0, 0.19, 0.21, 0.34, 8, tallHat).tube(0, 1.07, 0, 0.2, 0.2, 0.06, 8, '#e0b84a'),
  rolls: (s) => s.tube(-0.32, 0.66, -0.22, 0.055, 0.055, 0.62, 6, '#f0e4c4', { roll: -1.4 }).tube(-0.3, 0.55, -0.24, 0.05, 0.05, 0.6, 6, '#d9c19a', { roll: -1.6 }).tube(0.1, 0.5, -0.28, 0.03, 0.03, 0.8, 4, '#d8583f', { roll: 0.1 }),
  veil: (s) => s.tube(0, 0.74, 0, 0.3, 0.34, 0.3, 8, '#d9d4cc').box(0, 0.93, 0.31, 0.3, 0.16, 0.02, '#4a4448'),
};

/** Puts the extra pieces on a body. @param {{body:import('../gfx/shapes.js').Shape}} figure */
export function dressed(figure, look) {
  for (const piece of look.wear ?? []) PIECES[piece](figure.body, look);
  return { ...figure, height: look.height ?? 1 };
}
