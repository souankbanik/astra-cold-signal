# ASTRA staging technical review

## Reference build

Captured the existing production build from Vite preview on localhost in Chrome 159.0.8154.108, headless, with hardware acceleration enabled. The machine reported Intel Core i7-8750H and ANGLE D3D11 on Intel UHD Graphics 630. Device scale was 1 with no synthetic CPU throttle. Browser contexts were fresh, with default settings. The reference screenshots are in `release/review/before-menu.png` and `release/review/before-loadouts.png`.

Run `npm run preview -- --host 127.0.0.1 --port 5182 --strictPort` and `node qa/staging/bench.mjs after` after building. The benchmark opens separate browser contexts for the screenshots and the timing sample. It counts WebGL2 draw submissions in each animation frame using a lightweight function wrapper. Timing ignores callbacks with no drawing. This measures browser submission cadence. Actual screen presentation and GPU completion are unmeasured. The test runs at the reference resolution, 1672 × 941, including a stationary solo round with its default AI and adaptive rendering. Other applications and agents may be using the machine. Avoid inferring a speedup from a single pair of samples.

The original menu and operator drawer used no WebGL draws in each six-second sample. Both had 361 browser callbacks. First paint came at 232 ms. Solo took 4,675 ms from loading to play. After 4.5 seconds of warm-up, the next 15.015 seconds had 901 WebGL frames for 901 callbacks, with a median 122 draws and 246,092 triangles per frame. The reported 3D scene width was 858 pixels. The host averaged 32.1% CPU utilization during play. No browser errors or long tasks were detected in play. See `release/review/before-bench.json`.

| Build and screen | Mean FPS | Slowest 1% FPS | Median ms | p95 ms | p99 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original solo | 60.01 | 57.99 | 16.7 | 16.8 | 16.9 | 19.1 |
| Pass 2 menu | 60.01 | 58.39 | 16.7 | 16.8 | 17.0 | 17.2 |
| Pass 2 loadouts | 60.01 | 57.97 | 16.7 | 16.8 | 16.9 | 17.7 |
| Pass 2 solo | 59.87 | 47.39 | 16.7 | 16.9 | 17.2 | 50.0 |
| After menu | 60.01 | 58.14 | 16.7 | 16.8 | 17.0 | 17.5 |
| After loadouts | 57.17 | 29.94 | 16.7 | 17.1 | 33.4 | 33.4 |
| After solo | 59.01 | 28.42 | 16.7 | 16.8 | 33.3 | 49.9 |

## Latest reviewed build

I independently reviewed `release/review/after-bench.json` and the corresponding source. The timing run used the same browser, GPU, processor and window dimensions as the reference. First paint was 156 ms. The first operator render set the ready class at 1,270 ms, before its CSS fade-in completed. Loading to play took 3,073 ms. The trace recorded no page or console errors, and no main-thread long tasks in the three timed windows.

| Screen | Sample duration | WebGL frames / callbacks | Render width | Median draws | Median triangles | Host CPU busy |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Menu | 6.016 s | 361 / 361 | 1672 | 95 | 259,436 | 12.5% |
| Loadouts | 6.016 s | 343 / 343 | 1672 | 94 | 259,434 | 11.5% |
| Solo | 15.015 s | 886 / 886 | 858 and 780 | 122 | 246,026 | 39.4% |

**The 60 FPS target was sustained in the menu sample only.** The loadouts view submitted one frame for each browser callback, but received 18 fewer callbacks than the menu in the same time. The slowest percentile in both loadouts and solo approached 30 FPS. The solo renderer also lowered resolution. The staging workload rose by 26 draws and about 84,000 submitted triangles per frame from pass 2. The recordings alone cannot attribute the missed frames to a particular change. Auto quality in the staging scene only drops after averaging above 23 ms across 72 frames. At 57 FPS it can keep full resolution despite repeated missed refreshes. Consider counting missed refreshes in that window, then test the visual tradeoff of lowering the shadow-map cost first.

