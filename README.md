# Mothwander

A small open-world fantasy game for the browser, drawn in chunky pixels. You are
Pell, you have a necklace that makes you invisible, and your friends walk behind
you. Far to the east there is a door in a mountain. Nobody makes you hurry.

Mothwander is an original world with its own characters, places and story.

## Play

Download the repository and open `index.html` in Chrome. That one file is the whole
game. It needs no installation, no server and no internet connection.

To play with friends, the game has to be on a website: see [docs/ONLINE.md](docs/ONLINE.md).
Up to four people share a journey and hear each other when they stand close together.

The **Test** button on the title screen puts you straight at one of the main places, with
your friends, ponies, swords and supplies. Nothing you do there is saved.

## Controls

| Action | Keys |
| --- | --- |
| Walk | Arrow keys or WASD |
| Jump | Space |
| Run | Double-tap forward, or hold Shift |
| Talk, pick apples, sleep | E or Enter |
| Choose an answer | 1, 2, 3, or click |
| Strike, once you have a sword | Left click, or F |
| Block | Hold right click, or R |
| Everything else | Q, then point with the walking keys and let go |
| Turn the camera | Drag the mouse |
| Zoom | Mouse wheel |
| Microphone on or off, online | T |
| Pause, settings, change keys, play with friends | Esc |

Q opens a ring of eight choices. You can also click one. Q or Esc closes it.

Only the pause menu stops the game. While you look at the map, the bag or the ring you stand
still, and everybody else does not. You can walk on while people talk.

| | | |
| --- | --- | --- |
| ↖ Menu | ↑ Map | ↗ Eat |
| ← Ponies | | → Bag |
| ↙ Necklace | ↓ Make camp | ↘ Tread softly |

The game saves by itself, in the browser.

## How it plays

- **Go anywhere.** Town is green and safe. The further you go, the wilder and thicker the
  forest gets.
- **The necklace hides you, but it calls moths.** After a while the moths show
  hunters where you are. Take it off and they drift away.
- **Threshers** are scarecrows on straw horses, and they are looking for you. You hear
  them from far off. Get into a thicket, off your pony, and keep still. Once one has
  seen you, only water will save you.
- **Two dry ways over the river:** the bridge, and a raft on a rope further south. You
  pull it across yourself, and no Thresher can follow.
- **No bridge in sight.** The second river, the Mickle, is too deep to wade. There are four ways
  over it, and something is wrong with each. Your friends say what they suspect; you choose.
- **Three ways past the mountains.** Go round by the Gap, far to the south, through deep
  forest. Climb the Cold Stair, a narrow path into the snow; a goatherd knows it. Or find the
  copper door in the mine, and take wood for torches. Rock is too steep to climb anywhere else.
- **Talk to people.** Travellers on the roads tell you about places and put them on your map.
  Farm workers by the road sometimes give you food. Signposts help too.
- **Visit the city.** Lanthorn lies two miles north and one mile west. The mapmaker by the
  square knows a lot, and has a map for you.
- **Riders listen.** If one stops, it heard something. Keep still: it only guesses where you
  are. Big roads have the most riders, bogs almost none.
- **Mind the bog.** Green humps hold you, black peat does not.
- **Wolves** live in deep forest. You hear them first. Stay together, don't run, and light a
  fire or make for open land.
- **You tire.** Run too long and the edges of the picture turn blue.
- **Trolls** sleep by day and look like mossy boulders. Tread softly past them. At night they
  walk about: run, or give them cheese.
- **Goblins** guard one of the bridges over the Mickle. Sneak past by day, or trade for three
  pieces of food. At night they go for your bag.
- **The Creepwood** shuffles closer while you look away.
- **Grubkins** come out at night to steal apples. Jump on them.
- **Fetch your friends first.** Two of them and the ponies are at a cottage over the
  river. It is marked on your map.
- **Find the smith** somewhere south-east of the bridge, and you get swords. Four of you
  can beat three bandits. Nobody can beat a Thresher.
- **Sleep every night.** You get slower and slower without it. Camp out of the wind,
  bring three pieces of firewood, and you wake rested.
- **Eat three times a day.** Everyone eats together: bread, cheese and cake from your
  friends' packs, apples from the trees. Go without, and the bottom of the picture turns
  green.
- **Greenery slows you,** and ponies even more. Bushes push you a little to the side.
- **Apples heal you.** So does sleep. If you are caught, you wake where you last slept.
- **The map** starts with the country around your village and some hearsay. You draw the
  rest by walking.

## Change it

The source is in `src/`. After a change, build `index.html` again with Python 3:

```bash
python3 tools/build.py
```

How the game should work is in [docs/DESIGN.md](docs/DESIGN.md). Notes for coding
agents are in [AGENTS.md](AGENTS.md).

## Thanks

The approach (no engine, no asset files, everything made by code) is inspired by
[Abyssal Garden](https://github.com/Noniv/abyssal-garden) by Maksymilian Dendura. No
code was copied from it.
