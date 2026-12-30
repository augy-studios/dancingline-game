// Scenery that looks solid holds the line up beside the path, and its sides stop it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { compileLevel } from "../main-site/js/game/level.js";
import { Run } from "../main-site/js/game/run.js";

const make = (grounds) => compileLevel({
  id: "t", name: "T", bpm: 120, speed: 8, width: 2, dir: 1, track: [8, 4, 4, 4], grounds,
});
// Never taps, so the line runs on past the first corner
function straight(grounds, steps = 1200) {
  const run = new Run(make(grounds));
  run.state = "playing";
  for (let i = 0; i < steps && run.state === "playing"; i++) run.step();
  return run;
}
const level = make([]);
const { end } = level.segments[0];
const slab = (top, more) => ({ pts: [[-20, end.z - 1], [20, end.z - 1], [20, end.z + 200], [-20, end.z + 200]], top, ...more });

test("off the path with nothing below, the line falls", () => {
  assert.equal(straight([]).cause, "fall");
});

test("solid ground beside the path holds the line", () => {
  const run = straight([slab(0)]);
  assert.equal(run.state, "playing");
  assert.equal(run.player.y, 0);
  assert.ok(run.player.z > end.z + 5);
});

test("a small bump is run up, and a drop is landed on", () => {
  assert.equal(straight([slab(0.2)]).player.y, 0.2);
  assert.equal(straight([slab(-1.5)]).player.y, -1.5);
});

test("the side of something higher stops the line", () => {
  assert.equal(straight([slab(2)]).cause, "crash");
});

test("ground counts only during its own beats", () => {
  assert.equal(straight([slab(0, { to: 2 })]).cause, "fall");
});

test("a path that runs through higher ground stays open", () => {
  const run = new Run(make([{ pts: [[-20, -20], [20, -20], [20, end.z - 4], [-20, end.z - 4]], top: 2 }]));
  run.setAutoplay(true);
  run.state = "playing";
  for (let i = 0; i < 800 && run.state === "playing"; i++) run.step();
  assert.notEqual(run.cause, "crash");
});
