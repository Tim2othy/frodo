/**
 * Everything anyone says. A script is `{ lines, choices? }`. A line is `[who, text]`.
 * A choice is `{ label, lines?, effect? }`; effects are handled in src/game.js.
 * A villager's `gift` goes into your bag. What is `daily` can be said again the next day.
 */

import { CITY_NAMES } from './city.js';

export const NAMES = {
  ...CITY_NAMES,
  pell: 'Pell', tansy: 'Tansy', brindle: 'Brindle', fig: 'Fig', marrable: 'Marrable the Pruner', bandit: "Ha'penny Joss", smith: 'Wendle Clinker',
  hodge: 'Hodge', wilma: 'Wilma Crumb', orrin: 'Orrin', sedge: 'Sedge', hermit: 'Quill, of Halfway',
};

export const INTRO = {
  lines: [
    ['tansy', "You found WHAT in your aunt's teapot?"],
    ['pell', 'A necklace. Little silver moths, all the way round. I put it on, and the cat walked straight through where I was sitting.'],
    ['tansy', 'So it hides you. And is that why there are moths all over the window?'],
    ['pell', 'They come when I wear it. And last night there was a rider out past the fence, on a horse made of straw. It stood there until dawn, looking in.'],
    ['tansy', 'Then it is looking for you already, necklace or no necklace. More of them will come if you wear it.'],
    ['tansy', "Brindle and Fig are at Kettle Cottage, over the river, with all four ponies. I've marked it on your map. I'd feel better with four of us."],
    ['tansy', 'The riders keep to the main road, mostly. If we hear hooves, we get into the bushes. There is the Creepwood, too, the deep one. They never go in there. Nor does anybody else.'],
    ['pell', "Aunt's note says 'the door in the mountain, far east'. But nobody is making us hurry."],
  ],
};

export const VILLAGERS = [
  { id: 'hodge', look: 'villagerA', x: 4, z: 7, yaw: 3.6, talk: [
    { when: (c) => c.night, lines: [['hodge', "You'll want to be indoors. They don't come into town, mind. Too many lit windows."]] },
    { lines: [['hodge', 'Road east goes over the Sill Bridge. Straw riders never cross it. Straw and water, see. They go all to porridge.']] },
    { lines: [['hodge', 'You will hear a straw rider long before you see it. Get into the bushes, off your pony, and keep still. If it sees you, only water will save you.']] },
    { lines: [['hodge', 'The south road ends at Dabble Ferry. There is no ferryman. There is a rope, and there is you. If the raft is on the wrong side, haul it over.']] },
    { lines: [['hodge', 'The north-west road goes to Lanthorn, the city. Two miles and a bit. After dark you can steer by their Great Lantern. They will tell you so themselves.']] },
    { lines: [['hodge', 'You can see the mountains from the well on a clear day. Five kilometres off and they still look nosy.']] },
  ] },
  { id: 'wilma', look: 'villagerC', x: -9, z: -12, yaw: 0.7, talk: [
    { when: (c) => c.apples < 3, gift: { apple: 4 }, lines: [['wilma', "You're going out with pockets that empty? Take these. Four apples, and I counted."]] },
    { when: (c) => c.meals < 2, daily: true, gift: { bread: 2, cheese: 1 }, lines: [['wilma', 'I can hear your stomach from the gate. Two loaves and a cheese. They are from yesterday, but so are we all.']] },
    { lines: [['wilma', 'Apples grow wild all round here. Shake the trees with red in them. It is not stealing if the tree lets go.']] },
    { lines: [['wilma', 'Watch for grubkins after dark. They look like potatoes. They eat like goats. Jump on them, they hate it.']] },
  ] },
  { id: 'orrin', look: 'villagerB', x: 26, z: -3, yaw: -1.5, talk: [
    { when: (c) => c.flags.pruned, lines: [['orrin', 'You met the Pruner? And kept all your fingers? Well. Sit down. No, I will sit down.']] },
    { lines: [['orrin', "North-east, past the river, that's the Creepwood. The trees shuffle. Keep looking at them and they keep still. Mostly."]] },
    { when: (c) => !c.flags.goodMap, lines: [['orrin', 'If you want to know what is out there, ask Ottoline Quire. She draws maps, in Lanthorn, in a house by the square. She never goes out. She knows more roads than I have socks.']] },
    { lines: [['orrin', "There's a good bench by the sea, if you go west. Nobody ever goes west. That's what is good about it."]] },
  ] },
  { id: 'sedge', look: 'villagerA', x: -24, z: 27, yaw: 2.4, talk: [
    { lines: [['sedge', 'South lane takes you to the Five Sitters. Sleep in the middle and nothing bothers you. My gran did it for a week, to avoid my grandad.']] },
    { lines: [['sedge', 'If you follow the river north you will hear the falls before you see them. Then you will be wet.']] },
  ] },
];

