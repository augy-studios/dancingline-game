import assert from "node:assert/strict";
import { test } from "node:test";
import { blocked, covers } from "../main-site/js/game/ground.js";
import { compileLevel } from "../main-site/js/game/level.js";
import { nameOf } from "../main-site/js/made/solid.js";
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

/* Solid parts and moves */

const base = compileLevel(LEVELS.find((l) => l.id === "the-indian-journey"));
const middle = (g) => [(g.x0 + g.x1) / 2, (g.z0 + g.z1) / 2];
// A plain box of a top, so its middle is on it
const box = base.grounds.find((g) => g.pts.length === 4 && covers(g, ...middle(g)) && g.top > 1 && g.from < 5);
const [bx, bz] = middle(box);
const holding = (over = {}, moves = []) => {
  const data = clean({
    ...remake(LEVELS.find((l) => l.id === "the-indian-journey")), moves,
    pieces: [change({ at: [0, 0, 0], home: [bx, box.top / 2, bz, box.top / 2], holds: [nameOf("g", box.pts, box.top)], ...over })],
  });
  return compileLevel(toDef(data));
};
const topAt = (level, x, z, beat = 1) => Math.max(...level.tops.map((g) => (g.now ? g.now(beat) : g)).filter((g) => g && g.from <= beat && covers(g, x, z)).map((g) => g.top), -Infinity);
const others = Math.max(...base.grounds.filter((g) => g !== box && g.from <= 1 && covers(g, bx, bz)).map((g) => g.top), -Infinity);

test("a top goes with the piece that holds it", () => {
  assert.equal(base.tops, base.grounds);
  assert.equal(topAt(base, bx, bz), Math.max(box.top, others));
  const far = holding({ at: [400, 2, -400] });
  assert.equal(topAt(far, bx, bz), others);
  assert.ok(Math.abs(topAt(far, bx + 400, bz - 400) - (box.top + 2)) < 1e-6);
  assert.equal(topAt(holding({ gone: true }), bx, bz), others);
  assert.equal(far.grounds.length, base.grounds.length);
});

test("a turned and grown piece covers what it should", () => {
  const wide = box.x1 - box.x0, deep = box.z1 - box.z0;
  const level = holding({ at: [400, 0, -400], turn: [0, 90, 0], size: [2, 1, 2] });
  const now = level.tops.filter((g) => g.x0 > bx + 300 && g.z0 < bz - 300).at(-1);
  assert.ok(Math.abs(now.x1 - now.x0 - deep * 2) < 0.01 && Math.abs(now.z1 - now.z0 - wide * 2) < 0.01);
  // On its side its height is what its width was.
  const side = holding({ at: [400, 0, -400], turn: [0, 0, 90] }).tops.filter((g) => g.x0 > bx + 300 && g.z0 < bz - 300).at(-1);
  assert.ok(Math.abs(side.top - side.bottom - wide) < 0.5);
});

test("a top moves with the player's animation", () => {
  const move = { who: ["1abc.i4"], beat: 10, over: 4, at: [0, 6, 0], turn: [0, 0, 0], size: 1, ease: "straight", every: 0, back: false };
  const level = holding({}, [move]);
  assert.equal(level.def.made.moves[0].who[0], "1abc.i4");
  assert.ok(Math.abs(topAt(level, bx, bz, 5) - Math.max(box.top, others)) < 1e-6);
  assert.ok(Math.abs(topAt(level, bx, bz, 12) - (box.top + 3)) < 1e-6);
  assert.ok(Math.abs(topAt(level, bx, bz, 20) - (box.top + 6)) < 1e-6);
});

test("moves keep only pieces that are there", () => {
  const move = { who: ["1abc.i4", "9.w", 3], beat: 1, over: 1, at: [0, 1, 0], turn: [0, 0, 0], size: 1, ease: "smooth", every: 0, back: false };
  const out = clean({ ...made(), pieces: [change({ at: [0, 0, 0] })], moves: [move] });
  assert.deepEqual(out.moves[0].who, ["1abc.i4"]);
  assert.equal(out.pieces.length, 1);
  assert.equal(clean({ ...made(), pieces: [change({ gone: true })], moves: [move] }).moves.length, 0);
  assert.equal(clean({ ...made(), moves: [move] }).moves.length, 0);
});

test("a moved wall and a moved car no longer stop the line where they were", () => {
  const def = LEVELS.find((l) => l.id === "the-racing"), level = compileLevel(def);
  const cube = level.solids.find((s) => s.kind === "cube"), x = (cube.x0 + cube.x1) / 2, z = (cube.z0 + cube.z1) / 2, beat = cube.from + 1;
  const car = level.solids.cars[0], at = car.at(car.from + 1), [cx, cz] = at.road.out(at.x, at.z);
  const made = (over, holds, home) => compileLevel(toDef(clean({ ...remake(def), pieces: [change({ at: [0, 0, 0], ...over, holds, home })] })));
  const name = [nameOf("s", cube.poly, cube.top)], home = [x, 0.5, z, 0.5];
  assert.ok(blocked(level, beat, x, z));
  assert.ok(!blocked(made({ gone: true }, name, home), beat, x, z));
  assert.ok(!blocked(made({ at: [0, 5, 0] }, name, home), beat, x, z));
  assert.ok(blocked(level, car.from + 1, cx, cz));
  const pushed = made({ at: [300, 0, 0] }, ["c0"], [0, 1, 0, 1]);
  assert.ok(!blocked(pushed, car.from + 1, cx, cz));
  assert.ok(blocked(pushed, car.from + 1, cx + 300, cz));
});
