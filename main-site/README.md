# main-site

The UwU Line PWA.

| Path | Purpose |
|---|---|
| `index.html`, `style.css`, `script.js` | Home screen, menus and wiring |
| `css/theme.css`, `js/theme.js` | Theme system from `docs/uwuapps-theme.md` |
| `js/account.js`, `js/session.js`, `api/auth/[action].js` | Accounts: for sharing levels and songs, and for the people who run the site |
| `js/editor/sheet.js`, `online.js`, `changes.js` | In the editor: signing in, your shared levels, edit links and the changes sent through them |
| `api/_lib/owner.js`, `checked.js`, `edits.js`, `diff.js` | On the server: who a level belongs to, the checks before storing, edit links and sent changes |
| `admin.html`, `js/admin.js`, `api/admin/` | The admin page at `/admin`: sound uploads, shared levels and accounts |
| `js/admin-songs.js` | On the admin page: tap maps for the tracks, and the songs players let others use |
| `js/admin/path-tool.js`, `path-view.js`, `path-strip.js`, `draft.js`, `css/paths.css`, `api/_lib/paths.js` | The Paths part of the admin page: tapping a new path for part of a level, see "Tapped paths" below |
| `js/tray.js` | The menu tray at the right edge |
| `api/page.js`, `api/_lib/preview.js`, `drawing.js`, `images/previews/` | The pages behind shared links, with a preview of their own, see "Link previews" below |
| `js/update-bar.js`, `sw.js` | Offline support and the "new version" bar |
| `js/patch-notes.js`, `patch-notes.json`, `css/patch-notes.css` | The Patch notes page, opened by the button under Settings in the edge tray and by "What's new" in the update bar. Newer versions stand at the top with a Reload button. `sw.js` fetches the JSON from the network first, because whoever sees the update bar still runs the old version |
| `js/store.js` | Settings and records, saved on the device |
| `js/level-list.js` | The home page's search and its pages of 10 levels |
| `js/loading.js` | The loading screen shown until a level is ready to play |
| `js/sync.js` | Music sync by tapping: in Settings, and for one level before it starts |
| `js/game/run.js` | Rules of one game session, on a fixed tick |
| `js/game/check-run.js` | Anti-cheat: replays a session and scores it |
| `js/game/game.js` | Song clock, input, sound and drawing |
| `js/game/level.js` | Turns level data into a path |
| `js/game/world.js` | 3D scene and camera |
| `js/game/looks.js`, `js/game/lines.js` | Scene palettes and line styles |
| `js/game/decals.js`, `effects.js` | Percentages and crowns on the path, glows, puffs and splashes |
| `js/game/piano.js`, `chaos.js`, `journey.js`, `racing.js` | Scenery for The Piano, The Chaos, The Journey and The Racing |
| `js/game/journey/` | The Journey's sections, one file each, `kit.js`, which they all build with, and `shapes-ice.js` and `shapes.js`, the ice, sand, rock and grass that hold the line up |
| `js/game/indian.js`, `js/game/indian/` | Scenery for The Indian Journey, one file for each section. They build with The Journey's `kit.js` and their own |
| `js/game/indian/festival.js` | The city's festival in The Indian Journey: people, elephants, floats, umbrellas and lanterns |
| `js/game/indian/festival-plan.js` | Where the solid things of the stepwell and the palace gardens stand, shared by the scenery and the grounds |
| `js/game/skyline.js`, `js/game/skyline/` | Scenery for Skyline: its sections, `show.js` for what bursts and flies all the way through, `kit.js`, which they build with, `live.js`, which moves buildings in the vertex shader, and `models.js`, which loads its models |
| `js/game/skyline/sea.js`, `js/game/skyline/night.js` | Skyline's two ends: the sea before dawn, and the evening and starry night that lead into the pyramid |
| `js/levels/skyline-ground.js` | The flat tops of Skyline's scenery that hold the line up beside the path |
| `js/levels/the-indian-journey-ground.js` | The same for The Indian Journey, with the sides that stop the line |
| `models/skyline/kit.bin` | Boats, trains and a plane for Skyline, see "Models" below |
| `js/game/dazzling.js` | Scenery for Dazzling |
| `js/game/first.js` | Scenery for First Steps: a meadow at dawn and the duckling that walks with the line |
| `js/levels/first-steps-ground.js` | First Steps' meadow, streams, trees and mushrooms, for both the rules and the drawing |
| `js/game/dazzling/gate.js`, `lake.js` | Dazzling's gate and midway, then the lake |
| `js/game/dazzling/coaster.js`, `tunnel.js` | The coaster tracks and trains, then the lantern tunnel |
| `js/game/dazzling/wheels.js`, `show.js` | The great wheels, hoops and searchlights, then the fireworks show |
| `js/game/dazzling/fair.js`, `lively.js` | Gates, confetti, bells, teacups, the loose horse and cannons, then fountains, swans and lanterns |
| `js/game/dazzling/react.js`, `anim.js` | Sparks and splashes where the line goes, and the movement every set piece is timed with |
| `js/game/dazzling/horse.js` | The runaway horse's gallop: legs, neck and tail |
| `js/game/dazzling/balloon.js` | The red balloon that leads the way through the night |
| `js/game/dazzling/sky.js` | Sunset, horizon glow, moon and stars |
| `js/game/dazzling/kit.js`, `gear.js` | Lamps, glows, reflections, tents, decks and boats they all build with |
| `js/game/dazzling/models.js`, `models/dazzling/funfair.json` | Borrowed models, see "Models" below |
| `js/made/format.js` | The saved form of a player-made level: checks it, tries it out and turns it into a level file. The server uses it too. |
| `js/made/cloud.js`, `shared.js` | Sharing levels from the pages: open, save, take down and report. `shared.js` has what the server needs too. |
| `js/made/shelf.js` | The home page's levels: built-in ones, then published ones in a tab of their own, and one opened by link |
| `js/made/picture.js` | Draws the card picture of a made level |
| `js/made/report.js` | The window for reporting a made level |
| `api/levels.js`, `api/_lib/made.js` | Shared levels and their songs, see "Shared levels" below |
| `js/made/taps.js`, `api/_lib/taps.js` | Tap maps: cleaning them, turning them into turns, and keeping them in the database. See "Tap maps" below |
| `js/made/moves.js` | How things in a player-made level move: the pose at any beat, and ready-made moves |
| `js/made/air.js` | Air taps: taps made while the line is off the ground, each setting something off |
| `js/made/solid.js` | What the line stands on or bumps into, carried along when a player's copy moves, turns, sizes, animates or removes the scenery it belongs to |
| `js/game/pieces.js` | A built-in level's scenery split into pieces, so a player's copy can move, turn, size, colour, animate and remove them |
| `js/game/post.js` | The post-processing setting: bloom, shade in corners, sunbeams and a light grade over the drawn scene |
| `js/game/made.js`, `things.js` | Scenery for player-made levels, and the library of things a player can put in one |
| `js/game/light.js` | The Light line: a ball of rainbow light and its fading trail |
| `js/game/slither.js` | The Slither line: a snake of a fixed length, and how it dies |
| `js/game/dots.js` | Round glowing lights that face the camera, for Light and Slither |
| `js/game/shapes.js` | Joins shapes into one, each in its own colour |
| `js/game/airfx.js` | The sparks, ring and flash an air tap can set off |
| `js/game/sculpt.js` | Low-poly modelling: blocks, rocks and crystals |
| `js/game/ground.js` | Ground and solid things beside a path, shared by the rules and the scenery |
| `js/game/props.js` | Ready-made things to put in a scene: ship, bear, cactus, balloon, islands and more |
| `js/game/circuit.js` | Things for a race track: cars, stands, arches, flags, pit buildings and more |
| `js/game/podium.js` | The prize giving after The Racing: a cup, a crowd taking pictures and confetti |
| `js/game/haze.js` | A glow that low things sink into |
| `js/game/water.js` | The sea |
| `js/game/song.js`, `song-worker.js`, `audio.js` | Music and sound |
| `js/sound-files.js`, `api/audio.js` | Recorded songs and effects from the private bucket. Every track in it can be fetched by name, except players' uploads (`made-<song id>`) |
| `js/game/points.js` | Difficulty from taps a second, and points for a run |
| `js/levels/` | One file per level, see "Level files" below |
| `editor.html`, `css/editor.css`, `js/editor/main.js` | The level editor at `/editor`: your own levels, new ones, sharing, and shared links at `/l/<id>` |
| `js/editor/edit.js`, `view.js`, `recorder.js` | Editing a level, the picture of it, and making a path by playing |
| `js/editor/timeline.js`, `panels.js`, `parts.js`, `palettes.js`, `gizmo.js` | The timeline, the tabs, what they are built from, ready colours, and the arrows that move things |
| `js/editor/library.js` | Levels and songs kept on the device |
| `js/editor/path.js` | A path as turns and marks, which is easier to edit than a level file |
| `js/editor/uses.js`, `tappanel.js` | What each tap of the tap map does: turns, is made in the air or is not used, and the path that follows |
| `js/editor/remake.js` | Turns a built-in level into one a player can change |
| `js/editor/music.js`, `mp3-worker.js` | A player's own song: checks it, makes it an MP3 and gets it ready |
| `js/editor/beats.js`, `beat-worker.js` | Finds the tempo, beats and notes of a song |
| `js/editor/suggest.js` | Suggests a path that turns on the song's strong notes, or on a tap map |
| `js/editor/tapper.js`, `tap-view.js`, `css/taps.css` | The tapping screen, for the editor and the admin page, and the path in 3D that the taps make on it |
| `vendor/mp3-encoder/` | The LAME MP3 encoder and its licences, loaded only to convert a song |
| `js/leaderboard.js`, `js/api.js` | Leaderboard window, names and sending runs |
| `js/race/` | Races with friends: pairing, lobby, rules and bots |
| `js/live/` | Other people on the same level right now |
| `js/chat-box.js`, `js/chat.js`, `js/word-filter.js` | Chat and its rules |
| `api/leaderboard/` | Reads the boards, checks names and takes runs |
| `api/turn.js` | Short-lived relay details for races |

