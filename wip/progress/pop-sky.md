# pop-sky: nothing pops in, Dazzling (3) and Skyline (4)

State: looked and measured only. No site code changed, no level tests run.

Tools (S = scratchpad, copies in wip/tools):
- `ROOT=<wt>/main-site node popat-sky.cjs <lvl> <beats,...> <tag>`: before | after | changed-in-green picture per beat; sheet with `popsheet-sky.py out cols tag beats`.
- `ROOT=... node sw-sky.cjs <lvl> [w h]`: every beat where meshes switch on or off in view, with share of screen (exhaustive for switches).
- Full runs: S/pops-3.txt, S/pops-4.txt (both complete); `python3 popsum.py 3 4`. Dazzling switch lists: S/pops-sky-sw3.txt (phone), S/pops-sky-sw3w.txt (640x360).

## Dazzling: pops found (beat: what, where, fix)

Parts are on/off by `kit.part/draw(from,to)`; the big ones pop because `from`/`to` falls while in view.
- 44: lake set appears (piers, festoons, shore, swans, lanterns), 2.7% phone, 4.7% wide. dazzling/lake.js lake(). Rise out of the water, staggered. Tents/booths also switch off here.
- 66: whole coaster appears (15k tris), 5%. dazzling/coaster.js, FROM-14. Rise from the water in several chunks (split the Sculpts by distance), from about 66.
- 68, 74, 90: the two overLoops and side loops appear (hit-14). coaster.js overLoop/loop. Grow up out of the water.
- 84, 86: lake set vanishes (to 86), up to 10% wide. Sink into the water, or later `to`.
- 95, 111: overLoop vanishes (hit+7), 20% wide at 111. Sink.
- 118, 120: coaster vanishes (TO+6, TO+8). Sink.
- 106-110: tunnel ribs/mirrors/lanterns parts switch on (FROM-4). tunnel.js. Ribs already curl up but check mirrors, lanterns, halos, floating(); 116 something switches off.
- 168: searchlights appear (wheels.js beams from 168). Grow from the foot (scale y). Same for beams at 208 and 244 (show.js; 244 the fan and halos behind the pyramid appear).
- 206-208: show set appears under the white flash (208.02 on, 208.36 off 21 meshes of the wheel stretch, 1.5% phone, 12% wide). Check whether the flash covers it; if not, sink/rise.
- 214: show piers switch on. 262: after() lilies and lanterns appear, show piers go (after.js FROM=262, show.js 290). Surface from the water.
- 258: released lanterns appear on the water (lively.js release(..., 258, 330)). Surface from under water or earlier `from`.
- 270/300: pyramid confetti/spray slots, small; 46, 48 gate/fair parts, check (48.06 is the flash of the drop, meant).
- Balloons (gate.js, to 56) and carousel/teacup cups leave at 56: tiny; make `to` later.
- Meant, leave: fireworks bursts, sparks/spray particles, -15.88 first frame.

Idea for one shared fix: in dazzling/kit.js give `part` an optional rise/sink (mesh.position.y eased from -depth over ~2 beats at from, back at to), pose from beat only.

## Skyline

Full run done (101 flagged of 902), not yet looked at. Mesh switches in view to check:
12.13 (6%, 7.9k tri part), 14.08, 34.12 (8.5%), 142.10 (9.4%), 143.63, 146.13, 159.63 (4.7%), 196.09 (7.4%), 224.07, 228.10, 262.06 (15.7%), 272.08, 311.05, 340.13, 364.07, 440.06. (-31.86 is the first frame.)
Parts are stage.parts from/to in game/skyline.js. Buildings move in skyline/live.js; anything the line stands on must match js/levels/skyline-ground.js.

## Left

All fixes, the Skyline pictures, wide-screen switch list for Skyline (`sw-sky.cjs 4`), rerun of pops over both levels, `node --test --test-name-pattern="<level id>" tests/levels.test.mjs`.
