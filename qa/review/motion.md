# Operator motion audit

## Source selection

Blender 5.2.1's FBX reader parsed the hierarchy, global coordinate settings, animation stacks and key timing for 105 FBXs directly in the four downloads and 29 more inside the Unity and UE source packages. These counts include duplicate formats and reference poses. Joint counts below include hierarchy helpers unless stated otherwise. I inventoried the auxiliary BIP, MAX, CryEngine, iClone and Unreal assets and inspected their portable counterparts. I did not play the proprietary variants in their native editors.

| Archive | Files and hierarchy | Units and timing | Decision |
| --- | --- | --- | --- |
| Guns.zip | 15 FBX takes. `mixamorig:Reference → Hips → Spine → Spine1 → Spine2` branches into neck/head and both shoulders, arms, hands and digits. 66 nodes including the reference. | Y up, character facing +Z, centimetres, 24 frames/s. | Three sustained rifle takes imported into Blender. Ignore the opening T-pose. Exclude firing, combat, execution, pistol and rocket launcher takes. |
| FBX_Pistol_Starter_27A | 29 animated FBXs plus character and pistol. MotusMan v55 with `Root → Hips → Spine → Spine1 → Spine2`, 73 nodes on the motions. | Y up, centimetres, 30 frames/s. | Pistol-specific postures would require new constraints for the primary weapons. |
| MCO_Demo_Pack_v2 | 58 direct FBXs plus 29 embedded. MotusMan v55 and Unity share the main chain above. UE variants use `root → pelvis → spine_01 → spine_02 → spine_03`, usually 71 nodes. The CryEngine character uses four numbered spine links. | FBX files use Y up, centimetres, 30 frames/s for moving clips. | Rifle relaxed, aim and transition takes exist. The publisher specifies a middle-finger socket on its own rig. No MCO data used in the game. |
| K74A_Rifle_Free_meters | One FBX, one GLB and one Blender file. `Root → Weapon` branches into Magazine, Handle and Trigger. Confirmed 14 GLB clips and 14 muted Blender NLA tracks. | Metres, Y up in FBX/GLB, Z up in Blender, 30 frames/s. | A gun-only mechanical rig, without operator or hand channels. Its wood-furniture rifle differs from the ASTRA arsenal. |

