# pop-ice: nothing pops into view (First Steps, Piano, Journey)

Worktree S/wt/pop-ice, not committed. Files: main-site/js/game/journey/{kit,ice,reef,desert,shapes-ice}.js.

"Level beat" = as printed by pops.cjs. "b" = level beat minus 11.63 (what journey code uses).

## Done (code loads, journey level test passes 7/7; pictures NOT checked, pops NOT re-run)
- kit.js: new `reach(x,z)`, `piece(s,list,draw,...)` and `rising(mesh,list,from,to)` (pieces of one mesh rise and sink; reuse for the rest).
- Level 11-54 (b 0-42): ice floes surfaced in 0.33 beat, now about 1.3 (ice.js).
- Level 91.7 (b 80): black rocks and crags switched on; each now rises from the sea about 9 beats ahead (reef.js). Whale fades out 77-80.
- Level 115.5 (b 104): three rock spars switched on; they now slide in from the side (reef.js).
- Level 147.7-183.7 (b 136-172): desert rocks rise and sink one by one, grounds windows follow (shapes-ice.js `come`/`go`); sand sinks b 168.4-172.4.
- Level 150-155 (b 139-143): cacti grow over 0.9 beat; round bushes rise from sand; balloon leaves out of the top.
- Level 161.7 and 182 (b 150, 170.5): navy wall rises b 144-150 and sinks b 170-173; fallen A drops in from above and falls out below.

## Left in The Journey (none of this edited)
- 67.7 (b 56): ships switch on at the top (ice.js, SHIPS part). Plan: start the part earlier or sail them in; keep rules as they are.
- 89-91.6 (b 77-80), wide screen only: something moving at the right edge; look at pictures first.
- 85.9, 87.2 (b 74-76), wide: not looked at.
- 179.2 (b 167.6): canyon floor switches on (canyon.js SPAN.floor). Plan: slabs rise out of the haze with `rising`, start part b 164, done before the line.
- 181.2 (b 169.6): crystals, glow and left wall switch on during the camera swing (canyon.js part(169.5)); check in pictures.
- 189.5-191 (b 178-179.4): falling blocks appear inside the phone's taller view (canyon.js BLOCKS). Plan: lift their start by the extra vertical field of view, TAN vs camera.projectionMatrix.
- 200.7 (b 189): great rock switches on (SPAN.great). Plan: rise.
- 207, 208.9 (b 195.3, 197.2): passed columns and stacks switch off. Plan: sink them.
- 229.7 (b 218): great rock switches off at bottom right. Plan: sink, or keep until out of view.
- 244.9 (b 233.3): slats swap for the lawn (sky.js). Plan: lawn just under the slats, slats drop 0.03 one by one.
- 255.7 (b 244): far rocks and grass switch on (sky.js shapes.far, part 244). Plan: rise from the mist by `reach`.
- 255.3, 262-263, 274.6: butterflies flying, probably fine.
- 125.7-134.7: veil colour fades and lightning, meant.
- Wide run (640x360) only got to level beat 91.7; redo b 80 onwards.

## Piano and First Steps
- Not looked at. popsum on the first list: Piano 15 (63.4 switch on inst115 box at top right is the one "switch"; the rest "alone" in the upper keys area), First Steps 6 (the CUT at 0.08 is the first frame).

## To finish
- Run pops over the three levels (pops-ice-*.txt; S/pops-ice-run.sh <tag> <lvl> <w> <h>), look at pictures of the changed beats, run first-steps and the-piano level tests.
