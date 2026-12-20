# Independent visual review

## Pass 1

Compared the supplied image at 1672 × 941 with local captures in `qa/review/dev/`. The desktop set includes `kit.jpg`, `play.jpg`, `recon.jpg` and `inspect.jpg`. The smaller pairs cover 1280 × 720, 844 × 390 and 390 × 844. These are still-image judgments. No motion, sound, input or performance claims follow from them.

| Category | /10 | Evidence |
|---|---:|---|
| Visual fidelity | 6.7 | The ramp, open air, UI placement and dark sidewalls are close. The low-detail figure and blocky gun geometry read as a separate layer. |
| Operator realism | 4.5 | Head tilt, long exposed neck, sharp collar strips, unsupported badge edge and hidden hands break the illusion. |
| Lighting and materials | 5.4 | Amber reflection and warm cabin lighting work. The helmet is smooth, the mask and pouches look waxy and the gun lacks contact shadows at the palms. |
| UI composition | 8.0 | Readable cards, tabs, clear CTA and an effective play screen. Unclear edited versus active preset, wasted portrait space and overlapping small-screen art cost points. |
| Visual consistency | 7.1 | Typography and footer connect the two menus. The flat Pulse glyph, blue map crop, blank weapon side and contrasting scale of accessories feel disconnected. This score covers the supplied play, loadout and inspect images only. |
| Overall polish | 5.9 | Several obvious geometry and material defects remain in the focal area at every size. |

### Highest-impact corrections

1. Repair both grips. Across all three weapons, the fingers are obscured by or buried inside the gun. The reference has a clear index finger, palm over the pistol grip and a support hand curving up around the handguard. Move the weapon slightly down and closer to the body. In the supplied image the rear top edge is near y = 420, compared to approximately 365 in the VEX preview. Bring the pose toward the reference by lowering the weapon, slightly increasing downward pitch and relaxing the shoulder line.
2. Reframe. The helmet begins near y = 70, close to the requested y = 64, while the elbow span is only about 485 px versus 605 px and the waist sits too high. Bring the camera in by roughly 12%, raise its aim to keep the helmet framed, and broaden the shoulders with fabric or armor. Angle the face down and right with less roll. In portrait, move the figure up. The empty space above the helmet and panels covering the gun undermine previewing a weapon.
3. Fit the collar and badge. The cowl currently has open, spiky intersections resembling torn paper. Use a single folded padded surface with a closed edge and darker inner layer. A strap, buckle and frosted seam would add believable scale. Project the insignia onto the sleeve. The badge floats in front of open sky in the play view. Check sides and rear.
4. Correct the fabric sample scale and frost. The skinned mesh positions are in roughly millionths of a metre. Sampling the weave directly from raw position loses all useful spatial contrast. The blue channel of the twill texture peaks at 0.416 and averages 0.118, so the 0.44 frost threshold has little effect. Use a measured channel with noise at several scales, supported by roughness and normal changes. Add an irregular accumulation line along the helmet, shoulders, upper pouches and exposed sleeve folds. Increase the amber area wrapping around the face, break the single rectangular highlight into identifiable overhead rails and lights, and preserve edge contrast on both gloves.
5. Refine weapons at inspection distance. The VEX has an empty rectangular pistol grip, slab rear, oversized block sight, lack of trigger and mechanical details, and a truncated cell. In the ARC play image the visible receiver is a blank white strip despite the marked side on its thumbnail. Add actual detailed geometry on both sides, include the corresponding in-game model and update the thumbnail renders. Preserve game tuning. A slight three-quarter presentation and extra vertical clearance would make the inspect view more legible.
6. Improve UI semantics and spacing. Separate selected weapon from active preset explicitly. The Rush tab appears orange when the Assault underline is active and VEX is previewed. Include the preset name in the left breadcrumb and contextualize Save. Remove the Enter keycap from disabled Equipped. Subdue orange section labels to reserve orange for actions. On narrow landscape the sights and grip extend past card edges. In portrait, make room between the gear and footer, and restore the map name where possible. Keep labels and button touch areas readable.

Benchmarks for the next review are visible hand contact at frontal and oblique angles, no open collar or hovering badge, plausible winter materials, correctly framed inspect and portrait views, and no equipment art crossing card borders.

## Pass 3

Reviewed the complete set of six 1672 × 941 screenshots in `release/review/pass3/` against the reference. Inspected the 40.16-second `run.mp4` at one-second intervals and sampled the switch, inspection and deployment at shorter intervals. The recording is 1280 × 720 at 25 encoded frames per second. The capture clock and several repeated images limit assessment of fine temporal quality. Runtime frame rate, interaction latency, sound and smaller screens require separate evidence.

| Category | /10 | Evidence |
|---|---:|---|
| Visual fidelity | 7.8 | The VEX screen now matches the key proportions, aircraft setting and amber focal point closely. The figure is wider and more front-facing than the subject in the reference. |
| Operator realism | 6.7 | The support hand wraps the handguard, the sleeve patch sits against the arm, the mask is dark and the collar has a solid edge. Fingers remain unusually regular, with limited fabric or joint definition. |
| Animation quality | 6.5 | The rifle lift, turntable orbit, head turn and visible exhalation read clearly. Weapon exchange and deployment need more convincing intermediate movement. |
| Weapon handling | 6.3 | Both hands now read against the grips. The old gun changes to a new one in view. The VEX cell moves independently of the support hand. |
| Lighting and materials | 6.9 | The amber shield and helmet snow are considerably better. The dark, smooth gloves lose their edges against the vest. The frost pattern looks woven, the shell has evenly spaced seams and the untextured carabiner resembles a ring. |
| UI composition | 8.6 | Strong title and action layout. The preset breadcrumb resolves an earlier ambiguity. Weapon length now interferes with card and footer clearance. |
| Visual consistency | 7.8 | The illustrated rack and inspect models match well. Pulse has less dimension. The change from the pale staging suit to a navy first-person sleeve is conspicuous. These images cover the primary screens and match entry. |
| Overall polish | 7.3 | A substantial improvement in the focal area. Equipment geometry, staging transitions and material finish still keep the result below the requested standard. |

