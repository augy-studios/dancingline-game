# Building The Indian Journey's scenery

Fan-made Dancing Line web game, vanilla ES modules, cut-down three.js in `main-site/vendor/three.min.js` (check its exports before importing; no Vector2, DoubleSide, AdditiveBlending, Box3, EdgesGeometry: use `side: 2`, `blending: 2`). The path, camera, colours by scene and gems are done. You build the scenery of your beats so it looks and moves like the recording. The owner's words: "all animation should play as is according to the recording", "watch the recordings frame by frame instead of skipping frames", "as close to the original as possible", "go crazy with the animations" (only as far as the recording's own look allows).

S = /tmp/claude-0/s/758853651028/scratchpad. Your worktree: S/wt/<yours>. Edit ONLY your section files (listed in your task). If you truly need a change in a shared file (kit.js, indian.js, the level file, looks.js, world.js), make it small, additive, and list it in your report with the exact lines.

READ FIRST: S/indian/inventory.md (objects, sizes, colours, places, exact movement beats), main-site/js/game/indian/kit.js, js/game/journey/kit.js, js/game/sculpt.js, then skim js/game/props.js, circuit.js, things.js (ready models to reuse) and one Journey section as a style example (js/game/journey/desert.js).

How a section works: `export function farm(kit) { const { part, place, spot, move, loose, cubes, powder, pick, rand, world, level } = kit; ... }`
- Beats are "video beats" everywhere in the kit (0 = first corner; the kit adds 2.813).
- `place(beat, across, ahead)` turns the inventory's (across, ahead) into world x, y, z. `spot(beat)` is the line's place. `offPath(x, z, from, to)` is the distance to the path.
- `part(from, to, draw)` makes one mesh drawn only between those beats: draw with the Sculpt `s` you get; return an array for extra meshes. `loose(s, x, y, z, ry)` makes a separate mesh you can move; `move(from, to, (beat, seconds) => ...)` runs each frame. Give every moving thing a pose that depends only on the beat (or gentle idle on seconds) so replays and jumps in time look right. It must also be right before and after its movement.
- `cubes(from, to, spots)` for pastel cubes, `powder(beat, x, y, z, colourName, size)` for powder bursts, `glow()`, `basic()` for unlit materials.
- Path top heights and ground heights are in the inventory. The path's side walls reach deep down, so where the video has ground, put ground about 0.3 below the path top so it reads as a groove. The plain ground is off, so nothing shows unless you draw it. Ground must reach out to where the haze hides it.

Rules
- Nothing may stand on or cross the path, hang in front of the line from the camera, or block it (check with pictures at many beats, camera behind the line looking ahead). The video lets some things pass over the line briefly (the pergola slats at 0-12): keep them see-through enough to always read the line.
- Percentages and crown markers are beside the path; don't cover them.
- Low poly, flat shaded, few and big shapes as in the video. Keep your section under about 60k triangles visible at once, few separate meshes (merge into parts), instancing for many copies.
- Respect `world.calm` (reduced motion): the kit's seconds stop; skip shakes and flashes.
- Short plain code comments, no em dashes, no names of AI models anywhere, no audio or video files in the repo. No new dependencies.
- Don't touch git (no commits). Don't start other agents.

Checking (keep each command about a minute; CPU is shared with four others, so no more than one render at a time)
- `WT=S/wt/<yours> bash S/duo3.sh "2,4,6,8" <yours>-a 4` puts ours above the video in S/shots/<yours>-a.jpg. Read the picture. Work in steps: first the big shapes, compare, then details, then movement, at least every beat, and every quarter beat around each movement.
- `python3 -I S/indian/w/inv.py from to step out.jpg` makes sheets of the video alone (run from S/indian).
- To measure a place: `cd S/indian; python3 -I w/place.py BEAT x,y` (640x360 pixels; `h=8` for a point 8 up).
- Video beat b is at second 9.2 + 0.75 b.
- Before you finish: `node --test tests/levels.test.mjs` in your worktree must pass.

Your final report: what you built, what still differs from the video, any shared-file lines, triangles at the busiest beat, what you did not check. Keep it short.
