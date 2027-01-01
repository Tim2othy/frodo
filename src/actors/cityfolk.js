/** What people in Lanthorn look like: small folk as everywhere, with something of their own on top. */

const METAL = '#9aa3a8';

/** @param {Function} folk makes a figure from its colours: coat, trim, skin, hair, hat, hat colour */
export function cityFolk(folk) {
  const quire = folk('#4d5f7a', '#8f3a34', '#a8765a', '#b4afac', 'none', null);
  quire.body.ball(0, 1.14, -0.17, 0.15, 0.12, 0.13, '#8f8b8a', { rows: 4, sides: 7 })
    .box(0.02, 1.17, -0.17, 0.54, 0.035, 0.035, '#e0b84a', { roll: 0.3 }).box(0, 1.17, -0.15, 0.5, 0.035, 0.035, '#c2452f', { roll: -0.45 })
    .tube(0, 0.26, 0, 0.3, 0.27, 0.16, 8, '#3a4a63').box(0, 0.5, 0.2, 0.05, 0.3, 0.03, '#e0b84a', { pitch: -0.2 });
  for (const side of [-1, 1]) quire.body.tube(side * 0.085, 0.945, 0.19, 0.07, 0.07, 0.02, 8, '#bfe0e6', { pitch: Math.PI / 2, glow: 0.15 }).box(side * 0.085, 1.01, 0.2, 0.13, 0.02, 0.02, '#4a3a32');

  const lamplighter = folk('#3a4a4f', '#e0b84a', '#7d5240', '#3a2c2c', 'none', null);
  lamplighter.body.tube(0, 1.06, -0.01, 0.3, 0.29, 0.03, 9, '#2f3a3f').tube(0, 1.08, -0.01, 0.19, 0.21, 0.3, 8, '#2f3a3f').tube(0, 1.1, -0.01, 0.2, 0.2, 0.05, 8, '#e0b84a');
  lamplighter.arm.box(0, -0.3, 0.12, 0.03, 0.03, 0.4, '#4d4440').box(0, -0.3, 0.33, 0.1, 0.14, 0.1, '#ffd98a', { glow: 1 });

  const guard = folk('#54698a', '#a5543c', '#c98f68', '#5b4436', 'none', null);
  guard.body.ball(0, 1.03, -0.01, 0.25, 0.19, 0.24, METAL, { rows: 4, sides: 9 }).tube(0, 1, -0.01, 0.33, 0.28, 0.04, 9, METAL).tube(0, 1.18, -0.02, 0.05, 0.02, 0.14, 5, '#a5543c')
    .box(0, 0.52, 0.2, 0.26, 0.34, 0.06, '#a5543c', { pitch: -0.2 });
  for (const wing of [-1, 1]) guard.body.ball(wing * 0.055, 0.55, 0.24, 0.05, 0.075, 0.02, '#ffe08a', { rows: 3, sides: 5, roll: -wing * 0.5 });

  const seller = folk('#7aa04c', '#f2ead8', '#e3b48e', '#8a4a2c', 'straw', '#e6d2a0');
  seller.body.box(0, 0.44, 0.2, 0.34, 0.36, 0.07, '#f2ead8', { pitch: -0.25 }).box(0, 0.4, 0.27, 0.16, 0.1, 0.03, '#d9c7a8', { pitch: -0.25 });

  return {
    quire, lamplighter, cityGuard: guard, seller,
    child: folk('#e0963c', '#4f7f86', '#b98058', '#2f2328', 'kerchief', '#c2553f'),
    tailor: folk('#6a3f5a', '#d9d6d0', '#dca882', '#5b5452', 'none', null),
  };
}