export const HERMIT = { id: 'hermit', look: 'villagerB', talk: [
  { when: (c) => !c.flags.hermit, effect: 'metHermit', lines: [
    ['hermit', 'Visitors, and moth dust on one collar. I wondered when that necklace would come by again.'],
    ['pell', 'Again?'],
    ['hermit', 'Your aunt sat on that same stump, forty years ago. She got as far as the door and decided against it. Sensible woman. Kept the teapot, I hear.'],
    ['hermit', "Sleep here if you like. My fire's honest. The mountain is another two kilometres of bad weather."],
  ] },
  { when: (c) => c.meals < 2, daily: true, gift: { bread: 1, cheese: 2 }, lines: [['hermit', "You look like my cupboard in spring. Here. Take the good cheese. The bad cheese and I have an understanding."]] },
  { lines: [['hermit', "Past here it's stones and wind. I like it. The stones don't gossip."]] },
] };

export const SMITH = { id: 'smith', look: 'smith', talk: [
  { when: (c) => !c.flags.swords, effect: 'giveSwords', lines: [
    ['smith', 'Mind the sparks. You are the ones with the moth trouble. News walks faster than ponies.'],
    ['pell', 'Somebody said you could help us.'],
    ['smith', 'I can lend you iron. Four short swords. I made them for a play about geese. They are better than the play was.'],
    ['tansy', 'Will they stop a straw rider?'],
    ['smith', "No. You can't stab a haystack. From those you hide, and you keep hiding. But a bandit with a stick is a different sum."],
    ['smith', 'One bandit is a bit more than one of you. Three of them are less than four of you. So stay together, and do not do it alone.'],
  ] },
  { lines: [['smith', 'Hold on to the handle. That is most of it.']] },
  { lines: [['smith', 'If you hear big hooves, leave the sword where it is and get into a bush.']] },
] };

