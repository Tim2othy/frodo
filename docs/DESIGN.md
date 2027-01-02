# The Long Journey: design

## Philosophy

The world is a fantasy, but inside it things are as they would really be. Goblins are fine.
Things that only exist in video games are not. Before adding something, ask: would this be so if
you stood there?

- **As little on the screen as possible.** No health bar, no names over heads, no markers, no
  messages about what happened elsewhere.
- **You only know what you see and hear.** If a friend dies far away, nobody tells you. If they
  die next to you, their voice stops and they lie there.
- **Distance is real.** You talk to whoever is close. There is no chat with everybody, and
  nobody is moved from one place to another.
- **You are small.** One person doesn't beat three. Get away, hide, or bring friends.

This is not a perfect rule. An exception is fine where playing would suffer a lot without it: the
ring of choices, the words for what E would do, a sign that your microphone is on. Keep each
as small as it can be. The Test menu is for trying things out and stands outside all this.

## The idea

A gentle open world with a few sharp edges. You can go anywhere from the first
minute. The pleasure is walking, looking and talking, and now and then running.

Pell found a necklace of silver moths in a late aunt's teapot. It makes the wearer
invisible. It also calls moths, and something follows the moths. A note from the aunt
mentions a door in the mountain, far to the east. That is all the push there is.

You set out from your house with Tansy. Brindle and Fig are at Kettle Cottage, over the
river, with all four ponies. Fetching them is the sensible first step, but nobody makes
you. Lines of a friend who isn't there are dropped or go to Tansy.

## People

- **Pell**: you. Acorn hat, few words.
- **Tansy**: daisy hat. Decides things, and looks after everyone.
- **Brindle**: the one with the big pack and the three pots. Dry and careful.
- **Fig**: mushroom hat. Says what everyone is thinking.
- **Marrable the Pruner**: keeps the Creepwood in shape with very large shears.
- **Hodge, Wilma, Orrin, Sedge**: neighbours in Puddlewick, each with useful advice.
- **Wendle Clinker**: a smith with four spare swords.
- **Quill**: the hermit at Halfway Hut, who knew the aunt.
- **Ottoline Quire**: the mapmaker in Lanthorn. Old, exact and short-sighted.
- **Ha'penny Joss**: runs a three-person toll that is not a real toll.

## The world

About 7 km from the sea in the west to the mountains in the east, and the same for everybody.
`src/world/plan.js` holds a small sketch of it: one letter for each quarter mile says sea,
farmland, wood, forest, bog or mountain. What has to be in a certain spot is fixed there too,
such as the city, the Mickle and its crossings, and roughly where every stream runs. One
number, `SEED`, grows everything else around that: hills, trees, bends in the roads, farms.
To change the country, change the plan.

| Place | Where | What it is for |
| --- | --- | --- |
| Puddlewick | 0 km | Home. Safe, lit, full of advice |
| Lanthorn | 2 miles north, 1 mile west | The city |
| Gull Bench | 2.2 km west | A view of the sea |
| The Five Sitters | 0.6 km south | Five leaning rocks. Safe to sleep |
| The Sill and its bridge | 0.6 km east | The line threshers can't cross. Three fords, in the north and far south |
| Dabble Ferry | 0.6 km east, 0.6 km south | The other dry way over, by raft, where the river is widest |
| Tattercurtain Falls | 0.7 km north, by the river | A waterfall |
| Kettle Cottage | just over the bridge, by the big road | Brindle, Fig and the ponies wait here. Safe to sleep |
| The Creepwood | 1.2 km east, 0.9 km north | The forest that closes in |
| Clinker Forge | about 1.1 km east, 0.7 km south | Swords. Safe to sleep near |
| The Mickle | about 2.1 km east; from the southern mountains to the sea in the north-west | The river you can't wade. Four ways over |
| Halfway Hut | by the big road, about 2.5 km east | The last safe stop |
| The Grindstones | from 3.6 km east | Mountains, visible from home |
| Tinker's Door | 4 km east and a little north, up a cleft | A copper door into the mine. The necklace opens it |

### The mountains

A crooked range from the north edge of the world to the south edge, with a wall of rock along
its middle. Beyond it the land comes down again. The road to each way leads through the forest.

