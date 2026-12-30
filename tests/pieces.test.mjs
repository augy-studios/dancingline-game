import assert from "node:assert/strict";
import { test } from "node:test";
import { remake } from "../main-site/js/editor/remake.js";
import { clean, toDef } from "../main-site/js/made/format.js";
import { LEVELS } from "../main-site/js/levels/index.js";

const made = () => remake(LEVELS.find((l) => l.id === "dazzling"));
const change = (over = {}) => ({ key: "1abc.i4", at: [1, 0, 0], turn: [0, 0, 0], size: [1, 1, 1], colour: null, ...over });

test("a level without pieces loads unchanged", () => {
  const data = made();
  assert.equal("pieces" in data, false);
  assert.deepEqual(clean(data), data);
});

test("only changed pieces are kept, in range", () => {
  const out = clean({ ...made(), pieces: [change({ at: [9999, 0, 0], colour: "#AABBCC" }), change({ key: "2.w", at: [0, 0, 0] }), change({ key: "3.c", at: [0, 0, 0], gone: 1 })] });
  assert.deepEqual(out.pieces.map((p) => p.key), ["1abc.i4", "3.c"]);
  assert.deepEqual(out.pieces[0].at, [500, 0, 0]);
  assert.equal(out.pieces[0].colour, "#aabbcc");
  assert.equal(out.pieces[1].gone, true);
  assert.equal(toDef(out).made.pieces.length, 2);
  assert.deepEqual(clean({ ...made(), pieces: [] }).pieces, []);
});

test("broken pieces are turned down", () => {
  for (const pieces of [[change({ key: "../x" })], [change(), change()], Array.from({ length: 401 }, (_, i) => change({ key: `a.i${i.toString(36)}` })), "no"]) {
    assert.throws(() => clean({ ...made(), pieces }), { code: "bad_level" });
  }
});

test("pieces go when the scenery is left out", () => {
  assert.equal("pieces" in clean({ ...made(), base: null, pieces: [change()] }), false);
});
