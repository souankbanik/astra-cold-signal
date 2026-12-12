# ASTRA · Cold Signal

**Moving this project to another PC or hosting it?** Read [START_HERE.md](START_HERE.md) for the source handoff, clean install, multiplayer setup, Render deployment, alternatives and verification steps. The runtime ZIP contains a built game. Use the source ZIP for development.

An original Three.js Team Deathmatch game set at Kestrel Ridge. One arena, two teams and an eight-minute clock.

## Start playing

Open **release/ASTRA - Cold Signal.html** in desktop Chrome or Edge with WebGL 2 enabled. The HTML includes the game, graphics, music and audio. Solo works offline. Click the difficulty beside **Solo** to cycle Recruit, Operator and Veteran. Play alongside three AI teammates against four opponents.

## Private matches with friends

1. Everyone opens the same version. In the portable edition, choose **Multiplayer**, set a callsign and create a room. The host chooses the size and score limit.
2. Give friends the six-character code. They enter it under **Multiplayer → Join room**. The code selects the right connection type.
3. Choose **Switch team** for a free seat. The host can select one human name on each side to swap them. **Start match** begins loading. Each guest clicks **Enter match**. Everyone enters together after loading.
4. A countdown starts the round. Press **Tab** during play for the scoreboard. Return to the room after a match to play again.

| Format | Humans | Vacant seats | Default target |
| --- | --- | --- | --- |
| 1v1 | 1–2 | A bot fills the other seat until a friend joins. | 10 |
| 2v2 | 1–4 | Bots fill open seats on either team. | 20 |
| 4v4 | 1–8 | Bots fill both teams. Late arrivals take over a bot seat. | 40 |

In every format, bots fill vacancies and replace departing players. Friends can join during play. On a dedicated server the next participant inherits host controls. In Direct mode the host browser runs the match, so closing it ends the room. Keep its tab visible. The multiplayer menu leaves play running.

**Direct** codes start with P. The portable file uses Direct automatically. This requires Internet access for [PeerJS signaling](https://peerjs.com/server/getting-started) and working WebRTC data connections. No microphone or camera is used. Some networks cannot establish direct connections. The game does not include a private TURN relay.

**Server** codes start with S. Everyone must open the same running game server URL. Use the server package on a shared network or deploy it to a Node host that supports WebSockets at `/rooms`. On Windows with Node installed, extract the server zip and double-click **Start server.cmd**. Give friends on your local network the printed network address. The 127.0.0.1 address works only on the host computer. No public hosting is bundled.

### Vercel

Use the Vite preset with the project root as the root directory. Vercel builds the game and deploys `api/rooms.js` as a Node function. The `/rooms` rewrite handles WebSocket connections. A regular HTTP request to that path returns 426.

Direct is the default on Vercel. Keep the host tab open for a full match. Server mode is for short tests. Its five-minute connection limit includes time in the lobby, and players routed to different function instances cannot share an in-memory room. If a friend cannot join, create a Direct room and share the new P code. For full-length dedicated matches, run `npm run build` and `npm start` on a persistent Node host.

### Dedicated room service with a Vercel frontend

To keep the game assets on Vercel, deploy the Node service described in [render.yaml](render.yaml). It only needs `npm ci --omit=dev` and `node server/rooms-only.mjs`. Check that `/healthz` returns HTTP 200. Set the Vercel production build variable `VITE_ROOM_SERVER` to the HTTPS origin of the service and rebuild. This is a public address, so never include credentials. The browser opens a secure WebSocket directly to that host at `/rooms`. Remove the variable and rebuild to restore the Vercel-only setup.

Server mode becomes the default when the external origin is configured. The client retries the handshake for up to 105 seconds while the service wakes up. Active matches have no five-minute hosting cutoff. Rooms live in memory, so restarting the process clears them. Deploy when no one is playing. Free usage is subject to the host's monthly quotas.

## Rules and controls

Each opposing elimination gives your team one point. Friendly fire is off. Reach the goal or lead when time expires. Equal scores at timeout result in a draw. Damage assists and precision bonuses increase personal points. You respawn after three seconds. Brief spawn protection ends if you attack or use a pulse. Your suit recovers health out of danger. Cyan tags identify your team. Enemies show on the radar when firing or disrupted.

| Action | Keyboard and mouse | Controller |
| --- | --- | --- |
| Move / look | WASD / mouse | Left / right stick |
| Fire / aim | Left / right click | RT / LT |
| Sprint / slide | Shift / C while sprinting | Left stick click / B |
| Crouch / jump | C or Ctrl / Space | B / A |
| Recharge / disrupt | R / Q | X / LB |
| Scores / menu | Hold Tab / Esc or P | View / Menu |

On touchscreens, use the left stick to move and the right side to look. Slide on Fire to adjust your view. Tap the radar to show scores and tap again to close. Landscape is recommended.

## Development

Node 24 was used for development. Install dependencies with `npm ci`. Run `npm run dev` for the local development site with WebSocket rooms. Run `npm test` for simulation, AI and live socket tests. Use `npm run build` then `npm start` for the production server, or `npm run portable` for the standalone HTML. PORT defaults to 4173. HOST defaults to 0.0.0.0 for shared-network play. Production build files are in dist.

Use `node qa/tdm/solo.mjs` or `node qa/tdm/browser.mjs 4` with the dev server running. The latter starts separate browser contexts. `node qa/tdm/browser.mjs 1 portable` runs a direct two-browser test from the file. The four-renderer 2v2 test needs more graphics memory and disables audio to reduce resource usage. QA scripts assume a Windows Chrome installation. The gameplay simulation runs at 60 Hz. A shared room authority sends 20 snapshots per second with local prediction, input replay, and interpolation for remote players. Small environmental props are cosmetic and simulated locally.

See public/NOTICES.txt for materials, fonts and open source credits, art/prompts.md for the generated backgrounds, and tools/score for the music source. No assets from the reference game are distributed.
