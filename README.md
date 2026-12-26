# Vyapaar

A 3D multiplayer board game about building a business empire across India. Two to eight people play in the browser: buy businesses, watch them rise from bare ground, collect rent, trade, bid and borrow.

![The Vyapaar start screen, with the board on a teal cloth](docs/landing.jpg)

## Quick start

You need [Node.js](https://nodejs.org) 24 or later.

```
npm ci
npm run build
npm start
```

Open http://localhost:3000, enter a name and start a table. Send the invite link to the other players, or have them enter the table code.

To try it alone, open the address in two windows and join your own table from the second. Each tab holds its own seat, and refreshing keeps it.

## How to play

![A match in progress on the 48-tile board](docs/match.jpg)

Everyone starts with ₹55,000. On your turn:

1. **Roll and move.** Passing Bazaar Gate pays ₹3,500. Doubles earn a travel permit, which lets you move one tile more or less on a later roll.
2. **Buy or auction.** Land on a free business to buy it. If you pass, everyone can bid for it.
3. **Collect.** Rivals who land on your business pay rent. Every business also earns income at the end of each round.
4. **Build.** Upgrade one business each turn, up to level 3, for higher rent and income.
5. **Deal.** Trade with other players, or borrow against your businesses.

Three different sectors on one side of the board earn 12% more, and transport links earn more together. Net worth is your cash plus the value of your businesses, minus what you owe.

![Alappuzha at level 3, with its rent and upgrade details](docs/business.jpg)

### Modes

| Mode | How it is won | Rounds |
|---|---|---|
| Capital Race | Highest net worth after the last round | 10 (6 to 20) |
| Quick table | Capital Race with shorter timers | 6 (4 to 8) |
| Last Empire | Rent rises 40% every round. Be the last one who can pay | 16 (8 to 24) |
| Regional Dominance | First to own a large, varied empire at the end of a round | 12 (8 to 24) |

There are two boards: Bharat with 48 tiles, and Chhota Bazaar with 24 for shorter games.

### Graphics and sound

Settings has three graphics levels. Medium is the default on computers and Low on phones. High needs a dedicated graphics card. Without WebGL, the game shows the board as a list and stays playable. Music, effects and ambience have separate volumes.

## Development

| Command | What it does |
|---|---|
| `npm run dev` | Runs the game on port 3000 and reloads as you edit. Tables are kept in memory |
| `npm test` | Runs the rules tests, 480 simulated matches and the server tests |
| `npm run build` | Checks types and builds the client into `dist` |
| `npm start` | Serves the built game and saves tables to disk |

| Variable | Default | Used by |
|---|---|---|
| `PORT` | `3000` | `npm start` |
| `DATA_DIR` | `./data` | `npm start`, for the SQLite file |
| `VYAPAAR_DB` | in memory | `npm run dev`, to keep tables in a file |

### How it works

The server owns every rule. Browsers send commands, and the server checks them, saves the table and sends each player only what they are allowed to see. It also sends typed events, which the browser plays in order as dice, movement, construction and sound.

Built with React, Three.js (React Three Fiber), Socket.IO, Vite and Node's built-in SQLite.

| File | What it holds |
|---|---|
| `src/board.ts`, `src/cards.ts` | Tiles, prices and cards, plus the board checker |
| `src/game.ts` | Every rule |
| `src/server.ts`, `src/start.ts` | Tables, seats, saving and the web server |
| `src/net.ts` | The browser's connection and event queue |
| `src/kit.ts` | Buildings and vehicles made from simple shapes, and how they grow |
| `src/Scene.tsx`, `src/World.tsx`, `src/fx.tsx` | The 3D board, landscape and effects |
| `src/camera.ts`, `src/quality.ts`, `src/sound.ts` | Camera, graphics levels and generated audio |
| `src/Hud.tsx`, `src/style.css` | Panels and controls |

To change the board, edit `src/board.ts`. A board is a square loop of 24 to 72 tiles, in a multiple of four, and `npm test` reports what is wrong with an invalid one.

## Hosting

A `Dockerfile` is included. It has not been tested yet.

```
docker build -t vyapaar .
docker run -p 3000:3000 -v vyapaar:/data vyapaar
```

- Run **one** instance. Live tables are held by that process and saved to `DATA_DIR`, so a restart resumes them.
- Choose a host that stays awake, supports WebSockets and has a persistent disk. Put HTTPS in front of it.
- Behind a proxy, the join limit of 60 tries a minute counts all players as one address. Change it in `src/server.ts` if needed.
- `/health` answers `ok`.

## Status

Playable from lobby to results. Not built yet: a board editor, rectangular boards, and prices tuned from real playtests.

The design comes from the [product requirements](Vyapaar-3D-PRD-v3.md) and the [board reference](Refined%20VYAPAAR%20board%20with%20freight%20hub.png). The game differs from them in these ways:

- The camera is tilted, with a view-from-above button, so you can see buildings rise.
- The build-and-trade phase lasts 25 seconds, not 12, which was too short to answer a trade.
- Rent climbs each round in Last Empire. At the original prices, simulated players never went bankrupt.
- Tables are saved in SQLite, not PostgreSQL and Redis.

## Credits

The models, textures, music and sound effects are generated by the code in this repository. The fonts, Rozha One, Khand and Mukta, use the SIL Open Font License.
