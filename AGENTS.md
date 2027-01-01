# Guide for coding agents

Read [docs/DESIGN.md](docs/DESIGN.md) before changing how the game plays.

## Ground rules

- Mothwander is an original work. Names, characters, places, plot and art are its own.
  Don't bring in material from existing books, films or games.
- The player is always Pell. Friends follow; they are never controlled directly. They can
  also be elsewhere, so check `#present(who)` in `game.js` before one speaks.
- Nothing forces a route. Story reacts to what the player does.
- The look is low-resolution pixelated 3D: simple flat-shaded shapes, few colours,
  no photo textures, no realism.
- Everything is made by code. No image, model, font or sound files.

## Stack

- Plain JavaScript ES modules and WebGL2. No engine, no packages, no Node.
- `tools/build.py` puts `src/` into one `index.html`, which must open straight from
  disk. Never edit `index.html` by hand. Commit it with the source it was built from.
- The build joins all modules into one script. Top-level names must be unique across
  files, and only named imports and exports work. The build stops on a clash.
- Chrome is the target. Safari is not supported.

## Where things go

| Path | What is in it |
| --- | --- |
| `src/content/talk.js` | Every line anyone says, and the choices |
| `src/world/land.js` | The shape of the world, as pure functions of position |
| `src/world/places.js` | Named places, your house, huts and lamps |
| `src/world/cover.js` | Thickets, and how well a spot hides you |
| `src/world/models.js` | Shapes of trees, huts and landmarks |
| `src/world/scatter.js`, `furnish.js` | What grows where; what is placed by hand |
| `src/world/terrain.js` | Land tiles, fine when near and coarse when far |
| `src/actors/` | Figures, the party's movement, and the ponies |
| `src/systems/` | Rules: clock, sleepiness, camp, bag, necklace, threshers, Creepwood, bandits, fights, sound, saving |
| `src/gfx/` | Renderer, shaders, sky colours |
| `src/ui/` | HUD, dialogue, menus, the ink map |
| `src/game.js` | Wires the systems together. Put rules in a system, not here |

## Conventions

- Units are metres. `x` grows east, `z` grows south, `y` is up. Water lies at 0.
- Headings are `atan2(dx, dz)`; models face `+z`.
- The road, lane and river formulas exist twice: in `land.js` and in `LAND` in
  `shaders.js`. Change both.
- The world uses fixed seeds, so it is the same for everyone. Creatures use
  `Math.random`.
- Draw repeated things through one `Batch`. Avoid new draw calls per object.
- `sway` above 1.5 marks grass: it gets flat light and no outline.

## Checking a change

1. Build, then open `index.html` in Chrome. Shader errors stop the game and show on
   the title screen.
2. `window.mothwander` is the running game. In the console:
   - `mothwander.party.moveTo(1180, -880)` goes to the Creepwood
   - `mothwander.clock.hour = 23` makes it night
   - `mothwander.update(1 / 60)` in a loop runs time forward
3. Look at it by day (hour 12) and at night (hour 23).
