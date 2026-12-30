# Air taps: the maker decides what each tap does

Worktree: S/wt/air (S = /tmp/claude-0/s/758853651028/scratchpad). Not committed.

## Done (code written)
- Timeline top row shows the tap map: dot = Turn, triangle = In the air, ring = Not used. Pick one, several (Pick several / Shift / slide along) or a stretch (From/To). Panel in `js/editor/tappanel.js`.
- Path follows at once; uses are read from the path and `data.air`, not stored apart (`js/editor/uses.js`). Jumps put turns into `data.parked` and give them back.
- Added things beside the path are mirrored or moved with it (only for tap changes and jump parking; ordinary Add turn / Delete behaves as before).
- Air taps: `data.air` [{id, beat, fx}], moves with `tap: id`, window 0.2 s, replayed by `run.js` / `check-run.js` in the same `leg.taps` list (no server change). Autoplay hits them, revive restores them. Effects in `js/game/airfx.js`, floating box in `world.js`.
- Also: `js/made/air.js`, `moves.js` (gated), `format.js`, `solid.js`, `ground.js`, `level.js`, `game.js`, `made.js`, `pieces.js`, `panels.js`, `edit.js`, `view.js`, `timeline.js`, `css/editor.css`, `sw.js`, README, `tests/air.test.mjs`.

## Checks run
- `tests/air.test.mjs` 11/11.
- made, moves, pieces, taps, made-levels, path, paths, shelf, leaderboard: 81/81.
- levels, race, live and others: running, log in S/air-levels.log.

## Left
- Browser check: script S/pc/air.cjs (server `node S/serve-air.mjs`, port 8141; args width height), pictures in S/shots/air-<width>-*. Look at 390x844 and 1280x720, and the hit/miss stills.
- Merge with the accounts helper's changes (this job did not touch `editor/main.js` or `api/levels.js`).

## Choices
- "In the air" needs a jump, flip or slope under the tap; on flat ground it is refused with a plain message.
- An air tap whose jump is removed waits (shows Not used) and comes back with a jump.
- A new air tap sets off Sparks until changed.