## Before each deploy

Bump `VERSION` in `sw.js`. Without that, returning players keep the old version. Add any new file to `ASSETS` there too.

Add the new version to `PATCHNOTES.md` in the project root, then run `node scripts/build-patch-notes.mjs`, which checks the format and writes `patch-notes.json` (never edit that by hand). The format is described at the top of the script. Versions marked `(small)` and lines that start with `Admin:` or `Behind the scenes:` stay off the page. `tests/patch-notes.test.mjs` fails if the version in `sw.js` has no entry.

## Controls

Tap, click, Space, Enter or an arrow key turns the line. Escape or P pauses.

## Anti-cheat

Each game session (one go at a level, revives included) logs its taps. `checkRun()` replays them through the same rules and works out the score itself. It rejects sessions that:

- were not played by hand from start to end
- don't replay to a valid finish or death
- continue from a crown that wasn't taken
- were played faster or slower than real time
- used scripted input, or hit 16 corners in a row with robotic precision

Only checked runs become records, and each record keeps the run that earned it. A record without one is ignored. The leaderboard gets the taps, never a score, and runs `checkRun()` again on the server.

## Leaderboard

| Board | Counts |
|---|---|
| Best | Each player's single best run |
| Total | Each player's best run on every level, added up |

Points: 10 for each percent, 50 for a gem, 100 for a crown kept and 500 for finishing, times 1 to 2 by the level's difficulty. Difficulty runs from 1 to 10 and is worked out from the taps a second the path asks for and how wide the path is (`js/game/points.js`). A built-in level can set `difficulty` itself. The home page lists levels by difficulty, then the wider path first. Runs made offline are kept on the device and sent later. Players have no accounts, so anyone who picks the same name shares its entry.

