/**
 * People you meet on the roads. Each has a first talk (`hello`), a line for when you meet again
 * (`again`), stories that are true and may put a place on your map (`learn`), what is left to say
 * after that (`idle`), and what they shout when a straw rider comes (`flee`).
 * As in farm.js, lines can be a function: `c.way(place)` and `c.far(place)` start from here.
 * `tool` is what they carry: see src/actors/chores.js. `night` is for those who also walk after
 * dark, with a lantern. `pace` is in metres per second.
 */

export const TRAVELLERS = [
  {
    id: 'tinker', name: 'the tinker', look: 'tinker', tool: 'staff', pace: 1.5,
    hello: [['tinker', 'Pots! Pans! Opinions! Sadie Solder, mender of anything with a hole in it. You have no holes? Give it time.']],
    again: [['tinker', 'You again! And still no holes. Well, I am pleased for you.']],
    stories: [
      { learn: ['forge'], lines: (c) => [['tinker', `If it is iron you want, I am the wrong person. There is a smith, Clinker. His forge lies ${c.way('forge', true)} of here, ${c.far('forge')}.`], ['tinker', 'He will lend you a sword if you ask him about geese. Give me that map, I will put a cross on it.']] },
      { learn: ['gate'], lines: (c) => [['tinker', `The Mickle is the big river, ${c.far('gate')} to the ${c.way('gate', true)}. There is one honest bridge, and it has a gate on it. Everybody goes through there.`], ['tinker', 'So that is where the riders stand and wait. I mend pots, and even I can see the hole in that.']] },
      { lines: [['tinker', 'I sold a troll a saucepan once. It wore it. I still think about how well it suited him.']] },
    ],
    idle: [[['tinker', 'If it rattles, it is mine. If it rattles and it follows you, it is not mine.']]],
    flee: 'Hooves! Under the pots, Sadie, under the pots!',
  },
  {
    id: 'singer', name: 'the singer', look: 'singer', tool: null, pace: 1.35,
    hello: [
      ['singer', 'Oh the miller had a daughter and the daughter had a goose, and the goose it had a secret, and...'], ['pell', 'And?'],
      ['singer', 'And that is all there is. I bought half a song in Lanthorn. The other half went to a man with a beard. I have been looking for him since spring.'],
    ],
    again: [['singer', 'And the goose it had a secret, and... No. Still no beard. Good to see you, though.']],
    stories: [
      { learn: ['city'], lines: (c) => [['singer', `Lanthorn? ${c.way('city')}, ${c.far('city')}. Three gates and a square in the middle. By the square there is a mapmaker who has drawn places that do not exist yet.`]] },
      { learn: ['falls'], lines: (c) => [['singer', `I practise by the Tattercurtain. Falls, to the ${c.way('falls', true)}, ${c.far('falls')}. Nobody can hear you there. That is why I am so good.`]] },
      { learn: ['sitters'], lines: (c) => [['singer', `I slept between the Five Sitters, ${c.way('sitters', true)} of here. Five rocks, leaning in. I sang them my half. I am nearly sure that one of them hummed.`]] },
    ],
    idle: [[['singer', 'What rhymes with secret? Do not say regret. Everybody says regret.']], [['singer', 'If you meet a beard that hums, send it after me.']]],
    flee: 'That is no goose! Into the green, quick!',
  },
  {
    id: 'stringSeller', name: 'the string seller', look: 'stringSeller', tool: 'staff', pace: 1.2,
    hello: [['stringSeller', 'String. I have thick string, thin string, and one that I do not sell to just anybody. Hank Twine is the name. Yes. I know.']],
    again: [['stringSeller', 'Back for the string? No? It is a long life. You will be.']],
    stories: [
      { learn: ['ferry'], lines: [['stringSeller', 'You have been over on Dabble Ferry? That rope is mine. Sixty metres, and not one knot. People walk past a rope like that and say nothing. It hurts, a little.']] },
      { learn: ['fallen'], lines: (c) => [['stringSeller', `I will tell you a thing for nothing. Far up in the old forest, ${c.way('fallen', true)} of here, an oak lies right across the Mickle. You can walk over on it. No gate, no toll, no riders.`], ['stringSeller', 'There is no path to it either. And wolves. A piece of string would not help you, and I say that as a professional.']] },
      { lines: [['stringSeller', 'The straw riders are held together with twine. Poor twine. Water gets in and it all lets go. I could do them something much better, but I shall not.']] },
    ],
    idle: [[['stringSeller', 'The beginning of a string is easy to find. It is the one you have just lost.']]],
    flee: 'That is MY kind of twine and I want none of it! Hide!',
  },
  {
    id: 'courier', name: 'the letter carrier', look: 'courier', tool: null, pace: 2.1,
    hello: [
      ['courier', 'Letters for the cottage, letters for the farms, and one for somebody called To Whom It May Concern. Does it concern you?'], ['pell', 'I do not think so.'],
      ['courier', 'Nobody ever does. I have carried that one for six years. Florrie Post. I walk, I do not run. Running creases them.'],
    ],
    again: [['courier', 'Still nothing for you. I did look. Twice, because I like you.']],
    stories: [
      { learn: ['halfway'], lines: (c) => [['courier', `The last house on my round is Halfway Hut, past the Mickle, ${c.way('halfway', true)} of here. A hermit called Quill. Never gets a letter. I bring the envelopes anyway.`], ['courier', 'You can sleep there. It is the last place where I would.']] },
      { learn: ['bench'], lines: (c) => [['courier', `There is a bench by the sea, ${c.way('bench', true)}, ${c.far('bench')}. I finish my round there even when it is not on my round. Do not tell anyone.`]] },
      { learn: ['camp'], lines: (c) => [['courier', `Don't take the bridge ${c.way('camp', true)} of here, the one north of the gate. Three bandits live on it. They took my bag, read everything, and gave it back with the spelling corrected.`], ['courier', 'They wanted three apples. It is the apples they live on. It shows.']] },
    ],
    idle: [[['courier', 'If you write to somebody, write large. The rain gets the small ones first.']]],
    flee: 'Not the letters! Not the LETTERS!',
  },
  {
    id: 'sisterA', name: 'the two sisters', look: 'sisterA', tool: 'staff', pace: 1.4, pair: { id: 'sisterB', look: 'sisterB' },
    hello: [
      ['sisterA', 'Good day. We are going to the sea.'], ['sisterB', 'Good day. We are going to the mountains.'],
      ['sisterA', 'She is holding the map upside down.'], ['sisterB', 'She is holding the world upside down. The map is fine.'],
    ],
    again: [['sisterA', 'Oh look, it is them. I said we would meet them again.'], ['sisterB', 'You said we would never see them again. I said it.']],
    stories: [
      { learn: ['goblins'], lines: (c) => [['sisterA', `There is a bridge over the Mickle in the south, ${c.way('goblins', true)} of here. Goblins live beside it. We went at night.`], ['sisterB', 'We went at night ONCE. They sleep in the daytime. You go by day, on soft feet, and they never turn over.'], ['sisterA', 'I said that.'], ['sisterB', 'You said it afterwards.']] },
      { learn: ['bench'], lines: (c) => [['sisterB', `The sea is ${c.way('bench', true)}. With a bench. I do know that. I only did not want to say so.`], ['sisterA', 'Could you repeat that? More slowly?']] },
      { learn: ['creepwood'], lines: (c) => [['sisterA', `That dark wood, ${c.way('creepwood', true)} of here. The trees in it walk.`], ['sisterB', 'They shuffle.'], ['sisterA', 'We both agree that you should not go in.'], ['sisterB', 'We do. Write down the date.']] },
    ],
    idle: [[['sisterA', 'We have been walking for nine days.'], ['sisterB', 'Ten.'], ['sisterA', 'She counts the day we packed.']], [['sisterB', 'We agree about lunch. It is what keeps the family together.']]],
    flee: 'Left! Into the bushes! No, the OTHER left!',
  },
  {
    id: 'surveyor', name: 'the surveyor', look: 'surveyor', tool: 'staff', pace: 1.6,
    hello: [
      ['surveyor', 'Do not move. Thank you. You are exactly as tall as a fence post. That is useful to me.'],
      ['surveyor', 'Ambrose Link. I measure the country for the mapmaker in Lanthorn. It is large. That is my finding so far.'],
    ],
    again: [['surveyor', 'Ah, my fence post. I have you in the book on page nine.']],
    stories: [
      { learn: ['gate', 'camp', 'goblins', 'fallen'], lines: (c) => [
        ['surveyor', `I have walked the Mickle from top to bottom. It is ${c.far('gate')} to the ${c.way('gate', true)}, and there are four ways over it. Hold out your map.`],
        ['surveyor', 'In the middle the gate, which the riders watch. North of that a bridge with bandits on it. South of the gate another, with goblins, who sleep all day.'],
        ['surveyor', 'And far up in the northern forest a fallen oak, which nobody watches at all. That is because nobody can find it. I have marked it a little to the left of where it is. Professional habit.'],
      ] },
      { learn: ['city'], lines: (c) => [['surveyor', `My employer sits by the square in Lanthorn, ${c.way('city', true)} of here. He sells good maps. He has never been further than the baker.`]] },
      { learn: ['mine'], lines: (c) => [['surveyor', `There is a small copper door in the mountain, far to the ${c.way('mine', true)}, at the end of a valley. I measured it. Then it was warm, so I stopped measuring it.`]] },
    ],
    idle: [[['surveyor', 'The distance from here to there is the same as from there to here. I checked. My feet do not agree.']]],
    flee: 'Forty paces to that bush! Thirty! I am not counting any more!',
  },
  {
    id: 'shaken', name: 'the shaken traveller', look: 'shaken', tool: null, pace: 1.9,
    hello: [
      ['shaken', 'It was a ROCK. I sat on it. I ate half a sandwich on it. And then it yawned.'], ['tansy', 'A troll?'],
      ['shaken', 'I did not ask! I left! It took the sandwich, and I think it said thank you, and that is what I cannot get over.'],
    ],
    again: [['shaken', 'I only sit on grass now. Grass does not yawn. I have checked this grass.']],
    stories: [
      { lines: [['shaken', 'By day they lie there like boulders, and if you tread softly they go on lying there. Run past one and it gets up.'], ['shaken', 'But they are slow. I did not know I was fast until Tuesday.']] },
      { lines: [['shaken', "It was the cheese it wanted. The cheese in the sandwich. If you carry one cheese too many, carry it where there are trolls. It's the best thing it will ever do for you."]] },
      { learn: ['forge'], lines: (c) => [['shaken', `I am never going out again without a sword. There is a smith who lends them out, ${c.way('forge', true)} of here. Not that it would help with a rock. It would help with me.`]] },
    ],
    idle: [[['shaken', 'Did that stone move? It did not. Good. Did it?']]],
    flee: 'No. No no no. Not today. BUSH!',
  },
  {
    id: 'cheesemonger', name: 'the cheese seller', look: 'cheesemonger', tool: 'handcart', pace: 1.15,
    hello: [['cheesemonger', 'Mind the cart, it only turns left. Berta Rind. Nine cheeses when I set out this morning. Seven now, and I have not sold one.'], ['brindle', 'Who took them?'], ['cheesemonger', 'Something with a very large hand. It was polite about it.']],
    again: [['cheesemonger', 'There you are! Still seven. No. Six. Oh, for pity\'s sake.']],
    stories: [
      { gift: { cheese: 1 }, lines: [['cheesemonger', 'Here, take one. I would rather give it to a face than to a hand from behind a hill. And if you meet the hand, give it the cheese. It goes home after that.']] },
      { learn: ['cottage', 'halfway'], lines: (c) => [['cheesemonger', `I deliver to two doors with soup behind them. Kettle Cottage, and Halfway Hut, which is ${c.way('halfway', true)} and over the Mickle. Good soup at the first. At the second you get the conversation.`]] },
      { learn: ['city'], lines: (c) => [['cheesemonger', `Market day in Lanthorn is every day. ${c.way('city')}, ${c.far('city')}. Queue at the south gate, and say you are with the cheese.`]] },
    ],
    idle: [[['cheesemonger', 'A good cheese is like a good friend. Hard outside, and it does not mind the rain.']]],
    flee: 'Leave the cart! No! Bring the cart! Oh, just RUN!',
  },
  {
    id: 'lampwright', name: 'the lamp mender', look: 'lampwright', tool: 'lantern', night: true, pace: 1.5,
    hello: [['lampwright', 'Evening, whatever the sun says. I mend lamps. They only break at night, or people only notice at night. So I keep late hours.'], ['lampwright', 'Your moths and mine should meet.']],
    again: [['lampwright', 'I knew it was you. The moths all turned round.']],
    stories: [
      { learn: ['city'], lines: (c) => [['lampwright', `Four hundred lamps in Lanthorn, ${c.way('city', true)} of here, and I know each one by its cough. The straw riders will not come near the place. Too much light to hide in.`]] },
      { learn: ['gate'], lines: (c) => [['lampwright', `There are two lanterns on the Mickle Gate, ${c.far('gate')} to the ${c.way('gate', true)}. I trim them on the first of the month. I do it quickly. The ones who wait there have lights of their own, and they are in their heads.`]] },
      { lines: [['lampwright', 'It is one rider on a quiet night. When there are moths about, three. Put the necklace away, if you have that sort of necklace. I am only talking about lamps, of course.']] },
    ],
    idle: [[['lampwright', 'Darkness is only a lamp that has not been asked yet.']]],
    flee: 'Lamp out! Down! Quiet!',
  },
  {
    id: 'pilgrim', name: 'the old walker', look: 'pilgrim', tool: 'staff', pace: 1.05, night: true,
    hello: [['pilgrim', 'I set out to walk round the world when I was seventy. I have been as far as here. It has been very good so far.']],
    again: [['pilgrim', 'We meet again. That makes it a small world, and I am nearly round it.']],
    stories: [
      { learn: ['sitters'], lines: (c) => [['pilgrim', `If you need a night without dreams, sleep at the Five Sitters, ${c.way('sitters', true)} of here, ${c.far('sitters')}. Nothing comes near. I think it would feel stared at.`]] },
      { learn: ['falls', 'bench'], lines: (c) => [['pilgrim', `Two things worth sore feet. The falls, ${c.way('falls', true)}. And the bench by the sea, ${c.way('bench', true)}. One is loud and one is long.`]] },
      { learn: ['fallen'], lines: (c) => [['pilgrim', `I crossed the Mickle as a boy, on a fallen oak in the northern forest. It is still there, ${c.way('fallen', true)} of here. Go four together, and do not run. The wolves like it when you run.`]] },
    ],
    idle: [[['pilgrim', 'People ask me if I am lost. I tell them that I would have to be going somewhere first.']]],
    flee: 'I am too old to run. I shall be a shrub.',
  },
  {
    id: 'beekeeper', name: 'the beekeeper', look: 'beekeeper', tool: 'basket', pace: 1.4,
    hello: [['beekeeper', 'Hush a moment. I am walking a queen to her new house. She is in the basket. She has never liked singing.'], ['fig', 'Can I say hello to her?'], ['beekeeper', 'Quietly. And use her title.']],
    again: [['beekeeper', 'The queen remembers you. She was told about it, anyway.']],
    stories: [
      { gift: { apple: 2 }, lines: [['beekeeper', 'No honey to spare, but every orchard I lend a hive to gives me apples. I am more apple than man by now. Take two.']] },
      { learn: ['creepwood'], lines: (c) => [['beekeeper', `My bees will not fly ${c.way('creepwood', true)}. There is a wood there that closes. Bees know a shut door when they see one. Turn back while you can still see the edge.`]] },
      { learn: ['forge'], lines: (c) => [['beekeeper', `The smith's garden has the best thyme in the county. Clinker Forge, ${c.way('forge', true)}, ${c.far('forge')}. He does not know it is thyme. He thinks it is moss. Do not tell him.`]] },
    ],
    idle: [[['beekeeper', 'A bee makes one spoon of honey in her life. I think of that when somebody asks me to hurry.']]],
    flee: 'Mind the queen! Under the hedge, Your Majesty!',
  },
];

export const ROAD_NAMES = {
  tinker: 'Sadie Solder', singer: 'Half-a-Song Merrit', stringSeller: 'Hank Twine', courier: 'Florrie Post', sisterA: 'Agatha', sisterB: 'Tabitha',
  surveyor: 'Ambrose Link', shaken: 'Somebody Shaken', cheesemonger: 'Berta Rind', lampwright: 'Orsolo Wick', pilgrim: 'Old Fennimore', beekeeper: 'Hob Comfrey',
};
