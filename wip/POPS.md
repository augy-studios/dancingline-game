# Nothing pops into view

The owner's words: "Objects in a level should not just appear in an instant. There should always be some sort of animation to make it appear, like it rising up, or I don't know, appearing from somewhere, because it doesn't make sense for some object to just magically in the blink of an eye just appear in front of the player. It is very random and weird."

How to find them (S = the scratchpad, copies in `wip/tools`):

- `ROOT=<worktree>/main-site node S/pops.cjs <level index> [from beat] [to beat] [w] [h] > S/pops-<name>.txt`. It freezes the camera between two moments 1/20 s apart and measures what changed by itself. Before and after pictures of the biggest go to `S/shots/pop-<index>-<beat>.png`. Do a stretch of about 40 beats at a time (20 to 40 s each).
- `python3 S/popsum.py <name>` keeps the true pops: "switch" (a mesh turned on or off while in view) and "alone" (one instant with nothing moving around it). It also lists off switches.
- Fast smooth movement and whole-screen colour fades are not pops. A "CUT" where the whole scene and the camera change in the same frame (into a cave, into the city) is meant. The first beat of a level is the tool settling.

How to fix one:

- Things that fit it: rise out of the ground, water, clouds or haze; unfold, open, grow from their foot, drive, fly, swim or walk in from out of view; be built up piece by piece on the beat. Smooth (ease in and out), over about 1 to 3 beats, staggered so a group doesn't come up as one block. It should fit the level's story.
- Or be there already: if it could simply stand in the distance and come out of the haze, let its section start earlier so it is on before the haze reaches it. That is the best answer for buildings, hills and ground. Watch the triangle count: about 100k on a phone picture at most.
- The same for things that go: only once they are out of view, or by sinking, driving off or folding away.
- What the line stands on must already be in place when the line can reach it, and the `grounds` lists have to match it.
- Everything takes its pose from the beat only. `world.calm` (reduced motion): a plain fade of place without bounce is fine.
- Never add a mesh, material or light during play: everything is made when the level is built, so it can be loaded before play. Lag midway comes from that.
