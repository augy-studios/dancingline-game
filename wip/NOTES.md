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

Joined here so far: farm and town, harbour, caves and station (before their camera pass), garden and palace.
Still in patches: city and stepwell, and the camera pass of the caves. Fixes from the phone round are in `patches/p-*.patch`, on top of `main`; their brief is `PHONE.md`.

`patches/i-*.patch` hold each section's latest state. To open one: check out `790c8fa`, apply `patches/ind-base.patch`, then the section's patch. When joining, keep one `marks` list in the level file and only the `flight` rows each section owns:

- farm and town: before 50
- harbour: 50 to 80
- caves and station: 80 to 125.25
- city and stepwell: 125.25 to 186
- garden: 186 to the end

Left after joining: compare the whole level with the recording, check nothing hides the line, tests, a real preview picture, remake it once in the editor.

## Feedback from playing on a phone

- [x] The Piano: no thin dark walls beside white keys, only empty gaps
- [ ] The Journey, about 76%: the line falls through solid ground. Anything that looks solid must hold the line, also off the path
- [ ] The Journey, same part: animations look off
- [ ] The Journey, about 80%: rock reaches under the line before the bridge
- [ ] The Journey: ice sheets never overlap
- [ ] The Journey, at the first boat: the last two turns come too late for the song
- [ ] The Journey, about 90%: grass slab wide enough to hide the zigzag path, flowers open as the line passes
- [ ] Skyline and Dazzling: turns follow the melody most of the time, the beat now and then
- [ ] Skyline: buildings right after the first crown, and the clouds at the end, glide up and down smoothly
- [ ] Skyline: the plane at the end faces the way it flies
- [ ] Dazzling: lanterns swing smoothly, and the path after them stays hidden until the fade to black
- [ ] Every level tells a story from start to finish, like Skyline
- [x] Levels listed by difficulty
- [x] Site address is dlf.uwuapps.org
- [x] Settings: text overlaps on phones
- [x] New wording for the intro, First Steps, Dazzling, The Chaos, the hints and a perfect run
- [x] No score and no message after a run that can't count

## Tools

`tools/` holds the scripts used to check levels (side by side pictures, covered line, smooth camera, browser tests). They expect the videos and a few folders in a scratch directory, so paths at the top need changing.