### Priority fixes for the next capture

1. Protect the weapon silhouette. The stock in `preview3.png` extends behind about 90 pixels of the rack. The muzzle crosses the bottom line near y = 860. The ARC stock also clips behind the left cards in `loadouts.png`. Frame each weapon after its final attachments, pull the camera back for the long rifle and angle its muzzle slightly toward camera. Preserve head clearance and a small margin between stock and rack.
2. Improve motion continuity. Around 13.2 seconds the old rifle changes to a scoped rifle in the same visible grip. Full-figure defocus leaves the change readable. Motivate the cut with real occlusion or bring the exchange out of view. Around 20.5 seconds, the VEX magazine drops and returns while the hand remains several inches ahead on the handguard. Transition the palm to the cell before it moves and have the fingers keep contact through reseating. Check the reverse transition from a rotated inspection angle.
3. Keep the material highlights readable. Use a cool side light across the gloves, add knuckle pads and seams, break up the helmet snow with irregular fine and coarse deposition, and roughen the bright new plastic edges. Add a latch and articulated gate to the orange belt clip. Increase the visibility of the rifle controls and add wear to the stock and plain optic side visible in `inspection.png`.
4. Preserve context. The disabled Equipped state still shows an Enter keycap. The flat Pulse icon and very blue map crop diverge from adjacent art. Consider a matching sleeve tone and patch treatment for the first-person view. In the capture, the menu is visible for several seconds before the character arrives. Measure this without recording and check whether a short indication of preparation would help.
5. Recheck deployment. The ramp glance and approach are discernible near 30–33 seconds, but the move cuts straight to the match at about 34 seconds. A brief ramp-light match into the first live frame could bridge the cut without holding up gameplay.

## Pass 5

I checked the dimensions of all six PNGs in `release/review/pass5/` and viewed each at 1672 × 941. I compared `preview2.png` directly with the supplied image showing VEX previewed against equipped ARC. I also examined enlarged crops of the head, hands and receiver. This pass evaluates stills and leaves motion, sound, responsiveness and mobile layout to separate evidence.

| Category | /10 | Evidence |
|---|---:|---|
| Visual fidelity | 8.1 | Strong agreement on the aircraft, dark side panels, amber visor and relative positions of the controls. The operator looks straighter and less bundled. The VEX occupies roughly 640 px horizontally compared with 390 px in the reference, obscuring the shoulder crest and more of the vest. |
| Operator realism | 7.0 | Better index placement, supported fore-end, stronger glove separation and new hood cords. Four smooth and similarly spaced support fingers, angular sleeves, shallow pouches and a long uncovered stretch of balaclava dilute the close-up. |
| Lighting and materials | 7.2 | Amber reflections, dark trim and snow read distinctly. The lens has dotted vertical lines, the helmet shows a repeated woven grid under large flakes and the gloves lack seams and layered padding. Frost is sparse on horizontal sleeve and hood folds compared with the reference. |
| UI composition | 9.0 | All three stocks clear the rack. The long rifle now clears the footer by about 90 px. The equipped keycap has become a checkmark. The VEX card begins at y ≈ 331 versus 336 in the reference, and the CTA at y ≈ 564 versus 560. The play screen has a clear path from Solo to difficulty, multiplayer and active kit. |
| Visual consistency | 8.1 | The new dimensional Pulse art sits well alongside the sidearm. Receiver markings connect the rack to inspection. The first-person sleeve remains navy with orange detailing while the staged operator wears pale winter gear. The map thumbnail is much bluer than the ramp view. |
| Overall visual polish | 7.7 | Strong layout and improved geometry. At full resolution the detail gap between the figure, the painted environment and the reference remains easy to spot. |

### Remaining visible issues

* In `preview2.png`, the buttstock crosses the sleeve insignia. Angle the short weapon farther across the body in depth or give this weapon a more compact stock. Preserve grip contact and update the associated render if geometry changes. Maintain the newly gained clear space around the Kestrel barrel.
* Raise the rear collar around the nape, leave the front cords in place, and add a dark insulating inner lip. The reference hood wraps the left side of the helmet and creates a stronger sloping shoulder contour. Break up smooth forearm surfaces with elbow folds and reduce the uniform spacing of the fingertips. The exposed support fingers deserve knuckle articulation, reinforced panels and contact shading.
* Give visor reflections a softened edge to avoid dotted lines. Decrease the regularity of helmet deposition, use smaller grains at the shoulder and add wear to the plastic headset and belt fittings. The VEX inspection still shows a bare white square on the side of the sight, a flat triangular stock and an unusually narrow trigger guard. These occupy hundreds of pixels in close-up.
* The duplicate Equip and Inspect controls are functional affordances. In the desktop footer, Equip has no key prompt while neighboring commands do. Show the matching prompt when usable, and prevent a wider prompt from crowding the map on small screens.

The desktop UI is the closest part to the benchmark. None of these still-image categories reaches 9.8. I would prioritize the hood, hands, visor and close-up weapon art before further desktop layout changes.