The [Rokoko download page](https://www.rokoko.com/resources/rokoko-mocap-11-free-gun-animations) lists 11 takes at 30 frames/s. Its linked folder matches the supplied archive's download ID. The actual archive contains 15 files at 24 frames/s, confirmed by the FBX time mode and key intervals. The page credits Sam Lazarus and permits commercial game use. ASTRA includes a transformed subset of the movements in the game code. No raw mocap archive is included or licensed here for independent resale.

The [MoCap Online permit terms](https://mocaponline.com/pages/ai-usage-permit) address AI retargeting. No such permit was supplied, so neither Motus pack was retargeted. The CuiGames archive's own license allows packaged game use and restricts standalone redistribution. Its files are excluded.

## Reproduction

Run Blender with the command at the top of `tools/motion.py` and the original Guns.zip. The script uses the 24 Hz source timing, converts world transforms to metres in a Y-up frame, removes each take's rest orientation, reduces movement for the close camera, and expresses head and clavicle changes relative to the upper spine. A 1.5 s overlap blends each seam. A periodic Gaussian filter suppresses high-frequency motion before storing 12 keys/s. The generated clip reconstructs rotations using quaternion interpolation. Limb contacts, equipment motion and facial direction require the game's separate animation layers.

## Mixer check

`node tools/motion-check.mjs` samples two full loops per take at 60 Hz and six directional crossfades on named proxy bones. The first and last keys match exactly. Each angular step below is the largest single-bone change for that interval.

| Take | Source frames | Loop | Peak spine offset | Peak step | Wrap step |
| --- | --- | --- | --- | --- | --- |
| Medium | 377–761 | 14.5 s | 5.48 mm | 0.326° | 0.073° |
| Light | 49–481 | 16.5 s | 3.83 mm | 0.216° | 0.010° |
| Heavy | 58–334 | 10 s | 10.75 mm | 0.366° | 0.101° |

These measurements verify the isolated mixer tracks. They do not establish the quality of wrist alignment, mesh deformation, weapon contact or transitions in the rendered scene.

## First rendered review

I checked the GLB hierarchy with the idle layer alone, before the arm solver and procedural adjustments. At 60 samples/s over all three clips, both feet stayed fixed. The largest single-frame displacement at the top of the head was 0.931 mm. The largest wrist step was 0.579 mm. The loop endpoints agreed within 0.001 mm.

I sampled `release/review/pass1/run.mp4` at 2 s intervals and examined the swaps, inspection and deployment in closer succession. The 1672 × 942, 25 fps recording lasts 50.40 s. Its stereo audio starts at 10.305 s and lasts 39.50 s. The recorder introduces substantial holds and an approximate audio offset. The video shows the following problems, but it cannot determine native frame rate or prove frame-accurate sound synchronization.

| Category | Score out of 10 | What the recording shows |
| --- | ---: | --- |
| Animation | 5.8 | Head movement, exhaled mist and the deployment turn are visible. The head spends too long tilted sideways. The operator appears late, around 9 s. A sleeve patch projects beyond the cloth. During loading the turn settles into a long hold. A cropped FFmpeg freeze check at −44 dB found 3.12 s of little change from 40.64 to 43.76 s. |
| Weapon handling | 4.1 | The operator lowers and raises distinct guns, but the hands largely disappear behind the receiver. Near 18.7 s the support arm seems to vanish behind a side pouch. Near 24.2 s the raised elbow obscures the support forearm. The magazine moves without a legible grasp. Around 25.5 s a sudden cut removes the operator and changes the gun angle. The reverse transition is also abrupt. |
| Sound design | 5.6 | Mechanical lock, magazine and radio transients are clear. A repeating rotor dominates both the menu and the long loading swell. The soft breath and fabric cues are hard to separate and a pitched chirp on swaps feels out of place. FFmpeg measured −22.2 LUFS integrated and −4.1 dBTP. These are mix readings, independent of the subjective score. |

The next capture should show the trigger hand and fore-end contact from front and side, the lowest frame of each swap, the transition into and out of free inspection and a deployment through first-person handoff. Reduce the rotor level, preserve the radio, and compare the handling cues against individual visible impacts.

## Third rendered pass

I implemented the arm and finger solver and cuffs for this revision, so this review is a self-check. The source is `release/review/pass3/run.mp4` prior to a further correction to the right elbow and index finger. I examined the whole sequence at two-second intervals, the swaps and inspection at half-second intervals and the return and deployment at two-thirds of a second. I listened to the recorded mix through the match announcement.

| Category | Score out of 10 | What changed and what remains |
| --- | ---: | --- |
| Animation | 7.4 | The lowered gaze, breath and turn read more clearly. Both hands stay visible through the sampled raises. The inspection dissolve leaves a translucent torso behind the rifle as the interface returns. There are near-still intervals at 21.64–23.68 s and 32.48–34.12 s in this recording. |
| Weapon handling | 6.9 | The support fingers curl around the fore-end and the cuffs close the gaps. The elbow overlaps a weapon card in front view. The index rests too low. The lowered rifle changes in view under a blur and the magazine check lacks visible hand contact. |
| Sound design | 7.6 | The softer rotor leaves room for the score and the deployment radio. Handling cues are distinct, although the same hard metallic clack recurs and can mask softer cloth and breath. The AAC starts at 5.196 s. Integrated level is −23.6 LUFS and true peak is −4.4 dBTP. The recording permits approximate timing judgments only. |

After this capture I tucked the right elbow and raised the extended index toward the receiver. A numerical sweep of the revised GLB hierarchy in Three.js covered 3,600 poses across all weapons and another 3,600 samples including repeated switches. Forearm-to-palm angles were 22.9–24.1 degrees. Middle knuckles stayed within 0.001 mm of their assigned targets. Those are joint measurements. Grip-to-mesh clearance, perceived motion and later revisions still need visual review.

## Inspection contact follow-up

The support hand now moves down and back to cup the magazine on VEX-9 and Kestrel-M4. The fingers travel with the vertical pull. For ARC-7, the thumb reaches behind the receiver and follows the lateral cassette while the fingers brace the opposite side. The hand opens slightly during the reach.

I tested the new contact poses on the actual GLB bone hierarchy in an isolated Three.js simulation. I ran five inspections per weapon at 60 samples/s with the stage's forward and reverse timing, settled weapon offsets, changing breathing and gaze offsets, and no simultaneous switch. The largest forearm orientation step was about 2.4° going in and 5.8° coming out. No elbow flipped. The largest measured middle-knuckle target error stayed below 0.001 mm.

At the time of this check, reversing the full inspection at 2.55× also repeated the magazine motion backwards. The left index fingertip rotated by up to 18.1° in one return frame, compared with 7.2° going in. A separate return path could avoid replaying the check. This result covers the simulated joint transforms before any later changes. I did not score the new hand contact visually from the earlier recording.

## Fifth rendered pass

I reviewed the full 37.20 s of `release/review/pass5/run.mp4` at one-second intervals, then sampled the swaps at 5 Hz, inspection at 7 Hz, return at 6 Hz and deployment at 3 Hz. I listened to the mix through the match announcement. This was a separate viewing of the revised build by the same reviewer who implemented the arm and finger solver. It is a self-check for that work. This recording is 1280 × 720 at 25 fps, below the reference resolution. Its audio starts at 6.261 s. The loading and timing observations describe the capture and can include recorder overhead.

| Category | First | Third | Fifth | Evidence and remaining issues |
| --- | ---: | ---: | ---: | --- |
| Animation | 5.8 | 7.4 | 7.7 | The operator nods during switches, looks down at the VEX and turns toward the ramp with a visible exhale. The first frame shows unstyled white controls. The cabin remains empty until about 5.2 s. The operator barely moves from 29.72 to 31.36 s before a sudden bright cut into the arena. |
| Weapon handling | 4.1 | 6.9 | 7.8 | The tucked elbow clears the selection cards in the sampled idle views. The trigger finger now rests above the guard. From roughly 18.4 to 19.1 s the support hand visibly cups the VEX magazine and follows its movement. The return around 24 s no longer replays that check. The fingers still look rigid and parallel. Swaps visibly replace the gun under a blur, and the inspection transition briefly leaves the operator translucent. This clip does not show the ARC or Recon checks. |
| Sound design | 5.6 | 7.6 | 7.6 | The piano and wind are audible together. The radio remains intelligible. The hard lock impact recurs with little audible variation and overshadows the soft handling cues. FFmpeg measured −23.3 LUFS integrated, 7.4 LU range and −4.2 dBTP. Exact audiovisual alignment is unverified. |

The fifth recording resolves the earlier reverse-check concern for VEX. The strongest remaining tests would be real-time, full-resolution views of each magazine action from both sides, with an interrupted inspection and a measured transition from loading into play.
