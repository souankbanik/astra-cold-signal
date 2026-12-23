# ASTRA · Cold Signal
## Start here on a new PC

**Source handoff for the next developer and AI coding assistant · 18 December 2026**

ASTRA is a browser-based Three.js Team Deathmatch game. The arena is Kestrel Ridge. You can play offline, host a room from a browser, or run the supplied Node.js multiplayer server. **No permanent host has been selected or deployed.** There is no requirement to use the original PC, drive letter, account, hosting link, or AI tool.

For the next coding assistant, open this directory as the workspace. Read this guide, [README.md](README.md), [package.json](package.json), [the game entry](src/main.js) and [the room manager](src/net/rooms.js) before changing the game. The project version in package.json is 1.0.0. “Astra 6.3” in the handoff request refers to the recipient's setup and is not a Node or game version requirement.

### Find your task

| I want to… | Go to |
|---|---|
| Transfer editable files, verify a ZIP or identify what I received | [1 · Transfer](#1-transfer) |
| Get a local game running in a few minutes | [2 · First run](#2-first-run) |
| Play with friends or test multiplayer | [3 · Rooms](#3-rooms) |
| Pick a provider based on what the game needs | [4 · Hosting decision](#4-hosting-decision) |
| Deploy the complete project on Render | [5 · Render](#5-render) |
| Use Railway, a VM, Docker, a temporary tunnel or a static host | [6 · Other hosts](#6-other-hosts) |
| Verify a deployment and plan updates | [7 · Acceptance and updates](#7-acceptance-and-updates) |
| Understand and change the code | [8 · Source map](#8-source-map) |
| Test, package and reproduce assets | [9 · Testing and releases](#9-testing-and-releases) |
| Fix common problems | [10 · Troubleshooting](#10-troubleshooting) |
| Give an AI agent a starting brief | [11 · Next session](#11-next-session) |

## 1. Transfer

**Send `release/ASTRA - Source.zip` to whoever will develop or deploy the game.** Include its companion `.zip.sha256` if available. Extract it to a normal writable folder. Open the inner `ASTRA` directory, the one where `package.json`, `vite.config.js`, `index.html`, `src/`, `public/` and `server/` are siblings. All commands in this guide assume that directory unless indicated. Paths containing spaces should be quoted.

| What you received | What it can do |
|---|---|
| **ASTRA - Source.zip** | Editable client, simulation, server, tests, runtime assets, authoring scripts, available source art and documentation. Rebuild on the new PC. |
| **ASTRA - OpenGame.zip** | Uncompressed static build with index.html at the archive root. Upload it to a compatible static host, or use the CLI from the editable source root as described in [README.md](README.md#release-checks-and-opengame). |
| **ASTRA - Cold Signal.html** | Portable player build. Double-click for offline Solo or online Direct rooms. This file embeds its own assets. |
| **ASTRA - Room Server.zip** | Prebuilt Node server and compiled site. Extract separately and run `node server/start.mjs` or `Start server.cmd` on Windows with Node installed. Its small package.json has no build script. For edits or a source-based deployment, get the source ZIP. |
| **dist/** | Generated browser files. A static host can serve them. The Node room authority lives outside this directory. |
| **Stop ASTRA hosting.cmd** on the old PC | Session-specific process IDs from an earlier local test. Leave this behind. It is excluded from the source handoff. |

If only a runtime ZIP is available, the source links below may be absent. Do not unpack it over an editable checkout. If copying by hand, keep the root files, `src`, `server`, `public`, `tests`, `qa`, `tools` and `art`. Some authoring scripts live under `qa`. Include the lockfiles and hidden `.gitignore`. Copying `src` alone loses the map textures, audio, fonts setup and server.

The source ZIP omits installed dependencies, model caches, build output, the previous Mission/Survival experiment, test recordings, most screenshot outputs and local hosting state. It includes a reference frame used by the HUD test. Cached ground scans may be absent in a Git clone because the repository ignores `art/*.jpg` and `art/*.json`. The browser already has its finished textures in `public`. Keep credentials, provider configuration, personal browser profiles and local tunnels out of the transfer.

To verify the transfer before extracting, run this in the folder containing the two files.

```powershell
$actual = (Get-FileHash -LiteralPath '.\ASTRA - Source.zip' -Algorithm SHA256).Hash
$expected = ((Get-Content -LiteralPath '.\ASTRA - Source.zip.sha256' -Raw) -split '\s+')[0]
$actual -eq $expected
```

Expect `True`. On Linux use `sha256sum -c "ASTRA - Source.zip.sha256"`. A mismatch means the two files are from different builds or the archive changed. Get a matching copy before proceeding.

## 2. First run

Install [Node.js](https://nodejs.org/en/download) **24.x** with npm. Development here used Node 24.21.0, npm 12.0.2 and Windows. Use a current Chrome or Edge browser with WebGL 2 and hardware acceleration. Python, Blender, database services, API keys and hosting accounts are unnecessary for everyday development. The first dependency install needs internet.

Open a terminal in the source root. In Windows Explorer, open the extracted ASTRA directory, type `powershell` in its address bar and press Enter. In macOS or Linux, open a terminal there.

```sh
node --version
npm --version
npm ci
npm test
npm run dev
```

- `npm ci` recreates the local dependency directory from the lockfile. Run it in a fresh checkout. Do not bring another computer's `node_modules`.
- `npm test` starts its own short-lived test servers. Expect the simulation, audio, flight, room and socket tests to pass.
- Open [http://127.0.0.1:5173](http://127.0.0.1:5173). Test **Solo**, then **Multiplayer → Server**. Leave the terminal open while using the game. Stop that process with **Ctrl+C**.
- The dev server is loopback-only. Hot reload is disabled so file edits do not reset a round. Refresh manually after edits. The Vite plugin provides `/rooms` in development and preview.
- If PowerShell reports that npm.ps1 cannot run, substitute `npm.cmd` for `npm` in the commands. No machine-wide policy change is needed.

### Run the production version locally

```sh
npm run build
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). The first command creates `dist/`. The second launches [server/start.mjs](server/start.mjs), which serves that directory and handles multiplayer on the same TCP port. Opening `dist/index.html` directly from disk will break asset loading. Use the portable HTML for file-based play.

| Setting | Default | When to change it |
|---|---|---|
| `PORT` | `4173` | A cloud host normally injects its own value. For a busy local port choose another unused one. |
| `HOST` | `0.0.0.0` | Allows other devices on reachable networks. Use `127.0.0.1` for a private local test or a reverse proxy on the same VM. |
| `NODE_VERSION` | Provider-controlled | Select Node 24.x on the platform. The game itself does not read this variable. |
| `ASTRA_URL`, `CHROME` | Local QA defaults | Used by [qa/browser.mjs](qa/browser.mjs). They do not change the production room endpoint. |

A private test on a different port in PowerShell can use the following after a build.

```powershell
$env:HOST = '127.0.0.1'
$env:PORT = '4280'
npm start
```

Open `http://127.0.0.1:4280`. These overrides remain in that terminal. Open a fresh terminal for a LAN server. On macOS/Linux the one-command equivalent is `HOST=127.0.0.1 PORT=4280 npm start`.

## 3. Rooms

### Server or Direct

| | Server rooms | Direct rooms |
|---|---|---|
| Code prefix | **S** | **P** |
| Match runs on | The Node process serving the website | The room creator's browser |
| Connection | WebSocket at the current host's exact `/rooms` path | PeerJS signaling and WebRTC data channels |
| What to share | Same server address and room code, or the invite link | Same client build and code. Portable copies work. |
| If the room creator leaves | Another connected person inherits room controls. The format's vacancy rules still apply. | Room ends. The browser host must remain open, awake and preferably foregrounded. |
| Internet needed | A LAN-only game can use one local Node server | Internet required for the current signaling setup. Restricted networks may prevent connections. |

The browser automatically chooses the transport when joining from the code prefix. A code locates a room within its service. Two people running separate servers at `localhost` are in separate room pools. The portable HTML cannot join an S room by typing an address. Open that host's URL in a browser. [PeerJS signaling](https://peerjs.com/server/getting-started) is an external dependency for Direct. There is no project-managed TURN relay.

### Play a round

1. Choose **Multiplayer**, enter a callsign and choose **1v1**, **2v2** or **4v4**. Set the target and bot difficulty. On the hosted site choose **Server** for a dedicated match.
2. Click **Create room**. Share the six characters exactly. A friend opens the same site, types the code and selects **Join room**. **Copy invite link** is hidden on file and loopback URLs. A link with `?join=CODE` prefills the field. The guest still confirms the join.
3. Use **Switch team** if space exists. In doubles or squads, the host can select one human name from each team to swap players.
4. The host clicks **Start match**. **Every guest clicks Enter match.** The countdown begins after everyone loads. An initial load taking over 90 seconds returns the group to the lobby. In any active match a late guest takes a bot seat after loading.
5. Use **Tab** for scores or tap the radar on touch. **Esc/P** opens the menu. Solo pauses. Multiplayer keeps running. If the cursor is free, click the arena once to capture it. That click should not fire. Permit pointer lock if asked. Drag to look and use G to fire when capture is unavailable.
6. At match end check the summary. The host can choose Rematch immediately. Guests select Enter match when prompted. The host can reopen the lobby and the server also resets it after about 24 seconds. Leaving an empty room destroys its code.

| Format | Human players | Other seats | Default target |
|---|---:|---|---:|
| Solo | 1 | Three AI teammates and four AI opponents | 40 |
| 1v1 | 1–2 | A bot fills the other seat until a friend joins. | 10 |
| 2v2 | 1–4 | Bots fill open seats on either team. | 20 |
| 4v4 | 1–8 | Fill vacancies with AI, including after a departure while the authority is still running. | 40 |

Host targets are 10, 20, 30, 40 or 50. A match lasts up to eight minutes after a three-second countdown. Each elimination adds one team point. Whiteout activates a capturable relay worth three team points. The [Whiteout scores](README.md#cold-signal-whiteout) depend on the host's score limit. Assists and bonuses affect individual scores. Friendly fire is off. Respawn takes three seconds. A tie at timeout is a draw. The player controls table is in [README.md](README.md).

## 4. Hosting decision

**The simplest full deployment is one Node web service serving both the built site and WebSockets.** No permanent vendor has been chosen. For an Indian group, try a nearby available region such as Singapore and compare the in-game ping with friends on real connections.

| Goal | Suggested route | Important trade-off |
|---|---|---|
| Solo on a PC with no internet | Portable HTML | Works without a server |
| Play with friends tonight | Direct from the portable file | The host browser runs the match |
| Share one Wi-Fi network | Local production Node server | Keep that PC running |
| Public URL, dedicated rooms, minimal setup | Render Web Service or Railway service | Check usage limits, sleep and region before committing |
| More control over region and usage | Linux VM with one Node process and HTTPS proxy | Someone maintains the OS, TLS and process restart |
| Static site only | Cloudflare Pages, Vercel static or similar | Solo and Direct are available. Set VITE_ROOM_SERVER at build time for a separate Node room service. |

**Keep exactly one instance and one Node worker.** Rooms, scores and bots live in an in-memory Map. Separate replicas can route friends to different room pools. Restarting or redeploying loses current rooms. No database is required for this version. Browser settings and records live under `cold-signal.tdm.2` in local storage. A new device, browser profile or domain starts with separate records.

For any provider, use the site root `/`, a single public HTTPS origin, the provider-assigned port, and WebSocket upgrades at **exactly** `/rooms`. The client derives `wss://your-domain/rooms` from an HTTPS page. It uses `ws://` for HTTP. For a separate frontend domain, set VITE_ROOM_SERVER to the public HTTPS origin of the room service before building. Never include credentials in this public setting.

## 5. Render

These steps assume the **full editable source** and a Render account. The source ZIP includes no deployment credentials. Only publish when the owner has chosen the destination and approved the account, visibility and plan.

### A. Prepare the repository

1. Extract the source ZIP. Run section 2. Confirm `npm run build` and `npm start` work.
2. Create a private repository on a Git provider supported by Render, or use one the owner supplies. Open the folder containing the root package.json in GitHub Desktop or your Git client. Publish the extracted project files, not a single ZIP in the repository.
3. Include `src/`, `server/`, `public/`, `index.html`, `package.json`, `package-lock.json`, `vite.config.js` and the docs. Keep `tests/`, `tools/`, `qa/` and original art for future development. Review the staged file list. Exclude dependencies, generated releases, local secrets, temporary test captures and tunnel configuration.
4. Confirm the remote contains `public/art/rook.glb`, `public/art/kestrel-hold.webp`, `public/art/arsenal.webp`, `public/art/pulse.webp`, `public/viewmodel/arc7.mesh`, `public/opposition/korva-occlusion.bin`, `public/terrain/weather.png`, `public/art/cold-signal.webp` and the audio folders. The browser needs real binary files. Case matters on Linux.

### B. Create the service

In the [Render dashboard](https://dashboard.render.com/) choose **New → Web Service**, connect the repository, and choose the branch containing the tested source. Use [Render's web service setup](https://render.com/docs/web-services) and the following values.

| Render field | Value |
|---|---|
| Name | Any available service name, e.g. `astra-cold-signal` |
| Runtime | Node |
| Root directory | Leave empty when package.json is at the repo root. If it is under `ASTRA/`, enter `ASTRA`. |
| Branch | The branch you just verified |
| Region | Closest available region to players. [Render regions](https://render.com/docs/regions) lists Singapore. |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Health check | `/` |
| Node version | Set `NODE_VERSION` to `24.21.0` to reproduce this machine, or use a supported, patched Node 24.x release. [Version selection](https://render.com/docs/node-version) |
| Host and port | Keep default HOST or set `0.0.0.0`. Let Render supply PORT. |
| Instance count | 1. No cluster mode or autoscaling. |
| Plan | Choose explicitly. Free is useful for initial testing if offered for this account. |
| Auto-deploy | Manual is useful when matches are scheduled. A new release can interrupt active rooms. |

Vite is a dev dependency and is needed at build time. No Python, model downloads, `npm run release`, database, publish directory or custom domain is required on Render. The server package's start command serves `dist` after the build.

### C. Verify and share

1. Create the web service. Watch the build and runtime logs. Look for a completed Vite build and **ASTRA | Team Deathmatch**. The printed loopback address is internal. Share the HTTPS address supplied by Render.
2. Open the public URL in a desktop browser. Start a **Server** room. Confirm a code starting with S. Test a second device using a different network. Follow section 7.
3. For a custom domain, first prove the provider URL works, then follow [Render's domain instructions](https://render.com/docs/custom-domains). Recheck the game and WebSocket on the final hostname.

Render supports public [WebSocket connections](https://render.com/docs/websocket). Its [free service policy](https://render.com/docs/free) describes sleeping after 15 minutes without inbound traffic and a possible wake delay of about one minute. Open the page before the group joins. Review [outbound bandwidth](https://render.com/docs/outbound-bandwidth) and your dashboard. Free allowances and plan terms can change. Serving textures and sending frequent match snapshots both consume bandwidth.

## 6. Other hosts

### Same Wi-Fi or LAN

Run `npm run build` and `npm start` from the source root in a fresh terminal. Or use the separate extracted server ZIP and run its launcher. The default server prints one or more network URLs. Choose the address for the adapter connected to the same network as the players. For example, if it prints `http://192.168.1.23:4173`, everyone opens that exact address. Each group uses **Server** and the same S code. Check that local-network access is permitted for Node on that network. Guest Wi-Fi isolation may block device-to-device traffic. Stop the server with Ctrl+C when done.

### Temporary public access from a PC

For a short session with friends, the owner can use a tunnel to the built server. Only do this when the owner wants a public URL. Install and configure [ngrok](https://ngrok.com/docs/start) in the new owner's own account. Never transfer the previous owner's account settings or paste credentials into the game.

In the first PowerShell terminal run the following from the source root after installing dependencies.

```powershell
npm run build
$env:HOST = '127.0.0.1'
$env:PORT = '4173'
npm start
```

Open the loopback URL once to confirm it works. In a second terminal run the following.

```sh
ngrok http http://127.0.0.1:4173
```

Share only the printed public HTTPS URL with intended players. It forwards to the game on this PC. New visitors may see an ngrok landing page. Use **Server** rooms to test the tunnel. Keep the PC awake and both terminals open. Stop the tunnel first with Ctrl+C and then stop Node. The old machine's URL, any room code, account and process IDs are not part of this transfer. Do not tunnel port 5173 or serve the repository directory itself.

### Railway or a similar managed Node host

1. Create a service from the repository and select the folder with the root package.json.
2. Choose Node 24.x. Use `npm ci --include=dev && npm run build` for the build and `npm start` for startup. If a provider has a separate install phase, put `npm ci --include=dev` there and use `npm run build` as the build step.
3. Keep one process and one replica. Bind to `0.0.0.0` and honor the platform PORT. Enable HTTP public networking for that port and use its HTTPS URL. On Railway, use [Generate Domain](https://docs.railway.com/networking/public-networking). Check [current usage and sleep rules](https://docs.railway.com/pricing/free-plan).
4. Confirm WebSocket upgrades work end to end. Do section 7 on the public domain. A provider that can serve the home page but cannot keep a bidirectional connection open for a whole round is unsuitable for Server mode.

### Linux VM, including Oracle Cloud

A VM can run the project with Node and a reverse proxy. The example assumes a Linux system with systemd, Node 24 available at `/usr/bin/node`, Caddy installed, one existing non-root account named `astra`, and a domain controlled by the owner. Adapt paths and usernames. If using Oracle, verify [Always Free eligibility, capacity and idle reclamation](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) for that account. No VM or billing plan is selected here.

1. Place the editable source in `/srv/astra`. Install dependencies and build there as the service user. Run `npm ci --include=dev`, `npm test` and `npm run build`. Check `command -v node` and use that absolute executable in the service file. For a test use `HOST=127.0.0.1 PORT=4173 npm start`. Confirm `curl -I http://127.0.0.1:4173/` returns 200, then stop the test.
2. Save a service unit such as `/etc/systemd/system/astra.service` using the following example.

```ini
[Unit]
Description=ASTRA Team Deathmatch
After=network.target

[Service]
Type=simple
User=astra
WorkingDirectory=/srv/astra
Environment=HOST=127.0.0.1
Environment=PORT=4173
ExecStart=/usr/bin/node /srv/astra/server/start.mjs
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

3. With the VM administrator's permission, run `sudo systemctl daemon-reload` and `sudo systemctl enable --now astra`. Inspect `systemctl status astra` and `journalctl -u astra -n 60`. Ensure the service account can read the built site, runtime modules and game source.
4. Point the chosen domain at the VM. With the owner's permission make public HTTP and HTTPS reach Caddy. Keep the application port local. Put the following in the Caddyfile, replacing the example domain. Preserve existing sites on a shared VM.

```caddyfile
play.example.com {
    reverse_proxy 127.0.0.1:4173
}
```

5. Validate the Caddyfile and reload Caddy. See [automatic HTTPS](https://caddyserver.com/docs/automatic-https) and [reverse proxy support](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy). The same proxy handles the web page, assets and `/rooms`. For another proxy ensure an upgrade request remains a WebSocket request and the path is preserved. Verify section 7. Use `sudo systemctl restart astra` only between rounds. Use `sudo systemctl stop astra` to stop the game service.

### Container hosts

If a host accepts Docker images, this example builds the source in one stage and runs a single Node process in the final image. Save as `Dockerfile` at the source root if you choose this route. It is an optional example, not a tested image. Use a `.dockerignore` excluding `node_modules`, `**/node_modules`, `dist`, `release`, `qa`, `art`, `tools`, `.git` and local environment files to keep the build context small.

```dockerfile
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY index.html vite.config.js ./
COPY tools/delivery-textures.mjs ./tools/
COPY public ./public
COPY server ./server
COPY src ./src
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY src/game ./src/game
COPY src/net ./src/net
COPY src/outpost/layout.js ./src/outpost/layout.js
COPY --from=build /app/dist ./dist
USER node
ENV HOST=0.0.0.0
EXPOSE 4173
CMD ["node", "server/start.mjs"]
```

For a local test use `docker build -t astra-tdm .` and `docker run --rm -p 127.0.0.1:4173:4173 astra-tdm`. On a managed platform use the port it provides and route the public hostname to that same port. No database volume is needed.

### Static hosting only

For a shareable URL with Solo and browser-hosted rooms, build the project and deploy the **contents of dist** at the domain root, with index.html at the top. For example, use [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) with the dist folder. The separate portable HTML can exceed the [single-asset size limit](https://developers.cloudflare.com/pages/platform/limits/). Static hosting does not run `server/start.mjs`. Public static sites default to **Direct** and a P code. Loopback and LAN addresses default to **Server**. Select Server manually on a public Node deployment or configure VITE_ROOM_SERVER when building a static frontend.

## 7. Acceptance and updates

### Before sharing a link

- [ ] Open the exact final HTTPS address on a second device. Check the artwork, sound after a gesture, and the 3D map. A successful home page alone proves only HTTP delivery.
- [ ] Create a **Server 1v1**. Check the S prefix. With one player the start button must be enabled. On a second device using mobile data or another connection, enter the same URL and code. Both players should see both names.
- [ ] Start the round and click Enter match on the guest device. Confirm movement is visible on the other screen, team scores agree, the score display reverses perspective correctly and a player returns after elimination. Hold Tab or tap the radar to check names and ping.
- [ ] Test 2v2 with four human seats. Check host swaps. A bot should take over when a guest leaves.
- [ ] Test 4v4 with one person and seven bots. Join a second person while the match is active. Expect two humans and six bots. Have the guest leave. Expect seven bots and the same running round.
- [ ] Complete a short match with a target of 10. Check complementary results, a clean rematch and a reset score. Confirm records persist in the same browser. Verify mouse lock on entry, after Escape and after returning from another tab.
- [ ] In browser developer tools, Network → WS should show the **Server** connection to `/rooms` upgraded successfully, usually HTTP 101, with incoming frames. A normal HTTP GET to that path does not test multiplayer. Direct mode uses different signaling and data channels.
- [ ] Check the provider's runtime log, CPU, memory and outbound traffic during a real match. Test performance on the weakest client. A game with low frame rate and a game with high network latency need different fixes.

### Maintain and roll back

For a release, record the Git revision or retain the previous source archive, note the current build/start settings, and let active rounds finish. Test changes in a separate checkout or staging service. Do not run a fresh build in the live `dist` directory during a match. Vite can clear it before rebuilding. On a managed host use its release and rollback controls. On a VM keep the prior application, server modules and matching browser build together and switch them as a unit.

After an update, repeat the two-device S-room test. Have players refresh their pages if they kept a tab open. A hard reload on Windows is Ctrl+F5. Roll back to the last working release if the room handshake or a match fails. A rollback cannot restore rooms lost on restart. Static assets and browser history are separate from live match state.

Room codes are invitations, not user accounts or private authentication. Anyone with a reachable site can attempt to create rooms. The game has no account system, persistent matchmaking database or moderation console. Treat this as a private-play build. Before a broad public launch, evaluate capacity, access controls, monitoring and costs. The 64-room code limit is a ceiling, not a measured hosting capacity.

## 8. Source map

| File or directory | Responsibility |
|---|---|
| [index.html](index.html), [src/main.js](src/main.js) | Page structure, entry, menus, loading, active match, pause, match ending, summary and frame loop. |
| [src/interface](src/interface) | `menu.js` manages preferences and records. `lobby.js` runs the room UI. `hud.js` draws scores, radar, tags and feedback. CSS controls desktop and touch layouts. |
| [src/game/signal.js](src/game/signal.js), [src/game/weapons.js](src/game/weapons.js) | Storm timing, capture, overclock and primary and secondary weapon profiles. |
| [src/game/rules.js](src/game/rules.js) | Team sizes, goals, clocks, callsigns, bot seats, radio text and stat fields. |
| [src/game/simulation.js](src/game/simulation.js) | Shared match authority, spawns, scoring, timing and results. Both local play and the room host use these rules. |
| [src/game](src/game) | `input.js` handles mouse lock, gamepad and touch. `player.js` updates movement. `team-ai.js` drives bots. `navigation.js` and `collision.js` use the map layout. `events.js` translates match events for the local player. |
| [src/net/rooms.js](src/net/rooms.js) | RoomHub, seating, ownership, loading barrier, late join, departures, timeout and rematch. |
| [src/net/protocol.js](src/net/protocol.js) | Six-character codes, protocol version, control flags and packed snapshots. |
| [src/net/client.js](src/net/client.js), [src/net/remote.js](src/net/remote.js) | Transport selection, heartbeat, local movement prediction, replay of pending inputs and smoothing of other players. |
| [server/start.mjs](server/start.mjs), [server/ws.mjs](server/ws.mjs) | Static production server and WebSocket upgrade handling. Only dist is served. [vite.config.js](vite.config.js) attaches the same room service for local development. |
| [src/outpost/layout.js](src/outpost/layout.js) | Shared map bounds, building and cover boxes, and spawn points. Other outpost modules build the visual scenery. |
| [src/world](src/world) | Three.js rendering, shared geometry, sky, snow, terrain, postprocessing, shadows, reflections, effects and quality settings. |
| [src/opposition](src/opposition), [src/viewmodel](src/viewmodel) | Animated visible team actors and the first-person rig. Friendly colors are relative to the local player. |
| [src/airlift](src/airlift), [src/reactive](src/reactive) | Opening flyover, animated pennants and local decorative props. Prop movement is cosmetic and can differ between clients. |
| [src/audio/mixer.js](src/audio/mixer.js) | Web Audio routing, positioned effects, score, radio and menu cues. |
| [src/staging](src/staging), [loadouts](src/interface/loadouts.js) | Operator, gear, motion mixer, grip constraints, camera and local presets. See [motion notes](qa/review/motion.md) and [review scripts](qa/staging). |
| [public](public), [src/assets.js](src/assets.js) | Finished textures, meshes, audio and notices. Portable builds map the same URLs to embedded content. |
| [tests](tests), [qa](qa), [tools](tools) | Automated tests, browser and art review harnesses, asset generators and packaging. Some older visual studies are development references. |

**Network flow.** The browser sends controls. The authority advances a fixed 60 Hz simulation and normally sends 20 snapshots per second. The client predicts local movement between updates. In Server mode this authority runs in Node. In Direct mode it runs in the creator's browser. The Three.js renderer stays client-side. No dedicated graphics card is required on the Node host.

**How to change the game without splitting the clients.**

- For a timer or score change, review rules.js, simulation.js, the HUD, summary, lobby selections, tests and README together. Some menu and summary text contains literal defaults.
- For a new networked field, update packing and unpacking in protocol.js, both local and remote simulation paths, and tests. For an incompatible wire-format change, bump `PROTOCOL`, review the Direct room namespace in client.js and distribute matching client and server builds.
- For a map change, edit layout.js and the matching scenery, check every spawn, rebake the site weather mask if necessary and test bot routes. Visual meshes alone do not define gameplay collision.
- For rendering changes, check both teams, both sides of the map, movement and lower graphics presets. For input changes test keyboard/mouse, touch layouts, the scoreboard and focus loss.
- Keep TDM as the active mode. Some historic aircraft tests and scenery refer to extraction or relays. They do not enable a mission. No night-mode selector is wired into this release.

## 9. Testing and releases

Run from the source root. Use the top-level lockfile. The optional narration tool has its own separate dependencies.

| Command | What to look for |
|---|---|
| `npm test` | AI, flight geometry, game rules, timed finish, damage, room state, and separate 2-, 4- and 8-client WebSocket checks. |
| `npm run build` | Vite creates dist including the runtime assets. |
| `npm run dev` | Starts the local dev site. Keep running in a separate terminal for the browser tests. |
| `npm run check:browser` | Solo UI, fast-forwarded round and two browser contexts in a 4v4 room. |
| `node qa/tdm/browser.mjs 2` | Four browser contexts, full roster, swap and bot replacement. Heavy on an 8 GB machine. The test staggers loads and disables audio in this case. |
| `node qa/tdm/audio.mjs` | Render a reproducible stereo mix in the browser. Add `--sniper` for a miss, body kill and headshot, or `--max` to check full game volume. Set ASTRA_PCM to a path to write raw signed 16-bit interleaved stereo at 44.1 kHz. Requires the dev server. |
| `node qa/tdm/combat-take.mjs --sniper` | Capture the same three shots against stationary targets with live game rendering and audio. Requires the dev server and FFmpeg. |
| `node qa/tdm/touch.mjs` | Test the HUD and controls in phone portrait and landscape emulation, including a respawn kit change. Requires the dev server. |
| `node qa/tdm/whiteout.mjs 60 101` | Play 60 seeded AI matches across three difficulties to check relay timing, captures, reloads, spacing and score balance. |
| `node qa/tdm/lock.mjs` | Pointer capture after loading, Escape, a rejected resume and Solo. Uses localhost by default. |
| `node qa/squads/arena.mjs 3 1 40` | Three simulated Operator matches to a target of 40. Use as a tuning signal, not a human playtest. |
| `npm run portable` | Generates the self-contained HTML in release. |
| `node qa/offline.mjs` and `node qa/offline.mjs touch` | Open that file offline in desktop and emulated touch modes. |
| `node qa/tdm/browser.mjs 1 portable` and `node qa/tdm/late.mjs` | Real signaling, separate browsers, late join and rematch. Require internet. |
| `npm run release` | Rebuild notices, dist, portable HTML, uncompressed OpenGame ZIP and the small runtime server ZIP. Run the static audit. Requires Node dependencies and a working `python` command. |
| `npm run check:static` | Parse source modules, resolve relative imports and check the compiled site. Requires dist. |
| `npm run check:release` | Test production Solo, pointer capture, offline file, private rooms, rematch and the extracted room server after a release build. |
| `npm run check:performance` | Measure a 25-second Whiteout with seven bots and a real browser client. Set ASTRA_METRICS to a JSON output path to save the results. |
| `node qa/tdm/package.mjs` | Extract that server ZIP to a temporary folder, check static files and create a WebSocket room. Requires Python. |
| `python tools/handoff.py` | Generate the separate editable source ZIP and SHA-256. Review the archive before transferring. |

Browser tests use Playwright Core. Install Chrome locally. The shared helper [qa/browser.mjs](qa/browser.mjs) accepts `CHROME` and `ASTRA_URL`. Several standalone scripts set a Windows Chrome path or localhost directly. Read those first on a different OS, or adapt their launch paths. The game itself does not depend on those paths. Run one heavy browser test at a time. Automated tests do not measure public internet latency or substitute for real device testing.

The handoff script uses a known file list and extension filters. If you add a new root config, file type, source directory or external dependency, update the script and verify the extracted copy. The runtime archive uses [tools/server-package.py](tools/server-package.py), which includes the compiled site, selected server modules and the installed ws package. Update this list if you change server imports. A freshly generated source ZIP includes the guide. Regenerate the server ZIP with `npm run release` if you also want the latest documentation inside that runtime package.

### Optional asset work

The files in `public/` are already built. Do not regenerate them for deployment. Generators overwrite outputs. Use a separate working copy and inspect changes. The reference Python environment used 3.12. A conventional local virtual environment is sufficient for authoring.

| Task | Where to start |
|---|---|
| Ground maps | `node tools/ground.mjs` uses sharp, the level layout and local scans. Missing scans are fetched from Poly Haven. Keep `qa/review/` available for the preview output. |
| Opponent art | `node qa/opposition/atlas.mjs` and `node qa/opposition/bake.mjs`. Run `node qa/opposition/lod.mjs` for the distance index buffers. Rebuild occlusion and these buffers after changing topology. |
| First-person art | `qa/viewmodel/build.mjs` drives the procedural mesh build. Its full visibility bake calls Python, NumPy and embreex. See `qa/viewmodel/bake.py`. `surfaces.py` and `exposure.py` use NumPy, OpenCV and Pillow. |
| Weapon kit art | `node qa/viewmodel/arsenal.mjs` and `node qa/viewmodel/catalog.mjs`. The latter needs the dev server. |
| Environment probe | Run `node qa/bake-probe.mjs` with the dev server running after a major map or lighting change. |
| Combat foley | `python tools/cold-foley.py` bakes the original effects, then runs `tools/field-mix.py` and `tools/gunshots.py` for the ElevenLabs recordings. Use NumPy, SciPy and FFmpeg with libvorbis. |
| Gunfire and eliminations | Run `python tools/gunshots.py` to rebuild only these five effects from the MP3 and Opus recordings in `tools/field-recordings`. The sources and levels are listed in `gunshots.json`. The Kestrel shot and outdoor echo share a single mono file in the game. |
| Effects and score | `python tools/sound.py` and [tools/score/README.md](tools/score/README.md). The score uses NumPy, SciPy and SoundFile with Ogg Vorbis support. |
| Radio calls | Edit comms in rules.js. In `tools/narration/`, run its own `npm ci`, then `node make.mjs bf_emma` and `python radio.py`. The first run downloads model files. The voice tool is optional. |
| Assets and credits | [art/prompts.md](art/prompts.md), [public/NOTICES.txt](public/NOTICES.txt) and [outpost credits](public/outpost/CREDITS.md). Keep source and license information with transferred work. |

## 10. Troubleshooting

| Symptom | First checks |
|---|---|
| npm cannot find package.json, or there is no build script | Confirm you opened the extracted source root, not its parent, dist or the small runtime package. |
| Install or build fails on a new PC | Confirm Node 24 and the matching package-lock.json. Use `npm ci --include=dev` from the root. Avoid copying OS-specific binaries. Review the first error in the install or build log. |
| Port in use or Vite command lock | Use the existing dev terminal or stop that project process with Ctrl+C. For production choose another PORT. Do not stop unrelated Node programs. |
| Build works locally but Render reports no open port | Check Web Service type, root directory, npm start, HOST and the assigned PORT. The service must remain running. |
| Blank page or missing files | Serve the built site over HTTP or use the portable file. Check browser Network for missing assets and case-sensitive filenames. Serve at the domain root. |
| Home screen works but Create room fails | Check whether the site is static. Select Direct if so. For Server, verify the Node service and exact `/rooms` upgrade on the same domain. Check that the provider has finished waking. |
| Room not found or versions differ | Compare full URLs, prefix, code and exact build. Check for a restart, multiple replicas or a closed Direct host. Create a new room on the same server. |
| Host sees Waiting for players | Every guest must click Enter match and finish loading. On a slow machine reduce graphics quality and close spare browser tabs. The start can time out after 90 seconds. |
| Direct works for one friend but another cannot connect | Keep the host tab open and active. Try a shared Node Server room if WebRTC cannot connect on their networks. |
| Cursor moves outside the game | Open the site in a normal browser tab, grant pointer lock if prompted, then click inside the arena. After Escape use Resume. Refresh a stale client. |
| Slow camera or choppy play | Choose Performance or Auto in Settings. Compare frame rate with Tab’s ping. Low frame rate points to the device. High ping calls for checking the connection and region. |
| Match disappears after an update | Room memory is temporary. All players refresh the matching client and join a newly created code. |
| No sound | Check the speaker icon and game sliders, then interact with the page. Inspect requests for the Ogg files. |
| New art appears in development but not in the shared file | Rebuild dist and regenerate the portable or server release you actually share. An old HTML file never fetches updated art. |

## 11. Next session

Copy the following brief into the next assistant on the receiving PC.

> Open the extracted ASTRA source root and read START_HERE.md, README.md, package.json and the relevant modules. Hosting is undecided. First inspect the actual workspace and preserve local changes. Use the root lockfile and Node 24. Verify a fresh install, tests and production build in a clean copy. Keep offline Solo 4v4, AI backfill for 1v1, 2v2 and 4v4, and both P and S room flows. Preserve pointer-lock recovery. Do not assume the previous machine’s public URL, browser settings, credentials or rooms exist. If asked to deploy, confirm the owner’s selected provider, account, public visibility and cost limits. Keep one long-running Node process on one origin with WebSocket upgrades at /rooms. Test actual guest entry, scoring, leaving and a rematch. Report separately what ran locally, what ran on the public URL, and what remains unverified.

This guide records the current implementation. Provider terms and console labels can change. Check the linked official pages when selecting a plan. No hosting provider, paid subscription, public repository or public deployment is created by this guide or by the source packaging script.
