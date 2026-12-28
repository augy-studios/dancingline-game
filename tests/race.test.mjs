// The race rules, without a network.

import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.window ??= {};
const { Match, MAX_PLAYERS, ranked, cleanState } = await import("../main-site/js/race/race.js");
const { botRun } = await import("../main-site/js/race/bot.js");
const { LEVELS } = await import("../main-site/js/levels/index.js");
const { compileLevel } = await import("../main-site/js/game/level.js");
const { Run, TICK } = await import("../main-site/js/game/run.js");

// A run with its first `taps` corners slightly off, then no more taps.
function report(def, taps) {
  const run = new Run(compileLevel(def));
  run.state = "playing";
  for (let n = 0; run.state === "playing";) {
    const miss = (n % 2 ? 0.02 : -0.02) * def.speed;
    if (n < taps && run.player.grounded && run.toCorner() !== null && run.toCorner() <= miss) { run.turn(); n += 1; }
    run.step();
    run.leg.ms += TICK * 1000;
  }
  return run.report();
}

function started(n = 2) {
  const m = new Match(LEVELS);
  for (let i = 0; i < n; i++) m.join(`p${i}`, { name: `P${i}` }, 0);
  assert.equal(m.start(0), true);
  return m;
}
const result = (m, id) => m.players.get(id).result;

test("needs two players, and seats at most eight", () => {
  const m = new Match(LEVELS);
  m.join("a", { name: "A" }, 0);
  assert.equal(m.start(0), false);
  for (let i = 1; i < MAX_PLAYERS; i++) assert.ok(m.join(`p${i}`, {}, 0));
  assert.equal(m.join("late", {}, 0), null);
  assert.ok(m.join("p3", {}, 0), "a returning player keeps their seat");
});

test("a full race, scored by the host", () => {
  const m = started(3);
  m.loaded("p0", 1); m.loaded("p1", 1);
  m.tick(100);
  assert.equal(m.phase, "loading");
  m.loaded("p2", 1);
  m.tick(200);
  assert.equal(m.phase, "count");
  m.tick(4000);
  assert.equal(m.phase, "playing");
  m.finish("p0", 1, report(LEVELS[0], 3));
  m.finish("p1", 1, report(LEVELS[0], 7));
  m.finish("p2", 1, { ...report(LEVELS[0], 7), flags: ["autoplay"] });
  m.tick(5000);
  assert.equal(m.phase, "results");
  assert.equal(result(m, "p2").points, 0);
  assert.ok(result(m, "p1").points > result(m, "p0").points);
  assert.deepEqual(ranked([...m.players.values()]).map((p) => p.pid), ["p1", "p0", "p2"]);
  assert.equal(m.start(6000), true);
  assert.equal(m.race, 2);
});

test("one slow or missing player can't hold up the rest", () => {
  const m = started(3);
  m.loaded("p0", 1); m.loaded("p1", 1);
  m.tick(21000);
  assert.equal(m.phase, "count");
  assert.equal(result(m, "p2").note, "Didn't load in time");
  m.tick(25000);
  m.finish("p0", 1, report(LEVELS[0], 1));
  m.leave("p1", 26000);
  m.tick(30000);
  assert.equal(m.phase, "playing");
  m.tick(37000);
  assert.equal(m.phase, "results");
});

test("a dropped player can come back, a reloaded one is out", () => {
  const m = started(3);
  ["p0", "p1", "p2"].forEach((p) => m.loaded(p, 1));
  m.tick(0); m.tick(4000);
  m.leave("p1", 5000); m.leave("p2", 5000);
  m.join("p1", { name: "P1", race: 1 }, 6000);
  m.join("p2", { name: "P2", race: 0 }, 6000);
  m.tick(20000);
  assert.equal(result(m, "p1"), null);
  assert.equal(result(m, "p2").note, "Left");
});

test("junk from another device is ignored", () => {
  const m = started();
  m.loaded("p0", 1); m.loaded("p1", 1); m.tick(0); m.tick(4000);
  for (const junk of [null, 1, "x", [], {}, { t: NaN, x: "a", s: {} }]) m.move("p1", 1, junk);
  m.move("nobody", 1, {}); m.finish("nobody", 1, {}); m.finish("p1", 7, {});
  assert.equal(result(m, "p1"), null);
  for (const junk of [null, { legs: [{}] }, { legs: "x" }]) {
    const n = started();
    n.loaded("p0", 1); n.loaded("p1", 1); n.tick(0); n.tick(4000);
    n.finish("p1", 1, junk);
    assert.equal(result(n, "p1").points, 0);
  }
  assert.equal(cleanState({ phase: "x", players: [] }, LEVELS), null);
  const s = cleanState({ phase: "lobby", level: "gone", players: [null, 4, { name: "<b>\n x", seat: 99 }] }, LEVELS);
  assert.equal(s.unknown, true);
  assert.equal(s.players.length, 1);
  assert.equal(s.players[0].seat, MAX_PLAYERS - 1);
});

test("bots fill empty seats, race by the rules and make way for people", () => {
  const m = new Match(LEVELS);
  m.join("p0", { name: "A" }, 0);
  m.setBots(7);
  assert.equal(m.players.size, 8);
  assert.ok(m.join("p1", { name: "B" }, 0), "a person takes a bot's seat");
  assert.equal(m.players.size, 8);
  assert.equal(new Set([...m.players.values()].map((p) => p.seat)).size, 8);
  m.setBots(3);
  m.leave("p1", 0, true);
  assert.equal(m.start(0), true);
  assert.equal(m.players.size, 4);
  m.loaded("p0", 1); m.tick(0); m.tick(4000);
  for (let t = 4000; t < 34000; t += 1000) m.tick(t);
  const bots = [...m.players.values()].filter((p) => p.bot);
  assert.ok(bots.every((b) => b.pos && b.pos.t > 0));
  assert.ok(m.join("late", { name: "Late" }, 34000));
  assert.equal(m.players.get("late").racing, false, "someone who comes in halfway only watches");
  m.finish("p0", 1, report(LEVELS[0], 2));
  for (let t = 34000; m.phase === "playing" && t < 200000; t += 1000) m.tick(t);
  assert.equal(m.phase, "results");
  assert.ok(bots.every((b) => b.result.points > 0));
  assert.equal(m.start(0), true, "again, with the newcomer");
  assert.equal(m.players.get("late").racing, true);
});

test("bots neither all finish nor all fail", () => {
  for (const def of LEVELS) {
    const level = compileLevel(def);
    const runs = Array.from({ length: 60 }, () => botRun(level).score.best);
    const done = runs.filter((b) => b === 100).length;
    assert.ok(done > 5 && done < 50, `${def.id}: ${done} of 60 finished`);
  }
});