## Link previews

Chats and social sites read a link's preview from the page's head and run no scripts, so `vercel.json` sends shared links to `api/page.js`. It sends `index.html` or `editor.html` with the title, description, picture and `theme-color` changed. With no database, or for a level that's gone, it sends the page as it is.

| Link | Preview |
|---|---|
| `/l/<id>` | The level's name, maker, difficulty and length |
| `/p/<id>?reached=<percent>` | The same, and how far the player got. This is what Share sends after a run |
| `/edit/<id>#<secret>` | An invitation to change the level. Browsers never send the part after the `#`, so the server doesn't see the secret |
| `/join?id=<code>` | An invitation to a race, with its code |

The colour is the level's sky where the line sets off. A built-in level's picture is a file, and so is that of a player's level with a built-in level's colours. For the others `GET /api/page?picture=<id>` draws the path in the level's own colours, with `js/made/picture.js` on a small canvas of its own. A preview doesn't count as opening the level. Previews of private levels ask search engines not to list them, but anyone with the link can see them.

## Shared levels

A shared level has a short link, `/l/<id>`. Whoever opens it gets their own copy. Playing, opening and reporting need no account. Sharing a level, uploading a song and sending changes need one, read from the session token. A level belongs to the account that shared it, so it can be updated and taken down from any device. Levels shared before accounts are taken over by the account at that device's next signed-in save.

