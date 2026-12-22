# ASTRA · Cold Signal

**Moving this project to another PC or hosting it?** Read [START_HERE.md](START_HERE.md) for the source handoff, clean install, multiplayer setup, Render deployment, alternatives and verification steps. The runtime ZIP contains a built game. Use the source ZIP for development.

An original Three.js Team Deathmatch game set at Kestrel Ridge. One arena, two teams and an eight-minute clock.

## Start playing

Open **release/ASTRA - Cold Signal.html** in desktop Chrome or Edge with WebGL 2 enabled. The HTML includes the game, graphics, music and audio. Solo works offline. Click the difficulty beside **Solo** to cycle Recruit, Operator and Veteran. Play alongside three AI teammates against four opponents. Open **Loadouts** from the top bar or the equipped card. Click your callsign for **Player profile**. Use **Controls** at the bottom for bindings and field notes.

### Loadouts and inspection

Assault starts with the ARC-7, Rush with the VEX-9 and Recon with the Kestrel-M4. Every preset includes the S-12 sidearm and Thermal Pulse. Click those slots for details. All four weapon rows use the match configuration. Fire rate is in rounds per minute and a shorter reload is better.

- **Q / E** or the shoulder buttons cycle presets. **1–3** previews a primary. **Y** toggles comparison with the active weapon.
- **Edit** or **R** opens the preset manager. A name change keeps the stored weapon. Duplicate copies the preview. Save preset stores the preview without changing the active primary. Equip saves and activates it. You can store up to nine presets in this browser.
- Drag the operator or use the right stick to turn. **X** opens inspection. Rotate by dragging, use the wheel or − / + to zoom, or use the right stick and triggers. **Esc** or **B** returns.
- Open Loadouts in a private lobby before launch. On respawn, cycle presets with the wheel, Q / E, shoulder buttons or on-screen arrows. You can also choose a primary directly for this round. The pre-match preference stays intact.
- Set **Camera motion** to zero for static staging and immediate transitions. On a fast launch the last part of deployment runs over the countdown. Press Space, click, tap or press a controller button to skip it. The game never waits for that animation.

See [staging verification](qa/staging/README.md) and [the visual review and measurements](qa/staging/assessment.md).

The operator, weapons and attachments render in real time against the aircraft plate. Staging loads separately from the initial interface. In the offline edition the bytes are already embedded. The preview releases its GPU resources during a match and reloads on return.

### Cold Signal Whiteout

Either team can trigger a 25-second blizzard by reaching the scores below. The host's score limit determines the timing. The room setup and loading screen show the two scores for the selected match.

| Score limit | First Whiteout | Second Whiteout |
| --- | ---: | ---: |
| 10 (default 1v1) | 3 | 7 |
| 20 (default 2v2) | 6 | 13 |
| 30 | 9 | 20 |
| 40 (default 4v4) or 50 | 12 | 26 |

The two relays use opposite ends of the ridge. If the thresholds overlap, the second event waits for the first to end. A win or timeout ends the match immediately.

Watch for the cyan beam at Alpha Yard, Relay Bravo or Generator. Pulse outlines enemies through walls and snow for 4.5 seconds and disrupts nearby enemies in sight. Hold the marked area for four uninterrupted seconds without enemies inside. A capture gives your team three points and instantly recharges Pulse. For ten seconds, Signal Overclock gives the entire team 20% faster fire and 40% faster reload progress. The winning point ends the match immediately.

## Private matches with friends

1. Everyone opens the same version. In the portable edition, choose **Multiplayer**, set a callsign and create a room. The host chooses the size and score limit.
2. Give friends the six-character code. They enter it under **Multiplayer → Join room**. The code selects the right connection type.
3. Choose **Switch team** for a free seat. The host can select one human name on each side to swap them. **Start match** begins loading. Each guest clicks **Enter match**. Everyone enters together after loading.
4. A countdown starts the round. Press **Tab** during play for the scoreboard. On the result screen the host can select **Rematch**. Guests enter when prompted. The same room and teams are retained.

| Format | Humans | Vacant seats | Default target |
| --- | --- | --- | --- |
| 1v1 | 1–2 | A bot fills the other seat until a friend joins. | 10 |
| 2v2 | 1–4 | Bots fill open seats on either team. | 20 |
| 4v4 | 1–8 | Bots fill both teams. Late arrivals take over a bot seat. | 40 |

In every format, bots fill vacancies and replace departing players. Friends can join during play. On a dedicated server the next participant inherits host controls. In Direct mode the host browser runs the match, so closing it ends the room. Keep its tab visible. The multiplayer menu leaves play running.

