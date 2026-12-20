# ASTRA · Cold Signal staging review

**The requested 9.8 minimum is unproven in every category.** The reference is a detailed still. At 1672 × 941 the interactive layout follows its hierarchy closely. The silhouette, hand contacts, integration of light and equipment surfaces remain easier to distinguish from the reference than the menu typography and placement.

## What changed

The previous main menu used a static character illustration and a drawer for weapon selection. The new Play and Loadouts views share a WebGL stage. A skinned GLB, original modeled accessories and ASTRA’s weapon meshes are drawn over a fixed aircraft interior. The ramp and mountains have no true walkable geometry or view-dependent parallax. The rig, guns, orbit, hand posing, shadows, cold breath and animated checks are real-time. Manual inspection intentionally isolates the rifle on a rotating product view after an in-hand check. A short GPU dissolve exchanges guns at the low point of a switch. The transition is still visibly stylized.

The three starting kits can be edited, duplicated and reset. Up to nine presets are stored locally. Save preset preserves the active weapon until Equip. The server receives the existing primary selection. The changes leave the combat tuning, game rules and room protocol in place. Use Camera motion at zero for static previews and immediate camera changes.

### Winter gear and graphics pass

I measured bind-pose glove depth along each knuckle and fitted protective pads to the hand bones. The support fingers now open in sequence during a magazine check. The compact VEX hold rotates the stock inward and shifts the hands forward. This pass also adds a creased helmet cover with a woven normal map, bound panels, a full waist band, a zipped pouch and ribbed wrist liners. The lower webbing follows the pelvis as the chest moves. The first rotation check showed straps piercing both shoulders from the rear. Shortening their path cleared those breaks in the eight-angle follow-up. The pouch remains quite rigid during the breathing cycle.

Auto quality now requires multiple slow frames to lower resolution and four clean 24-frame windows to raise it. Keeping the same light configuration lets the stage skip shadow updates and sampling without rebuilding all its programs. On a 1280 × 720 viewport the graphics check opened directly in Performance, then tested High, Performance, Balanced, Ultra, Performance and High. WebGL linked 26 programs at startup, then three more on the first upgrade. Each further switch stayed at 29. The drawing buffer ranged from 468 to 864 pixels high, with no WebGL errors observed. The test covers the staging canvas.

## Review evidence

Evidence paths below are relative to `release/review` in the workspace. Large media is separate from the source archive. See [capture commands](README.md).

- `before-menu.png` and `before-loadouts.png` record the original production game. The comparison sheet uses the same viewport for each shot.
- Pass 1 included an early working 3D character, weapon previews and a recorded match. Its grip did not read convincingly. Pass 2 produced timing data and stills. There is no separate pass 2 movie. Passes 3 through 5 each have PNG captures and a recording. The fourth recording exposed the failed lower-body masking experiment, removed in pass 5.
- `review6/run.mp4` contains three successive inspection cycles with audio, followed by deployment and gameplay. The separate clips use the same timebase. `review6/timeline.json` includes browser timestamps and capture gaps. The first full recording in `field` includes a prolonged VEX stall. Neither recording is a benchmark.
- `contact/inspections.jpg` shows the in-hand check and both sides of all three weapons. The browser check also cancels at six offsets and cycles presets. It verifies recovery of the controls. It cannot prove joint continuity or zero finger intersection at all frames.
- Browser touch tests cover 320 × 568, 390 × 844, 640 × 360 and 844 × 390. The controller tests exercise standard gamepad polling through a simulated device. Physical controller, mobile thermals and mobile-browser compatibility still need device testing.

Four reviewers contributed [visual](../review/visual.md), [animation and sound](../review/motion.md), [technical](../review/technical.md) and [UX](../review/experience.md) findings. They reviewed different iterations. Two contributed to implementation and their reviews of those features are self-checks. The following estimates are my assessment of the later work. They are subjective, separate from the reviewers’ scores, and do not represent a panel vote or user study.