The maker can make an edit link, `/edit/<id>#<secret>` (older ones are `/editor?edit=<id>#<secret>` and still work). The server stores the secret's hash. Someone with the link changes their own copy and sends it in; it waits in `dancingline_edits` until the maker accepts or declines it. The maker can replace the link or turn it off. Official levels have none.

| Call | Answer |
|---|---|
| `GET /api/levels?id=` | `{ id, data, maker, official, version, song_url }` |
| `GET /api/levels?official=1` | `{ levels: [{ id, data, maker, version }] }`, oldest official first |
| `GET /api/levels?song=` | The MP3, when a level uses it, it is listed or it is yours |
| `POST /api/levels` `{ action: "song", bytes, agreed: true }` | `{ id, upload_url }`, where the page PUTs the MP3 |
| `POST /api/levels` `{ action: "save", id?, data }` | `{ id, version, data }` |
| `GET /api/levels?mine=1` | `{ user, levels, sent }`: your levels and the changes you sent |
| `GET /api/levels?edit=<id>` with `x-edit-secret` | The level, for someone with its edit link |
| `POST /api/levels` `{ action: "link", id, on }` | `{ secret, edit }` or `{ edit: null }`, for the maker |
| `POST /api/levels` `{ action: "send", id, data, version, note }` with `x-edit-secret` | `{ status, at }` |
| `GET /api/levels?changes=<id>` and `?change=<n>&level=<id>` | The waiting changes, and one whole, for the maker |
| `POST /api/levels` `{ action: "accept", id, change, version, at }` | `{ version, data, previous }` |
| `POST /api/levels` `{ action: "decline", id, change }` | `{ ok }` |
| `POST /api/levels` `{ action: "publish", id, on }` | `{ review }`: `waiting`, or `null` when taken back, for the maker |
| `POST /api/levels` `{ action: "report", id, reason, note }` | `{ ok }` |
| `DELETE /api/levels?id=` | `{ ok }` |
| `GET /api/admin/levels?show=review`, `reported`, `official` or `new` | `{ levels }` with their open reports |
| `POST /api/admin/levels` `{ id, action }` | `{ ok }`; `action` is `approve` (with `version`), `decline` (with `note`), `unofficial`, `keep` or `delete` |
| `GET /api/admin/levels?paths=1` | `{ paths }`, newest first |
| `POST /api/admin/levels?paths=1` `{ level, from_beat, to_beat, turns, taps, note }` | `{ ok }` |
| `PATCH /api/admin/levels?paths=1` `{ id, status }` | `{ ok }`; `status` is `new`, `done` or `dropped` |