**Direct** codes start with P. The portable file and public static sites default to Direct. This requires Internet access for [PeerJS signaling](https://peerjs.com/server/getting-started) and working WebRTC data connections. No microphone or camera is used. Some networks cannot establish direct connections. The game does not include a private TURN relay.

**Server** codes start with S. Everyone must open the same running game server URL. Use the server package on a shared network or deploy it to a Node host that supports WebSockets at `/rooms`. On Windows with Node installed, extract the server zip and double-click **Start server.cmd**. Give friends on your local network the printed network address. The 127.0.0.1 address works only on the host computer. No public hosting is bundled.

### Vercel

Use the Vite preset with the project root as the root directory. Vercel builds the game and deploys `api/rooms.js` as a Node function. The `/rooms` rewrite handles WebSocket connections. A regular HTTP request to that path returns 426.

Direct is the default on Vercel. Keep the host tab open for a full match. Server mode is for short tests. Its five-minute connection limit includes time in the lobby, and players routed to different function instances cannot share an in-memory room. If a friend cannot join, create a Direct room and share the new P code. For full-length dedicated matches, run `npm run build` and `npm start` on a persistent Node host.

### Dedicated room service with a Vercel frontend

To keep the game assets on Vercel, deploy the Node service described in [render.yaml](render.yaml). It only needs `npm ci --omit=dev` and `node server/rooms-only.mjs`. Check that `/healthz` returns HTTP 200. Set the Vercel production build variable `VITE_ROOM_SERVER` to the HTTPS origin of the service and rebuild. This is a public address, so never include credentials. The browser opens a secure WebSocket directly to that host at `/rooms`. Remove the variable and rebuild to restore the Vercel-only setup.

Server mode becomes the default when the external origin is configured. The client retries the handshake for up to 105 seconds while the service wakes up. Active matches have no five-minute hosting cutoff. Rooms live in memory, so restarting the process clears them. Deploy when no one is playing. Free usage is subject to the host's monthly quotas.

## Rules and controls

Each opposing elimination gives your team one point. Friendly fire is off. Reach the goal or lead when time expires. Equal scores at timeout result in a draw. Damage assists and precision bonuses increase personal points. You respawn after three seconds. Brief spawn protection ends if you attack, use Pulse or enter a live relay. Your suit recovers health out of danger. Cyan tags identify your team. Enemies show on the radar when firing or disrupted.

| Action | Keyboard and mouse | Controller |
| --- | --- | --- |
| Move / look | WASD / mouse | Left / right stick |
| Fire / aim | Left click / hold right click | RT / LT |
| Toggle aim | X | LT with Toggle aim enabled |
| Sprint / slide | Shift in any direction / C while sprinting | Full stick or LS / B |
| Cancel slide | C again or Space | B again or A |
| Crouch / jump | C or Ctrl / Space | B / A |
| Reload / thermal Pulse | R / Q or E | X / LB |
| Primary / sidearm | 1 / 2 or mouse wheel | Y to swap |
| Melee, including mid-reload | V or F | RB |
| Choose next primary while respawning | 1 / 2 / 3 | D-pad left / down / right |
| Scores / menu | Hold Tab / Esc or P | View / Menu |

If the browser blocks pointer lock, drag to look and hold G to fire. Strike or draw your pistol to cancel a reload. You keep the rounds left in each magazine.

On touchscreens, use the left stick to move and the right side to look. Push the stick fully in any direction to sprint. Tap Slide during a sprint, then tap it again or jump to cancel. Slide on Fire to adjust your view. Tap the radar to show scores and tap again to close. Use Swap and Strike during a fight. Tap a weapon during respawn to change the primary for that round. Landscape is recommended.

## Development

Node 24 was used for development. Install dependencies with `npm ci`. Run `npm run dev` for the local development site with WebSocket rooms. Run `npm test` for simulation, AI and live socket tests. Use `npm run build` then `npm start` for the production server, or `npm run portable` for the standalone HTML. PORT defaults to 4173. HOST defaults to 0.0.0.0 for shared-network play. Production build files are in dist.

Use `node qa/tdm/solo.mjs` or `node qa/tdm/browser.mjs 4` with the dev server running. The latter starts separate browser contexts. `node qa/tdm/browser.mjs 1 portable` runs a direct two-browser test from the file. The four-renderer 2v2 test needs more graphics memory and disables audio to reduce resource usage. QA scripts assume a Windows Chrome installation. The gameplay simulation runs at 60 Hz. A shared room authority sends 20 snapshots per second with local prediction, input replay, and interpolation for remote players. Small environmental props are cosmetic and simulated locally.

## Release checks and OpenGame

Use Node 24 and Python 3. Run `npm run release` to refresh the production files, audit the static build and write the offline HTML, static ZIP and room server ZIP under `release/`. Run `npm run check:release` with desktop Chrome installed. Run `npm run check:performance` separately for a 25-second in-game storm measurement. The project uses JavaScript without a TypeScript configuration. The static check parses the modules, resolves local imports and checks the release files. Run `python tools/handoff.py` for an editable source archive. Room protocol v2 requires matching client and host builds.

With the development server running, use `node qa/tdm/overlays.mjs` to exercise dynamic resolution and check the count of every lit and empty ammo mark at three screen sizes. Use `node qa/tdm/touch.mjs` for touch controls. Auto can shrink the 3D viewport within the existing frame buffer on slower devices. The HUD stays at its own resolution. The performance test reports the active 3D width and whole-machine CPU usage alongside frame intervals and garbage collection.

The OpenGame package contains the contents of `dist/` with an uncompressed root `index.html`. Solo needs no accounts. Direct rooms need Internet access and WebRTC. For the CLI, use the source root containing `opengame.json`. The first two commands are safe local checks. Run the last one only to upload a preview.

```powershell
npx.cmd --yes @opengamehq/cli@0.13.31 check . --human
npx.cmd --yes @opengamehq/cli@0.13.31 deploy . --wait --dry-run
npx.cmd --yes @opengamehq/cli@0.13.31 deploy . --wait
```

Check the hosted preview, then use the release flow to publish and submit to **Shooter & Survival** if eligible. Review the [jam rules](https://opengame.io/rules) before submitting.

See public/NOTICES.txt for materials, fonts and open source credits, art/prompts.md for the generated backgrounds, and tools/score for the music source. No assets from the reference game are distributed.