| Category | /10 | Basis for the estimate |
| --- | ---: | --- |
| Visual fidelity | 8.2 | Cold ramp lighting and composition read clearly. Static background depth and edges around modeled attachments limit close-up realism. |
| Operator realism | 7.7 | The helmet seams, hand reinforcement and lower webbing now read from the front. Hard pouch silhouettes, angular sleeve edges and the stiff mic still give away the mesh. |
| Animation quality | 7.8 | Three blended idles and Blender gesture layers give weight and direction. The low-point exchange, occasional inspection ghosting and cold-launch holds remain visible. |
| Weapon handling | 7.9 | Magazine checks now involve the support hand and avoid a backward replay. The fingers still move too much as a group. Grip clearance across all angles is unproven. |
| Lighting and materials | 7.6 | The visor catches warm reflections against the cool edge light. A procedural environment probe and the painted hold have different response to movement. |
| UI composition | 9.0 | Cards, deltas and readiness hierarchy compare well at the reference size. The phone layouts have smaller labels and touch targets. |
| Interaction responsiveness | 8.2 | Preview, inspection cancellation and equip work while animation is running. Shader setup and occasional slow frames remain. No end-to-end input latency measurement. |
| Sound design | 7.7 | Wind, suit noise, radio and action cues share a mix. The mechanical sounds still reuse several sources. Precise audio-to-frame skew is unmeasured. |
| Visual consistency | 8.2 | Play, Loadouts, equipment art and overlay accents share a palette. The original in-match navy sleeves contrast with the staging suit. |
| Overall polish | 7.9 | The flow is playable and repeatable. More detailed garment and hand meshes, purpose-captured handoffs and stable timings on more hardware would be needed to substantiate a premium release claim. |

## Source and reference record

The attached art directed spacing, the rear-ramp perspective and amber visor. The empty hold plate was generated from that supplied image. The prompt is in [art/prompts.md](../../art/prompts.md). The benchmark games supplied visual research only. No extracted game meshes, logos, audio or commercial trailer frames are packaged.

