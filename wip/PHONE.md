# Round of fixes from playing on a phone

S=/tmp/claude-0/s/758853651028/scratchpad. Read $S/BRIEF2.md first: its rules, tools and report all apply. Differences:
- Work only in your own worktree named in your task. Level indexes there: first-steps 0, dazzling 1, the-piano 2, the-journey 3, skyline 4, the-chaos 5, the-racing 6.
- `WT=$S/wt/<name> bash duo2.sh journey "<video beats>" <out> <cols>` puts our picture above the recording's in shots/<out>.jpg.
- The owner's pictures are phone portrait. Check at 412x900 as well as 16:9 (look.cjs takes width and height).
- Six workers share 4 cores: one render or test run at a time, each under a minute.
- Be economical: fix the listed things well, don't rebuild what is fine. Keep files working at every step, copies are saved now and then.

New in the rules (js/game/ground.js, run.js, level.js, tests/ground.test.mjs): a level's `grounds` lists flat tops of scenery that hold the line up when it leaves the path, `{ pts: [[x, z], ...], top, bottom, from, to }` in units and level beats, or a function of the level that returns them (no three.js in it). A top up to 0.25 above the line is run up onto, a lower one is landed on (falls over 3.4 still die), a higher side is a crash. The owner: "solid objects should always be solid even when off the path". So everything next to the path that looks like ground must be in it, drawn from the same shapes (put shapes shared by drawing and rules in a plain data file such as js/levels/<id>-ground.js or js/game/<stage>/shapes.js, with a sw.js ASSETS line and a README row). Never an invisible wall, never a solid look that lets the line through.

The owner's other standing wishes: animations are smooth (slow up and down glides, no bouncing, no shaking or jitter), and every level tells a story from start to finish.
