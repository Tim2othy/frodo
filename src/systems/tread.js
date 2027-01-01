/** Treading softly: once begun it lasts, until you start to run or get on a pony. */

export class Tread {
  soft = false;
  hurried = false;

  /** @param {boolean} hurry true while you walk with the run key down. Only a new press counts. */
  update(hurry, riding) {
    if (riding || (hurry && !this.hurried)) this.soft = false;
    this.hurried = hurry;
  }
}