| Reference | Design takeaway |
| --- | --- |
| [Modern Warfare](https://www.callofduty.com/au/en/blog/2020/11/Rank-Up-Report-Finale) and [PC launch footage](https://store.steampowered.com/app/2000950/) | A dark profile with a cool rim can read through weather. Keep equipment contact visible. |
| [Battlefield 6 loadouts](https://www.ea.com/games/battlefield/battlefield-6/news/loadout-creation-and-weapon-classes) and [multiplayer footage](https://store.steampowered.com/app/2807960/) | Preserve a clear primary action and readable contrast across the transition to combat. |
| [Escape from Tarkov](https://store.steampowered.com/app/3932890/) | Show the receiver and support-hand travel during the check. |
| [The Division 2 inventory](https://www.ubisoft.com/en-ca/game/the-division/the-division-2/news-updates/VK670n17Zt3ArJetV12j3/user-inventory-interface-in-episode-2) and [footage](https://store.steampowered.com/app/2221490/) | Keep comparison near the selected item, with clear active and preview states. |
| [Destiny 2 guide](https://www.bungie.net/7/en/News/Article/official-destiny-2-guide-new) and [footage](https://store.steampowered.com/app/1085660/) | Maintain spatial continuity across presets and provide direct navigation back to play. |

See [NOTICES](../../public/NOTICES.txt) for credits and license links. The character uses DanlyVostok’s [Military tactical suit](https://sketchfab.com/3d-models/military-tactical-suit-lowpolygameready-ef698ce36b1545a78ce592dd3db4c7ed) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) via the optimized GLB credited there. The animation layer adapts selected [Rokoko gun motions](https://www.rokoko.com/resources/rokoko-mocap-11-free-gun-animations) from the supplied Guns.zip. The other inspected packs are excluded. The existing project supplies weapons, audio including ElevenLabs foley, terrain and match assets. No additional paid sound generation or publishing was performed.

## Performance record

Headless Chrome 159, Windows, Intel Core i7-8750H, Intel UHD Graphics 630 with ANGLE D3D11. Each production run used fresh browser contexts and automatic quality. Measurements count WebGL submissions in animation callbacks. They do not measure monitor presentation. The staging canvas draws only the occupied middle band at normal zoom on wide screens, and expands for inspection. Its physical width is smaller than the 1672 × 941 interface. Solo also uses a lower-resolution world buffer behind the HUD.

| Production run | Play FPS | Loadouts FPS | Solo FPS | Operator ready | Load to solo |
| --- | ---: | ---: | ---: | ---: | ---: |
| Earlier stage, after-bench.json | 60.01 | 57.17 | 59.01 | 1.27 s | 3.07 s |
| Additional detail, candidate-bench.json | 31.84 | 41.28 | 54.27 | 1.66 s | 4.32 s |
| Cropped stage, delivery-bench.json | 43.51 | 47.14 | 55.80 | 1.56 s | 3.86 s |
| Winter gear, winter-bench.json | 36.21 | 58.17 | 43.34 | 1.75 s | 4.92 s |
| Earlier downshift, adaptive-bench.json | 20.75 | 60.01 | 39.23 | 4.98 s | 4.47 s |
| Same build, repeat-bench.json | 55.51 | 59.51 | 59.81 | 1.80 s | 3.76 s |

The adaptive sample showed a 249.9 ms p95 interval in Play and a 16.8 ms p95 in Loadouts. The first paint took 1.28 s. Loadouts held refresh for six seconds, while Play and solo both had severe stalls. On the same build, a repeat took 204 ms to first paint, with p95 intervals of 33.3 ms in Play and 16.8 ms in both Loadouts and solo. The slowest one percent averaged 15.0, 34.07 and 43.99 FPS. The evidence does not establish a consistent improvement over the previous Auto setting.

In the cropped stage sample, first paint was 208 ms. The median interval was 16.7 ms for all three screens, but 95th percentiles were 33.6, 33.5 and 33.3 ms. The slowest one percent averaged 13.87, 16.36 and 26.91 FPS. Play had 86 median draws, Loadouts 47 at the reduced tier, and solo 110. Each stage was sampled for six seconds and solo for fifteen seconds. The original static front end had no 3D draw calls. Its first paint was 232 ms and load to solo took 4.68 s. These single runs vary substantially and cannot establish a reliable speedup.

The 1280 × 720 WebSocket storm test used one browser, seven bots and a forced score threshold. The first run averaged 11.52 FPS with a 704 px scene width. A repeat averaged 57.93 FPS with 704–840 px scene widths, 16.9 ms p95 and a 50.1 ms maximum. Both ran for 25 seconds with two Pulse activations and no recorded browser errors. The cause of the discrepancy is unresolved. A consistent 60 FPS is unverified. The first three stage benchmarks precede the final keyboard-event guard.

## Multiplayer and release checks

- The simulation, AI, network and airlift suite passed all 45 tests. The motion check sampled two loop wraps per take and six crossfades.
- The production release check exercised the real WebSocket server. Two local browser contexts and six bots populated a 4v4 match. The host used VEX and the guest used Kestrel. The host launched while the guest was in Loadouts. The guest got the ready prompt and entered. The test exercised the sidearm, melee, storm, Pulse, rematch, re-entry and bot replacement.
- The standalone HTML loaded a solo match in an offline browser context. The extracted server ZIP served static assets and created a WebSocket room. The OpenGame archive was built locally. No upload was performed.
- The separate Direct test launched two local browser contexts from the standalone file and created a P-code room through PeerJS. Both reached play. After the guest left, the host displayed the bot takeover message. This is a same-machine test. It does not establish connectivity across arbitrary NATs or sustained Internet play.
- The release check timed out once at match summary (check10.log). The test forced an elimination outside the simulation loop. When the preceding tick had already been broadcast, the final packet reused its tick and clients discarded it. The revised test advances the authority to just before expiry and lets the server finish the round on its next tick. The rerun passed (check11.log). Gameplay code was unchanged by this test correction.
- The Direct and unit checks were rerun with the last keyboard guard in place, before the winter gear pass. The later production release test also passed after the graphics changes (adaptive-release.log). The review6 clips predate the final sleeve, sight, performance and keyboard presentation adjustments. The delivery/run.mp4 capture follows those visual changes and precedes the keyboard guard and winter gear. It has a 4.60 s capture gap in the first inspection and shorter gaps elsewhere. Both recordings retain real elapsed time.
