# Work in progress

Only on the working branch, never on `main`. Read this first when picking the work up.

Recordings and songs (Google Drive): https://drive.google.com/drive/folders/1g6Q91fMoleeH-iRqFUUFh9faz0ZJg9AC

Audio and video never go into the repo. The songs are in the private Supabase bucket `dancingline-audio`.

## How the branches work

- `main` is the live site. Finished work goes there, and is then merged into this branch.
- This branch also holds the unfinished level The Indian Journey, in place in `main-site`, and this folder.
- Commits are by Augy, in the past tense, with no other attribution. `migrations/001` to `005` have been run: never edit them, add `006` and up.

## The Indian Journey

Brief: `INDIAN.md`. What the recording shows, beat by beat: `inventory.md`. Video beats start 2.813 beats after the level's own.

All sections are joined here. Left: solid ground (`grounds`, being made in `patches/p-ground.patch`), last checks, a real preview picture, then it can go to `main`.

Fixes from the phone round are in `patches/p-*.patch`, on top of `main` (`p-ground` is on top of this branch). Their brief is `PHONE.md`.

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

## Tools

`tools/` holds the scripts used to check levels (side by side pictures, covered line, smooth camera, browser tests). They expect the videos and a few folders in a scratch directory, so paths at the top need changing.
