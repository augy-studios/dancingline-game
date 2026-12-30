# Handover notes

Only on the working branch, never on `main`. Read this first.

**Everything asked for so far is live (v81, 30 December 2026). Nothing is unfinished.** The finished checklists were taken out; they are in this branch's git history (`git log -- wip/TODO.md`). The files in `patches/`, `progress/`, `paths/`, and `FESTIVAL.md`, `INDIAN.md`, `PHONE.md`, `dazzling.md`, `skyline.md` and `inventory.md` are background about finished work: don't apply those patches again.

## The owner's rules

- Commit and push to `main` as you go, as Augy, with past tense messages. No other attribution of any kind.
- `wip/` holds unfinished work, pushed often, on the working branch only. It never goes to `main`.
- Helpers: Sonnet at medium effort, as many as wanted. Give them `JOBS.md` to read first.
- Any concern or choice goes to the owner through the picker. The owner is the expert: build it as described, ask when it's unclear.
- No pull requests unless asked. No em dashes and no names of AI models anywhere in the repository. Nothing about autoplay on the site, in the README or in the patch notes.
- Audio and video never go into the repository.
- It is Tap Map, not Tab Map.

## What a new session needs

- Write access to `augy-studios/dancingline-game` on GitHub, and git set to commit as Augy (name and email as in `git log -1 origin/main`).
- The Supabase connector, project "UwU Apps". Only touch tables that start with `dancingline`. `migrations/001` to `010` have all been run: never edit them. A change is a new file from `011` on, run only after the owner says yes in the picker.
- `node`, Chromium with Playwright, `ffmpeg`, and `python3` for the picture sheets.
- Vercel puts `main` live at https://dlf.uwuapps.org by itself. It allows 12 functions and all 12 files in `api/` are used, so new server code goes into an existing one.

## Setting up the tools

`bash wip/tools/setup.sh <scratch directory>` from the repository, on the working branch. It makes `wt/main` (to ship from), `wt/work` (to build in) and copies the tools there with their paths set. From the scratch directory:

| Tool | Does |
|---|---|
| `ship-main.sh "message"` | Raises the version, runs every test, commits `wt/main` as Augy, pushes `main`, merges it into the working branch. Takes some minutes: run it in the background, and leave `wt/main` alone meanwhile |
| `save-wip.sh "message"` | Saves unfinished worktrees as patches and pushes the working branch |
| `b <command>` | Runs a browser tool when one of three places is free |
| `look.cjs <level> cube <w> <h> <beats> <name> 0` | Pictures of a level at those beats, in `shots/`. `row.py <name> <columns> <width>` puts them on one sheet |
| `sw.cjs <level>`, `pops.cjs`, `popat.cjs` | Everything that pops into or out of view |
| `floats.cjs <level>` | Whether each percentage and crown marker is held by something |
| `smooth.cjs`, `hitch.cjs`, `loads.cjs`, `nans.cjs` | Camera jerks, lag, things loaded during play, broken pixels |
| `over.cjs`, `boats.cjs` | Buildings and boats in Skyline that overlap |
| `links.cjs`, `loadpage.cjs`, `who.cjs` | The real page: shared links, the loading screen, the username |
| `ons.mjs`, `snap.mjs` | The notes in a song, and moving taps onto the nearest note |
| `sky-ground.cjs` | Makes `js/levels/skyline-ground.js` again, needed after any change to Skyline's path or scenery |

Set `ROOT=<worktree>/main-site`, and `GFX=low`, `high` or `ultra`. Level numbers: 0 first-steps, 1 the-piano, 2 the-journey, 3 dazzling, 4 skyline, 5 the-chaos, 6 the-racing, 7 the-indian-journey. A new level goes last.

Shipping: in `wt/work`, `git add -A` and `git diff --cached --binary origin/main > x.patch`. In `wt/main`, `git fetch origin main`, `git checkout --detach origin/main`, `git apply --index --3way x.patch`, then `ship-main.sh`. Each ship needs a `### vNN` entry on top of `PATCHNOTES.md`, then `node scripts/build-patch-notes.mjs`. Afterwards check `https://dlf.uwuapps.org/sw.js` says the new version. The site sometimes answers with a security check (403): leave that alone and try later.

