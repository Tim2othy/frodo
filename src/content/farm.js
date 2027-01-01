/**
 * What people say who work on the farms. `hand` is whoever you talk to. Lines can be a function
 * of the context: `c.way('city')` says which way a place lies from here, `c.far('city')` how far.
 * Nobody tells you about a place you are standing in: the first one in `learn`, or `about`, counts.
 */

/** One for each worker, farm by farm. They speak as `hand0`, `hand1` and so on. */
export const HANDS = [
  'Nettie', 'Barnaby', 'Clemmy', 'Osk', 'Tilda', 'Wim', 'Hesper', 'Dunstan', 'Marl', 'Prue', 'Jory', 'Bettan', 'Cobb', 'Lisbet', 'Ansel', 'Mab',
  'Rufus', 'Ivy', 'Garrick', 'Nan', 'Tobit', 'Elsie', 'Perrin Oats', 'Posy', 'Alder', 'Winnow', 'Gil', 'Hanna', 'Thom', 'Merrily', 'Bodkin', 'Agnes', 'Corm', 'Dot',
  'Ebbert', 'Fenna', 'Grist', 'Hyssop', 'Ike', 'Juniper', 'Kett', 'Lark', 'Moll', 'Ned', 'Ottoline', 'Pask', 'Quenby', 'Roly', 'Sorrel', 'Tam',
  'Una', 'Verity', 'Wat', 'Yarrow', 'Zeb', 'Bramwell', 'Cicely', 'Dorrit', 'Emmet', 'Flax', 'Goody', 'Hale', 'Isolde', 'Jem', 'Kit', 'Lob',
  'Maudie', 'Nib Farthing', 'Orla', 'Patience', 'Rook', 'Sukey',
];

/** Said by somebody who gives you a little something, once a day. */
export const FARM_GIFTS = [
  { gift: { apple: 2 }, lines: [['hand', 'Here. Two apples. They fell on my head, so they are yours with my compliments.']] },
  { gift: { cheese: 1 }, lines: [['hand', "Take a cheese. We hide them in the barn and then forget how many. That's how we stay generous."]] },
  { gift: { apple: 3 }, lines: [['hand', 'You look like somebody with a long road under them. Three apples. Eat the spotty one first.']] },
  { gift: { bread: 1 }, lines: [['hand', "That's half my lunch. No, take it. I married somebody who cooks for eight, and there are two of us."]] },
];

export const FARM_TALK = [
  { crop: 'wheat', lines: [['hand', "Mind the wheat. Well, walk in it if you have to. It's taller than you are, and I'd rather have a path in it than a neighbour on a rake."]] },
  { crop: 'wheat', lines: [['hand', 'Two went into that wheat last week when a straw rider came by. It stopped, it looked, it went. Like calls to like, I suppose, but it did not call very hard.']] },
  { crop: 'cabbage', lines: [['hand', 'Cabbages. You plant them, you hoe them, they sit there. It is like having a hundred quiet guests.']] },
  { crop: 'cabbage', lines: [['hand', "The red ones are no different from the green ones. They only think they are."]] },
  { crop: 'beans', lines: [['hand', 'Beans climb. Nobody tells them where the top is. I find that hopeful.']] },
  { lines: [['hand', 'If the wind comes from the sea it will rain. If it does not come from the sea it will also rain, but later.']] },
  { lines: [['hand', 'Warm for it, this. My knee says it will hold until the evening. My other knee says nothing. It never has.']] },
  { lines: [['hand', 'One of those riders came down the road before dawn. Straw horse, straw everything. The dog went under the bed, and I had to ask the dog to move over.']] },
  { lines: [['hand', 'They keep to the road, the straw ones. And they only look where they have heard something. If I were you I would be a turnip until it has gone.']] },
  { lines: [['hand', 'That is a scarecrow, over there. He is ours and he is harmless. He has a flower in his hat. If it has a rake and no flower, run.']] },
  { lines: [['hand', 'Something large took two cheeses out of the barn and left a footprint I could sit in. Trolls. They will do anything for a cheese, except ask.']] },
  { lines: [['hand', "If a troll wakes up at you, throw it a cheese. It costs you a cheese. I think that's fair."]] },
  { lines: [['hand', 'My cousin sat down on a boulder to eat his lunch. The boulder asked what kind of cheese it was. He told it, left the cheese, and now he eats at home.']] },
  { about: 'cottage', when: (c) => !c.flags.together, lines: (c) => [['hand', `Kettle Cottage? ${c.way('cottage')}, by the big road on the far side of the Sill. You will smell soup before you see it.`]] },
  { when: (c) => !c.flags.together, lines: [['hand', 'The one with the pots was asking after you. And the one with the mushroom hat was asking after lunch.'], ['tansy', 'Yes. That is both of them.']] },
  { about: 'ferry', lines: (c) => [['hand', `The ferry is ${c.way('ferry', true)} of here. You pull it yourself. My aunt went over on it in a storm and came back with two more aunts.`]] },
  { lines: [['hand', "The raft takes the ponies too, if they stand close. They don't enjoy it. They look at the sky until it is over."]] },
  { learn: ['city'], lines: (c) => [['hand', `The city? Lanthorn. ${c.way('city')}, ${c.far('city')}. Take the big road north out of Puddlewick and do not let it talk you into a turning.`]] },
  { learn: ['city'], lines: [['hand', "I sold a cart of cabbages in Lanthorn once. Four hundred lamps, and not one of them over the cabbage stall. There's a mapmaker by the square, if you like to know where you are."]] },
  { lines: [['hand', 'There are people on the road again. Tinkers, letter carriers, all sorts. Stop and talk to them. They have been places, and most of it is true.']] },
  { lines: [['hand', 'You want the barn? Go in, it is open. Mind the hay, it is counted.']] },
  { lines: [['hand', "You can jump the fence. Everybody does. I put it up to keep the cows out, and then we didn't get cows."]] },
  { lines: [['hand', 'I am not resting. I am checking that the hoe is straight.'], ['fig', 'Is it?'], ['hand', 'I will need a little longer.']] },
  { when: (c) => c.hour > 17, lines: [['hand', 'One more row, and then indoors. We bar the door at dark. Not because of anything. Because of everything.']] },
  { when: (c) => c.hour < 9, lines: [['hand', 'Morning. The dew gets into your boots, and then it stays for the day, like a relative.']] },
];
