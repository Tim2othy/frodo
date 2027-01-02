/** What is said about trolls, goblins and the bandits' bridge. Joined to the rest in src/content/talk.js. */

export const TROUBLE_SCENES = {
  bandits: {
    lines: [
      ['bandit', "Evening, evening. This is our bridge now. We found it, and there was nobody on it. So that's a toll, that is. Three apples."],
      ['tansy', "You didn't build it."],
      ['bandit', "Didn't build this stick either, and look how well that works."],
    ],
    choices: [
      { label: 'Pay three apples', effect: 'payToll', lines: [['bandit', 'Lovely. Over you go. And if you see straw on the wind, stay on the far side till it has blown past.']] },
      { label: 'Draw your swords', effect: 'fight', when: (c) => c.flags.swords, lines: [['bandit', 'Oh, they have got cutlery. Lads! They have got CUTLERY!']] },
      { label: 'Run for it', effect: 'runFromBandits' },
      { label: 'Put on the necklace', effect: 'spookBandits', lines: [['bandit', "Where'd... there was somebody THERE. Joss does not do ghosts. Joss is LEAVING."]] },
    ],
  },
  banditsFriendly: { lines: [['bandit', 'You again! No toll for regulars. Over the bridge, back over the bridge, as often as you like. Sit by the fire if you want it.']] },
  goblins: {
    lines: [
      ['goblin', 'Stop stop stop. You are standing on our bridge.'],
      ['pell', 'The bridge is over there.'],
      ['goblin', "You're standing NEAR our bridge. With bags. What's in the bags? Is it for eating? We only ever get the bones, and we don't know what the bones were."],
    ],
    choices: [
      { label: 'Give them three things to eat', effect: 'tradeGoblins', when: (c) => c.bites >= 3, lines: [
        ['goblin', 'Food! Food that was not in a ditch first! Cross. Cross any time. Nib says so, and Nib is the one with the spoon.'],
      ] },
      { label: 'Draw your sword', effect: 'fightGoblins', when: (c) => c.flags.swords, lines: [['goblin', 'That is a SHARP spoon. Get the sticks! GET THE STICKS!']] },
      { label: 'Run for it', effect: 'runFromGoblins', lines: [['goblin', 'They are running! That means it is GOOD food!']] },
      { label: 'Put on the necklace', effect: 'spookGoblins', lines: [['goblin', 'It popped! The small one POPPED! Nobody stand where it was standing!']] },
    ],
  },
  gapGoblins: {
    lines: [
      ['goblin', 'Halt! This is our mountain. Well, the gap in it. The gap is the good part.'],
      ['pell', 'You cannot own a gap.'],
      ['goblin', 'We found it with nobody in it. What is in the bags?'],
    ],
    choices: [
      { label: 'Give them three things to eat', effect: 'tradeGoblins', when: (c) => c.bites >= 3, lines: [['goblin', 'Bread that has never been under a rock! Go through. Go through all you like.']] },
      { label: 'Draw your sword', effect: 'fightGoblins', when: (c) => c.flags.swords, lines: [['goblin', 'Sharp spoons! Nobody said anything about sharp spoons! Sticks, everybody!']] },
      { label: 'Run for it', effect: 'runFromGoblins', lines: [['goblin', 'Running in OUR gap!']] },
      { label: 'Put on the necklace', effect: 'spookGoblins', lines: [['goblin', 'The mountain ate it! Leave, leave, it is hungry!']] },
    ],
  },
  goblinsTraded: { lines: [['goblin', 'The bread people! Cross, cross. Mind the third plank. We are using it for something.']] },
  goblinsBeaten: { lines: [['goblin', 'No sharp spoons, please. We are being good. Ask anybody. Ask Nib.'], ['pell', 'Which one is Nib?'], ['goblin', 'I am Nib. Nib says we are being good.']] },
};

/** Friends' talk, where it comes before anything about chases in general. */
export const TROUBLE_TALK = [
  { id: 'trollNow', repeat: true, when: (c) => c.troll, lines: [['tansy', "Run, and keep running! It's slower than we are, and it won't go far from its bed!"]] },
  { id: 'goblinsNow', repeat: true, when: (c) => c.goblins, lines: [['tansy', 'Hold on to your bag, and keep going! They will not leave their fire for long!']] },
  { id: 'hollowTalk', when: (c) => c.place === 'goblins' && !c.night, lines: [
    ['tansy', 'Six of them, all asleep. If we walk softly we are over the bridge before they roll over.'], ['brindle', 'That pot has a boot in it.'], ['fig', 'Only one boot.'],
  ] },
  { id: 'trollTalk', when: (c) => c.flags.trolls, lines: [
    ['brindle', 'My grandmother knew a troll. It came down once a year for a cheese, and then it slept until the next one.'], ['tansy', "And if she had no cheese?"], ['brindle', 'She always had cheese. She was a careful woman.'],
  ] },
];

