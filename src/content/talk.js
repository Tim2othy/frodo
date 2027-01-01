/**
 * Everything anyone says. A script is `{ lines, choices? }`. A line is `[who, text]`.
 * A choice is `{ label, lines?, effect? }`; effects are handled in src/game.js.
 */

export const NAMES = {
  pell: 'Pell', tansy: 'Tansy', brindle: 'Brindle', fig: 'Fig', marrable: 'Marrable the Pruner', bandit: "Ha'penny Joss",
  hodge: 'Hodge', wilma: 'Wilma Crumb', orrin: 'Orrin', sedge: 'Sedge', hermit: 'Quill, of Halfway',
};

export const INTRO = {
  lines: [
    ['tansy', "You found WHAT in your aunt's teapot?"],
    ['pell', 'A necklace. Little silver moths, all the way round. I put it on, and the cat walked straight through where I was sitting.'],
    ['brindle', 'So it hides you. That is either very good or very bad.'],
    ['fig', 'There are moths at the window. A lot of moths. Were there always moths?'],
    ['pell', 'They come when I wear it. And last night something came after the moths. Something on a horse made of straw.'],
    ['tansy', "Then we're not staying here to be polite to it. Ponies are fed. Bread's packed. Where to?"],
    ['pell', "Aunt's note says 'the door in the mountain, far east'. But nobody is making us hurry."],
  ],
};

export const VILLAGERS = [
  { id: 'hodge', look: 'villagerA', x: 4, z: 7, yaw: 3.6, talk: [
    { when: (c) => c.night, lines: [['hodge', "You'll want to be indoors. They don't come into town, mind. Too many lit windows."]] },
    { lines: [['hodge', 'Road east goes over the Sill Bridge. Straw riders never cross it. Straw and water, see. They go all to porridge.']] },
    { lines: [['hodge', 'You will hear a straw rider long before you see it. Get into the bushes, off your pony, and keep still. If it sees you, only water will save you.']] },
    { lines: [['hodge', 'You can see the mountains from the well on a clear day. Five kilometres off and they still look nosy.']] },
  ] },
  { id: 'wilma', look: 'villagerC', x: -9, z: -12, yaw: 0.7, talk: [
    { when: (c) => c.apples < 3, effect: 'giveApples', lines: [['wilma', "You're going out with pockets that empty? Take these. Four apples, and I counted."]] },
    { lines: [['wilma', 'Apples grow wild all round here. Shake the trees with red in them. It is not stealing if the tree lets go.']] },
    { lines: [['wilma', 'Watch for grubkins after dark. They look like potatoes. They eat like goats. Jump on them, they hate it.']] },
  ] },
  { id: 'orrin', look: 'villagerB', x: 26, z: -3, yaw: -1.5, talk: [
    { when: (c) => c.flags.pruned, lines: [['orrin', 'You met the Pruner? And kept all your fingers? Well. Sit down. No, I will sit down.']] },
    { lines: [['orrin', "North-east, past the river, that's the Creepwood. The trees shuffle. Keep looking at them and they keep still. Mostly."]] },
    { lines: [['orrin', "There's a good bench by the sea, if you go west. Nobody ever goes west. That's what is good about it."]] },
  ] },
  { id: 'sedge', look: 'villagerA', x: -24, z: 27, yaw: 2.4, talk: [
    { lines: [['sedge', 'South lane takes you to the Five Sitters. Sleep in the middle and nothing bothers you. My gran did it for a week, to avoid my grandad.']] },
    { lines: [['sedge', 'If you follow the river north you will hear the falls before you see them. Then you will be wet.']] },
  ] },
];

export const HERMIT = { id: 'hermit', look: 'villagerB', talk: [
  { when: (c) => !c.flags.hermit, effect: 'metHermit', lines: [
    ['hermit', 'Visitors. Four of you, and moth dust on one collar. I wondered when that necklace would come by again.'],
    ['pell', 'Again?'],
    ['hermit', 'Your aunt sat on that same stump, forty years ago. She got as far as the door and decided against it. Sensible woman. Kept the teapot, I hear.'],
    ['hermit', "Sleep here if you like. My fire's honest. The mountain is another two kilometres of bad weather."],
  ] },
  { lines: [['hermit', "Past here it's stones and wind. I like it. The stones don't gossip."]] },
] };

