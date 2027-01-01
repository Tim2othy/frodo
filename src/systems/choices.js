/** The eight things you can do from the ring: what each would do now, and why it might not work. */

import { GOODS } from './bag.js';

const MEALS = { apple: 'an apple' };
/** Short reasons, by what the game calls each obstacle. */
const OBSTACLES = {
  danger: 'Something is too close', noTime: 'Something is too close', notHungry: 'Nobody is hungry', noFood: 'Nothing to eat',
  wet: 'Only on dry land', indoors: 'Not in your house', inCity: 'Not in the city',
  airborne: 'Land first', apart: 'At Kettle Cottage', refuse: "They won't come in here", troll: 'Not with a troll about', far: 'Out of earshot',
  riding: 'You are riding',
};

/**
 * Clockwise from the top.
 * @param {{item?:string, noMeal?:string, noCamp?:string, noRide?:string, worn:boolean, soft:boolean, riding:boolean, calling:boolean}} now
 *   `item` is what would be eaten; `noMeal`, `noCamp` and `noRide` are obstacles, if any
 * @returns {{id:string, label:string, reason:string}[]}
 */
export function choicesNow({ item, noMeal, noCamp, noRide, worn, soft, riding, calling }) {
  const choice = (id, label, obstacle = null) => ({ id, label, reason: OBSTACLES[obstacle] ?? '' });
  return [
    choice('map', 'Map'),
    choice('eat', item ? `Eat ${MEALS[item] ?? GOODS[item].name.toLowerCase()}` : 'Eat', noMeal),
    choice('bag', 'Bag'),
    choice('tread', soft ? 'Walk normally' : 'Tread softly', riding ? 'riding' : null),
    choice('camp', 'Make camp', noCamp),
    choice('necklace', worn ? 'Take off the necklace' : 'Put on the necklace'),
    choice('ponies', riding ? 'Get down' : calling ? 'Stop calling' : 'Get on the ponies', noRide),
    choice('menu', 'Menu'),
  ];
}
