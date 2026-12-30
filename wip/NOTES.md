# Work in progress

Only on the working branch, never on `main`. Read this first when picking the work up.

**What is left to do: `TODO.md`.** Unfinished code is in `patches/`, one file per worktree: `git apply` it on `main`.

Recordings and songs (Google Drive): https://drive.google.com/drive/folders/1g6Q91fMoleeH-iRqFUUFh9faz0ZJg9AC

Audio and video never go into the repo. The songs are in the private Supabase bucket `dancingline-audio`.

## How the branches work

- `main` is the live site. Finished work goes there, and is then merged into this branch.
- All official levels are live, The Indian Journey included.
- Commits are by Augy, in the past tense, with no other attribution. `migrations/001` to `006` have been run on Supabase: never edit them. `007` (open accounts, edit links) has been run too, on 30 December. A copy is in `wip/007_dancingline_edits.sql`; it goes into `migrations/` with the accounts code. Never edit it.

## Pick up here (30 December, second session)

- **v80** (live): Skyline's buildings, boats and billboards keep apart, the sun is behind the scenery, a 67 billboard, two tracks on both railways, the new site description. `wip/patches/v80.patch`.
- **v81** (live, pages checked on the site; no player had shared a level yet, so the drawn picture is only checked locally): previews for shared links (`api/page.js`, `api/_lib/preview.js`, `drawing.js`). `wip/patches/v81.patch`. Once live, check `/l/<id>`, `/p/skyline`, `/edit/<id>` and `/join?id=` on the site: if `api/page.js` can't read `index.html` there, every shared link breaks, so fix or revert at once. `wip/tools/links.cjs` opens every kind of link locally, `boats.cjs` finds boats that touch.

Live on `main` (up to a6f2ad0): tapped paths of The Journey, Dazzling, Skyline, The Chaos and The Racing; pop-ins fixed in The Chaos, The Racing, The Piano and First Steps; difficulty by taps per second; the Light line; bigger songs, upload bar, Sounds tabs; the new icon.

Live after that: The Indian Journey's tapped path, the Skins page, Slither (fixed length, own death), Dazzling's pop-ins.

Live as v69: loading screen, FPS counter, post-processing switch, black outline fix and Skyline's pop-ins. Live as v70: The Indian Journey's pop-ins (`patches/indian-new.patch`) and the patch notes (`patches/notes-new.patch`).

Live as v71: level search and pages, the path in 3D while making a Tap Map, the smooth duckling, no tab in the admin address, bigger level pictures.

Live as v72: publishing, the review queue and the community tab.

Live as v73: The Journey's pop-ins, the last level, and its bigger picture.

Live as v74: the screenshots.

Live as v75: the lake in Dazzling runs in (`flood` in `water`), and in The Indian Journey the rake flips when the line touches it, the snakes rise from their vases, no heart in the box.

Live as v76: plates are held to the path by arms (`hold`, `slideOut` in `world.js`), painted marks have a `from` beat and lie on real ground, the first crown's rock in The Journey is back, and the username shows at the bottom right while playing (`showName` in `session.js`). `tools/floats.cjs` checks what lies under each mark, `tools/surf.cjs` finds flat ground for one.

Nothing else is asked. What is asked: the end of `TODO.md`.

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


## v77 to v79

- v77: renamed to UwU Line. Live.
- v78: Skyline's clouds beside the line turn pink before the sea of cloud comes up; puffs, dust and plane trails there are pink. Live.
- v79 (patches/v79.patch): a gem in the middle of every jump of 2.8 beats or longer (moved, each level keeps its 10), difficulty counts path width (half as strong as taps), The Piano set to 2 by hand, home page listed by rating then wider path, "#12  username" at the bottom right. Migration 010 has been run.
- After v79 is live: the points in `dancingline_runs` are counted again: round(base * (1 + (difficulty - 1) / 9)), base = progress*10 + gems*50 + lanterns*100 + 500 at 100%. Ratings: first-steps 1, the-piano 2, the-journey 3, the-indian-journey 7, the-racing 9, skyline, dazzling and the-chaos 10.

v79 is live and the saved points have been counted again.
