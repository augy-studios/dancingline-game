import assert from "node:assert/strict";
import { test } from "node:test";
import { addMark, addTurn, recordOver, remove, shift, snapped, toScore, toTrack } from "../main-site/js/editor/path.js";
import { compileLevel } from "../main-site/js/game/level.js";
import { LEVELS } from "../main-site/js/levels/index.js";
import { clean, tryOut } from "../main-site/js/made/format.js";

const made = (track) => clean({ v: 1, song: { bpm: 120 }, speed: 11, thick: 1, track });

test("a path survives being opened and saved", () => {
  const track = [4, { b: 2, w: 3 }, { b: 6, gem: [1, 5.5], jump: [[1, 1, 0], [3.5, 1, 1, 3]] }, { b: 3, lantern: 1 }, { b: 4, flip: [[0.5, 1], [2.5, 0.5]], wall: true }, 2, 4];
  assert.deepEqual(toTrack(toScore(track)), track);
  assert.ok(tryOut(made(track)).ok);
});

test("turns on thirds of a beat never drift", () => {
  const score = { dir: 0, wide: null, end: 402, turns: Array.from({ length: 1199 }, (_, i) => ({ b: (i + 1) / 3 })), marks: [] };
  const { segments } = compileLevel({ bpm: 100, speed: 10, width: 2, track: toTrack(score) });
  segments.slice(1).forEach((s, i) => assert.ok(Math.abs(s.beat - (i + 1) / 3) < 0.002));
});

test("turns can be added, moved and taken out", () => {
  const score = toScore([4, 2, 2, 4]);
  const turn = addTurn(score, 5);
  assert.deepEqual(toTrack(score), [4, 1, 1, 2, 4]);
  assert.equal(addTurn(score, 5.05), null);
  shift(score, turn, 99);
  assert.equal(turn.b, 5.9);
  remove(score, turn);
  assert.deepEqual(toTrack(score), [4, 2, 2, 4]);
});

test("a recording replaces only the part that was played", () => {
  const score = toScore([4, 2, { b: 2, gem: 1 }, 2, 6]);
  recordOver(score, 5, 9, { turns: [5.5, 8], marks: [{ kind: "jump", b: 6, air: 1, dy: 0 }] });
  assert.deepEqual(toTrack(score), [4, 1.5, { b: 2.5, jump: [0.5, 1, 0] }, 2, 6]);
  addMark(score, { kind: "crown", b: 8.5 });
  assert.equal(score.marks.at(-1).kind, "crown");
  assert.equal(snapped(1.3, 0.25), 1.25);
});

test("official paths open in the editor", () => {
  for (const def of LEVELS.filter((l) => l.track.every((s) => typeof s === "number" || !s.glide))) {
    const again = compileLevel({ ...def, track: toTrack(toScore(def.track, def.dir)) }), first = compileLevel(def);
    assert.equal(again.turns.length, first.turns.length, def.id);
    assert.ok(Math.abs(again.finish.x - first.finish.x) < 0.5, def.id);
  }
});
