/** What everyone says at the Mickle, the river nobody can wade. Which lines are used depends on where you stand. */

/** You come to the bank and see no bridge. */
export const AT_MICKLE = [
  ['brindle', 'So this is the Mickle. I thought it would be smaller. I hoped it would be smaller.'],
  ['tansy', "Too deep to wade and too quick to swim. And I can't see a bridge. Not one, either way."],
];
export const AT_MICKLE_AGAIN = [
  ['fig', 'It is the same river. It followed us.'],
  ['tansy', 'Still too deep. So we are between two ways over, and have to pick one.'],
];

/**
 * What your friends make of each way, before you have been there and after, and what they say
 * when you choose it. `{way}` is north or south.
 */
export const RIVER_WAYS = {
  wood: {
    hint: ['brindle', 'If we go {way}, it is all forest. Old forest. Look how close the trees stand, and they stand closer further in.'],
    known: ['brindle', 'There is the fallen oak, {way} of here, in among the old trees. It held us once.'],
    chosen: ['tansy', 'Trees, then. Wolves like it in there, so we stay together. And we find a way over before dark, please.'],
  },
  bandits: {
    hint: ['tansy', 'There is smoke to the {way}. A cooking fire, and somebody laughing. Nobody honest laughs that loudly out here.'],
    known: ['tansy', "To the {way} it is Joss and his toll. At least we know what he likes."],
    chosen: ['fig', 'What if they only have a fire and are nice? I am only saying it. Nobody has said it yet.'],
  },
  gate: {
    hint: ['tansy', 'The big road comes to the water {way} of here. So there is a proper bridge, and a gate. If I were a straw rider, that is where I would wait.'],
    known: ['tansy', 'The gate is {way} of here. Quick, dry, and in plain sight of everything on a horse.'],
    chosen: ['brindle', 'Then we look at it from the bushes first. For a good long while.'],
  },
  goblins: {
    hint: ['brindle', 'The wind comes from the {way}, and it smells of soup. Bad soup. Somebody boiled a boot. That is goblins.'],
    known: ['fig', 'The goblins are {way}. They sleep in the day. I liked them best asleep.'],
    chosen: ['tansy', 'By day, then, and on our toes. Goblins are up all night.'],
  },
  none: {
    hint: ['tansy', 'To the {way} it only gets wider. I would not bet on a bridge there.'],
    chosen: ['brindle', 'We can walk that way until we run out of bread. I would rather we did not.'],
  },
};
export const ELSEWHERE = { label: 'Neither. Somewhere else first', lines: [['tansy', 'Good. The river will still be here. There may be somebody who knows it better than we do.']] };

/** Said once, when you come close to a way over for the first time. */
export const NEAR_WAYS = {
  wood: [['fig', 'The trees are closer together than before. Did they do that just now?'], ['tansy', "It's getting tight in here. Stay where I can touch you."]],
  bandits: [['tansy', 'Voices. Three, I think, and one pot. We can still go somewhere else.'], ['brindle', 'That is a camp, right next to a bridge. I do not think they are there for the view.']],
  gate: [['tansy', "There's the gate. And the open road in front of it. Riders will come by here, if they come by anywhere."], ['brindle', 'I do not like how flat it is here. We would be seen from a mile off. We could go another way.']],
  goblins: [['brindle', 'Softly now. I can smell the pot, so they can smell us.'], ['fig', 'That heap over there has ears. Many ears.']],
};

/** Short remarks about rivers and the gate. */
export const RIVER_REMARKS = {
  watched: [
    ['tansy', 'Look at the gate. There is a rider, and it is just standing there. Waiting. We could go somewhere else.'],
    ['brindle', 'One of them is at the gate. It has all day. We have bread for two.'],
  ],
  stream: [
    ['tansy', 'Too deep here. Follow it along, there will be a plank somewhere. Or go round by the spring.'],
    ['brindle', 'It looked smaller from over there. Further up we could wade it.'], ['fig', 'I could jump that. I could jump half of that.'],
  ],
  creak: [
    ['tansy', 'That gate could wake the whole country. Quick, through!'], ['brindle', 'Somebody should oil that. Not now. Somebody, some day.'],
    ['fig', 'SHHH! Gate! Shhh!'],
  ],
};
