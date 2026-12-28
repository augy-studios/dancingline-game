# main-site

The Dancing Line PWA.

| Path | Purpose |
|---|---|
| `index.html`, `style.css`, `script.js` | Home screen, menus and wiring |
| `css/theme.css`, `js/theme.js` | Theme system from `docs/uwuapps-theme.md` |
| `js/update-bar.js`, `sw.js` | Offline support and the "new version" bar |
| `js/store.js` | Settings and records, saved on the device |
| `js/game/run.js` | Rules of one game session, on a fixed tick |
| `js/game/check-run.js` | Anti-cheat: replays a session and scores it |
| `js/game/game.js` | Song clock, input, sound and drawing |
| `js/game/level.js` | Turns level data into a path |
| `js/game/world.js` | 3D scene and camera |
| `js/game/looks.js`, `js/game/lines.js` | Scene palettes and line styles |
| `js/game/song.js`, `song-worker.js`, `audio.js` | Music and sound |
| `js/levels/` | One file per level, see "Level files" below |
| `api/` | Vercel functions. Not used yet. |

## Before each deploy

Bump `VERSION` in `sw.js`. Without that, returning players keep the old version. Add any new file to `ASSETS` there too.

## Controls

Tap, click, Space, Enter or an arrow key turns the line. Escape or P pauses.

## Anti-cheat

Each game session (one go at a level, revives included) logs its taps. `checkRun()` replays them through the same rules and works out the score itself. It rejects sessions that:

- were not played by hand from start to end
- don't replay to a valid finish or death
- continue from a lantern that wasn't lit
- were played faster or slower than real time
- used scripted input, or hit 16 corners in a row with robotic precision

Only checked runs become records. A leaderboard should take `report()` from the client, never a score, and run `checkRun()` on the server.

## Level files

A level is a list of straights, measured in beats. The line turns at the end of each one, so the list is also the tap rhythm.

```js
track: [4, 2, { b: 2, gem: 1 }, { b: 3, jump: [1, 1] }]
```

| Key | Meaning |
|---|---|
| `b` | Length in beats |
| `w` | Path width for this straight |
| `gem` | Beat within the straight where a gem sits, or a list of beats |
| `lantern` | Beat within the straight for a checkpoint |
| `jump` | `[start beat, beats in the air, height change]` |
| `drop` | `[beat, how far down]` |
| `wall` | `true` puts a block after the corner, so a late turn crashes |

The rest of the file:

- `bpm`, `speed`, `width`, `seed`: tempo, units per second, default path width, and the number that fixes scenery and melody
- `scenes`: palette changes, by name from `js/game/looks.js`
- `scenery`: `garden`, `lanterns` or `crystals`
- `camera`: angle, tilt and distance, eased over `over` beats
- `song`: key, chords and which instruments play from which beat. The lead plays a note on every turn.
- `hints`: optional on-screen text

To use a recorded track, set `song: { src: "/music/name.mp3" }`. The first beat must be at 0 seconds.

### Adding a level

1. Copy a level file and give it a new `id`.
2. Add it to `js/levels/index.js`.
3. Save a 640x480 preview as `images/levels/<id>.webp`.
4. Add both files, and any music, to `ASSETS` in `sw.js`, then bump `VERSION`.
5. Run `node --test tests/*.test.mjs`. It fails if the level can't be finished.

## three.js

`vendor/three.min.js` is three.js r188, cut down to the parts the game uses and minified with esbuild. It's kept here so the game works offline.

To use another three.js class, list it in an entry file that re-exports from `three`, then run:

```bash
npx esbuild entry.js --bundle --minify --format=esm --outfile=three.min.js
```

The current exports are the names imported in `js/game/world.js` and `js/game/lines.js`.
