# The Indian Journey: nothing pops into view (stopped early)

Worktree: scratchpad `wt/pop-india`. Nothing committed. Edited files (all in `main-site/js/game/indian/`): `farm.js`, `town.js`, `kit.js`.

## Done in the code (syntax checked only; not seen in pictures, not re-measured, tests not run)

- `farm.js`: middle of the farm, far yard and the knocked pot now start at -Infinity (they switched on in view, level beat 1.87). Near bales of the far yard (switched off in view, 16.34) are a loose mesh that sinks over video beats 10.5 to 13.4.
- `town.js`: every town part, the groove over the sand, pots and cubes now start at -Infinity (popped at 11.87, 18.87, 19.34, 32.87). `ride()` lost its `from` argument. The sinking houses' move starts at -Infinity so a jump back resets them.
- `kit.js` `clouds()`: powder swells from nothing and fades in over 0.45 beat (popped at 30.87, 31.34, 37.87, 39.87, 29.1).

To check: triangle count at the start on phone (town now drawn from beat 0), and that the sinking bales don't cover the line.

## Found, not fixed

Level beats, from `pops.cjs` over 40 to 90 (`pops-india-b.txt`, measured after the edits above):

- 53.13 (8.1% of screen, 71 meshes on) and 54.80 (off, two small meshes): town to harbour. `harbour.js` `FROM = 50.3` (video) switches the whole harbour on at once. Plan: start the far things earlier so they come out of the haze, or raise them out of the sea, ships first; check the sea `water` part (`from: FROM`).
- 84.87 and 86.87: harbour to caves. On: cave meshes (`caves.js`, `parts.push` near lines 213 and 237, and its own part ranges); off at `TO = 86` / water `to: 84` in `harbour.js`. Plan: start earlier or rise into place.
- 40.07, 51.13, 61.93, 63.47, 64.20 show as "alone" with no mesh switched: not looked at (likely powder, the flash or the lighthouse wall; check the pictures).
- Other switch-ons to read in `harbour.js`: smoke, gulls (`from: 50.5`), the streak part `FROM..62`.

## Left

Beats 90 to the end not measured (`pops-7.txt` had not been written). Station (`station.js` `FROM = 117.25`), city (`CUT`/`GONE` in `city.js`), stepwell (`from: 143, to: 190` water), garden (`BEFORE = 185.5`, parts from 194) and the palace are unchecked. The cuts at 120.06 and 128.3 stay. Then 1280x720, and `node --test --test-name-pattern="the-indian-journey" tests/levels.test.mjs`.

## Checks run

`pops.cjs 7 -99 45` (before the edits, `pops-india-a.txt`), `pops.cjs 7 40 90` (after), `node --check` on the edited files.
