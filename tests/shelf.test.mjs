import assert from "node:assert/strict";
import { test } from "node:test";
import { LEVELS } from "../main-site/js/levels/index.js";
import { clean } from "../main-site/js/made/format.js";
import { HEIGHT, plan, WIDTH } from "../main-site/js/made/picture.js";
import { createShelf, onBoard } from "../main-site/js/made/shelf.js";
import { tapsPerSecond } from "../main-site/js/game/points.js";
import { checkRun } from "../main-site/js/game/check-run.js";
import { Run } from "../main-site/js/game/run.js";

const data = (name = "Test") => clean({
  v: 1, name, maker: "Someone", song: { id: "abcdefghij", bpm: 120, from: 0, length: 60 }, speed: 11, width: 2.7,
  track: [4, 2, { b: 4, gem: 1 }, 2, { b: 4, lantern: 1 }, 4],
});
const row = (id, extra = {}) => ({ id, data: data(), maker: "Someone", version: 1, ...extra });

const easiestFirst = (shelf, ids) => ids.toSorted((a, b) => tapsPerSecond(shelf.all[a]) - tapsPerSecond(shelf.all[b]));

test("levels go from easy to hard, and built-in ones keep their index", () => {
  const shelf = createShelf(LEVELS);
  const n = LEVELS.length;
  assert.equal(shelf.setOfficial([row("aaaaaaa"), row("bbbbbbb")]), true);
  assert.deepEqual(shelf.order(), easiestFirst(shelf, [...LEVELS.keys()]));
  assert.deepEqual(shelf.order("community"), easiestFirst(shelf, [n, n + 1]));
  assert.deepEqual([shelf.tabOf(0), shelf.tabOf(n)], ["site", "community"]);
  assert.equal(shelf.order()[0], 0);
  assert.equal(shelf.all[n].id, "aaaaaaa");
  assert.equal(shelf.all[n].song.src, "/api/levels?song=abcdefghij");
  assert.equal(shelf.all[n].blurb, "by Someone");
  const list = shelf.order();
  assert.equal(shelf.next(list[0]), list[1]);
  assert.equal(shelf.next(list.at(-1)), null, "the next level never crosses to the other tab");
  const theirs = shelf.order("community");
  assert.deepEqual(theirs.map(shelf.next), [theirs[1], null]);
  assert.equal(shelf.setOfficial([row("aaaaaaa"), row("bbbbbbb")]), false);

  // One leaves the list: the other keeps its index
  assert.equal(shelf.setOfficial([row("bbbbbbb")]), true);
  assert.deepEqual(shelf.order("community"), [n + 1]);
  assert.equal(onBoard(shelf.all[n]), false);
  assert.equal(onBoard(shelf.all[n + 1]), true);
  assert.equal(onBoard(LEVELS[0]), true);
});

test("made levels take their place by their taps a second, whatever an old one said", () => {
  const shelf = createShelf(LEVELS);
  const n = LEVELS.length;
  const paced = (turns) => ({ ...data(), difficulty: 1, track: Array(turns + 1).fill(60 / (turns + 1)) });
  // 30 seconds each: the busiest comes last although it was saved as the easiest
  shelf.setOfficial([row("aaaaaaa", { data: paced(100) }), row("bbbbbbb", { data: paced(8) }), row("ccccccc", { data: paced(45) })]);
  const rates = shelf.order("community").map((i) => tapsPerSecond(shelf.all[i]));
  assert.deepEqual(rates, rates.toSorted((a, b) => a - b));
  assert.equal(shelf.order("community").at(-1), n);
  assert.ok(shelf.order("community").indexOf(n + 1) < shelf.order("community").indexOf(n + 2));
});

test("a level opened by link stays off the home page and the board", () => {
  const shelf = createShelf(LEVELS);
  const i = shelf.put(row("ccccccc", { official: false }));
  assert.equal(i, LEVELS.length);
  assert.equal(onBoard(shelf.all[i]), false);
  assert.equal(shelf.next(i), null);
  assert.equal(shelf.order().length, LEVELS.length);
  assert.equal(shelf.order("community").length, 0);
  // The list arriving later doesn't take a new official one off the board
  const j = shelf.put(row("ddddddd", { official: true }));
  shelf.setOfficial([]);
  assert.equal(onBoard(shelf.all[j]), true);
  assert.equal(shelf.put({ id: "eeeeeee", data: { v: 9 } }), -1);
});

test("a made level's runs replay under its shared id", () => {
  const shelf = createShelf(LEVELS);
  const level = shelf.compiled[shelf.put(row("fffffff", { official: true }))];
  const run = new Run(level);
  run.setAutoplay(true);
  run.state = "playing";
  while (run.state === "playing") run.step();
  assert.equal(run.state, "done");
  assert.equal(run.report().level, "fffffff");
  assert.notEqual(checkRun(level, run.report()).reason, "malformed");
});

test("the card picture has the path and line inside it", () => {
  const shelf = createShelf(LEVELS);
  const p = plan(shelf.compiled[shelf.put(row("ggggggg"))]);
  assert.ok(p.tiles.length > 3);
  const [x, y] = p.line[0];
  assert.ok(x > 0 && x < WIDTH && y > 0 && y < HEIGHT);
  const [u, v] = p.line.at(-1);
  assert.ok(u > 0 && u < WIDTH && v > 0 && v < y);
});
