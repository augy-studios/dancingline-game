# Work in progress

Only on the working branch, never on `main`. Read this first when picking the work up.

**What is left to do: `TODO.md`.** Unfinished code is in `patches/`, one file per worktree: `git apply` it on `main`.

Recordings and songs (Google Drive): https://drive.google.com/drive/folders/1g6Q91fMoleeH-iRqFUUFh9faz0ZJg9AC

Audio and video never go into the repo. The songs are in the private Supabase bucket `dancingline-audio`.

## How the branches work

- `main` is the live site. Finished work goes there, and is then merged into this branch.
- All official levels are live, The Indian Journey included.
- Commits are by Augy, in the past tense, with no other attribution. `migrations/001` to `006` have been run on Supabase: never edit them. `007` (open accounts, edit links) is drafted in `wip/007_dancingline_edits.sql` and in the `accounts` patch; the owner said yes to running it through the Supabase connector once its code is ready.

## Being built now (30 December, evening)

- `patches/accounts.patch`: accounts open to everyone, levels belong to accounts, edit links where the maker approves each change.
- `patches/air.patch`: each tap of a tap map is a turn, a tap in the air that sets something off, or not used, and the path follows.
- Live already: music sync by tapping, tap maps, shared songs, path tapping for admins ("Paths" on the admin page; look in `dancingline_paths` for sections with status `new`, build the level around them, then set `done`).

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

`tools/` holds the scripts used to check levels (side by side pictures, covered line, smooth camera, browser tests). They expect the videos and a few folders in a scratch directory, so paths at the top need changing.
