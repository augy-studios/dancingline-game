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

test("steps, slopes and jumps work under the path too", () => {
  for (const part of [{ drop: [2, 0.6] }, { drop: [2, -0.6] }, { glide: [1, 1, 2] }, { jump: [1, 1, -1] }, { jump: [1, 1, 1] }]) {
    const data = clean({ ...basic(), things: [], moves: [], track: [4, { b: 4, flip: [1, 1] }, { b: 4, ...part }, 4, { b: 4, flip: [1, 1] }, 4] });
    tryOut(data);
  }
  const under = { ...basic(), things: [], moves: [], track: [4, { b: 4, flip: [1, 1] }, 4, 4] };
  assert.throws(() => tryOut(clean(under)), /under the path at the end/);
});

test("every built-in level can be remade, and plays the same until it is changed", async () => {
  const { LEVELS } = await import("../main-site/js/levels/index.js");
  const { remake, looksOf, camerasOf } = await import("../main-site/js/editor/remake.js");
  const { toScore, toTrack } = await import("../main-site/js/editor/path.js");
  for (const level of LEVELS) {
    const data = remake(level), first = compileLevel(level);
    const { level: again } = tryOut(clean({ ...data, track: toTrack(toScore(data.track, data.dir)) }));
    assert.equal(again.turns.length, first.turns.length, level.id);
    assert.equal(again.gems.length, first.gems.length, level.id);
    assert.equal(again.lanterns.length, first.lanterns.length, level.id);
    assert.ok(Math.hypot(again.finish.x - first.finish.x, again.finish.z - first.finish.z) < 0.5, level.id);
    assert.equal(toDef(data).stage, level.stage, level.id);
    assert.equal(toDef(data).song.src, level.song.src, level.id);
    // Without the scenery, with its colours and camera written out
    const bare = clean({ ...data, base: null, looks: looksOf(level), cameras: camerasOf(level) });
    assert.equal(bare.looks.length, looksOf(level).length, level.id);
    assert.equal(toDef(bare).stage, "made", level.id);
    tryOut(bare);
  }
});
