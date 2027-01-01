import { Game } from './game.js';
import { LAND } from './world/land.js';
import { placeById } from './world/places.js';

const LONGEST_STEP = 0.05;

function start() {
  const game = new Game(document.querySelector('#view'));
  let before = performance.now();
  const frame = (now) => {
    const dt = Math.min((now - before) / 1000, LONGEST_STEP);
    before = now;
    if (!game.ready) game.load();
    else {
      game.update(dt);
      game.render();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  // For testing from the browser console. See AGENTS.md.
  window.mothwander = Object.assign(game, { land: LAND, placeById });
}

try {
  start();
} catch (error) {
  document.querySelector('#loading').textContent = `The game could not start. ${error.message}`;
  throw error;
}
