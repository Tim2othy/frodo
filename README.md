# Mothwander

A small open-world fantasy game for the browser, drawn in chunky pixels. You are
Pell, you have a necklace that makes you invisible, and three friends walk behind
you. Far to the east there is a door in a mountain. Nobody makes you hurry.

Mothwander is an original world with its own characters, places and story.

## Play

Download the repository and open `index.html` in Chrome. That one file is the whole
game. It needs no installation, no server and no internet connection.

## Controls

| Action | Keys |
| --- | --- |
| Walk | Arrow keys or WASD |
| Jump | Space |
| Run | Shift |
| Sneak | C |
| Talk, pick apples, sleep, choose | E or Enter |
| Put the moth necklace on or off | N |
| Get on or off the ponies | P |
| Make camp | B |
| Map | M |
| Turn the camera | Drag the mouse, or Q and R |
| Zoom | Mouse wheel |
| Pause, settings, change keys | Esc |

The game saves by itself, in the browser.

## How it plays

- **Go anywhere.** Town is green and safe. The further you go, the barer it gets.
- **The necklace hides you, but it calls moths.** After a while the moths show
  hunters where you are. Take it off and they drift away.
- **Threshers** are scarecrows on straw horses. They are faster than you on foot, and
  they never cross water. Get over the river, get out of sight, or ride.
- **The Creepwood** shuffles closer while you look away.
- **Grubkins** come out at night to steal apples. Jump on them.
- **Apples heal you.** So does sleep. If you are caught, you wake where you last slept.
- **The map** starts with the country around home. You draw the rest by walking.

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
