import { Game } from './game.js';

const LONGEST_STEP = 0.05;

function start() {
  const game = new Game(document.querySelector('#view'));
  let loaded = false;
  let before = performance.now();
  const frame = (now) => {
    const dt = Math.min((now - before) / 1000, LONGEST_STEP);
    before = now;
    if (!loaded) loaded = game.load();
    else {
      game.update(dt);
      game.render();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  // For testing from the browser console, for example mothwander.party.moveTo(1180, -880).
  window.mothwander = game;
}

try {
  start();
} catch (error) {
  document.querySelector('#loading').textContent = `The game could not start. ${error.message}`;
  throw error;
}