- **The Gap**, far south, where the range sinks. The long way round: dense forest with wolves
  and trolls, the town of Withy Cross halfway, and goblins in the pass. About four times as
  far as going straight to the mountains.
- **The Cold Stair**, over the top between the mine and the Gap. A narrow zigzag path into the
  snow, where everyone is slower and wolves live. People speak of Bramwell the goatherd, and he
  puts the path on your map.
- **The mine**, slightly north of home. The entrance is hidden in a cleft. Travellers say
  whether you are on the right road to it. Inside it is dark without a torch (one piece of
  wood). So far there are two caves and a rock fall; it does not lead through yet.

Nobody climbs steep rock, and ponies less than people.

### Rivers

- **The Sill** rises on the northern moor, runs close to home and turns south-west to the sea:
  one bridge, one ferry, three fords.
- **The Mickle** lies between home and the mountains, too deep to wade anywhere. At its bank
  you see no bridge. Your friends say what they suspect each way, and you choose, or go
  somewhere else first. No way over is free:

  | From north to south | What it costs |
  | --- | --- |
  | The Long Oak | A fallen tree in old forest: no path, wolves, and trees that stand closer and closer |
  | Ha'penny Camp | A bridge with three bandits who call it theirs |
  | Mickle Gate | The big road's own bridge. Its gate creaks loudly enough to bring riders, and one often waits there: about every second time by day, five times in six at night |
  | Gnawbone Hollow | A bridge with goblins. They sleep by day |

- **Rivers loop and split.** They swing in horseshoes that nearly double back, and keep
  straighter where you cross. Each has its own bends, and here and there it parts round an island
  and comes together again. Never where you cross.
- **Streams** come down out of the mountains and the hills, join one another, and run into
  the two rivers or the sea. Near their spring you can wade them, further down you look for a
  footbridge.

### Lanthorn

A round wall with three gates, 72 houses in crooked streets, a market square and the Great
Lantern, a tower you can steer by at night from as far as home. The city is proud of its four
hundred lamps and less so of its moths.

- **Ottoline Quire**, the mapmaker, lives on the north side of the square, in the house with the
  compass over the door. She has drawn the whole country by asking travellers. She tells you
  about the Mickle and its four crossings, and gives you her map.
- The cheese seller swaps three apples for a loaf and a cheese, once a day.
- You can sleep at the Singed Moth. Nobody camps on the cobbles. No rider comes near.

### Village and farms

Puddlewick has huts, gardens, hens, children who run about by day, and a signpost at each way out.
Farms lie along the roads, most of them between the village and the cottage of your friends. Each
has a house, a barn, a yard and fields of wheat, cabbages or beans. Ripe wheat hides you.

Farm workers hoe, mow and carry baskets from early morning until dusk, and look up when you pass.
Some give you food, once a day.

### Travellers

Up to three people are on the road near you by day, one at night, and hardly anyone in the wilds.
They stop when you come up to them and remember you later. What they tell you is true, they prefer
places you don't know yet, and those places go on your map. When a Thresher comes, they hide in
the bushes, which is also a warning to you.

### Roads

Four roads leave Puddlewick and meet each other on this side of the river. The big one goes
over the bridge and swings north and south several times before it reaches the mountains, so
following it is never the shortest way. Another big one goes to the ferry. Small tracks link
them in the north and south, and some just end. Big roads have two cart ruts and a strip of
grass; tracks are narrow and patchy. Roads wind round hills and avoid bogs where they can,
and curl a little even on flat ground.

### Land

- Hills and round knolls, with valleys between them. Further out the hills are higher and
  some slopes break into ledges.
- Nothing is dead out there, only less looked after. Near home there are meadows, orchards
  and small woods. Toward the mountains the forests are larger, older and darker.
- Woods have levels: scattered trees, light wood, forest, deep forest. One turns into the
  next without an edge.
- Bogs fill some valley floors. Green humps carry you. On the dark peat and in the pools
  between them you sink: eight seconds standing still, fifteen walking. Your friends pull
  you out, which costs a heart and all your breath. Riders hardly ever come near.

