import assert from "node:assert/strict";
import { test } from "node:test";
import { clean, LevelError, toDef, tryOut } from "../main-site/js/made/format.js";
import { compileLevel } from "../main-site/js/game/level.js";

const basic = () => ({
  v: 1, name: "Test", maker: "Someone", song: { bpm: 120, from: 1.5, length: 60 }, speed: 11, width: 2.7, thick: 1,
  track: [4, 2, { b: 4, flip: [1, 1] }, 2, { b: 4, flip: [[1, 1]], gem: 3 }, { b: 3, jump: [1, 1] }, 4],
  things: [{ id: 1, kind: "tree", at: [1, 2, 3] }], moves: [{ who: [1, 9], beat: 2, over: 1, at: [0, 3, 0] }],
});

test("a level is cleaned the same way twice, and can be finished", () => {
  const once = clean(basic());
  assert.deepEqual(clean(JSON.parse(JSON.stringify(once))), once);
  assert.deepEqual(once.moves[0].who, [1]);
  assert.ok(tryOut(once).ok);
  assert.equal(compileLevel(toDef(once)).def.song.from, 1.5);
});

test("fields it doesn't know are dropped, and numbers are kept in range", () => {
  const level = clean({ ...basic(), evil: "<script>", speed: 9999, looks: [{ sky: "url(x)" }] });
  assert.equal(level.evil, undefined);
  assert.equal(level.speed, 22);
  assert.match(level.looks[0].sky, /^#/);
});

test("broken levels are refused in plain words", () => {
  for (const data of [null, { v: 2 }, { ...basic(), track: [4] }, { ...basic(), track: [4, { b: NaN }, 2] }, { ...basic(), track: [1000, ...Array(899).fill(64)] }, { ...basic(), things: [{ id: 1, kind: "a" }, { id: 1, kind: "b" }] }]) {
    assert.throws(() => clean(data), LevelError);
  }
  assert.throws(() => tryOut(clean({ ...basic(), track: [4, { b: 2, jump: [1.9, 3] }, 1, 1, 4] })), (e) => e.beat > 0);
});
