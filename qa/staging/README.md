# Staging capture and verification

Use Node 24, installed project dependencies, Chrome and FFmpeg. Run from the repository root. Run browser jobs one at a time, with no recording during measurement. The tests use fresh browser contexts. No uploaded builds or real player credentials are needed.

## Developer checks

Start Vite with `npm run dev -- --port 5181`. In a separate PowerShell window run the following.

```powershell
$env:ASTRA_URL='http://127.0.0.1:5181'
node tools/motion-check.mjs
node qa/staging/ux.mjs $env:ASTRA_URL
node qa/staging/grip.mjs $env:ASTRA_URL grip
node qa/staging/entry.mjs
node qa/tdm/touch.mjs
node qa/tdm/overlays.mjs
```

The motion check verifies loop endpoints and proxy-bone steps. It cannot detect glove penetration. The UX check starts from a legacy preference record and uses a simulated controller. The entry check exercises hot launch and resource recycling. The touch test emulates Chrome mobile viewports. Also try a physical controller and mobile GPU before shipping.

To update gear art run `node qa/viewmodel/catalog.mjs` against that development server. The transparent images in public/art come from the same geometry and a separate Pulse model. Restart Vite if adding new files to the ignored art folder. Regenerate the baked gestures with the Blender command in [staging-takes.py](../../tools/staging-takes.py). See the [motion audit](../review/motion.md) for the three retargeted idles. Runtime playback does not require Blender or the source motion archives.

## Production checks

```powershell
npm test
npm run release
npm run check:release
node qa/tdm/browser.mjs 1 portable
$env:ASTRA_METRICS='release/review/storm.json'
npm run check:performance
npm run preview -- --host 127.0.0.1 --port 5182 --strictPort
```

With preview running, use another window for production captures.

```powershell
$preview='http://127.0.0.1:5182/'
node qa/staging/quality.mjs $preview
node qa/staging/bench.mjs after $preview
node qa/staging/look.mjs staging $preview
node qa/staging/orbit.mjs rotation $preview
node qa/staging/contact.mjs $preview
node qa/staging/sequence.mjs $preview field
node qa/staging/clips.mjs field
```

The grip check adds an observer after the Vite arm solver in a separate browser context. It measures wrist flexion and target error from live bone transforms. Every twelfth pose it casts short rays down each finger segment against the visible solid weapon meshes. A hit deserves visual review. Clear segment centres alone cannot prove that the glove skin clears the surface. The instrumented browser is excluded from performance measurements.

The graphics check changes the production quality setting and counts links of WebGL programs as well as draw calls. The initial change from Performance to High can link shadow programs. Returning to previously used tiers should then reuse them.

The benchmark wraps WebGL draw calls and samples browser animation frame intervals in a separate page from screenshot capture. It reports submission cadence, without measuring physical display presentation. The storm check uses the production WebSocket server with a forced storm threshold. Direct testing requires internet access for PeerJS signaling.

The sequence records Chrome compositor frames with their original timestamps. Web Audio is copied after the output limiter. FFmpeg encodes a 30 fps playback file, holding the previous image when frames are late. Review timeline.json for the mark times and frame gaps. The earlier real-time Playwright recorder in film.mjs also captures at 1672 × 941 with a 720p video track. Capture overhead can slow down the game. Use `node qa/staging/compare.mjs` when before and after benchmark PNGs are present.
