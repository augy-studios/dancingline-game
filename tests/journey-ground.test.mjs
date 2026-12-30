// The Journey: a missed turn lands on the rock, grass or lawn that is drawn there.
import assert from "node:assert/strict";
import { test } from "node:test";
import { compileLevel } from "../main-site/js/game/level.js";
import { Run } from "../main-site/js/game/run.js";
import def from "../main-site/js/levels/the-journey.js";

const level = compileLevel(def);
const START = 11.6325;

// Ride the path to a corner, don't tap it, and run on for a while.
function miss(corner, beats) {
  const run = new Run(level);
  run.setAutoplay(true);
  run.state = "playing";
  while (run.state === "playing" && run.beat < corner + START - 0.2) run.step();
  run.setAutoplay(false);
  while (run.state === "playing" && run.beat < corner + START + beats) run.step();
  return run;
}

const held = (corner, beats, where) => test(`missing the turn at ${corner} stays on ${where}`, () => {
  const run = miss(corner, beats);
  assert.equal(run.state, "playing", run.cause);
  // Held at this height, or only just stepping down on to lower rock
  assert.ok(run.player.y > -3 && run.floorAt(run.player) > -3);
});

held(168, 0.6, "the orange rock");
held(174, 0.5, "the canyon rock");
held(182.5, 0.5, "the canyon rock");
held(208.5, 0.6, "the great rock");
held(209.5, 0.6, "the great rock beyond the planks");
held(222, 1, "the grass island");
held(237, 0.5, "the lawn");
held(245, 0.5, "the lawn");

test("the lawn is wider than the zigzag over it", () => {
  const R = Math.SQRT1_2;
  const lawn = level.grounds.reduce((a, g) => (g.from < 240 + START && g.to > 250 + START && g.top === -0.01 ? g : a), null);
  const across = lawn.pts.map(([x, z]) => (x - z) * R);
  for (const t of level.tiles.filter((t) => t.beat > 235 + START && t.beat < 255 + START)) {
    for (const [x, z] of [[t.x0, t.z0], [t.x1, t.z1], [t.x0, t.z1], [t.x1, t.z0]]) {
      const c = (x - z) * R;
      assert.ok(c > Math.min(...across) && c < Math.max(...across), `corner at ${c.toFixed(1)} pokes out`);
    }
  }
});
