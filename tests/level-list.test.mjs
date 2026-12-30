import test from "node:test";
import assert from "node:assert/strict";
import { pageOf, PER_PAGE, search } from "../main-site/js/level-list.js";

const all = [
  { name: "First Steps", blurb: "An easy start" },
  { name: "Café Noir", blurb: "by Ana", maker: "Ana" },
  { name: "The Journey", blurb: "Ice and gears" },
];
const order = [2, 0, 1];

test("search looks in the name, blurb and maker, whatever the case or marks", () => {
  assert.deepEqual(search(order, all, "  "), order);
  assert.deepEqual(search(order, all, "cafe"), [1]);
  assert.deepEqual(search(order, all, "ANA"), [1]);
  assert.deepEqual(search(order, all, "gears journey"), [2]);
  assert.deepEqual(search(order, all, "e"), order);
  assert.deepEqual(search(order, all, "nothing"), []);
});

test("a page holds ten levels at most and stays inside the list", () => {
  const list = Array.from({ length: 23 }, (_, i) => i);
  assert.equal(PER_PAGE, 10);
  assert.deepEqual(pageOf(list, 0), { pages: 3, page: 0, items: list.slice(0, 10) });
  assert.deepEqual(pageOf(list, 9), { pages: 3, page: 2, items: [20, 21, 22] });
  assert.equal(pageOf(list, -1).page, 0);
  assert.equal(pageOf(list.slice(0, 10), 0).pages, 1);
  assert.deepEqual(pageOf([], 2), { pages: 1, page: 0, items: [] });
});
