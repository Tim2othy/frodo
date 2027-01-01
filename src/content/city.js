/**
 * What people in Lanthorn say. Scripts work as in talk.js. Where somebody walks is given as
 * points `[degrees, metres]` from the middle of the city, counted from south by way of east.
 */

export const CITY_NAMES = {
  quire: 'Ottoline Quire', lamplighter: 'Pim Tallow', southGuard: 'Garnet, of the South Gate', eastGuard: 'Bolt, of the East Gate', westGuard: 'Osk, of the West Gate',
  cheesemonger: 'Mab Turnwell', fruitseller: 'Jory Plum', tailor: 'Aldous Fray', innkeeper: 'Bess Hollin', nib: 'Nib', tuppence: 'Tuppence',
};

/** The mapmaker. Her first talk ends with the map. */
export const MAPMAKER = { id: 'quire', called: 'the mapmaker', look: 'quire', size: 1.02, talk: [
  { when: (c) => !c.flags.goodMap, effect: 'giveMap', lines: [
    ['quire', 'Shoes. Thank you. Now, come closer, I see as far as my own elbow. Where have you walked from, and how long did it take?'],
    ['pell', 'Puddlewick. It was two miles, or a bit more.'],
    ['quire', 'Two and a quarter. My knees gave up eleven years ago, so the country has to come to me. Everybody who sits there tells me one road. I have drawn all of it, and I have not been to any of it.'],
    ['pell', 'We want to go east. To the mountains.'],
    ['quire', 'Then you will meet the Mickle. It is wide, it is deep, and it runs from one edge of my paper to the other. You do not wade it. There are four ways over, and something sits at each of them.'],
    ['quire', 'Straight east of Puddlewick is the Mickle Gate. An honest bridge with an honest gate. The straw riders know that too, and they watch it.'],
    ['quire', 'North of that, a bridge with bandits. They call it a toll. Far to the south, a bridge with goblins. Goblins sleep by day, so go at noon, and go on your toes.'],
    ['quire', 'And up in the old forest, in the north, a great oak fell across the water. Nobody made a path to it. Three people have told me about it, and all three were lost at the time.'],
    ['tansy', 'And what would you do?'],
    ['quire', 'Carry cheese. There are trolls about, and a troll with a cheese has no time for you. That is not a saying. I have it from a cheese merchant.'],
    ['quire', 'Here. This is my good copy. Take it. A map in a drawer is only a tidy piece of paper.'],
    ['quire', 'And the moth on your collar. May I? ... Silver dust. Well, well. Do come back and tell me what it does.'],
  ] },
  { when: (c) => !c.flags.together, lines: [
    ['quire', 'Only part of you is here, I think. You keep looking round for somebody.'],
    ['pell', 'Brindle and Fig. They are at Kettle Cottage, with the ponies.'],
    ['quire', 'East of the Sill, by the main road. I have it here, with a small kettle. Fetch them before you try the Mickle. Four pairs of eyes, and I would be glad of any one of them.'],
  ] },
  { when: (c) => !c.flags.swords, lines: [
    ['quire', 'If you mean to argue with bandits, see Wendle Clinker first. South-east of Sill Bridge, in open country. Listen for the hammer.'],
    ['quire', 'Every traveller puts that forge somewhere else. I have drawn the middle of all their opinions.'],
  ] },
  { when: (c) => c.flags.river, lines: [
    ['quire', 'You have had a rider after you, and it stopped at the water? Good. Every blue line on that map is a wall, to them. Plan from river to river.'],
  ] },
  { when: (c) => c.flags.pruned, lines: [
    ['quire', 'You have been in the Creepwood? Tell me slowly. I have left it white, because no two people put the trees in the same place.'],
    ['pell', 'The trees do not stay in the same place.'],
    ['quire', 'Ah. Then my map is right.'],
  ] },
  { when: (c) => c.flags.hermit, lines: [
    ['quire', 'Quill of Halfway! Forty years of letters, and never once the distance between two things. How is the old stump?'],
  ] },
  { when: (c) => c.night, lines: [
    ['quire', 'Still awake? So am I. Look at the window. They come to my lamp every night, and tonight they look at you instead.'],
  ] },
  { lines: [['quire', 'Goblins by day, trolls by cheese, bandits by purse, riders by river. I wrote that on the back, in case of hurry.']] },
  { lines: [['quire', 'The oak in the north has no road. Follow the Mickle up along its bank until the trees are very old. Mind the wolves. They were on the paper before I was.']] },
  { lines: [['quire', 'If you lose your way, look for the Great Lantern after dark. I can see it from here, and I can hardly see you.']] },
  { lines: [['quire', 'Moths do not love the light, you know. They steer by something far off, and a lamp gets in the way. I often think of that.']] },
] };

/**
 * People in the streets. With one point they stand there. `night` people are also out after dark.
 * `pace` is in metres per second, and `reach` says from how far you can talk to them, over a stall.
 */
