// Tap uses and air taps. Run with: node --test tests/air.test.mjs

import test from "node:test";
import assert from "node:assert/strict";
import { checkRun } from "../main-site/js/game/check-run.js";
import { compileLevel } from "../main-site/js/game/level.js";
import { Run, TICK } from "../main-site/js/game/run.js";
import { toScore, toTrack, addMark, remove } from "../main-site/js/editor/path.js";
import { carry, settle, setUses, tapRows, WHY } from "../main-site/js/editor/uses.js";
import { clean, toDef, tryOut } from "../main-site/js/made/format.js";
import { gated, PRESETS } from "../main-site/js/made/moves.js";
import { groundsNow, nameOf } from "../main-site/js/made/solid.js";

// 120 a minute, so two beats a second, and a tap every second beat.
const info = { offset: 0 };
const base = (more = {}) => clean({
  v: 1, name: "Air", song: { bpm: 120, from: 0, length: 60 }, speed: 11, width: 2.7, thick: 1,
  track: [4, 4, 4, { b: 8, jump: [2, 2] }, 4, 4, 4],
  things: [{ id: 1, kind: "tree", at: [0, 0, 0] }], ...more,
});
const taps = [2, 4, 6, 7.5, 10, 12, 14]; // seconds: beats 4, 8, 12, 15, 20, 24, 28
const rowsOf = (data) => tapRows(data, toScore(data.track, data.dir, data.start), taps, info);
const uses = (data) => rowsOf(data).map((r) => r.use);
const turnBeats = (data) => toScore(data.track, data.dir, data.start).turns.map((t) => t.b);

function play(data, pressAt = () => false) {
  const level = compileLevel(toDef(data));
  const run = new Run(level);
  run.state = "playing";
  const corners = level.turns.slice(0, -1).map((t) => t.beat);
  let next = 0;
  while (run.state === "playing" && run.tick < 30000) {
    if (next < corners.length && run.beat >= corners[next] - 1e-9 && run.player.grounded) { run.turn(); next++; }
    if (pressAt(run)) run.airTap();
    run.step();
  }
  return { run, level };
}

test("the row says what the path does", () => {
  const data = base();
  assert.ok(tryOut(data).ok);
  assert.deepEqual(rowsOf(data).map((r) => r.beat), [4, 8, 12, 15, 20, 24, 28]);
  assert.deepEqual(uses(data), ["turn", "turn", "turn", "off", "turn", "turn", "turn"]);
  assert.equal(rowsOf(data)[3].canAir, true);
  assert.equal(rowsOf(data)[3].canTurn, false);
});

test("a tap set to not used takes its corner, and set back to turn returns it", () => {
  const data = base();
  const off = setUses(data, info, taps, [8], "off");
  assert.deepEqual(off.refused, []);
  assert.deepEqual(turnBeats(off.data), [4, 12, 20, 24, 28]);
  assert.ok(tryOut(off.data).ok);
  const back = setUses(off.data, info, taps, [8], "turn");
  assert.deepEqual(back.data, data);
});

test("several at once, and taps that can't turn are said in plain words", () => {
  const data = base();
  const most = setUses(data, info, taps, [4, 8, 12, 20, 24, 28], "off");
  const none = most.data;
  assert.equal(turnBeats(none).length, most.refused.length);
  assert.ok(most.refused.length <= 1);
  assert.ok(tryOut(none).ok);
  const all = setUses(none, info, taps, [4, 8, 12, 15, 20, 24, 28], "turn");
  assert.deepEqual(all.refused, [{ beat: 15, why: WHY.air }]);
  assert.deepEqual(turnBeats(all.data), [4, 8, 12, 20, 24, 28]);
  assert.deepEqual(setUses(data, info, taps, [4], "air").refused, [{ beat: 4, why: WHY.ground }]);
});

test("things beside the path are mirrored with it, and go back exactly", () => {
  const data = base();
  const upb = 5.5;
  // Beat 6 runs along z, beat 10 along x.
  data.things = [{ id: 1, kind: "tree", at: [4 * upb + 3, 0, 2 * upb - 3], turn: [0, 30, 0], size: [1, 1, 1], colour: null }];
  data.moves = [{ who: [1], beat: 2, over: 1, at: [2, 1, 0], turn: [0, 40, 0], size: 1, ease: "smooth", every: 0, back: false }];
  const off = setUses(clean(data), info, taps, [4], "off").data;
  assert.notDeepEqual(off.things[0].at, data.things[0].at);
  assert.equal(off.things[0].at[0] + off.things[0].at[2], data.things[0].at[0] + data.things[0].at[2]);
  assert.equal(off.things[0].turn[1], 60);
  assert.deepEqual(off.moves[0].at, [0, 1, 2]);
  assert.equal(JSON.stringify(setUses(off, info, taps, [4], "turn").data), JSON.stringify(clean(data)));
});

test("a jump put over taps takes their turns, and gives them back when it goes", () => {
  const data = base();
  const score = toScore(data.track, data.dir, data.start);
  const jump = addMark(score, { kind: "jump", b: 19, air: 2, dy: 0, high: null });
  const next = JSON.parse(JSON.stringify(data));
  assert.ok(settle(data, score, next));
  next.track = toTrack(score);
  const jumped = clean(next);
  assert.ok(!turnBeats(jumped).includes(20));
  assert.deepEqual(jumped.parked, [{ b: 20, wide: null, wall: false }]);
  assert.equal(rowsOf(jumped).find((r) => r.beat === 20).use, "off");
  assert.ok(tryOut(jumped).ok);
  const again = toScore(jumped.track, jumped.dir, jumped.start);
  remove(again, again.marks.find((m) => m.b === jump.b));
  const last = JSON.parse(JSON.stringify(jumped));
  assert.ok(settle(jumped, again, last));
  last.track = toTrack(again);
  assert.deepEqual(clean(last), data);
});