/** Friends' talk. The first unheard match wins, then the idle lines take turns. */
export const FRIEND_TALK = [
  { id: 'chased', repeat: true, when: (c) => c.chased, lines: [['fig', 'Not now! Run now! Talk later!']] },
  { id: 'mothsNow', repeat: true, when: (c) => c.moths > 0.5, lines: [['brindle', "You're wearing half the moths in the county. Take it off before something follows them."]] },
  { id: 'hurt', repeat: true, when: (c) => c.hearts < 2, lines: [['tansy', "You're bleeding on your good poncho. Sit, eat an apple, and don't argue."]] },
  { id: 'prunedTalk', when: (c) => c.flags.pruned, lines: [['fig', 'The tree touched my hat.'], ['brindle', 'It was a very small touch.'], ['fig', 'It was a DELIBERATE touch.']] },
  { id: 'riverTalk', when: (c) => c.flags.river, lines: [['brindle', 'Did you see it stop at the bank? It looked at the water the way I look at stairs.'], ['tansy', 'Good. Rivers on the map, then. I want to know where every one of them is.']] },
  { id: 'bench', when: (c) => c.place === 'bench', lines: [['tansy', 'I had forgotten there was this much of anything.'], ['fig', 'Is it all soup?'], ['brindle', 'It is all sea, Fig.'], ['fig', 'Cold soup.']] },
  { id: 'sitters', when: (c) => c.place === 'sitters', lines: [['brindle', 'They lean in. See? As if the sixth one just left.'], ['fig', 'What if we are the sixth one?']] },
  { id: 'falls', when: (c) => c.place === 'falls', lines: [['tansy', 'Say something clever, quick, before we all need to pee.']] },
  { id: 'bare', when: (c) => c.desolation > 0.6, lines: [['brindle', 'No hedges. No chimneys. I keep listening for a dog.'], ['tansy', "We'll make our own noise. Fig, sing something."], ['fig', 'I only know the one about the turnip.']] },
  { id: 'mountains', when: (c) => c.x > 3300, lines: [['fig', 'They got bigger.'], ['brindle', 'That is how walking toward things works.'], ['fig', 'I do not like how much bigger.']] },
  { id: 'nightTalk', when: (c) => c.night, lines: [['tansy', 'If we camp, we camp early. If we walk, we walk quiet.']] },
  { id: 'river', when: (c) => c.place === 'bridge', lines: [['brindle', 'If one of those straw things comes, get across. Any water will do. Wet straw falls off the bone. If it has bones.']] },
  { id: 'home', when: (c) => c.place === 'town', lines: [['tansy', "You don't need a reason to go somewhere, Pell. 'I wanted to see it' is a reason."]] },
  { id: 'idle1', idle: true, lines: [['fig', 'If I were a moth, I would also come and look at you.']] },
  { id: 'idle2', idle: true, lines: [['brindle', 'I packed three pots. You will laugh until it is soup time.']] },
  { id: 'idle3', idle: true, lines: [['tansy', "Lead on. We're right behind you. Fig is right behind me, holding my sleeve."]] },
  { id: 'idle4', idle: true, lines: [['fig', 'My pony is called Gravy. I did not pick it. She told me.']] },
  { id: 'idle5', idle: true, lines: [['brindle', "We don't have to be brave. We just have to be four."]] },
];

export const SCENES = {
  bandits: {
    lines: [['bandit', "Evening, evening. Four small travellers and not one big one. That's a toll, that is. Three apples."], ['fig', 'That is not a real toll.'], ['bandit', "It's as real as this stick."]],
    choices: [
      { label: 'Pay three apples', effect: 'payToll', lines: [['bandit', 'Lovely. Mind how you go. And if you see straw on the wind, get behind a river.']] },
      { label: 'Run for it', effect: 'runFromBandits' },
      { label: 'Put on the necklace', effect: 'spookBandits', lines: [['bandit', "Where'd... there was FOUR of you. Joss does not do ghosts. Joss is LEAVING."]] },
    ],
  },
  noApples: { lines: [['bandit', "That's not three apples. That is a hopeful face. Get them, lads!"]] },
  banditsFriendly: { lines: [['bandit', 'You again! No toll for regulars. Sit by the fire if you want it.']] },
  creepClosing: { lines: [['fig', "Pell. That tree was further away. I'm certain that tree was further away."], ['tansy', 'Everyone keep looking at them. They stop when you look.']] },
  rescue: {
    lines: [
      ['marrable', 'Snip. There. And there. Honestly, you turn your back for one century.'],
      ['pell', 'Who are you?'],
      ['marrable', "Marrable. I keep the wood in shape. It gets lonely and it gets grabby, and somebody has to say no to it."],
      ['marrable', "Ah. It's the moths it wanted. It is very dark in here, and that necklace is the nearest thing to a moon."],
      ['marrable', 'I have told it you are under my shears now. It will sulk, but it will let you pass.'],
      ['fig', 'Can it also say sorry to my hat?'],
      ['marrable', 'Do not push it.'],
    ],
  },
  marrable: { lines: [['marrable', 'The straw riders? Somebody lost a harvest once and would not let it go. Keep to water. Keep the necklace short. Keep each other.']] },
  mine: {
    lines: [
      ['pell', 'This is it. Copper. And the keyhole...'],
      ['brindle', 'It is a moth. Of course it is a moth.'],
      ['tansy', 'Is it locked?'],
      ['pell', 'It is warm. And it is locked. And something behind it just stopped humming.'],
      ['fig', 'Then we knock another day. I vote soup.'],
    ],
  },
  falls: { lines: [['fig', 'I can see a face in the water.'], ['brindle', 'That is you.'], ['fig', 'I look worried.']] },
};

/** Short remarks that appear without stopping the game. */
export const REMARKS = {
  thresher: [['tansy', 'It saw us! The river! Get to the river!'], ['brindle', "It's seen us. We can't outrun that. Water, Pell, find water!"]],
  hooves: [
    ['tansy', 'Hooves. Heavy ones. Off the road!'], ['brindle', 'Listen. That is not one of our ponies.'],
    ['fig', 'Big horse. BIG horse. Bushes!'], ['tansy', 'Something is coming. Into the thicket, and not a sound.'],
  ],
  hush: [['tansy', 'Down. Nobody breathe.'], ['brindle', 'Still as stones, now.'], ['fig', 'I am a bush. I am a bush.']],
  ponyCover: [['brindle', 'The ponies stick out. Get down, or go deeper.'], ['tansy', 'It will see the ponies! Off, everyone off!']],
  balked: [['brindle', 'It stopped! It will not touch the water!']],
  stole: [['fig', 'The potato took an apple! THE POTATO TOOK AN APPLE!']],
  squashed: [['fig', 'Ha! Mashed!']],
  grubkins: [['fig', 'There are eyes in the grass. Low ones.']],
  betrayed: [['brindle', 'Too many moths! They can see where you are. Take it off!']],
  apple: [['tansy', 'Here. Apple. Eat it while you walk.']],
  ponies: [['brindle', "The ponies won't go in. I don't blame them."]],
  hit: [['tansy', 'Pell! Up! Get up and keep moving!']],
};