/** Friends' talk. The first unheard match wins, then the idle lines take turns. */
export const FRIEND_TALK = [
  { id: 'chasedToo', repeat: true, when: (c) => c.chased && !c.present('fig'), lines: [['tansy', 'Not now! Run!']] },
  { id: 'chased', repeat: true, when: (c) => c.chased, lines: [['fig', 'Not now! Run now! Talk later!']] },
  { id: 'wolvesNow', repeat: true, when: (c) => c.wolves, lines: [['tansy', 'Do not run. Stay close and walk. They want somebody who is by themselves.']] },
  { id: 'mothsNow', repeat: true, when: (c) => c.moths > 0.5, lines: [['brindle', "You're wearing half the moths in the county. Take it off before something follows them."]] },
  { id: 'hurt', repeat: true, when: (c) => c.hearts < 2, lines: [['tansy', "You're bleeding on your good poncho. Sit, eat an apple, and don't argue."]] },
  { id: 'prunedTalk', when: (c) => c.flags.pruned, lines: [['fig', 'The tree touched my hat.'], ['brindle', 'It was a very small touch.'], ['fig', 'It was a DELIBERATE touch.']] },
  { id: 'riverTalk', when: (c) => c.flags.river, lines: [['brindle', 'Did you see it stop at the bank? It looked at the water the way I look at stairs.'], ['tansy', 'Good. Rivers on the map, then. I want to know where every one of them is.']] },
  { id: 'bogTalk', when: (c) => c.bog > 0.4, lines: [['tansy', 'No hoofprints. Not one. Straw soaks it up, I suppose.'], ['brindle', 'So it is safe here.'], ['tansy', 'I said no hoofprints. I did not say safe. Keep to the green.']] },
  { id: 'bench', when: (c) => c.place === 'bench', lines: [['tansy', 'I had forgotten there was this much of anything.'], ['fig', 'Is it all soup?'], ['brindle', 'It is all sea, Fig.'], ['fig', 'Cold soup.']] },
  { id: 'sitters', when: (c) => c.place === 'sitters', lines: [['brindle', 'They lean in. See? As if the sixth one just left.'], ['fig', 'What if we are the sixth one?']] },
  { id: 'falls', when: (c) => c.place === 'falls', lines: [['tansy', 'Say something clever, quick, before we all need to pee.']] },
  { id: 'unhedged', when: (c) => c.wilds > 0.6, lines: [['brindle', 'No hedges. No chimneys. I keep listening for a dog.'], ['tansy', "We'll make our own noise. Fig, sing something."], ['fig', 'I only know the one about the turnip.']] },
  { id: 'deepWood', when: (c) => c.deepWood > 0.5, lines: [['brindle', 'These trees are older than soup.'], ['tansy', 'Wolves live in woods like this. The deeper in, the more of them. A fire keeps them off, and so does the edge of the trees.'], ['fig', 'I would like to see the edge of the trees.']] },
  { id: 'mountains', when: (c) => c.x > 3300, lines: [['fig', 'They got bigger.'], ['brindle', 'That is how walking toward things works.'], ['fig', 'I do not like how much bigger.']] },
  { id: 'nightTalk', when: (c) => c.night, lines: [['tansy', 'If we camp, we camp early. If we walk, we walk quiet.']] },
  { id: 'river', when: (c) => c.place === 'bridge', lines: [['brindle', 'If one of those straw things comes, get across. Any water will do. Wet straw falls off the bone. If it has bones.']] },
  { id: 'ferryTwo', when: (c) => c.place === 'ferry' && !c.present('fig'), lines: [['tansy', 'It goes by rope. We pull, and the other side comes to us.'], ['pell', 'And the riders?'], ['tansy', 'Straw, on a raft, over deep water. I would pay to watch that.']] },
  { id: 'ferry', when: (c) => c.place === 'ferry', lines: [['fig', 'Who drives it?'], ['tansy', 'We do. You hold the rope and walk, and the river goes past.'], ['brindle', 'It is a good rope. Somebody looked after it. I would like to thank them.'], ['fig', 'I am going to drive it.']] },
  { id: 'home', when: (c) => c.place === 'town', lines: [['tansy', "You don't need a reason to go somewhere, Pell. 'I wanted to see it' is a reason."]] },
  { id: 'fetch', repeat: true, when: (c) => !c.present('fig'), lines: [['tansy', 'Kettle Cottage first, if you ask me. Over the bridge, then look for the chimney by the road. Brindle will have the kettle on, and Fig will have the biscuits. Had.']] },
  { id: 'roads', when: () => true, lines: [['tansy', 'The big road is quick, and the riders know it is. Small tracks are quieter. Bogs are quietest of all, and you can guess why.'], ['pell', 'And the Creepwood?'], ['tansy', 'No riders at all. Ask yourself what scares a rider.']] },
  { id: 'smithTalk', when: (c) => !c.flags.swords, lines: [['tansy', "There's a smith called Clinker, south-east of the bridge, out in the open country. I only know roughly where. I smudged it on the map."], ['pell', 'Can he help?'], ['tansy', 'He makes swords. I would like to hold one the next time somebody asks me for a toll.']] },
  { id: 'idle1', idle: true, lines: [['fig', 'If I were a moth, I would also come and look at you.']] },
  { id: 'idle2', idle: true, lines: [['brindle', 'I packed three pots. You will laugh until it is soup time.']] },
  { id: 'idle3', idle: true, needs: 'fig', lines: [['tansy', "Lead on. We're right behind you. Fig is right behind me, holding my sleeve."]] },
  { id: 'idle6', idle: true, lines: [['tansy', 'When this is over I want a week with nothing in it. Perhaps one pie.']] },
  { id: 'idle4', idle: true, lines: [['fig', 'My pony is called Gravy. I did not pick it. She told me.']] },
  { id: 'idle5', idle: true, lines: [['brindle', "We don't have to be brave. We just have to be four."]] },
];