// The level with an air tap at beat 15, in its jump, and a tree that only arrives when it is made
function tapped() {
  const air = setUses(base(), info, taps, [15], "air");
  assert.deepEqual(air.refused, []);
  const data = air.data;
  const moves = PRESETS.find((p) => p.id === "drop-in").make({ things: data.things, beat: 15 }).map((m) => ({ ...m, tap: data.air[0].id }));
  return clean({ ...data, moves });
}

test("air taps and what they set off are kept, and cleaned", () => {
  const data = tapped();
  assert.deepEqual(data.air, [{ id: 1, beat: 15, fx: ["sparks"] }]);
  assert.deepEqual(uses(data)[3], "air");
  assert.ok(data.moves.every((m) => m.tap === 1));
  assert.equal(JSON.stringify(clean(JSON.parse(JSON.stringify(data)))), JSON.stringify(data));
  assert.equal(clean({ ...data, air: [] }).moves.length, 0);
  assert.deepEqual(clean({ ...data, air: [{ id: 1, beat: 15, fx: ["sparks", "x", "sparks"] }] }).air[0].fx, ["sparks"]);
  const gone = setUses(data, info, taps, [15], "off").data;
  assert.equal(gone.air, undefined);
  assert.equal(gone.moves.length, 0);
});

test("a level without them is as it was", () => {
  const data = base();
  assert.equal(data.air, undefined);
  assert.equal(data.parked, undefined);
  const level = compileLevel(toDef(data));
  assert.deepEqual(level.airTaps, []);
});

test("with no jump under it an air tap waits, and its moves with it", () => {
  const data = tapped();
  const flat = clean({ ...data, track: [4, 4, 4, 8, 4, 4, 4] });
  assert.equal(uses(flat)[3], "off");
  const level = compileLevel(toDef(flat));
  assert.deepEqual(level.airTaps, []);
  assert.deepEqual(gated(flat.moves, level.airStart), []);
});

test("tapped in time it goes off, missed it doesn't, and either way the line flies on", () => {
  const data = tapped();
  const miss = play(data);
  assert.equal(miss.run.state, "done");
  assert.equal(miss.run.air.get(1), null);
  for (const [early, hit] of [[0.19, true], [0, true], [-0.19, true], [0.25, false], [-0.25, false]]) {
    let done = false;
    const { run } = play(data, (r) => !done && r.time >= 7.5 - early && (done = true));
    assert.equal(run.air.get(1) !== null, hit, `${early}`);
    assert.equal(run.state, "done");
  }
});

test("the server replays air taps the same", () => {
  const data = tapped();
  let done = false;
  const { run, level } = play(data, (r) => !done && r.time >= 7.4 && (done = true));
  run.leg.ms = run.tick * TICK * 1000;
  const report = run.report();
  assert.equal(checkRun(level, report).ok, true);
  const again = new Run(level);
  again.state = "playing";
  let i = 0;
  while (again.state === "playing") {
    if (report.legs[0].taps[i] === again.tick) { again.press(); i++; }
    again.step();
  }
  assert.equal(again.air.get(1), run.air.get(1));
  // A tap the replay has no place for is refused.
  const bad = structuredClone(report);
  const n = bad.legs[0].taps.findIndex((t) => Math.abs(t * TICK - 7.4) < 0.01);
  bad.legs[0].taps.splice(n + 1, 0, bad.legs[0].taps[n] + 5);
  assert.equal(checkRun(level, bad).reason, "taps");
});

test("autoplay makes them, and a revive puts them back as they were", () => {
  const data = clean({ ...tapped(), track: [4, 4, 4, { b: 8, jump: [2, 2], lantern: 6 }, 4, 4, 4] });
  const level = tryOut(data).level;
  const run = new Run(level);
  run.setAutoplay(true);
  run.state = "playing";
  while (run.state === "playing" && run.beat < 19) run.step();
  assert.ok(Math.abs(run.air.get(1)) < 0.01);
  assert.equal(run.lit.size, 1);
  run.die("fall");
  run.toLantern();
  assert.ok(run.air.get(1) !== null);
  run.toStart();
  assert.equal(run.air.get(1), null);
});

test("solid scenery moved by an air tap is solid where it is seen", () => {
  const ground = { pts: [[0, 0], [2, 0], [2, 2], [0, 2]], top: 0, bottom: -1, from: 0, to: 99 };
  const change = { key: "a.b", home: [1, 0, 1, 0.5], holds: [nameOf("g", ground.pts, ground.top)], at: [0, 0, 0], turn: [0, 0, 0], size: [1, 1, 1] };
  const move = { who: ["a.b"], beat: 15, over: 1, at: [10, 0, 0], turn: [0, 0, 0], size: 1, ease: "straight", every: 0, back: false, tap: 1 };
  const [top] = groundsNow({ made: { pieces: [change], moves: [move] } }, [ground]);
  assert.equal(top.now(20, new Map([[1, null]])).pts[0][0], 0);
  assert.equal(top.now(20, new Map([[1, 0]])).pts[0][0], 10);
  // Made a beat late, it moves a beat late.
  assert.equal(top.now(16, new Map([[1, 0.5]])).pts[0][0], 5);
});
