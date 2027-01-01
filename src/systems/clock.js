/** Time of day. A full day takes sixteen minutes. */

const HOURS_PER_SECOND = 24 / 960;

export class Clock {
  constructor(hour = 8, day = 1) {
    this.hour = hour;
    this.day = day;
  }

  update(dt) {
    this.hour += dt * HOURS_PER_SECOND;
    if (this.hour >= 24) {
      this.hour -= 24;
      this.day++;
    }
  }

  sleepUntilMorning() {
    if (this.hour > 7) this.day++;
    this.hour = 7;
  }

  get isNight() {
    return this.hour < 5.5 || this.hour > 20.3;
  }

  get name() {
    const names = [[5.5, 'deep night'], [7, 'dawn'], [11.5, 'morning'], [14, 'midday'], [18, 'afternoon'], [20.3, 'dusk'], [22.5, 'nightfall'], [24, 'deep night']];
    return names.find(([until]) => this.hour < until)[1];
  }
}