- Every kind of tree has a place it likes best: apple trees in orchards near home, oaks in
  meadows, birches at the edge of a wood, firs in the wild and high up, willows by water, and
  now and then a giant in old forest. Each grows in groups, and no two look alike.
- Under them grow ferns, toadstools, brambles, gorse, heather and reeds, each on its own kind
  of ground.
- A bush never stops you. Walk straight at one and you slide round it, up to 0.9 m to the side
  on foot and half as much on a pony.

How fast you get on, compared with a road:

| | On foot | On a pony | A rider |
| --- | --- | --- | --- |
| Thicket | 72% | 48% | 55% |
| Deep forest | 94% | 72% | 68% |
| Bog | 45% | 30% | 25% |

## The necklace

- On: you can't be seen. Colours fade, sound is muffled, and moths gather.
- After about 6 seconds, threshers within 600 m ride to the moths.
- After about 14 seconds there are so many moths that hiding no longer works.
- Off: the moths leave within 22 seconds.

So it is good for a short escape and bad for a long walk.

## Dangers

- **Threshers**: they look for you from the first day.
  - On a big road about one comes each night, and up to three at once when moths gather. By
    day it is a third of that. On small roads and open land there are half as many, in
    forests a third, in bogs nearly none.
  - They patrol the roads and take turnings. You hear their hooves up to 300 m away, louder
    and lower than your ponies', from the side they come from.
  - They hear you too, a little: walking up to 24 m, running 42 m, a gallop 75 m, and a bit
    further when you rustle through bushes. One that hears you stops, listens, and comes
    slowly to where it thinks you are, which is anywhere within 20 m of you. Each further
    sound gives it a new guess. Keep still and it soon rides on.
  - On open ground they see about 95 m by day and 62 m at night: less if you tread softly or
    stand behind trees, more if you gallop.
  - In a thicket they see you only from 4 m if you are on foot. Ponies stick out and give
    you away from 24 m.
  - Once one has seen you, hiding hardly helps, and nothing outruns it: it does 16.5 m/s,
    a galloping pony 13.5, you 7.6. Water is the way out. They never enter it or cross
    the bridge, and the wet parts of a bog stop them too. The necklace buys some seconds.
  - They keep 150 m from Puddlewick.
- **The ferry** is the other way to lose one. Nothing made of straw steps on the stages or
  the raft.
- **Thickets** line the roads on both sides and fill woods and bogs, so there is nearly always
  one within 20 m.
- **The Creepwood**: five seconds deep inside, and a ring of trees starts to close. They
  move when you look away and get bolder with time. Turn back near the edge
  and you get out. From the middle you don't: the trees close, Marrable cuts you free,
  and the wood leaves you alone for good. Ponies refuse to go in.
- **Wolves** live in deep forest: the deeper and wilder, the more of them. Where it is deepest
  a pack finds you about every eleven minutes by day and every five at night.
  - Two howls come first, one answering the other. Then two to four of them pace around you
    at 18 to 30 m, closer where bushes hide you. Some howls mean nothing.
  - Running draws them in, and so does being few, tired or hurt. Four who stay close and walk
    mostly get away without a bite. Alone, or running in the dark, you get one or two.
  - One darts in at a time, after a growl. Swing your sword as it comes: it yelps and runs.
    When two have run, the rest give up. Armed friends stop one now and then.
  - They keep 14 m from a fire and never leave the trees. On foot you can't outrun them, on a
    pony you can, if you have a road.
  - They go by smell, so the necklace doesn't help. They are never killed.
- **Trolls** sleep by day in five to seven dens in the wild country, curled up like mossy
  boulders with a small tree on top. They snore.
  - Running, riding or a sword within 16 m wakes one, and so does bumping into it or walking about
    right beside it. Treading softly doesn't.
  - At night they wander up to 90 m from the den. They see 28 m, half that if you stand still,
    a third in a thicket, and hear you run from 38 m.
  - They do 5.7 m/s: faster than your walk, slower than your run. They turn back 130 m from
    the den, and never enter deep water or a bridge. Both fists go up for a second before a
    blow. Run, and it misses. Being hit costs a heart and throws you a good way.
  - Give one a cheese and it sits down, eats, and lets you be for a day.
  - Ponies throw you off within 12 m of one that is awake.
