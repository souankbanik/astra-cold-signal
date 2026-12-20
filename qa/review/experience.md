# ASTRA Cold Signal UX review

This review covers the local Vite build at the time of capture. I implemented the respawn selector and general controller navigation. The menu, staging scene and loadout editor were developed separately. Ratings are subjective, and later revisions may address individual observations.

## Latest loadout review

I reviewed the VEX-9 preview against the equipped ARC-7 in [desktop at 1672 × 941](../../release/review/contact/VEX.jpg), [320 × 568](mobload320.jpg), [390 × 844](mobload390.jpg), [640 × 360](mobload640.jpg) and [844 × 390](mobload844.jpg). I also read `src/interface/loadouts.js`. This pass used existing captures and code. The browser results below belong to an earlier build.

| Area | Latest score / 10 | Evidence |
| --- | ---: | --- |
| Desktop UI composition | 9.1 | The edited preset, equipped primary and preview are visually distinct. The reload figure clears the bar, and the footer repeats the Enter shortcut. The Pulse render now matches the equipment thumbnails. |
| Touch layout | 8.1 | The earlier gear and footer collisions have cleared. The operator holds the weapon above both portrait panels. Dark backing keeps the landscape comparison readable against snow. Small labels and tightly packed actions remain a concern at 320 and 640 pixels wide. |
| Editing clarity | 8.7 | Save name now changes only the name and preserves the preview. The management drawer explains how to save or equip separately. The primary-card Enter handler now agrees with the general confirm action during inspection. |
| Visual consistency | 8.6 | The amber visor, glove placement, collar and frost are easier to read at full size. The operator still shows coarse fabric detail and sharp polygon edges around the collar and helmet. |
| Overall loadout UX | 8.6 | The largest improvement is the portrait layout. The remaining gaps are small-screen readability, equipment status wording and keyboard focus continuity. |

### Remaining concerns from code and captures

1. At 320 × 568 the weapon classes wrap into the bottom edge of the cards. The Edit affordance, preset arrows and stat deltas are very small. At 640 × 360 the muzzle nearly touches the comparison panel, and Save preset wraps onto two lines. Check real fingertip accuracy before claiming comfortable touch use.
2. The Play label now reads “Previous” when a saved edit differs from the equipped primary. This avoids implying a network failure, but leaves the next step unclear. Keep the active weapon name and add “Edit saved · Equip to use”.
3. The tab row is rebuilt on every update. The tab activation handler restores focus only for gamepad use. A keyboard user may lose the current tab when pressing Space or Enter. Reuse existing tab buttons or restore focus after keyboard activation too.
4. The reload delta is correctly green for a shorter time, but longer bars still mean slower reloads. A “lower is better” cue would clarify this for players who cannot distinguish the delta colors.

The previous `orbit/recon.jpg` showed the long rifle stock grazing the weapon selector. The new stills use only the VEX-9, so the current Kestrel clearance remains unverified. These images also cannot establish touch accuracy, mixed-input HUD prompts, animation quality, frame timing or controller latency. The evidence does not substantiate a 9.8 rating.

## Earlier browser verification

Ran `node qa/staging/ux.mjs http://127.0.0.1:5181/?review` against desktop Chrome. The first pass checked visibility on a wrapper that has no layout box. The test now queries the rendered weapon heading. The complete suite passed on rerun with no page or console errors.

- The pre-existing primary, match records, difficulty, mute and camera motion settings survived migration. Compared displayed weapon numbers with gameplay tuning.
- Tested keyboard preview and comparison, opening and interrupting inspection, duplicating a preview, keyboard rename, equip, save without equipping, create, reset, delete and reload. A saved modification to the equipped preset left the active primary unchanged until explicit equip.
- A simulated standard controller exercised left stick, D-pad, B, X and RB. Checked settings adjustment, moving focus inside multiplayer, opening loadouts from multiplayer and returning there. A separate spatial-navigation traversal at 1672 × 941 reached all enabled controls on Play, Loadouts and multiplayer setup, starting from Solo, ARC-7 and Create room respectively.
- Used the developer review hook to freeze solo play and trigger an elimination. Keyboard and simulated gamepad selection reached a named custom preset. Direct weapon selection carried through the next spawn and preserved the saved menu selection. Captures are `ux-respawn.jpg` and `ux-scores.jpg`.
- Checked the loadout editor at 1672 × 941, 844 × 390, 640 × 360, 390 × 844 and 320 × 568 using touch emulation. Each enabled button centre was reachable. See `ux-kit*.jpg`. Real controller latency, real mobile hardware, audio and online room synchronization fall outside this review.

## Earlier build ratings and issues

| Area | Score / 10 | Evidence and next improvement |
| --- | ---: | --- |
| Desktop UI composition | 8.4 | The hierarchy, proportions and preview indicators follow the provided reference closely. Compact equipment art and thin type have less visual weight. Reload speed needs a cue explaining that shorter is better. |
| Interaction responsiveness | 8.1 | Menu shortcuts and comparison reacted immediately in the regression checks. There is no hardware latency measurement. The controller-connected scoreboard still says Release View after Tab opens it. |
| Editing clarity | 7.7 | Save preset and Equip are different actions. After saving changes to the current preset the Play panel uses Active kit, losing the name. Explain that the edited weapon is pending equip. |
| Touch usability | 6.2 | The S-12 label intersects Back at 320 × 568, and both gear buttons spill past the panel at 390 × 844. The weapon is hidden behind the portrait panels. Landscape stats need more contrast over snow. |
| Visual consistency | 7.7 | Orange and cream make selections legible across menu, respawn and scores. The menu shows an operator fade on startup and a detached shoulder patch at full size. The support hand is hard to distinguish against the weapon. |
| Overall UX polish | 7.6 | Core paths worked, but the mobile layout, mixed-input prompts and equipped-versus-saved wording need another pass. |

The captured build does not meet the requested 9.8 threshold. These scores concern usability and observed visuals. They do not establish animation fidelity, sound quality or frame rate.
