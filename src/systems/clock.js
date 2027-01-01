/** Time of day. A full day takes sixteen minutes. */

const HOURS_PER_SECOND = 24 / 960;

export class Clock {
  constructor(hour = 8, day = 1) {
    this.hour = hour;
    this.day = day;
  }

  /** @returns {number} the hours that went by */
  update(dt) {
    this.hour += dt * HOURS_PER_SECOND;
    if (this.hour >= 24) {
      this.hour -= 24;
      this.day++;
    }
    return dt * HOURS_PER_SECOND;
  }

  /** @returns {number} the hours that went by */
  sleepUntilMorning() {
    const hours = (31 - this.hour) % 24 || 24;
    if (this.hour > 7) this.day++;
    this.hour = 7;
    return hours;
  }

  get isNight() {
    return this.hour < 5.5 || this.hour > 20.3;
  }
}
