/** More people of Puddlewick, in the style of `VILLAGERS` in talk.js, and what the signposts say. */

export const NEIGHBOURS = [
  { id: 'dill', look: 'neighbourA', x: -35, z: 3.2, yaw: 0.9, talk: [
    { lines: [['dill', 'There are farms all the way to the river now, and a good few beyond it. If it rains on you, go and stand in a barn. Nobody locks one. The hay is glad of the company.']] },
    { lines: [['dill', 'I grow flowers in front and cabbages behind. Life is mostly that.']] },
    { lines: [['dill', 'Ripe wheat hides you as well as any bush. My brother hid in some for a whole afternoon. Nobody was looking for him, but he was very well hidden.']] },
  ] },
  { id: 'quince', look: 'neighbourB', x: 6.4, z: -6.6, yaw: 2.6, talk: [
    { when: (c) => c.night, lines: [['quince', 'Cannot sleep either? I count the lamps. Twelve. Then I count them again, in case one of them has gone for a walk.']] },
    { lines: [['quince', 'I have sat on this bench for sixty years. Well, next to it. I like to leave room for somebody interesting.']] },
    { lines: [['quince', "Your aunt went over the Mickle once, by the only bridge that has a gate. She said the gate was not the trouble. The trouble was who stands there counting who goes through."]], learn: ['gate'] },
    { lines: [['quince', 'If you ever want to go over the mountains and not through them, there is a goatherd, Bramwell. Lives hard up against them, south of the big road. Your aunt gave him a cheese for something.']], learn: ['goatherd'] },
    { lines: [['quince', "People with a cloak and a pack always know something. Ask them. They want to be asked. It is a lonely thing, to know where a waterfall is."]] },
  ] },
  { id: 'corin', look: 'neighbourC', talk: [
    { lines: [['corin', 'Nine buckets a day. I could dig a ditch and let the water walk by itself. But then who would talk to the well?']] },
    { lines: [['corin', 'It is the best water in the county. Nobody has checked. Nobody has needed to.']] },
    { lines: [['corin', 'I heard something big snoring, out past the last farm in the east. It stopped when I ran. So do not run. Tread softly, and let it snore.']] },
  ] },
];

export const CHILDREN = [
  { id: 'midge', look: 'childA', talk: [
    { lines: [['midge', 'We are playing riders. Otto is the rider. He is not scary, but he is very pleased about it.']] },
    { lines: [['midge', 'You cannot catch me, not between the huts. Nobody can. I have stopped counting.']] },
  ] },
  { id: 'otto', look: 'childB', talk: [
    { lines: [['otto', "I'm the straw rider and you're all supposed to go in a bush! Tansy! In a bush!"], ['tansy', 'Later, Otto. I am on a journey.'], ['otto', 'That is what they ALL say.']] },
    { lines: [['otto', 'The hens have names. That one is Hen. That one is also Hen.']] },
  ] },
  { id: 'wren', look: 'childC', talk: [
    { lines: [['wren', 'I saw a moth as big as my hand. It was going your way. They are all going your way.']] },
    { lines: [['wren', 'If you jump off the fence you can nearly fly. I did it four times. Then I had to sit down.']] },
  ] },
];

/** Read at the four ways out of the village. */
export const SIGNS = {
  east: [['signpost', 'EAST. Sill Bridge, and Kettle Cottage on the far side. The mountains: keep going until the road gives up.'], ['signpost', 'Somebody has scratched underneath: and mind the horses made of straw.']],
  north: [['signpost', 'NORTH. Lanthorn, the city: two miles and a bit. A smaller board says: falls, follow the river, bring a towel.']],
  west: [['signpost', 'WEST. Gull Bench, and the sea. The last word has been painted over and then painted back.']],
  south: [['signpost', 'SOUTH. Dabble Ferry, for those who can pull. The Five Sitters, for those who would like to sit.']],
};
/** Signs that put something on your map. */
export const SIGNED = { north: ['city', 'falls'], west: ['bench'], south: ['ferry', 'sitters'], east: ['bridge'] };

export const VILLAGE_NAMES = { dill: 'Dill Hobday', quince: 'Old Quince', corin: 'Corin Ladle', midge: 'Midge', otto: 'Otto', wren: 'Wren', signpost: 'The signpost' };