## What every level has to do

These are the owner's wishes from all the levels so far.

- Corners follow the melody most of the time, the beat now and then. Taps by hand go on the note nearest to them, not exactly as tapped.
- It tells a story from start to finish, and is a fan-made design of its own, not a copy.
- Nothing pops into or out of view. Things rise, unfold, sink, drive, fly or walk in, or stand in the haze from the start. Only camera cuts and crown pickups may change in an instant.
- Movement is smooth: no shaking, bouncing or sudden jumps. Animals run with moving legs.
- Nothing blocks the view of the line, on a phone (390x844) as well as a wide screen.
- What looks solid holds the line or stops it, also off the path (`grounds`), and nothing stands on the path.
- Buildings, boats, billboards and trains never overlap or run through each other. Traffic both ways has two tracks.
- The sun and moon are behind all the scenery.
- Something that reacts to the line waits until the line touches it.
- Percentage and crown markers are held by the path or lie on something, and are readable.
- 10 gems and 3 crowns, with a gem in the middle of every jump of 2.8 beats or longer. No hearts in boxes.
- It opens and ends with its song.
- Difficulty, 1 to 10, comes from taps a second and the path's width by itself (`js/game/points.js`).
- Every pose comes from the beat only, and nothing is made during play, so there are no lag spikes.

## Making a new level from a Tap Map

There are two places to look, and they are different things:

- `dancingline_tap_maps`: a Tap Map for a **song**. The owner makes one on the admin page: Sounds, Unused songs, Tap Map. `track` is the song's file name without `.mp3`, `source` is `admin`, and `taps` are seconds in the song. **On 30 December 2026 this table was still empty.**
- `dancingline_paths`: tapped paths for levels that **already exist**. Rows 2 to 8 are done and 1 is dropped. Work on those with status `new`, then set `done`.

1. Read the newest admin Tap Map for the song. If there is none, tell the owner and ask in the picker. Never make taps up.
2. Ask in the picker what isn't said: the level's name, theme and story, the look, and which song if it isn't clear.
3. Get the song. The bucket `dancingline-audio` is private. `/api/audio?file=<name>` on the live site only sends names listed in `SOUND_FILES`, so ask the owner to attach the MP3 or put it in the Drive folder below. Keep it outside the repository.
4. Find the tempo and the notes (`ons.mjs` on a mono 44.1 kHz WAV), put the taps on the notes, and turn seconds into beats: `(second - from) * bpm / 60`.
5. Write `main-site/js/levels/<id>.js`. "Level files" and "Adding a level" in `main-site/README.md` have every setting and step.
6. Its scenery goes in `main-site/js/game/<name>.js` and is added to `STAGES` in `js/game/world.js`. `js/game/skyline/` and `js/game/indian/` are the best examples, and `kit.js` in each has the building blocks. Its colours go in `js/game/looks.js`.
7. Also needed: `js/levels/index.js`, the song in `js/sound-files.js`, new files in `ASSETS` in `sw.js`, rows in the README, `images/levels/<id>.webp` (1280x960, `preview.cjs`), `images/previews/<id>.jpg` (1200x630, for shared links), and the level's rating in `tests/leaderboard.test.mjs`.
8. Check it with `look.cjs` over the whole length at phone and wide size, then `sw.cjs`, `floats.cjs`, `smooth.cjs` and `loads.cjs`, and the level's tests. Look at the pictures.
9. Show the owner pictures before it goes live if anything about the design was a guess.

Recordings and songs (Google Drive): https://drive.google.com/drive/folders/1g6Q91fMoleeH-iRqFUUFh9faz0ZJg9AC

## Not checked by anyone yet

A real phone, Safari and Firefox. Link previews in real chat apps, and the preview of a player's shared level on the live site (no level had been shared yet). A few jumps in Skyline leave about 0.09 seconds between the corner and the take-off.
