# pop-road: The Chaos (index 5) and The Racing (index 6)

State: no code edited yet (worktree S/wt/pop-road is clean). Runs: pops-5.txt (whole Chaos, 390-ish phone size, done), pops-road-6a/6b/6c.txt (Racing, level beats up to 205). S/pops-6.txt (queued) was still empty. Not run: 1280x720, level tests.
Tool beats are level beats. In code, b = level beat - 1.625 (chaos) or - 2 (racing).

## Chaos, js/game/chaos.js

Seen by the tool:
- 13.69 (b 12): `post.visible = b < 12` in update(). 2% of screen. Fix: sink it (lower y over b 11 to 13) before hiding.
- 43.70 (b 42): `tunnel.visible = b > 42` with the ledge. Fix: rise from deep, y - 40*(1 - ease(b,42,46)), same for ledge.
- 67.83 (b 66.2): `ledge.visible = ... && b < 66.2`. Fix: sink ledge over b 65 to 67.
- 49.9, 57.55, 73.87, 75.73, 78.63, 115.68, 144 to 181: "alone" hits, small except 78.63 and 115.68 (4%). Not looked at (78.6/115.7 may be flares; 79.8/80.2/110.9 are flare beats, a flash not an object).

Found by reading, not yet seen:
- movers: a mesh is built at its final pose but `move` only runs inside from..to, so at `from` it snaps: field blocks and cliffs drop by `far` (visible jump), beams shift by `far`, drifters' rotation jumps (spin*-26). Time jumps also leave stale poses. Fix: in update() pose each mover with clamp(b, from, to), only when that value changed (and once at build).
- marks.visible = b < 66.7 (loose bars vanish): shrink their height to 0 over b 65.8 to 66.7.
- blocks visible = b < 79 and world.ground visible b<44 || b>74: check they are out of view then, else sink.
- fan floats (mover 172..230) jump from y -200 into view at b 172: rise, y from -60 to b.low over about 3 beats, staggered.

## Racing, js/game/racing.js

Scene swaps with camera cuts (level 34, 66, 98, 130, 146, 162, 178, 194) are meant. Cars' rules positions are in ground.js CARS / traffic(): do not change.
- 36.58 (b 34.6), 97.08 (b 95): the sun mesh is switched off in view (`sun.visible = Boolean(s)`, SUNS table; 11% at 97.08 also 2 meshes off, see S/shots/pop-6-97.08.png). Fix: scale the sun up/down over about 1 beat at each SUNS from/to.
- 107.07 (b 105): one mesh on, a car from CARS starting [105,113.8] 61 ahead. Same kind at b 97, 113.8, 118. Fix (look only): draw the car before `from` using it.at(b+FIRST) from about 3 beats earlier so it comes out of the haze (stadium fog far 74); keep collision `from` as is.
- 198.09 (b 196): "alone" 5.6%, S/shots/pop-6-198.09.png, not looked at (likely arch or phrase set).
- Small "alone" 0.4 to 0.9% hits at 83, 116 to 138, 194.6: not looked at.
- General fix idea for rush()/phrase() sets that appear far off: grow from the ground, mesh.scale.y = ease(b, from, from+1) (all are founded at y 0).
- Also check: sun after dusk/cuts, gem lights (full size at t 0.3: grow them), pyramid away() (400 to 110 at b 255.55), flags behind pyramid, level beats 205 to end (not run).

Then: rerun `python3 S/popsum.py 5 6` on both whole levels, check 1280x720, run `node --test --test-name-pattern="the-chaos|the-racing" tests/levels.test.mjs`.
