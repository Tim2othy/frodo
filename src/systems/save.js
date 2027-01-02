/** One saved journey and the settings, kept in the browser. */

const JOURNEY = 'mothwander.journey';
const SETTINGS = 'mothwander.settings';
const DEFAULTS = { volume: 0.7, voices: 1, detail: 'medium', pixels: 300 };

function readStored(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function writeStored(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or turned off. The game still works without it.
  }
}

export const loadJourney = () => readStored(JOURNEY);
export const saveJourney = (journey) => writeStored(JOURNEY, journey);
export const loadSettings = () => ({ ...DEFAULTS, ...readStored(SETTINGS) });
export const saveSettings = (settings) => writeStored(SETTINGS, settings);
