// The Journey's ice: every sheet floats on its own, and each bear stands on one.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BEAR_TOP, BEAR_WALK, bearFeet, BEARS, ICE_KINDS, outline, water } from "../main-site/js/game/journey/shapes-ice.js";
import { area } from "../main-site/js/game/ground.js";
import { compileLevel } from "../main-site/js/game/level.js";
import journey from "../main-site/js/levels/the-journey.js";

const FIRST = 11.6325;
const level = compileLevel(journey);
const sheets = level.solids.filter((s) => ICE_KINDS.includes(s.kind));
// The white shelf along each side is one long sheet
const same = (a, b) => a.kind === "shore" && b.kind === "shore" && a.side === b.side;

test("no two ice sheets cross or touch at any beat", () => {
  const bad = [];
  sheets.forEach((a, i) => sheets.slice(i + 1).forEach((b) => {
    if (same(a, b) || a.from >= b.to || b.from >= a.to) return;
    const gap = water(outline(a), outline(b));
    if (gap < 0.5) bad.push(`${a.kind} at ${a.beat} and ${b.kind} at ${b.beat}: ${gap.toFixed(2)}`);
  }));
  assert.deepEqual(bad, []);
});

test("black rocks stay off the ice", () => {
  const rocks = level.solids.filter((s) => s.kind === "rock" || s.kind === "crag");
  for (const r of rocks) {
    for (const s of sheets) if (r.from < s.to && s.from < r.to) assert.ok(water(r.poly, outline(s)) >= 0.5, `rock at ${r.beat}`);
  }
});

test("each polar bear stands wholly on one sheet all through its walk", () => {
  for (const bear of BEARS) {
    for (let b = BEAR_WALK[0]; b <= BEAR_WALK[1]; b += 0.5) {
      const feet = bearFeet(bear, b);
      const under = sheets.filter((s) => s.top === BEAR_TOP && feet.every(([x, z]) => inside(s, x, z)));
      assert.equal(under.length, 1, `bear of size ${bear[2]} at beat ${b}`);
    }
  }
});

function inside(s, x, z) {
  return s.poly.every(([ax, az], i) => {
    const [bx, bz] = s.poly[(i + 1) % s.poly.length];
    return ((bx - ax) * (z - az) - (bz - az) * (x - ax)) * s.way >= 0;
  });
}

test("the marks painted on the ice still have ice or rock under them", () => {
  for (const mark of [1, 2, 3, 4].map((i) => journey.marks[i])) {
    const [x, , z] = mark.at;
    assert.ok(level.solids.some((s) => inside(s, x, z)), `mark at ${mark.at}`);
  }
});

test("the first crown's mark lies on its own rock, which knows where it is so that it can rise", () => {
  const rock = level.solids.find((s) => s.crown);
  assert.ok(Number.isFinite(rock.x) && Number.isFinite(rock.z));
  const [x, , z] = journey.crownMarks[0].at;
  assert.ok(inside({ ...rock, way: Math.sign(area(rock.poly)) }, x, z));
  assert.ok(level.solids.every((s) => Number.isFinite(s.x) && Number.isFinite(s.z)));
});
