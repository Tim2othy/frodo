# Playing with friends

Up to four people share one journey. Whoever opens it is Pell. Each friend who joins takes the
place of a companion, in this order: Tansy, Brindle, Fig. When they leave, the companion walks
with Pell again.

1. In the game press Esc, then **Play with friends**. Your link is copied. It stays the same in
   your browser, so friends can keep it.
2. Friends open the link and click **Join your friend**. They appear next to you.

Voices carry 20 metres. They get quieter and duller with distance and come from where the
speaker stands. T turns your microphone off and on. Nothing is recorded, and there is no chat.

## What is shared

| Shared | Each for themselves, so far |
| --- | --- |
| Where everyone is, how they move, ride, strike, block and fall | Bandits, goblins, trolls, wolves and threshers, and fights with them |
| The time of day | Talks, food, hearts, camps, the ferry |
| The country itself: it is the same for everybody | The map and what was found |

Only the host's journey is saved. With friends connected, the menu doesn't pause the game.

## Putting it on Cloudflare

The free plan is enough. `wrangler.jsonc` holds the settings, and Cloudflare builds straight from
GitHub, so nothing has to be installed.

1. In the Cloudflare dashboard open **Workers & Pages**, then **Create**, and import this repository.
2. Keep the name `the-long-journey` and the suggested deploy command `npx wrangler deploy`. Leave the build command empty.
3. The address is then `https://the-long-journey.<your subdomain>.workers.dev`. It never changes, and
   every push to `main` puts the new version there.

The free plan allows 100,000 requests a day, and 20 messages from a player count as one. Four
people who move all the time, with one or two talking, use roughly 13,000 an hour. When it is used
up, online play stops until the next day. Nothing is charged.

## How it works

- `server/worker.js` is the Cloudflare side: one Durable Object for each journey.
- `server/room.js` knows who is who and passes things on. It has no Cloudflare in it, so it can be
  tried in a browser. It stores nothing.
- `src/online/wire.js` is the format of everything that travels. What others send is checked there.
- `src/online/line.js` keeps the connection, `others.js` shows the others a fifth of a second late
  so that they move smoothly, `voice.js` does the voices, and `company.js` ties these together.
- The host's browser holds a secret key, and the code in the link is made from it. So nobody
  else can open a journey under your link.

The connection and the voices are adapted from Gather Island, with its author's leave.