- Songs are MP3s of up to 5 MB (admins can upload tracks of up to 10 MB on the admin page), in the `dancingline-audio` bucket as `made-<song id>.mp3`. The uploader has to say they may share the song.
- Limits: 6 songs a day for each account and 12 for each address, 30 saves an hour for each account, 20 sent changes an hour for each account, 20 publishings a day for each account, 8 new accounts a day for each address, 10 reports an hour for each address and one report a day on the same level.
- A level nobody opens for 90 days is deleted, and so is a song over a day old that no level uses and nobody shared. About one save in ten does this.
- While playing, the Settings window and the finish screen offer "Make my own version": `/editor?from=<level id>` for built-in levels, `/l/<id>` for shared ones.
- `/p/<id>` plays a level, shared or built in. Older links are `/?made=<id>`. Only official ones have a leaderboard, and races use built-in levels.
- A shared level is private: only people with its link find it. Its maker can publish it, which puts it in the review queue ("To review" on the admin page's Levels tab). An admin approves the version they looked at, or declines it with a reason the maker sees. An approved (`official`) level is listed for everyone in the home page's community tab, credited to its maker, can't be changed or taken down by them, is never cleared out, and its runs count on the leaderboard.

- A level remade from a built-in one plays that level's song, so it has no song of its own and needs no upload.
- "Pick a song" also offers every other track in the bucket (the ones under "Unused songs" on the admin page), to everyone. A level made from one names it in `song.track` and needs no upload either. A track can't be deleted while a shared level plays it. Sharing such a level needs `migrations/012_dancingline_track_songs.sql`.

Sharing needs `migrations/003_dancingline_accounts.sql` to `010_dancingline_numbers.sql`, and `012_dancingline_track_songs.sql`.

## Tap maps

A tap map is the times someone tapped along to a song, in seconds from the start of its file. The suggested path turns on them. It needs `migrations/006_dancingline_tap_maps.sql`. Until that has been run, the calls below answer "Tap maps aren't available yet" and everything else works as before.

`migrations/011_dancingline_level_tap_maps.sql` gives each song with a built-in level a tap map made from that level's corners, unless the song already has one. It isn't kept in step: after changing a level's path, tap its song again on the admin page's Sounds tab.

A player's song and its tap map go to other players only when the uploader ticks "Let others use this song and tap map" and an admin approves it on the Songs tab. A signed-in admin can use every uploaded song.

| Call | Answer |
|---|---|
| `GET /api/levels?songs=1` | `{ songs: [{ id, title, artist, seconds, bpm, taps }], tracks: [name], unused: [name] }`: listed songs, tracks with a tap map, and tracks no built-in level plays |
| `GET /api/levels?taps=<song id>` or `?track=<name>` | `{ taps, source }`, or `{ taps: null }` |
| `POST /api/levels` `{ action: "taps", song, taps, source, name }` | `{ ok }`, for the uploader; `source` is `player` or `auto` |
| `POST /api/levels` `{ action: "open", song, open, agreed, title, artist, seconds, bpm }` | `{ open, approved }`, for the uploader |
| `GET /api/admin/sounds?songs=1` | `{ songs }` shared by their uploaders; add `&play=<id>` for `{ url }` |
| `GET /api/admin/sounds?taps=<song id>` or `?track=<name>` | `{ maps: [{ id, source, by_name, taps, created_at }] }` |
| `POST /api/admin/sounds` `{ action: "taps", song or track, taps }` | `{ ok }`, saved as the admin's |
| `POST /api/admin/sounds` `{ action: "approve" or "takeback", id }` | `{ ok }` |
| `DELETE /api/admin/sounds?song=<id>` | `{ ok }`, when no level uses it |

- Up to 3000 taps, at least 0.08 seconds apart. Limits a day: 12 tap maps for each account and 24 for each address, and 20 and 40 changes to sharing.
- A song others may use is kept even when no level uses it.

## Races with friends

Up to 8 players, paired by code, link or QR code. The host picks the level and up to 7 bots, and people take seats before bots. Everyone starts together with one life each, and the highest score wins. Someone who joins halfway watches until the next race.

- Pairing follows `docs/STUN-p2p-spec.md`: PeerJS introduces the devices and the race runs directly between them.
- If a guest can't connect directly, it tries once more through Cloudflare, following `docs/CFTURN-p2p-spec.md`.
- The host replays every run to score it. If the host leaves, the race ends.
- Bots play by the same rules. Their runs never reach the leaderboard.

## Other people on the level

On your own, you see up to 7 others playing the same level right now as see-through lines. It uses Supabase Realtime broadcasts, so nothing is stored, and nothing is sent while you're alone. A level fills up in groups of 8. Players can turn it off in Settings.

Each message uses the monthly quota shared by every app in the Supabase project. The dials are in `js/live/limits.js`.

## Chat

"Party" reaches the race lobby and "Level" reaches the people you see on the level. Messages are cleaned, cut to 160 characters and censored on the device that shows them, and kept nowhere. Tapping a name mutes it.

## Tapped paths

An admin can tap a new path for part of an official level. Nothing of the level changes; each one is a row of `dancingline_paths` (`migrations/006`) to build the level round: `level` is the level's id, `from_beat` and `to_beat` the section in the level's own beats (beat 0 is `song.from` seconds into its song), `turns` the beats at which the line should turn inside it, taking the place of every turn the level has from `from_beat` to `to_beat`, `taps` the seconds into the song file where the admin tapped, with their sync delay taken off and before any snapping or editing (empty when nothing was tapped, so the section is only flagged), `note` what they want there, `status` `new`, `done` or `dropped`, `by_user` who sent it, and `created_at` and `updated_at` when.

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
| `lantern` | Beat within the straight for a crown, the checkpoint |
| `jump` | `[start beat, beats in the air, height change, how high]`, the last one optional |
| `drop` | `[beat, how far down]` |
| `glide` | `[beat, beats in the air, how far down]`, a gentle flight off an edge |
| `flip` | `[beat, beats in the air]`, or a list of them. The line goes to the other side of the path and gravity turns over. The path there is thin, and like glass while the line is under it. |
| `wall` | `true` puts a block after the corner, so a late turn crashes |

The rest of the file:

- `bpm`, `speed`, `width`, `seed`: tempo, units per second, default path width, and the number that fixes scenery and melody
- `dir`: `1` to start towards the right
- `keys`: `[from beat, to beat]` pairs where piano keys fence the path in
- `rails`: `[from beat, to beat]` pairs with low walls along both sides
- `rise`: parts of the path that move in just ahead of the line, from below, or from above if `depth` is negative
- `rise` entries with `squares: true` bring the path in one square at a time.
- `rise` entries with `how(u, i)` give the path their own way in: `[dx, dy, dz, rx, ry, rz, size]` for how far off piece `i` still is, with `u` going from 1 to 0.
- `rise` entries with `roll: true` turn each piece over about its length as it comes up.
- `start`: the beat the level opens on, 0 or before, for a level whose song has an opening. `song.from` is still where beat 0 is.
- `crumble`: parts of the path that break away once the line has passed, as `{ from, to, when }`
- `tint`: `[from beat, colour]`, another path colour from that beat on
- `shade`: how dark the shadows are, from 0 to 1
- `walled`: `[from beat, to beat]` where walls stand close, as in a cave. A narrow screen's camera steps back, and here it leaves out what is between it and its usual place.
- `apron`: `false` when the scenery draws the ground under the pyramid itself.
- `sun`: `[x, y, z]`, the side the light comes from, or a list of `[beat, [x, y, z]]` when it moves.
- `slabs`: `[from beat, thickness]` pairs. `null` runs the path down to the floor.
- `haze`: a glow over low things, by beat: the height where it covers all (`low`), where it starts (`high`), and how far out it fades (`near`, `far`)
- `ground`: height of a flat floor below everything
- `pads`: `false` hides the jump pads
- `peak`: `[width, height]` of the pyramid
- `checks`: `true` for a black and white pyramid
- `gem`: colour of the gems
- `open`: `[from beat, to beat]` pairs where the ground beside the path holds the line too. It can go its own way there, and only solid things stop it. `js/game/ground.js` lists those for each `stage`.
- `grounds`: flat tops of scenery that hold the line up beside the path, and whose sides stop it: `{ pts: [[x, z], ...], top, bottom, from, to }` in units and beats, or a function of the level that returns them. Anything that looks solid belongs here, drawn from the same shapes.
- `bare`: `[from beat, to beat]` pairs where the path isn't drawn, such as when the line runs on water
- `railGap`: how far the `rails` stand from the path
- `bed`: solid ground under the path, `{ y, from, to }`. Falling onto it crashes the line.
- `veil`: `[beat, colour, 0 to 1]` over the whole screen, for lightning or a fade
- `water`: `{ y, from, to }`, the height of the water, or a function of the level that returns it. Falling in ends the run with a splash. With `flood` it runs in from under the line over that many beats, and with `ebb` it sinks away over that many before `to`.
- `fog`: where the haze starts and ends, counted from the camera's distance
- `stage`: scenery with its own file, `first`, `piano`, `chaos`, `journey`, `racing`, `dazzling`, `skyline` or `made`. Leave out `scenery` then.
- `teaches`: `true` turns Guidance on until the player chooses otherwise
- `pyramid`: palette colour of the pyramid, `path` if left out
- `scenes`: palette changes, by name from `js/game/looks.js`
- `scenery`: `garden`, `lanterns` or `crystals`
- `camera`: angle, tilt, distance and optional `fov` and `lead`, eased over `over` beats. `kind` is `2d` for a flat view from above or `iso` for isometric, and 3D if left out. `tilt` is how far down it looks, if it isn't aimed at the line.
- `flight`: the camera as a smooth curve, used instead of `camera`. Rows of `[beat, yaw, pitch, distance, lead]`. Two rows on the same beat make a cut.
- `road`: beats where the camera starts over. It glides along the middle of the road in between.
- `crownMarks`, `marks`: signs put in place by hand, as `{ at: [x, y, z], turn, size, on }`. `on` tilts it to lie on a slope, and `from` is the beat its surface is there. Every other sign is a plate held to the path by two arms.
- `faces`: pyramid colours for each side, as `{ first, second, foot }`
- `leave`: how far the camera pulls back after the end, `1.35` if left out
- `landing`: half the width of the landing where a new keyboard starts
- `song`: key, chords and which instruments play from which beat. The lead plays a note on every turn.
- `hints`: optional on-screen text

The last straight always slants into the pyramid, which opens as the line gets near. No taps count after the last corner.

To use a recorded track, add its name to `SOUND_FILES` in `js/sound-files.js`, set `src: soundUrl("name")` in `song`, and upload `name.mp3` to the `dancingline-audio` bucket. Keep it to 10 MB. The level starts at 0 seconds in the file, unless `song` has `from`, the second in the file where beat 0 is. `fade` fades the music out over that many seconds at the end. The file is the only music the level has. If it can't load, the level is silent and says so.

### Adding a line skin

Add it to `js/game/lines.js`, save a square preview as `images/lines/<id>.webp` and add that to `ASSETS` in `sw.js`. It then shows on the Skins page, opened from the edge tray.

### Adding a level

1. Copy a level file and give it a new `id`.
2. Add it to `js/levels/index.js`.
3. Save a 1280x960 preview as `images/levels/<id>.webp`, and a 1200x630 one for shared links as `images/previews/<id>.jpg`.
4. Add the level file and the `.webp` to `ASSETS` in `sw.js`, then bump `VERSION`.
5. Run `node --test tests/*.test.mjs`. It fails if the level can't be finished.

## Models

Taken from free models, all released as [CC0](https://creativecommons.org/publicdomain/zero/1.0/), and cut down to shapes and flat colours. A level still plays if its models can't load.

| Models | Maker | File | Source |
|---|---|---|---|
| Coaster cars and fairground stalls, from Coaster Kit | Kenney | `models/dazzling/funfair.json` | https://opengameart.org/content/coaster-kit |
| Horse, from Farm Animals Pack | Quaternius | `models/dazzling/funfair.json` | https://opengameart.org/content/lowpoly-animated-farm-animal-pack |
| Boats, buoy, freighter and cargo, from Watercraft Kit | Kenney | `models/skyline/kit.bin` | https://opengameart.org/content/watercraft-kit |
| Trains, from Train Kit | Kenney | `models/skyline/kit.bin` | https://opengameart.org/content/train-kit |
| Plane, from 32 Low Poly Models | drummyfish | `models/skyline/kit.bin` | https://opengameart.org/content/32-low-poly-models |

## three.js

`vendor/three.min.js` is three.js r188, cut down to the parts the game uses and minified with esbuild. It's kept here so the game works offline.

To use another three.js class, list it in an entry file that re-exports from `three`, then run:

```bash
npx esbuild entry.js --bundle --minify --format=esm --outfile=three.min.js
```

The current exports are the names imported by the files in `js/game/`.
