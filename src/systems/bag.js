/** What you carry: little in your own pockets, more in the ponies' saddlebags. */

export const GOODS = {
  apple: { name: 'Apples', text: 'Good for bruises.' },
  wood: { name: 'Firewood', text: 'Three make a fire.' },
};
export const POCKET_ROOM = 6;
export const SADDLE_ROOM = 24;

const total = (store) => Object.values(store).reduce((sum, n) => sum + n, 0);

export class Bag {
  pockets = { apple: 2, wood: 0 };
  saddle = { apple: 0, wood: 0 };
  /** True while a pony stands close enough to reach its bags. */
  ponies = false;

  /** How many you can use right now. */
  count(item) {
    return this.pockets[item] + (this.ponies ? this.saddle[item] : 0);
  }

  get room() {
    return POCKET_ROOM - total(this.pockets) + (this.ponies ? SADDLE_ROOM - total(this.saddle) : 0);
  }

  /** @returns {number} how many fitted */
  add(item, many = 1) {
    const taken = Math.min(many, this.room);
    const pocketed = Math.min(taken, POCKET_ROOM - total(this.pockets));
    this.pockets[item] += pocketed;
    this.saddle[item] += taken - pocketed;
    return taken;
  }

  /** Uses up some, from the saddlebags first. Returns false if there are not enough. */
  take(item, many = 1) {
    if (this.count(item) < many) return false;
    const packed = this.ponies ? Math.min(many, this.saddle[item]) : 0;
    this.saddle[item] -= packed;
    this.pockets[item] -= many - packed;
    return true;
  }

  /** Moves one thing between your pockets and the saddlebags. */
  shift(item, from) {
    if (!this.ponies || !this[from][item]) return;
    const to = from === 'pockets' ? 'saddle' : 'pockets';
    if (total(this[to]) >= (to === 'saddle' ? SADDLE_ROOM : POCKET_ROOM)) return;
    this[from][item]--;
    this[to][item]++;
  }
}
