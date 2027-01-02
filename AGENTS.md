# Guide for coding agents

Read [docs/DESIGN.md](docs/DESIGN.md) before changing how the game plays, and its section on
philosophy before adding anything the player sees or hears.

## Ground rules

- The game is called The Long Journey. Inside the code it still has its old name, `mothwander`,
  also where journeys are stored: leave that alone, or saved journeys are lost.
- It is an original work. Names, characters, places, plot and art are its own.
  Don't bring in material from existing books, films or games.
- The player is always Pell, except for friends who join online: each takes over a companion
  (`party.self`). `party.friends` are only the companions this browser moves; figures of other
  players are in `company.others`. Companions can also be elsewhere, so check `#present(who)` in `game.js` before one speaks.
- Nothing forces a route. Story reacts to what the player does.
- The look is low-resolution pixelated 3D: simple flat-shaded shapes, few colours,
  no photo textures, no realism.
- Everything is made by code. No image, model, font or sound files.

## Stack

- Plain JavaScript ES modules and WebGL2. No engine, no packages, no Node.
- Online play runs on Cloudflare, which deploys from `wrangler.jsonc` by itself. The game must keep
  working alone from disk. See [docs/ONLINE.md](docs/ONLINE.md).
- `tools/build.py` puts `src/` into one `index.html`, which must open straight from
  disk. Never edit `index.html` by hand. Commit it with the source it was built from.
- The build joins all modules into one script. Top-level names must be unique across
  files, and only named imports and exports work. The build stops on a clash.
- Chrome is the target. Safari is not supported.

## Where things go

| Path | What is in it |
| --- | --- |
| `src/content/talk.js` | Every line anyone says, and the choices |
| `src/world/land.js` | The shape of the world, as pure functions of position: height, river, woods, bogs |
| `src/world/plan.js` | The plan of the country: a sketch in letters, fixed spots, the courses of the streams, and the one seed |
| `src/world/range.js`, `caves.js` | The mountains and the ways through; the caves, a piece of land far outside the map |
| `src/content/mountains.js` | Withy Cross, the goatherd, and what is said about the mine |
| `src/systems/testing.js` | The spots of the Test menu |
| `src/world/country.js` | Grows the country from the plan: crossings, roads, places, farms, troll dens |
| `src/world/rivers.js` | The Mickle and the streams, and the picture of water and fields for the shader |
| `src/world/lines.js` | Long winding lines, and finding the closest one. Roads and rivers use it |
| `src/world/farms.js`, `city.js` | Where farms, fields, streets and gates are |
| `src/world/roads.js` | Finds ways over the land, and answers how far the closest road is |
| `src/world/going.js` | How much greenery and bog slow you down |
| `src/world/cityfurnish.js`, `citymodels.js` | What is built in the city, only when you are near; the shapes |
| `src/world/walls.js` | Houses you can enter, and round walls with gaps |
| `src/world/places.js` | Named places, your house, huts and lamps |
| `src/world/cover.js` | Thickets, and how well a spot hides you |
| `src/world/trees.js`, `undergrowth.js` | How trees, bushes, ferns, reeds and flowers grow |
| `src/world/models.js`, `raft.js` | Shapes of huts, rocks and landmarks; of the ferry |
| `src/world/hollow.js` | The goblins' camp |
| `src/content/village.js`, `farm.js`, `road.js`, `city.js` | What neighbours, farm workers, travellers and city people say |
| `src/world/village.js`, `farmyard.js`, `crops.js` | Gardens and signposts; houses, barns and yards; what grows in rows |
| `src/actors/looks.js`, `chores.js`, `stroll.js` | How extra people look, what they hold while working, how they walk |
| `src/systems/villagelife.js`, `farmhands.js`, `travellers.js` | People who go about their own business. `#company()` in `game.js` lists them |
| `src/systems/hearsay.js` | What people know about places, and how far off they are |
| `src/content/trouble.js` | What is said about trolls, goblins and the bandits' bridge |
| `src/world/scatter.js`, `furnish.js` | What grows where; what is placed by hand |
| `src/world/terrain.js` | Land tiles, fine when near and coarse when far |
| `src/actors/` | Figures, the party's movement, and the ponies |
| `src/systems/` | Rules: clock, sleepiness, hunger, camp, bag, mire, necklace, threshers, wolves, Creepwood, ferry, bandits, trolls, goblins, fights, sound, saving |
| `src/gfx/` | Renderer, shaders, sky colours |
| `src/systems/skirmish.js`, `guard.js` | Fights, blow by blow, for everybody; how sure a block is |
| `src/online/` | Playing with friends: the connection, other players' figures, voices |
| `server/` | The meeting place for friends: `room.js` the rules, `worker.js` the Cloudflare side |
| `src/actors/tumble.js` | Falling over and getting up |
| `src/systems/choices.js` | What the eight choices of the ring would do now, and why not |
| `src/systems/citizens.js` | People in the streets of the city |
| `src/ui/` | HUD, dialogue, menus, the ring of choices, the map |
| `src/ui/map/` | Parts of the map: what you know, the watercolour, ink, icons, lettering, paper |
| `src/game.js` | Wires the systems together. Put rules in a system, not here |

## Conventions

- Units are metres. `x` grows east, `z` grows south, `y` is up. Water lies at 0.
- Headings are `atan2(dx, dz)`; models face `+z`.
- Roads, rivers and fields reach the land shader as two pictures, made by `Roads.paint` and
  `paintWater`. The shader knows no positions of its own.
- There is one country for everybody, grown from `SEED` in `plan.js`. The same seed must always
  give the same land, so world code uses `createRng`, `hash2` and the noise functions with
  `LAND.salt`. Only creatures use `Math.random`. Saves from another seed start again at home. If
  your change moves rivers or roads, count up `EDITION` in `plan.js`, which does the same.
- Places move when a country is laid out (`settle`). Read `placeById(...)` when you need
  it, never at the top of a file. Put things next to a place with `beside(place, side, out)`.
- After a change to `land.js`, `roads.js` or `country.js`, try many seeds, not one.
- Draw repeated things through one `Batch`. Avoid new draw calls per object.
- `sway` above 1.5 marks grass: it gets flat light and no outline.
- Plants come in three levels of detail, and the shader bends each one differently (`WARP`).
  The densest forest draws about 850,000 triangles. Keep it under 900,000.
- Things near a point (`solidsNear`) have `solid`, a radius nobody enters, or `soft`, a radius
  within which a bush turns you aside. Check which one you mean.

- Only `pause` stops the game, and not while friends are connected. `#play` runs behind the map, the bag, the ring and every talk, so
  nothing may rely on the world standing still. Give `#say` the person who talks if they stay behind.

## Checking a change

1. Build, then open `index.html` in Chrome. Shader errors stop the game and show on
   the title screen.
2. `window.mothwander` is the running game. In the console:
   - `mothwander.party.moveTo(1180, -880)` goes to the Creepwood
   - `mothwander.placeById('forge')` says where a place is in this country
   - `mothwander.grow(7)` lays out the country of seed 7, to compare. Players always get `SEED`
   - `mothwander.land.roads.list` holds the roads
   - `mothwander.clock.hour = 23` makes it night
   - `mothwander.update(1 / 60)` in a loop runs time forward
3. Look at it by day (hour 12) and at night (hour 23).