export const TOWNSFOLK = [
  { id: 'lamplighter', called: 'the lamplighter', look: 'lamplighter', night: true, pace: 1.3, walk: [[12, 21], [0, 36], [0, 55], [0, 36], [-12, 21], [-51, 24.5], [-90, 22], [-90, 50], [-90, 22], [-51, 24.5]], talk: [
    { when: (c) => c.night, daily: true, lines: [['lamplighter', 'All four hundred are lit. Then I walk round again, because one of them always thinks about it.']] },
    { when: (c) => c.moths > 0.3, daily: true, lines: [['lamplighter', 'You have more moths than my best lamp. I am not jealous. I am a little jealous.']] },
    { lines: [['lamplighter', 'The Great Lantern burns from dusk till dawn. If you are out there and lost, turn until you see it, and walk.']] },
    { lines: [['lamplighter', 'Two hundred and six steps to the top. I count them every evening. I would notice a new one.']] },
  ] },
  { id: 'southGuard', called: 'the guard', look: 'cityGuard', night: true, pace: 0.9, walk: [[1.9, 114], [-1.9, 114]], talk: [
    { lines: [['southGuard', 'Welcome to Lanthorn. Please form a queue. You are the queue. Well done.']] },
    { lines: [['southGuard', 'New here? See the mapmaker. Across the square, behind the Lantern, the blue roof with a compass over the door. She likes to be told things.']] },
    { when: (c) => c.night, daily: true, lines: [['southGuard', 'No straw rider has ever come up to this gate. They see the lamps and turn round. I like to think that it is also me.']] },
  ] },
  { id: 'eastGuard', called: 'the guard', look: 'cityGuard', night: true, walk: [[88, 114]], yaw: 1.3, talk: [
    { lines: [['eastGuard', 'The south gate has the longest queue. Garnet is very proud of it. I say a good gate has no queue. Look at mine.']] },
    { lines: [['eastGuard', 'This road? Farms first, and then woods, and then people who tell you about a bridge. Ask twice which bridge.']] },
  ] },
  { id: 'westGuard', called: 'the guard', look: 'cityGuard', night: true, walk: [[-88, 114]], yaw: -1.3, talk: [
    { lines: [['westGuard', 'People queue at the other gates because other people queue there. I have thought about this a great deal. There is time, at the west gate.']] },
    { lines: [['westGuard', 'That way is the sea. It has never asked to come in.']] },
  ] },
  { id: 'cheesemonger', called: 'the cheese seller', look: 'seller', reach: 3.4, walk: [[-38, 18.5]], yaw: 2.48, talk: [
    { when: (c) => c.apples >= 3, daily: true, lines: [['cheesemonger', 'Are those Puddlewick apples? Three of them for a loaf and a cheese. I am being robbed, and I am doing it myself.']], choices: [
      { label: 'Three apples for a loaf and a cheese', effect: 'swapApples', lines: [['cheesemonger', 'Done. The cheese is a hard one. It travels better than I do.']] },
      { label: 'Keep the apples', lines: [['cheesemonger', 'Then eat one where I can hear it, at least.']] },
    ] },
    { lines: [['cheesemonger', 'I take apples for bread and cheese. Three a day, or my stall turns into an apple stall.']] },
    { lines: [['cheesemonger', 'A man bought nine cheeses from me, for the road east. For the trolls, he said. He came back, and wanted nine more.']] },
  ] },
  { id: 'fruitseller', called: 'the fruit seller', look: 'villagerC', reach: 3.4, walk: [[38, 18.5]], yaw: -2.48, talk: [
    { when: (c) => c.apples < 2, daily: true, gift: { apple: 2 }, lines: [['fruitseller', 'Empty pockets? Take these two. They have a bruise each, and so do you, by the look of it.']] },
    { lines: [['fruitseller', 'Plums, pears, and a thing that came on a cart. Nobody knows what it is. It is two for one.']] },
  ] },
  { id: 'tailor', called: 'the tailor', look: 'tailor', night: true, pace: 0.8, walk: [[90, 28], [90, 52]], talk: [
    { when: (c) => c.moths > 0.3, daily: true, lines: [['tailor', 'No! No, no. Stay there. Those are MOTHS. I have forty metres of good wool behind that door!']] },
    { lines: [['tailor', 'I am a tailor, in the one city in the world with four hundred lamps. Do you know what comes to four hundred lamps? I will give you a hint. It eats coats.']] },
    { lines: [['tailor', 'They say a moth on your sleeve is good luck here. There is no more sleeve. That is how lucky I am.']] },
  ] },
  { id: 'innkeeper', called: 'the innkeeper', look: 'villagerA', night: true, walk: 'inn', talk: [
    { when: (c) => c.night, daily: true, lines: [['innkeeper', 'Come in, come in. Beds upstairs, soup downstairs. Do not mix them up, the sheets are new.']] },
    { lines: [['innkeeper', 'The Singed Moth. My grandfather painted the sign. He meant it to be an eagle.']] },
    { lines: [['innkeeper', 'Travellers from the east always sleep a whole day. They say it is the walk. I say it is what they walked past.']] },
  ] },
  { id: 'nib', called: 'Nib', look: 'child', size: 0.78, pace: 2.9, walk: [[0, 9], [60, 9], [120, 8.5], [180, 9.5], [240, 8.5], [300, 9]], talk: [
    { lines: [['nib', 'We run round the Lantern until somebody falls over. The record is thirty-one. The record was sick.']] },
    { lines: [['nib', 'Did you see a goblin? Did it sleep? Tuppence says they snore backwards.']] },
  ] },
  { id: 'tuppence', called: 'Tuppence', look: 'child', size: 0.7, pace: 2.9, walk: [[150, 9], [210, 9], [270, 9], [330, 9], [30, 9], [90, 9]], talk: [
    { lines: [['tuppence', 'I am winning. I am in front of Nib. Nib says I am behind Nib. It is a circle.']] },
    { lines: [['tuppence', 'The map lady gives you a biscuit if you can tell her a road she does not know. I told her the one under our stairs.']] },
  ] },
];
