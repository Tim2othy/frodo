/** What you carry: little in your own pockets, food in your friends' packs, more in the ponies' saddlebags. */

/** `food` is for how many hours a thing keeps everyone going. Three good meals make a day. */
export const GOODS = {
  bread: { name: 'Bread', text: 'Dense. Could stop a door.', food: 7 },
  cheese: { name: 'Hard cheese', text: 'Gets better with age, and with walking.', food: 6 },
  cake: { name: 'Seed cake', text: 'Somebody has been at the edges.', food: 5 },
  apple: { name: 'Apples', text: 'Small, but good for bruises.', food: 2 },
  wood: { name: 'Firewood', text: 'Three make a fire.' },
};
/** What each friend has packed for the road. */
const PROVISIONS = { tansy: { bread: 1, cheese: 1 }, brindle: { bread: 1, cheese: 1 }, fig: { cake: 2 } };
/** How many things fit. A pack is for food only, and each friend has one. */
const CAPACITY = { pockets: 6, pack: 4, saddle: 24 };
/** New things go into the first store with room. Used things come out of the last one that has any. */
export const STORES = ['pockets', 'packs', 'saddle'];

const stock = (goods) => ({ ...Object.fromEntries(Object.keys(GOODS).map((item) => [item, 0])), ...goods });
const total = (store) => Object.values(store).reduce((sum, n) => sum + n, 0);

export class Bag {
  pockets = stock({ apple: 2 });
  packs = stock(PROVISIONS.tansy);
  saddle = stock();
  /** True while a pony stands close enough to reach its bags. */
  ponies = false;
  /** How many friends are with you. */
  friends = 1;

  /** Journeys from before there were packs: everyone has just packed. */
  restore({ pockets, packs, saddle }, friends) {
    Object.assign(this, { pockets: stock(pockets), packs: stock(packs), saddle: stock(saddle) });
    if (!packs) friends.forEach((name) => this.unpack(name));
    this.friends = friends.length;
  }

  /** A friend joins you with a full pack. */
  unpack(name) {
    for (const [item, many] of Object.entries(PROVISIONS[name])) this.packs[item] += many;
  }

  /** How many things a store holds. None while it is out of reach. */
  size(store) {
    return { pockets: CAPACITY.pockets, packs: this.friends * CAPACITY.pack, saddle: this.ponies ? CAPACITY.saddle : 0 }[store];
  }

  used(store) {
    return total(this[store]);
  }

  /** True if this could go in there, as soon as there is room. */
  suits(store, item) {
    return this.size(store) > 0 && (store !== 'packs' || Boolean(GOODS[item].food));
  }

  space(store, item) {
    return this.suits(store, item) ? Math.max(0, this.size(store) - this.used(store)) : 0;
  }

  get #reach() {
    return STORES.filter((store) => this.size(store) > 0);
  }

  /** How many you can use right now. */
  count(item) {
    return this.#reach.reduce((sum, store) => sum + this[store][item], 0);
  }

  /** Everything you can use right now, one by one. */
  get things() {
    return Object.keys(GOODS).flatMap((item) => Array(this.count(item)).fill(item));
  }

  /** How many things to eat that makes. */
  get bites() {
    return this.things.filter((item) => GOODS[item].food).length;
  }

  /** Gives away some food, the smallest things first. Returns false if there is not enough. */
  share(many) {
    const food = this.things.filter((item) => GOODS[item].food).sort((a, b) => GOODS[a].food - GOODS[b].food);
    if (food.length < many) return false;
    for (const item of food.slice(0, many)) this.take(item);
    return true;
  }

  /** How many meals for everyone that makes, apples included. */
  get meals() {
    return Math.floor(Object.keys(GOODS).reduce((sum, item) => sum + this.count(item) * (GOODS[item].food ?? 0), 0) / GOODS.cheese.food);
  }

  /** @returns {number} how many fitted */
  add(item, many = 1) {
    let left = many;
    for (const store of STORES) {
      const fits = Math.min(left, this.space(store, item));
      this[store][item] += fits;
      left -= fits;
    }
    return many - left;
  }

  /** Uses up some. Returns false if there are not enough. */
  take(item, many = 1, from = this.#reach) {
    if (from.reduce((sum, store) => sum + this[store][item], 0) < many) return false;
    let left = many;
    for (const store of from.toReversed()) {
      const used = Math.min(left, this[store][item]);
      this[store][item] -= used;
      left -= used;
    }
    return true;
  }

  /** Moves one thing to another store. */
  shift(item, from, to) {
    if (!this.space(to, item) || !this.take(item, 1, [from])) return;
    this[to][item]++;
  }
}