- **Goblins**: six of them in Gnawbone Hollow, beside the southern bridge over the Mickle.
  - By day they sleep. The track is far enough from the fire to walk past. Running or riding
    within 20 m wakes them, walking within 7 m may.
  - Awake, they stay within 80 m of their fire, and steal one thing each. If you carry nothing
    they pinch, lose interest after nine pinches, and now and then it costs a heart. Two of them
    are faster than you.
  - If you have three things to eat and don't run, one of them speaks to you first. Three
    things buy the bridge for good. So does beating them.
  - What they stole lies on their heap. Take it back once there is peace, or while they sleep.
- **Bandits** hold the northern bridge over the Mickle and call it theirs: pay three apples, run,
  vanish and scare them off, or fight.
- **Grubkins**: packs of three at night. Each steals one apple. Jump on them, or swat them.

You can take three hits. Nothing on screen counts them. After the third you wake where you
last slept, two apples poorer. Nothing else is lost.

## Swords

The smith lends you four short swords. They do nothing to threshers. Left click strikes, and
holding the right button blocks. In a fight you turn to your foe by yourself, and you walk while
you block. Dragging still turns the camera. F and R do the same as the two buttons.

- **Blows** are drawn back first, so you see them coming: bandits take 0.6 seconds, goblins half a
  second, trolls nearly one. A blow misses if you have stepped out of reach when it lands.
- **Blocks**: the first always works. Each one makes the next less sure: 100, 95, 90, 87, 84 percent
  and so on, never below 70. A block no longer counts after a minute. A stopped blow throws off
  whoever struck it. Troll fists count as three blocks. Wolf bites can be blocked too.
- **Everyone else** fights by the same rules, and friends, bandits and goblins also raise their guard
  for a moment. Strike when it is down. Only one at a time goes for the same person.
- **Who starts**: bandits and goblins who chase you attack as soon as they are close, if you have a
  sword. Without one, bandits rob you and goblins steal, as before.

You are small and weak, and so are your friends. The way to fight is to **hit once and run**:

- Whoever is hit falls on their back and needs about a second to get up. Nobody hits them again
  before they stand.
- Your own sword needs 1.2 seconds from one blow to the next. Foes need about as long.
- A foe you hit reels for a second. Use it to get away. Trolls don't reel.
- Bandits and goblins run at different speeds, so running draws them apart.

Every third of your health that is gone counts as one hit, which is one bandit's blow or two from a
goblin. Friends who go down sit out the rest of the fight. In simulated fights, standing there and
striking alone always loses. With blocking it still loses to three bandits six times out of seven.
Hitting and running wins, if you do it perfectly. Four of you beat three bandits if you take part.
A beaten troll never bothers you again, and leaves two cheeses.

## Playing with friends

Friends who join online take the places of the companions. Voices carry 20 metres. See
[ONLINE.md](ONLINE.md).

## One key for the rest

Walking, running, jumping, talking and the sword have keys. Everything else is on a ring of
eight choices behind one key. Walking keys point, two
together for the slanted ones, and letting go chooses. So a quick tap of Q and then up is the
map. Each choice says what it would do now. One that can't be done is dim and says why, and
choosing it still gets you an answer.

**Only Esc stops time.** The map, the bag and the ring are no place to hide: you stand still, the
game goes on behind them, and a blow makes you drop them. Talk doesn't hold you either. Walk on
while somebody speaks, press the talk key for the next line, or go more than about seven metres
further away and they stop. You still get what they wanted to give you, but a question you walk
away from counts as no answer. Bandits and goblins take that badly.

Treading softly lasts until you switch it off, start to run or get on a pony. A small sign
shows that it is on.

## Running

You walk unless you double-tap forward or hold Shift. Fresh, you can run for two minutes.
It takes five minutes to recover fully, and any part of that counts. There is no bar: below
a fifth of your breath the edges of the picture turn a little blue. Worn out, you walk.

## Rest

You have to sleep about once a day. After 13 hours awake you slow down; a night without
sleep costs a quarter of your speed, a second one half. Friends say when they are tired.

