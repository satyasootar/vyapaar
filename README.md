# Vyapaar

Local multiplayer prototype for Node 24. Run `npm ci` on a fresh checkout, then `npm run dev`. Use the URL Vite prints. The Vite server also hosts Socket.IO, so serving dist as static files alone will not start a game.

## Play a quick table

1. Create a room with a guest name.
2. Open the same URL in a fresh tab for each other guest. Duplicating a tab can copy the original seat. Choose Join with a code, enter a different name and use the six-character room code.
3. Ready every guest. The first guest starts the game. Refreshing the same tab restores its seat while the server is running.
4. Roll, buy or pass, then upgrade up to one business and end your turn. A pass opens an untimed auction. Each eligible player can make one binding bid or fold. Bids must beat the current leader by at least ₹500 in ₹500 increments. Players who cannot meet the minimum are out. The highest bid wins once nobody else can bid. With no bids, the bank keeps the property. Doubles grant a travel permit for a later turn. The turn timer rolls, keeps permits, passes or ends the turn automatically.
5. Highest net worth after six rounds wins. Ties use cash and then cumulative operating profit.

## Implementation

React renders the controls. Three.js draws the landscape and buildings. Node and Socket.IO validate actions and publish room snapshots. The 48 entries in src/board.ts follow PRD v3 section 4 with provisional prices. src/game.ts contains the rules and accepts an injected random source for simulations.

Run `npm test` for simulations and multiplayer checks. Run `npm run build` then `npm run preview` to serve the compiled client with the room server.

## Prototype limits

Keep the server local. Rooms live in memory and are lost on restart. Lobby seats have no departure or host migration yet. No permanent ledger, account system or abuse controls.

The economy includes four sample round markets, portfolio bonuses, saturation, rent, net income, levies, grants, investment discounts and upgrades. Event and civic tiles, Trade Exchange and Transit Interchange currently have no landing effect. Distress automatically sells assets in board order and caps payment at available cash. Sealed auctions, trades, financing, bankruptcy and full card decks remain pending. Simulations cover the implemented subset only.

The board combines Three.js scenery, property art from the supplied illustration, animated vehicles and CSS 3D dice. Select a tile to inspect its details. The active player rolls in the center tray. The auction dialog opens for everyone and can be reopened with View auction. Camera controls, sound, the admin editor and other modes remain pending.


