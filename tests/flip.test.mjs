import assert from "node:assert/strict";
import { test } from "node:test";
import { compileLevel } from "../main-site/js/game/level.js";
import { Run } from "../main-site/js/game/run.js";

const make = (track) => compileLevel({ id: "t", bpm: 120, speed: 11, width: 2.7, seed: 1, slabs: [[0, 1]], scenes: [{ beat: 0, look: "garden" }], track });
const play = (level) => {
  const run = new Run(level);
  run.setAutoplay(true);
  run.state = "playing";
  return run;
};
const finish = (run) => {
  while (run.state === "playing") run.step();
  return run.state;
};

test("the line flips under the path and back, picking up what hangs there", () => {
  const run = play(make([4, { b: 4, flip: [1, 1] }, 2, { b: 2, gem: 1 }, { b: 4, flip: [1, 1] }, 2, 4]));
  while (run.beat < 9) run.step();
  assert.equal(run.player.up, -1);
  assert.equal(run.player.y, -0.5);
  assert.equal(finish(run), "done");
  assert.equal(run.player.up, 1);
  assert.equal(run.player.y, 0);
  assert.equal(run.gemsTaken.size, 1);
});

test("the line can jump while it hangs under the path", () => {
  const run = play(make([4, { b: 4, flip: [1, 1] }, { b: 3, jump: [1, 1] }, { b: 3, jump: [1, 1, 1] }, { b: 4, flip: [1, 1] }, 2, 4]));
  assert.equal(finish(run), "done");
  assert.equal(run.player.y, -1, "up is towards the path, whichever side the line is on");
});

test("a crown under the path brings the line back under it", () => {
  const run = play(make([4, { b: 4, flip: [1, 1] }, { b: 3, lantern: 1 }, 2, { b: 4, flip: [1, 1] }, 2, 4]));
  while (run.beat < 13) run.step();
  run.die("fall");
  run.toLantern();
  assert.equal(run.player.up, -1);
  run.state = "playing";
  assert.equal(finish(run), "done");
});

test("missing a turn under the path falls up and away", () => {
  const run = new Run(make([4, { b: 4, flip: [1, 1] }, 2, 2, 4]));
  run.state = "playing";
  while (run.beat < 4) run.step();
  run.turn();
  assert.equal(finish(run), "dead");
  assert.equal(run.cause, "fall");
  assert.ok(run.player.y > 2);
});