Sleep in your bed, at Kettle Cottage, among the Five Sitters, or in a camp. Sleeping heals
you, saves, and lasts until seven in the morning. A full day takes 16 minutes.

A camp takes 30 seconds to make, while you stay near: everyone lays out a mat. How well
you rest there depends on two things.

- **A fire** takes three pieces of firewood. Without one you get half a rest.
- **Shelter** from the wind: bushes, trees or rising ground close by on three sides of
  eight. Without it you lose a fifth. Friends warn you when a spot is open.

## Food

Hunger is shared, and so is food: one thing out of a bag feeds everyone here. Three meals a
day, in the morning, at midday and in the evening, keep everyone fine. Skipping one is
hardly felt. After two the bottom of the picture turns slightly green. After a whole day it
is clearly green, you lose up to a seventh of your speed, and your breath comes back half as
fast. That is the worst of it: nobody starves. Two meals put it right.

Friends say so at mealtimes if nobody has eaten for three hours, once for each meal, and
more often when they are very hungry.

Eating from the ring of choices takes the most sensible thing at hand: the most filling one
that isn't wasted.
Bread keeps you going for seven hours, hard cheese six, seed cake five, an apple two. Sleep
uses up little. Food goes a quarter further beside a fire. If you are hurt, an apple also
heals: you eat one without asking when things are calm.

Tansy sets out with bread and cheese, and Brindle and Fig pack more, so the four of you
start with about two days of food. After that there are apples, and Wilma and Quill, who
give you something once a day when you have almost nothing left.

## Carrying

Your pockets hold six things, the saddlebags 24. Saddlebags are on the ponies, so you need
to stand near one. Each friend's pack holds four, food only, and is at hand while they are
with you. Nothing on screen counts any of it: open the bag to look. Apples come from apple
trees, firewood from other trees when you stand still beside them, each tree once a day.

## Ponies

Button is yours, Duchess is Tansy's, Mister Oats is Brindle's and Gravy is Fig's. They
stay where you get down and wander slowly in a random walk, also while you sleep. Call
them within 70 m and they come. Further off, the map shows where they are.

## The ferry

There is no ferryman. On the raft you pull yourself across, in 18 seconds. If the raft is
on the other side, you haul it over from the stage, in 14. Meanwhile you can walk about on
it, look around and talk. Everyone arrives together:

- Friends always come. They take the rope.
- Ponies come if you ride them, or if they stand within 34 m when you step on the raft.
  They walk ashore by themselves once you are on land.
- The raft waits up to 3.5 seconds for whoever is still on the way.

The raft stays where you leave it. A journey saved in the middle of the river goes on at
the nearest bank.

## The map

An old sheet with torn edges and folds: watercolour for what the land is like, ink on top.
Both fade out where your knowledge ends. It starts with what everyone in Puddlewick knows:
all land between the sea and the Sill for 1300 m north and south of the well, the road to
Lanthorn, the whole Sill with its bridge, ferry and fords, and the land around Kettle
Cottage up to 500 m past the river. In faint ink there is hearsay: the Creepwood, the
mountains, and roughly where the Mickle must be. Nobody at home knows the ways over it.
Names keep clear of each other, and wait until you look closer where there is no room. The smith's
house is a smudge: the guess is up to 190 m off and different in each journey, until you
find the place. A red cross shows where your friends wait and a horseshoe where the
ponies graze, until you fetch them. You draw the rest by walking.

Two calls add more: `map.learn(['forge'])` marks places somebody told you about, and
`map.study()` copies a mapmaker's good map: everything to just past the Mickle with its
crossings, and the main road from there. Camps and trolls are on no map.

## The look

- A picture about 300 lines high, scaled up without smoothing, with dark outlines,
  ordered dithering and few colour steps.
- Trees are grown, not stamped: a trunk forks into limbs, limbs into twigs, and leaves sit
  where they end. The shader bends, twists and bulges every single plant its own way.
- Nights are dark but never black: some moonlight falls through the leaves.
- Warm, soft colours near home; moss, heather and dark firs in the east; lamps and windows
  at night.
- The interface is small, serif and quiet. The map is ink on old paper.

## Ideas for later

- What is behind Tinker's Door.
- A second village.
- Rain and fog.
