# Work in progress

Only on the working branch, never on `main`. Read this first when picking the work up.

**What is left to do: `TODO.md`.** Unfinished code is in `patches/`, one file per worktree: `git apply` it on `main`.

Recordings and songs (Google Drive): https://drive.google.com/drive/folders/1g6Q91fMoleeH-iRqFUUFh9faz0ZJg9AC

Audio and video never go into the repo. The songs are in the private Supabase bucket `dancingline-audio`.

## How the branches work

- `main` is the live site. Finished work goes there, and is then merged into this branch.
- All official levels are live, The Indian Journey included.
- Commits are by Augy, in the past tense, with no other attribution. `migrations/001` to `006` have been run on Supabase: never edit them. `007` (open accounts, edit links) has been run too, on 30 December. A copy is in `wip/007_dancingline_edits.sql`; it goes into `migrations/` with the accounts code. Never edit it.

## Pick up here (30 December, night)

The owner is moving to another account because this one's usage is nearly out. Everything they asked for is in `TODO.md`, in their own words, with their answers.

**1. First check that these reached `main`** (`git log origin/main`). They were in the last test run when this was written, one after the other. If one is missing, apply its patch from `patches/`, test and ship it:

- "Let level makers choose what each tap does" (air taps). Its code is in `js/made/air.js`; if that is missing on `main`, use `patches/air.patch`.
- "Kept the sound of the line dying when sound effects are off": `patches/dying.patch`
- "Kept the screen on while a level is played": `patches/awake.patch` (goes on top of `dying.patch`)
- "Kept the finish screen's crown sound when sound effects are off": `patches/crowns.patch` (goes on top of those two)
- "Kept the percentage markers sharp and clear of the finish, and removed the stripes from Ultra's shadows": `patches/marks.patch`
- "Moved The Journey's 20% marker fully onto its ice floe": `patches/floe.patch`
- "Fixed the black boxes behind The Racing's painted percentages": `patches/words.patch`
- "Raised the percentage plates with their numbers, and painted The Racing's bigger...": `patches/plates.patch` (goes on top of `words.patch`)

**2. Then the one big thing left: nothing may pop into view, in all eight levels.** The owner chose to have it done on the other account. Read `POPS.md` (the owner's words, how to find pops, how to fix them), then for each group its note in `progress/`, its instructions in `RUNNING.md` and its patch:

| Group | Levels | So far |
| --- | --- | --- |
| `pop-ice` | The Journey, The Piano, First Steps | Code for the floes, black rocks and spars, desert and wall. Not looked at in pictures |
| `pop-india` | The Indian Journey | Code for the farm, town and powder. Not looked at or tested. Harbour and beat 90 on are left |
| `pop-sky` | Dazzling, Skyline | No code. Dazzling has a plan, Skyline is measured |
| `pop-road` | The Chaos, The Racing | No code. Causes and plans are written. The Racing from beat 205 on isn't measured |

To pick a group up: `git worktree add --detach <dir> 4c08ef5`, `git apply --3way wip/patches/<group>.patch` in it, bring it up to `main`, finish it, look at pictures, test, ship. The first lists are in `tools/lists/pops-<level index>.txt`.

The two database migrations made today, `006` and `007`, have both been run.

Measured so far:

- **Lag spikes** (live): the first time a section was shown, its shapes and shaders were sent to the graphics card in that frame. The Indian Journey did so 17 times in its first 30 seconds, one of them 292 ms against a usual 85 ms on the test machine. `warm()` now sends every part before play. Meshes that change material midway name the other one in `userData.also`. The shadow map keeps one size through a level, as remaking it held up a frame too.
- **Freeing what is passed**: `release()` goes by distance alone, whichever way the camera looks, keeps things that come back later, and is off in the editor. Tested on all eight levels: shapes on the card at the end of The Indian Journey's first 110 s 394 to 185, The Journey 176 to 86, nothing loads after a revive, and the picture with and without the freed parts is the same, also with the camera turned round (Dazzling: 0.01% of pixels). The shapes stay in the page's memory so a restart is instant; only the graphics card's copy goes.
- Pop-ins: helpers were stopped early. `progress/pop-*.md` has what was found and what is left. Code so far: The Indian Journey (farm, town, powder) and The Journey (floes, rocks, desert, wall), neither seen in pictures yet.

Live already: music sync by tapping, tap maps, shared songs, path tapping for admins ("Paths" on the admin page; look in `dancingline_paths` for sections with status `new`, build the level around them, then set `done`), the rebuilt Indian Journey, Ultra effects, and full shadows.

Not checked by anyone yet: a real phone (sync by ear, how smooth Ultra is), Safari and Firefox, sharing on the live site, a race relay on the live site.

## The Indian Journey

Brief: `INDIAN.md`. What the recording shows, beat by beat: `inventory.md`. Video beats start 2.813 beats after the level's own.

Live since 30 December 2026. `walled` keeps the red cave's walls out of the view on narrow screens.

## Longer Dazzling and Skyline

Both are live and play from the song's own opening to its soft ending. `def.start` is the beat a level opens on (0 or before). After any change to Skyline's path or scenery, `skyline-ground.js` has to be made again.

## Editing a built-in level's scenery

Live. When remaking a level, the player picks "Keep it as it is", "Edit its pieces" or "Leave it out". Changed pieces are saved in the level as `pieces` (see `js/game/pieces.js`). A piece is found again by its shape and place, so changing a built-in level's scenery can drop changes players made to it.

## Feedback from playing on a phone

- [x] The Piano: no thin dark walls beside white keys, only empty gaps
- [x] The Journey, about 76%: the line falls through solid ground. Anything that looks solid must hold the line, also off the path
- [x] The Journey, same part: animations look off
- [x] The Journey, about 80%: rock reaches under the line before the bridge
- [x] The Journey: ice sheets never overlap
- [x] The Journey, at the first boat: the last two turns come too late for the song
- [x] The Journey, about 90%: grass slab wide enough to hide the zigzag path, flowers open as the line passes
- [x] Dazzling: turns follow the melody most of the time, the beat now and then (Skyline done)
- [x] Skyline: buildings right after the first crown, and the clouds at the end, glide up and down smoothly
- [x] Skyline: the plane at the end faces the way it flies
- [x] Dazzling: lanterns swing smoothly, and the path after them stays hidden until the fade to black
- [x] Every level tells a story from start to finish, like Skyline
- [x] Levels listed by difficulty
- [x] Site address is dlf.uwuapps.org
- [x] Settings: text overlaps on phones
- [x] Dazzling: the runaway horse gallops with moving legs (and the First Steps duckling runs, not hops)
- [x] New wording for the intro, First Steps, Dazzling, The Chaos, the hints and a perfect run
- [x] No score and no message after a run that can't count

- [x] Dazzling: no fade to black, and the running lights strobe on the beat
- [x] Percentage markers readable on light ground
- [x] Dazzling opens and ends with the song
- [x] Skyline opens and ends with the song
- [x] The editor can start from the original scenery, piece by piece

## Tools

`tools/` holds the scripts used to check levels (side by side pictures, covered line, smooth camera, pop-ins, hitches, browser tests). They expect a scratch directory, `S` at the top, with `shots/` in it, so those paths need changing. `ship-main.sh` tests, commits and pushes `main`; `save-wip.sh` saves unfinished work here. Helpers are always Sonnet at medium effort (the owner's rule), and get `JOBS.md` to read first.