The separate `release/review/storm.json` available during review recorded 289 callbacks over 25.08 seconds in a seven-bot WebSocket match at 1280 × 720 with a 704-pixel scene width. The callback rate was 11.52 FPS, with a median interval of 83.4 ms, p99 of 166.7 ms and worst of 183.5 ms. The report recorded 280 intervals at or above 24 ms and one garbage collection over 16.67 ms. This run used browser tracing and a different route. It provides evidence of severe stutter in that session. It cannot isolate the effects of competing GPU work, tracing or the storm itself. Repeat without other GPU work before treating that number as typical. The stage stops drawing in play once the short entry transition ends and schedules resource disposal after 3.5 seconds, before the storm sample begins.

### Source review

The revised stage tracks sustained slow frames after warm-up and uses separate thresholds for removing and re-enabling shadows. With motion disabled it also skips unchanged 3D draws. These address the main scaling concerns raised in pass 2.

Two further issues surfaced in static review. I confirmed the following source fixes in the subsequent revision. Their runtime behavior still needs verification.

1. A guest editing a loadout could miss the host's start prompt and cause a 90-second room timeout. The lobby-to-loading message now returns guests to the room and closes open dialogs.
2. Zero camera motion jumps directly to the inspection pose. That previously triggered the eject, seat and lock sounds together. The new guard skips those three thresholds while preserving the inspection button's own sound.

No independent repeat, GPU timer measurement, sustained thermal test, physical controller run or mobile hardware benchmark was performed in this review. Input latency and animation smoothness during weapon changes require separate measurements.

## Pass 2

The second pass ran on the development server at port 5181. Its first paint took 88 ms, including DOM and background. This does not measure when the operator appeared. Deployment took 3,649 ms. See `release/review/pass2-bench.json` and the corresponding menu and loadout captures. The original reference used production assets, so the builds differ beyond the staging changes.

| Screen | Sample duration | WebGL frames / callbacks | Render width | Median draws | Median triangles | Host CPU busy |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Menu | 6.016 s | 361 / 361 | 1672 | 69 | 175,288 | 27.9% |
| Loadouts | 6.016 s | 361 / 361 | 1672 | 68 | 175,286 | 25.6% |
| Solo | 15.015 s | 899 / 899 | 858 | 124 | 246,338 | 24.7% |

Both operator views maintained full resolution and near-60 FPS submission cadence. Solo had one frame longer than 33.4 ms and one 56 ms long task in the same test. That single hitch pulled the slowest percentile below the 60 FPS target. Timing alone does not establish the cause. No console errors or page errors surfaced. This sample covers idle staging and early solo play, excluding transition performance, multiplayer and extended sessions.

The automatic quality loop in the reviewed revision ignored intervals of 80 ms or more. A device stuck under 12.5 FPS could therefore fail to lower its resolution. Count sustained slow frames after warm-up and consider separate thresholds for enabling and disabling dynamic shadows to prevent repeated shader switches. Reduced-motion mode also rendered static poses continuously. A redraw on state or input changes would reduce unnecessary work.

## Asset investigation

The built-in sentinels use an original 16-joint rig, one mesh with a built-in weapon, and rigid hand sections. Their proportions suit the field camera. The menu benefits from articulated finger joints and a separate weapon.

[Military tactical suit (LowPolyGameReady)](https://sketchfab.com/3d-models/military-tactical-suit-lowpolygameready-ef698ce36b1545a78ce592dd3db4c7ed) by [DanlyVostok](https://sketchfab.com/1799danly) is available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The Sketchfab API and embedded GLB metadata agree. The [optimized copy](https://github.com/cktang88/3d-fps/blob/main/public/assets/models/characters/soldier_tac.glb) retains full Mixamo hand chains, pouches, elbow and knee pads and headphones. It contains a single skin, fifteen meshes and seven materials in 2,398,256 bytes. [Upstream credits](https://github.com/cktang88/3d-fps#credits) describe geometry merging, WebP conversion and removal of unused animation data. The reviewed `public/NOTICES.txt` includes the creator, source, license and ASTRA modification credits.