export const TROUBLE_REMARKS = {
  trollAsleep: [
    ['tansy', "That boulder is breathing. It's a troll. Softly, now, and not too close."], ['brindle', 'Hush. That is no rock, that is a troll having a nap. They love a nap. And cheese.'],
    ['fig', 'The hill is snoring.'], ['tansy', 'Troll. Asleep. It wakes if we run, so nobody run.'],
  ],
  trollWoke: [
    ['tansy', "It's awake! NOW we run!"], ['brindle', 'We woke it! Sorry! Sorry! Run!'], ['fig', 'The hill got up. THE HILL GOT UP.'],
  ],
  trollChase: [
    ['tansy', 'Troll! It has seen us! Run, we are faster!'], ['brindle', 'It is coming over here. It does not look like a visit. Run!'],
    ['fig', 'Big. Big! Coming! Here!'], ['tansy', "Run! They can't keep up, they never can!"],
  ],
  trollGone: [
    ['tansy', "It's turning back. They never go far from their beds."], ['brindle', 'There it goes, home. I would like to do that too.'], ['fig', 'It stopped. We are better at legs.'],
  ],
  trollHit: [
    ['tansy', 'Up, Pell! When it lifts its fists, get out from under them!'], ['brindle', 'You flew! Can you walk? Then walk quickly!'], ['fig', 'Pell went UP. Pell, come down and run!'],
  ],
  trollFed: [
    ['tansy', 'Well. That is the best a cheese has ever done for anybody.'], ['brindle', 'Look at it chew. I knew it. Nobody is wicked with their mouth full.'],
    ['fig', 'It has crumbs in its moss. We are friends now.'],
  ],
  trollBeaten: [
    ['tansy', 'It has had enough. So have I. Is everybody still the same shape?'], ['brindle', 'It was saving two cheeses, and it left them for us. Now I feel bad.'],
    ['fig', 'We beat a HILL. It is sulking. It left cheese.'],
  ],
  trollFight: [['tansy', 'All together! And when it lifts its fists, step BACK!'], ['brindle', 'All of us, then! Mind its hands!'], ['fig', 'I am hitting a hill! I am hitting a hill!']],
  trollTooFew: [['tansy', "There aren't enough of us for this! Feed it or run!"]],
  trollPonies: [['tansy', "The ponies won't go near that. Off, and on foot!"], ['brindle', 'They smell the troll. They are wiser than we are. Down we get!'], ['fig', 'Gravy says no. Gravy says NO.']],
  goblinsAsleep: [
    ['tansy', 'Goblins. Six, all in a heap, all asleep. Tread softly and keep to the track.'], ['brindle', 'Shh. They are sleeping. Light sleepers, goblins. Soft feet, everyone.'],
    ['fig', 'That is a pile of ears.'],
  ],
  goblinsWoke: [['tansy', "They're awake! Mind your bags!"], ['brindle', 'Oh, now we have woken everybody. Go, go!'], ['fig', 'The pile of ears is looking at us.']],
  goblinsChase: [['tansy', 'Goblins! Hold on to your bags!'], ['brindle', 'They have seen us. Six of them, and twelve hands. Mind the packs!'], ['fig', 'Ears! Running! At us!']],
  goblinsStole: [
    ['tansy', 'Hey! That was in my pack a moment ago!'], ['brindle', 'It took that right out from under my elbow!'], ['fig', 'It had its hand in my pocket. I had my hand in there too. We touched.'],
    ['tansy', "Thief! Keep moving, or they'll have the lot!"],
  ],
  goblinsPinch: [['tansy', "Ow! There's nothing left to take, so now they pinch!"], ['brindle', 'We have nothing! Look! Nothing! Stop that!'], ['fig', 'It pinched me in the leg. In MY leg.']],
  goblinsGone: [['tansy', "They've given up. Count your things."], ['brindle', 'They are going back to their fire. I hope nobody ate my good spoon.'], ['fig', 'Bye, ears.']],
  goblinsBeaten: [
    ['tansy', 'And it is not your bridge! Now, whatever they took from us will be on that heap.'], ['brindle', 'Off they go. They only wanted supper. Still, they might have asked.'], ['fig', 'They ran away from my sword. I was not even looking.'],
  ],
  goblinsTraded: [['tansy', 'Three bites for a bridge. I have paid more for worse.'], ['brindle', 'They said thank you. One of them did. I think it was thank you.'], ['fig', 'They liked it. They ate the wrapping.']],
  tookBack: [['tansy', 'Ours, ours, and that is ours. Leave the boots.'], ['brindle', 'There it all is. A little licked.'], ['fig', 'I found our things. I also found a spoon, but it was not ours. I put it back.']],
};
