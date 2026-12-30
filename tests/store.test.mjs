// Saved records. Run with: node --test tests/*.test.mjs

import test from "node:test";
import assert from "node:assert/strict";

const saved = {
  "dancingline.records": JSON.stringify({
    "first-steps": { best: 100, gems: 3, lanterns: 1 },
    "the-piano": { best: 12, gems: 1, lanterns: 0, run: { level: "the-piano" } },
  }),
  "dancingline.board": JSON.stringify({ waiting: {}, sent: { dazzling: 900, "first-steps": 500 } }),
};
globalThis.localStorage = {
  getItem: (k) => saved[k] ?? null,
  setItem: (k, v) => { saved[k] = v; },
};
const { keepWaiting, recordFor, saveRun } = await import("../main-site/js/store.js");

test("a record needs the run that earned it", () => {
  assert.equal(recordFor("first-steps").best, 0);
  assert.equal(recordFor("the-piano").best, 12);
});

test("a better run replaces the record, a worse one changes nothing", () => {
  const run = { level: "first-steps", flags: [], legs: [] };
  assert.equal(saveRun("first-steps", { best: 40, gems: 2, lanterns: 0 }, run), true);
  const before = saved["dancingline.records"];
  assert.equal(saveRun("first-steps", { best: 30, gems: 1, lanterns: 0 }, run), false);
  assert.equal(saved["dancingline.records"], before);
  assert.equal(saveRun("first-steps", { best: 30, gems: 3, lanterns: 0 }, run), false);
  const r = recordFor("first-steps");
  assert.deepEqual([r.best, r.gems, r.lanterns], [40, 3, 0]);
});

test("points sent for an older path don't hold back a new run", () => {
  assert.ok(keepWaiting("dazzling", {}, 100));
  assert.equal(keepWaiting("first-steps", {}, 100), null);
});
