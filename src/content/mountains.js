/**
 * The people of Withy Cross and the goatherd by the mountains, in the style of `VILLAGERS` in
 * talk.js. `at` is where they stand: a place, metres to one side of it, and metres south.
 */

export const MOUNTAIN_FOLK = [
  { id: 'maud', look: 'villagerC', at: ['withy', -9, -12], yaw: 1.2, talk: [
    { when: (c) => c.meals < 2, daily: true, gift: { bread: 2, cheese: 2 }, lines: [['maud', 'Nobody leaves Withy Cross with an empty bag. Bread and cheese. Eat the bread first, it is older.']] },
    { lines: [['maud', 'The south road goes on to the Gap. The mountains get tired down there and sit down a bit. There are goblins in it, naturally.']] },
    { lines: [['maud', 'Sleep in my loft if you like. Nothing with teeth has ever got up the ladder.']] },
  ] },
  { id: 'perkin', look: 'neighbourC', at: ['withy', 12, 9], yaw: -2, talk: [
    { lines: [['perkin', 'Do not want the Gap? There is a way over the top. Only one man knows it: Bramwell, the goatherd. His cottage is north of here, right where the land runs into rock.']], learn: ['goatherd'] },
    { lines: [['perkin', 'Gather wood before you go anywhere dark. A stick and a rag make a torch, and a torch makes a cave much smaller.']] },
    { lines: [['perkin', 'Wolves in these woods go round you and count. Four is a number they do not like. Stay close to your friends.']] },
  ] },
  { id: 'linnet', look: 'neighbourA', at: ['withy', 8, -20], yaw: 2.8, talk: [
    { lines: [['linnet', 'My father cut wood here, and his father. The forest has not noticed.']] },
    { lines: [['linnet', "The copper door? A long way north of here, past where the goatherd lives. Then east, into the mountain's own face."]] },
  ] },
  { id: 'bramwell', look: 'villagerB', at: ['goatherd', 4, 5], yaw: -2.2, talk: [
    { when: (c) => !c.knows('coldstair'), lines: [
      ['bramwell', 'Over the top? You? Well. Give me your map, and hold it flat.'],
      ['bramwell', 'East of my door the path starts, and it goes up like a dropped string, this way and that. That is the Cold Stair. Do not cut the corners. There is nothing under them.'],
      ['bramwell', 'Your ponies will walk the path. They will not walk up rock, and neither will you. Up in the snow everything goes slow except the wolves.'],
      ['fig', 'Except the WHAT?'],
    ], learn: ['coldstair', 'beyond'] },
    { lines: [['bramwell', 'Eat before you climb. Take wood, and make your fire where the wind is not.']] },
    { lines: [['bramwell', 'I had forty goats. The wolves and I disagree about how many I have now.']] },
  ] },
];

export const MOUNTAIN_SCENES = {
  mine: { lines: [
    ['pell', 'This is it. Copper. And the keyhole...'],
    ['brindle', 'It is a moth. Of course it is a moth.'],
    ['pell', 'The moths on the necklace are moving. There. Something in the door has turned.'],
    ['tansy', 'It is black as a boot in there. We will want torches, and torches want wood.'],
  ] },
  rubble: { lines: [
    ['tansy', 'The passage goes on, and the roof has come down in it.'],
    ['brindle', 'I can feel air through the stones. There is more down there. We would want a pick, and a week.'],
    ['fig', 'Something on the other side knocked. I am not knocking back.'],
  ] },
};

export const MOUNTAIN_REMARKS = {
  noTorch: [['tansy', 'I cannot see my own nose. Find some wood and we can light a torch.'], ['fig', 'Who turned the mountain off?']],
  torch: [['brindle', 'There. Now we can see what is going to eat us.'], ['tansy', 'Good. Do not drop it.']],
  torchOut: [['tansy', 'The torch has burned down. Have we more wood?'], ['fig', 'It is dark again. I preferred the other thing.']],
};

export const MOUNTAIN_NAMES = { maud: 'Maud Thistle', perkin: 'Perkin Ash', linnet: 'Linnet', bramwell: 'Bramwell the goatherd' };