export const SCENES = {
  together: {
    lines: [
      ['brindle', 'There you are. I said they would come by the bridge. Fig said they would come by balloon.'],
      ['fig', 'I said I HOPED they would come by balloon.'],
      ['tansy', 'A straw rider stood outside our fence last night. We are leaving, and we would like not to do it by ourselves.'],
      ['brindle', 'There is bread and cheese in my pack. Fig has packed cake.'],
      ['fig', 'Most of a cake.'],
      ['brindle', 'I have packed three pots. The ponies are on the grass: Button, Duchess, Mister Oats and Gravy.'],
      ['brindle', 'They stay about where you leave them, and they come when called, if they can hear it. They wander. Who does not.'],
      ['fig', 'Gravy told me she is ready. Gravy is mine.'],
    ],
  },
  bandits: {
    lines: [['bandit', "Evening, evening. Small travellers, and not one big one among you. That's a toll, that is. Three apples."], ['tansy', 'That is not a real toll.'], ['bandit', "It's as real as this stick."]],
    choices: [
      { label: 'Pay three apples', effect: 'payToll', lines: [['bandit', 'Lovely. Mind how you go. And if you see straw on the wind, get behind a river.']] },
      { label: 'Draw your swords', effect: 'fight', when: (c) => c.flags.swords, lines: [['bandit', 'Oh, they have got cutlery. Lads! They have got CUTLERY!']] },
      { label: 'Run for it', effect: 'runFromBandits' },
      { label: 'Put on the necklace', effect: 'spookBandits', lines: [['bandit', "Where'd... there was somebody THERE. Joss does not do ghosts. Joss is LEAVING."]] },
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
  listens: [
    ['tansy', 'It slowed down. It heard something. Stand still.'], ['brindle', 'It is listening. It does not know where we are. Not quite.'],
    ['fig', 'It stopped. Why did it stop? Nobody breathe.'],
  ],
  softGround: [['brindle', 'Mind your feet. The green humps hold. The dark bits are soup.'], ['tansy', 'Bog. Step on the green and do not stand about on the black.']],
  sinking: [['tansy', "You're sinking! Get on something green!"], ['brindle', 'Keep moving, Pell! It has your boots!'], ['fig', 'Pell is getting shorter!']],
  pulledOut: [['tansy', 'Got you. Nobody is to do that again.'], ['brindle', 'There. All of you, and both boots. Mostly.'], ['fig', 'We pulled and it made a NOISE.']],
  noSword: [['tansy', 'With what? Our bare hands?'], ['brindle', 'We have three pots. We have no sword.']],
  strawSword: [['tansy', 'It goes straight through the straw! Run!'], ['brindle', "You can't hurt straw! Water!"]],
  won: [['tansy', 'Ha! And stay off the road!'], ['fig', 'We won? We WON. Did you see my face? I had a FACE on.'], ['brindle', 'They dropped their apples. I call that a refund.']],
  windy: [['tansy', "It's wide open here. It could get windy."], ['brindle', 'No bushes, no bank, no wall. We will feel the wind tonight.']],
  noWood: [['tansy', "We've no wood for a fire. It will be cold without one. Trees have sticks."], ['brindle', 'Three good sticks make a fire. We do not have three good sticks.']],
  campStart: [['tansy', 'Mats out, everyone. Give us half a minute.'], ['brindle', 'Here will do nicely. Let me find the flat bits.']],
  campDone: [['tansy', "That's all the mats down."], ['fig', 'I have tested mine. It is a good one.']],
  fire: [['brindle', 'There. Now it is a camp.'], ['fig', 'Hello, fire.']],
  coldNight: [['tansy', 'I am cold right through. That was half a night at best.'], ['brindle', 'I did not sleep. I lay there and listened to my teeth.']],
  windyNight: [['brindle', 'The wind was in my ears all night. I could sleep again right now.']],
  goodNight: [['tansy', 'Morning. I slept like a stone.'], ['fig', 'I dreamed about soup. It went well.']],
  sleepy: [['tansy', "I'm tired. Can we find somewhere out of the wind?"], ['brindle', 'Ah, I am weary. My feet have stopped talking to me.'], ['fig', 'My eyes keep closing. Both of them. Together.'], ['tansy', 'We should sleep soon. We are getting slow.']],
  exhausted: [['tansy', "We can't go on like this. We have to sleep."], ['brindle', 'I have been walking in my sleep since that last hill.'], ['fig', 'Is it still yesterday?']],
  winded: [['tansy', 'Slow down. I have no breath left.'], ['fig', 'My legs are soup.'], ['brindle', 'Walking is also a way to arrive.']],
  longTrip: [['fig', 'Long trip. It is so long.'], ['brindle', 'I have counted the steps. I stopped at many.'], ['tansy', 'My boots are older than this road.'], ['fig', 'Are we there? I know we are not there.']],
  callPonies: [['tansy', 'Button! Duchess! Here!'], ['fig', 'Gravy! Graaaavy!']],
  full: [['tansy', 'Your pockets are full.'], ['brindle', 'No more room. The ponies could carry it.']],
  hush: [['tansy', 'Down. Nobody breathe.'], ['brindle', 'Still as stones, now.'], ['fig', 'I am a bush. I am a bush.']],
  ponyCover: [['brindle', 'The ponies stick out. Get down, or go deeper.'], ['tansy', 'It will see the ponies! Off, everyone off!']],
  howl: [
    ['tansy', 'Wolves. Two of them, talking. Stay close.'], ['brindle', 'That was a howl. And that was somebody answering it.'],
    ['fig', 'That dog is very sad. And very big.'], ['tansy', 'Hear that? We should think about getting out of these trees.'],
  ],
  wolves: [
    ['tansy', "There, between the trees. Don't run. Close up, all of us."], ['brindle', 'They are walking round us. Slowly now. Nobody run.'],
    ['fig', 'Dogs! No. Not dogs. NOT DOGS.'],
  ],
  wolvesGone: [['tansy', "They've gone. They have easier suppers somewhere."], ['brindle', 'Off they go. I have never been so glad to be poor eating.'], ['fig', 'I looked at one and it left. It was my face.']],
  bitten: [['tansy', "It bit you! Get up, and don't run!"], ['brindle', 'Your sleeve! Is the rest of you still in it? Come here, close to us.'], ['fig', 'It BIT Pell! That is not allowed!']],
  smelled: [['brindle', "Take it off, Pell. They don't need to see you. They can smell you."], ['tansy', "That won't help. Wolves go by the nose, and you smell of apples."], ['fig', 'They can smell you. I can smell you.']],
  balked: [['brindle', 'It stopped! It will not touch the water!'], ['tansy', 'It stopped! It will not touch the water!']],
  ferryOff: [['tansy', 'Hands on the rope. And pull.'], ['brindle', 'All aboard. Slowly, now. I have soup in this pack.'], ['fig', 'I am the captain. Pull, please.'], ['tansy', 'Everyone pulls. Yes, Fig, you too.']],
  ferryChased: [['tansy', 'Pull! Do not look back, just PULL!'], ['brindle', 'It cannot follow us out here. Pull anyway!'], ['fig', 'Bye, big horse! BYE!']],
  ferryHaul: [['tansy', 'It is on the far side. Lend me a hand with this rope.'], ['brindle', 'Here it comes. It is in no hurry. I respect that.'], ['fig', 'Come here, boat.']],
  ferryLanded: [['tansy', 'There. Dry feet, and nobody paid a toll.'], ['brindle', 'We are across, and the soup is still inside the pot.'], ['fig', 'Again!']],
  stole: [['fig', 'The potato took an apple! THE POTATO TOOK AN APPLE!']],
  squashed: [['fig', 'Ha! Mashed!']],
  grubkins: [['fig', 'There are eyes in the grass. Low ones.'], ['tansy', 'Eyes, in the grass. Low ones. Mind your apples.']],
  betrayed: [['brindle', 'Too many moths! They can see where you are. Take it off!']],
  apple: [['tansy', 'Here. Apple. Eat it while you walk.'], ['brindle', 'One apple, cut fairly. I took out the worm.'], ['fig', 'My bit had a worm. Had.']],
  ponies: [['brindle', "The ponies won't go in. I don't blame them."], ['tansy', 'The ponies stop here. Sensible animals.']],
  hit: [['tansy', 'Pell! Up! Get up and keep moving!']],
  morning: [
    ['tansy', "Breakfast first. I don't walk on nothing."], ['tansy', "I'm hungry. Who has the bread?"],
    ['brindle', 'A morning like this wants porridge. I would settle for bread.'], ['brindle', 'I am hungry. So are the pots, I think.'],
    ['fig', 'I am awake and I am empty.'], ['fig', 'My stomach got up before me.'],
  ],
  midday: [
    ['tansy', "It's midday. Let's eat before somebody gets cross. Me."], ['tansy', "I'm hungry. We can eat and walk at the same time."],
    ['brindle', 'The sun is at the top. At home I would be stirring something now.'], ['brindle', 'A small lunch would not hurt anybody.'],
    ['fig', 'I am hungry. I have been brave about it until now.'], ['fig', 'Is that thunder? No. That is me.'],
  ],
  evening: [
    ['tansy', "I'm hungry. Supper, and then we find a place to sleep."], ['tansy', "We should eat something. It's a long night on an empty stomach."],
    ['brindle', 'This is the hour for soup. I say that every evening, and every evening I am right.'], ['brindle', 'I am hungry. A bite before dark would be kind.'],
    ['fig', 'Supper. I am not asking. I am just saying the word.'], ['fig', 'I am hungry in both legs.'],
  ],
  famished: [
    ['tansy', 'I am so hungry that I am being polite. We have to eat.'], ['tansy', "We can't walk another day on air."],
    ['brindle', 'I looked into all three pots. I knew they were empty. I looked anyway.'], ['brindle', 'I am too hungry to talk about soup.'],
    ['fig', 'I licked a stone. It was only a stone.'], ['fig', 'That hill looks like a pie. They all do.'],
  ],
  bread: [['tansy', 'Bread, standing up. It counts.'], ['brindle', 'Chew it well. It was baked to last.'], ['fig', 'I like the end bit. I got the end bit.']],
  cheese: [['tansy', 'Good cheese. Cut it thinner next time.'], ['brindle', 'That would have been nice on toast. Everything would.'], ['fig', 'It fought back. I won.']],
  cake: [['tansy', "Cake on the road. We're doing well."], ['brindle', 'My grandmother used more seeds. I did not say that out loud.'], ['fig', 'That was my cake. It is all right. It was good.']],
  fireside: [['tansy', 'Everything tastes better next to a fire.'], ['brindle', 'Warm food. Now I remember why I have hands.'], ['fig', 'I burned mine. I like it burned.']],
  relief: [['tansy', 'Oh, that is better. Let us not do that again.'], ['brindle', 'I can feel my ears again.'], ['fig', 'I ate so fast that I missed it.']],
  noFood: [['tansy', "There's nothing left. We need apples, or somebody kind."], ['brindle', 'The packs are empty. I have turned them over twice.'], ['fig', 'There are crumbs. There were crumbs.']],
  notHungry: [['tansy', "We've only just eaten."], ['brindle', 'Save it. It will taste better later.'], ['fig', 'I am full. Write that down.']],
  noTime: [['tansy', 'Now? Swallow later!'], ['brindle', 'Not now. I cannot chew and be frightened.']],
};
