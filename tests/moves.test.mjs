import test from "node:test";
import assert from "node:assert/strict";
import { clean } from "../main-site/js/made/format.js";
import { lastsUntil, PRESET_GROUPS, PRESETS, poseAt, progress } from "../main-site/js/made/moves.js";

const thing = { id: 1, at: [1, 0, 2], turn: [0, 90, 0], size: [1, 2, 1] };
const move = (o) => ({ who: [1], beat: 4, over: 2, at: [0, 0, 0], turn: [0, 0, 0], size: 1, ease: "straight", every: 0, back: false, ...o });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test("nothing happens before a move, or to a thing it does not name", () => {
  const all = [move({ at: [0, 4, 0] }), move({ who: [2], at: [9, 9, 9], beat: 0 })];
  assert.deepEqual(poseAt(thing, all, 3.99), { at: [1, 0, 2], turn: [0, 90, 0], size: [1, 2, 1] });
});

test("moves add up and growing multiplies", () => {
  const all = [move({ at: [0, 4, 0], turn: [0, 30, 0], size: 3 }), move({ at: [2, 0, 0], size: 0.5 })];
  const half = poseAt(thing, all, 5);
  assert.deepEqual(half.at, [2, 2, 2]);
  assert.deepEqual(half.turn, [0, 105, 0]);
  assert.deepEqual(half.size, [1.5, 3, 1.5]);
  const end = poseAt(thing, all, 100);
  assert.deepEqual(end.at, [3, 4, 2]);
  assert.deepEqual(end.size, [1.5, 3, 1.5]);
});

test("every ease starts at 0 and ends at 1", () => {
  for (const ease of ["smooth", "straight", "bounce", "spring"]) {
    near(progress(move({ ease }), 4), 0);
    near(progress(move({ ease }), 6), 1);
    near(progress(move({ ease }), 9), 1);
  }
  assert.ok(Math.max(...Array.from({ length: 100 }, (_, i) => progress(move({ ease: "spring" }), 4 + i / 50))) > 1.1);
});

test("back goes there and back within over", () => {
  const m = move({ back: true });
  near(progress(m, 4.5), 0.5);
  near(progress(m, 5), 1);
  near(progress(m, 5.5), 0.5);
  near(progress(m, 6), 0);
  near(progress(m, 20), 0);
});

test("a repeating move with back returns each time", () => {
  const m = move({ back: true, over: 1, every: 2 });
  near(progress(m, 4.5), 1);
  near(progress(m, 5.5), 0);
  near(progress(m, 6.5), 1);
});

test("a repeating move without back keeps adding", () => {
  const m = move({ over: 1, every: 1 });
  near(progress(m, 4.25), 0.25);
  near(progress(m, 14.5), 10.5);
  // One longer than its repeat is made to fit, so it never jumps.
  near(progress(move({ over: 8, every: 2 }), 7), 1.5);
});

test("over 0 is a jump", () => {
  near(progress(move({ over: 0 }), 3.999), 0);
  near(progress(move({ over: 0 }), 4), 1);
  near(progress(move({ over: 0, every: 2 }), 8), 3);
});

test("lastsUntil", () => {
  assert.equal(lastsUntil([]), 0);
  assert.equal(lastsUntil([move({}), move({ beat: 10, over: 0 })]), 10);
  assert.equal(lastsUntil([move({ every: 1 })]), Infinity);
});

const spots = [[3, 0, 3], [8, 0, 3], [13, 0, 4], [13, 2, 12], [8, 0, 3]];
const picked = spots.map((at, i) => ({ id: i + 1, kind: "block", at, turn: [0, i * 90, 0], size: [1, 1 + i / 4, 1] }));
const saved = (things, moves) => clean({ v: 1, song: { bpm: 120 }, track: [8, 8, 8], things, moves });
const made = (p, over, beat = 12) => p.make({ things: picked, beat, over, level: { bpm: 120 } });

test("there are presets in every group, each with its own id", () => {
  assert.ok(PRESETS.length >= 30);
  assert.equal(new Set(PRESETS.map((p) => p.id)).size, PRESETS.length);
  for (const group of PRESET_GROUPS) assert.ok(PRESETS.some((p) => p.group === group), group);
});

test("every preset gives moves that are saved as they are, and no NaN", () => {
  const order = (rows) => rows.map((m) => JSON.stringify([m.who, m.beat, m.over, m.at, m.turn, m.size, m.ease, m.every, m.back])).sort();
  for (const p of PRESETS) {
    for (const [over, beat] of [[undefined, 12], [0.5, 0], [4, 37.5]]) {
      const rows = made(p, over, beat);
      assert.ok(rows.length, p.id);
      assert.deepEqual(order(saved(picked, rows).moves), order(rows), p.id);
      for (const thing of picked) {
        for (let b = -20; b < 80; b += 0.37) {
          const pose = poseAt(thing, rows, b);
          assert.ok([...pose.at, ...pose.turn, ...pose.size].every(Number.isFinite), `${p.id} at ${b}`);
        }
      }
    }
    assert.deepEqual(p.make({ things: [], beat: 4 }), []);
    assert.doesNotThrow(() => saved([picked[0]], p.make({ things: [picked[0]], beat: 4 })), p.id);
  }
});

test("things that arrive are out of sight first and end in their own place", () => {
  for (const p of PRESETS.filter((q) => q.group === "Arrive" || ["build-up", "rain-down", "gather", "spiral-in"].includes(q.id))) {
    const rows = made(p);
    for (const thing of picked) {
      assert.ok(Math.max(...poseAt(thing, rows, 11.9).size) < 0.05, p.id);
      const end = poseAt(thing, rows, 200);
      for (const key of ["at", "turn", "size"]) end[key].forEach((v, i) => assert.ok(Math.abs(v - thing[key][i]) < 1e-6, `${p.id} ${key} ${v}`));
    }
  }
});

test("repeating ones stay near home", () => {
  for (const p of PRESETS.filter((q) => ["On the beat", "Keep moving"].includes(q.group))) {
    const rows = made(p);
    for (let b = 12; b < 400; b += 0.7) {
      const pose = poseAt(picked[0], rows, b);
      pose.at.forEach((v, i) => assert.ok(Math.abs(v - picked[0].at[i]) < 8, `${p.id} at ${v}`));
    }
  }
});
