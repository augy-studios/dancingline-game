// Leaderboard API with a stubbed database. Run with: node --test tests/leaderboard.test.mjs

import test from "node:test";
import assert from "node:assert/strict";
import { LEVELS } from "../main-site/js/levels/index.js";
import { compileLevel, mulberry32 } from "../main-site/js/game/level.js";
import { Run, TICK } from "../main-site/js/game/run.js";
import { difficultyFor, difficultyOf, easierFirst, multiplier, pathWidth, pointsFor, tapsPerSecond } from "../main-site/js/game/points.js";
import { cleanName } from "../main-site/api/_lib/names.js";
import submit from "../main-site/api/leaderboard/submit.js";
import nameCheck from "../main-site/api/leaderboard/name.js";
import board from "../main-site/api/leaderboard/index.js";
import audio from "../main-site/api/audio.js";

const def = LEVELS[1];

function newGame() {
  const game = new Run(compileLevel(def));
  game.state = "playing";
  return game;
}

function step(game) {
  game.step();
  game.leg.ms += TICK * 1000;
}

// Each tap misses its corner by up to `slack` seconds.
function playByEye(game, slack, rand, until = () => false) {
  const { segments } = game.level;
  let miss = null;
  while (game.state === "playing" && !until()) {
    const p = game.player;
    if (segments[p.turn + 1]) {
      miss ??= (rand() * 2 - 1) * slack * def.speed;
      if (-game.toCorner() >= miss && p.grounded) {
        game.turn();
        miss = null;
      }
    }
    step(game);
  }
  return game;
}

const honest = (seed = 1) => playByEye(newGame(), 0.05, mulberry32(seed));
const report = (game) => JSON.parse(JSON.stringify(game.report()));

// A stand-in for Supabase. Records every request.
let calls = [];
let reply;
const OK_ROW = { status: "ok", improved: true, best_score: 100, rank: 1, total: "100", levels: 1, total_rank: 1 };

test.beforeEach(() => {
  process.env.SUPABASE_URL = "http://db.invalid";
  process.env.SUPABASE_SERVICE_KEY = "test-key";
  calls = [];
  reply = () => new Response(JSON.stringify([OK_ROW]));
  globalThis.fetch = async (url, init) => {
    calls.push({ url, body: init.body && JSON.parse(init.body) });
    return reply();
  };
});

async function call(handler, { method = "POST", body, query } = {}) {
  const out = { headers: {} };
  const res = {
    headersSent: false,
    setHeader: (k, v) => { out.headers[k] = v; },
    status(code) { out.status = code; return this; },
    json(data) { out.body = data; this.headersSent = true; },
    send(data) { out.body = data; this.headersSent = true; },
    write(data) { out.body = [...(out.body ?? []), ...data]; this.headersSent = true; return true; },
    end() {},
  };
  await handler({ method, body, query, headers: {} }, res);
  return out;
}

const send = (r, name = "Ann") => call(submit, { body: { name, report: r } });

async function refused(r, status, error) {
  const res = await send(r);
  assert.deepEqual([res.status, res.body.error], [status, error]);
  assert.equal(calls.length, 0);
}

test("names are cleaned", () => {
  assert.equal(cleanName("  Ann \n  Lee  "), "Ann Lee");
  assert.equal(cleanName("Ａｎｎ"), "Ann");
  assert.equal(Array.from(cleanName("a".repeat(50))).length, 20);
  for (const ok of ["小明", "தமிழ்", "Dickson", "x_y-z 9"]) assert.equal(cleanName(ok), ok);
  for (const [bad, code] of [["", "empty_name"], [null, "empty_name"], [42, "empty_name"], ["a<b>", "bad_name"], ["___", "bad_name"], ["sh1t", "rude_name"]]) {
    assert.throws(() => cleanName(bad), (e) => e.code === code, String(bad));
  }
});

test("name endpoint", async () => {
  assert.deepEqual((await call(nameCheck, { body: { name: " Bo " } })).body, { name: "Bo" });
  assert.equal((await call(nameCheck, { body: "{" })).body.error, "bad_json");
});

test("an honest run is accepted with server-side points", async () => {
  const game = honest();
  const expected = pointsFor(def, game.score);
  const res = await call(submit, { body: { name: " Ann ", score: 999999, points: 999999, report: { ...report(game), score: 5, junk: 1e308 } } });
  assert.equal(res.status, 200);
  assert.equal(res.headers["Cache-Control"], "no-store");
  assert.deepEqual(res.body, { name: "Ann", level: def.id, points: expected, improved: true, best_score: 100, rank: 1, total: 100, levels: 1, total_rank: 1 });

  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/rest\/v1\/rpc\/dancingline_submit$/);
  const args = calls[0].body;
  assert.equal(args.p_points, expected);
  assert.equal(args.p_progress, 100);
  assert.equal(args.p_revives, 0);
  assert.match(args.p_run_hash, /^[0-9a-f]{64}$/);
  assert.deepEqual(Object.keys(args.p_report), ["level", "flags", "legs"]);
});

test("the hash ignores timing and name, except on very short runs", async () => {
  const hash = async (r, name) => {
    calls = [];
    assert.equal((await send(r, name)).status, 200);
    return calls[0].body.p_run_hash;
  };
  const long = report(honest());
  const slower = structuredClone(long);
  slower.legs[0].ms += 100;
  assert.equal(await hash(long, "Ann"), await hash(slower, "Bob"));

  const short = newGame();
  while (short.state === "playing") step(short);
  const r = report(short);
  assert.equal(await hash(r, "Ann"), await hash(r, "ANN"));
  assert.notEqual(await hash(r, "Ann"), await hash(r, "Bob"));
});

test("a revived run is accepted", async () => {
  const game = newGame();
  playByEye(game, 0.05, mulberry32(4), () => game.checkpoint);
  while (game.state === "playing") step(game);
  game.toLantern();
  game.state = "playing";
  playByEye(game, 0.05, mulberry32(5));
  assert.equal((await send(report(game))).status, 200);
  assert.equal(calls[0].body.p_revives, 1);
});

test("cheats are refused before the database", async () => {
  const good = report(honest());
  const edit = (fn) => { const r = structuredClone(good); fn(r); return r; };

  await refused(edit((r) => { r.flags = ["autoplay"]; }), 409, "autoplay");
  await refused(edit((r) => { r.flags = ["input"]; }), 409, "input");
  await refused(edit((r) => { r.legs[0].taps.push(1); }), 409, "taps");
  await refused(edit((r) => { r.legs[0].taps[3] = -5; }), 409, "taps");
  await refused(edit((r) => { r.legs[0].ms /= 2; }), 409, "speed");
  await refused(edit((r) => { r.legs[0].from = 0; }), 409, "start");

  const auto = newGame();
  auto.setAutoplay(true);
  while (auto.state === "playing") step(auto);
  await refused({ ...report(auto), flags: [] }, 409, "robot");

  const res = await send(edit((r) => { r.flags = ["autoplay"]; }));
  assert.equal(res.body.message, "This run couldn't be verified, so it can't go on the leaderboard.");
});

test("oversized, unknown and junk input", async () => {
  const good = report(honest());
  await refused({ ...good, junk: "x".repeat(33000) }, 413, "too_big");
  await refused({ ...good, legs: Array(61).fill({ from: -1, taps: [], ms: 0 }) }, 409, "too_long");
  for (const level of ["nope", "__proto__", "constructor", 7, null]) await refused({ ...good, level }, 400, "bad_level");

  for (const r of [undefined, null, 0, 1e308, "text"]) await refused(r, 400, "malformed");
  for (const legs of [[], [null], [1], [{}], [{ taps: "1" }], "legs", null, [{ from: -1, taps: Array(9999).fill(1) }]]) {
    await refused({ ...good, legs }, 400, "malformed");
  }
  await refused({ ...good, flags: null }, 400, "malformed");
  for (const taps of [[1e308], [null], [{}], ["1"], [0.5]]) await refused({ ...good, legs: [{ from: -1, taps, ms: 1 }] }, 409, "taps");
  await refused({ ...good, legs: [{ ...good.legs[0], ms: 1e308 }] }, 409, "speed");

  let deep = [];
  for (let i = 0; i < 100000; i++) deep = [deep];
  await refused({ ...good, junk: deep }, 400, "malformed");

  for (const body of [undefined, null, [], [1], "", "null", "[]", "7", 1e308]) {
    const res = await call(submit, { body });
    assert.deepEqual([res.status, res.body.error], [400, "empty_name"], String(body));
  }
  assert.equal((await call(submit, { body: "{nope" })).body.error, "bad_json");
  const thrown = {};
  const res = await call((req, out) => submit({ method: "POST", headers: {}, get body() { throw new Error("x"); } }, out), thrown);
  assert.deepEqual([res.status, res.body.error], [400, "bad_json"]);
  assert.equal(calls.length, 0);
});

test("database answers", async () => {
  const good = report(honest());
  reply = () => new Response(JSON.stringify([{ status: "already_submitted" }]));
  let res = await send(good, "Bob");
  assert.deepEqual([res.status, res.body.error], [409, "already_submitted"]);

  const log = console.error;
  console.error = () => {};
  for (const bad of [() => new Response("{}", { status: 500 }), () => new Response("<html>"), () => { throw new TypeError("down"); }]) {
    reply = bad;
    res = await send(good);
    assert.deepEqual([res.status, res.body.error], [502, "upstream"]);
  }
  console.error = log;
});

test("boards", async () => {
  reply = () => new Response(JSON.stringify([{ name: "Ann", points: 900, level: def.id }]));
  let res = await call(board, { method: "GET" });
  assert.deepEqual(res.body, { board: "best", entries: [{ rank: 1, name: "Ann", score: 900, level: def.id }] });
  assert.match(res.headers["Cache-Control"], /s-maxage=30/);
  assert.match(calls[0].url, /dancingline_leaderboard_best\?/);

  reply = () => new Response(JSON.stringify([{ name: "Ann", total: "1700", levels: 2 }]));
  res = await call(board, { method: "GET", query: { board: "total" } });
  assert.deepEqual(res.body, { board: "total", entries: [{ rank: 1, name: "Ann", total: 1700, levels: 2 }] });

  for (const b of ["x", "toString", ["best", "total"]]) {
    assert.equal((await call(board, { method: "GET", query: { board: b } })).body.error, "bad_board");
  }
});

test("wrong method and missing configuration", async () => {
  assert.equal((await call(submit, { method: "GET" })).status, 405);
  delete process.env.SUPABASE_SERVICE_KEY;
  for (const [handler, method] of [[submit, "POST"], [nameCheck, "POST"], [board, "GET"]]) {
    const res = await call(handler, { method });
    assert.deepEqual([res.status, res.body], [503, { error: "not_configured" }]);
  }
  assert.equal(calls.length, 0);
});

test("recorded sounds: only listed files, straight from the private bucket", async () => {
  const get = (file) => call(audio, { method: "GET", query: { file } });
  for (const file of [undefined, "../secrets", "toString", ["crash", "splash"]]) {
    assert.equal((await get(file)).status, 404);
  }
  assert.equal(calls.length, 0);

  reply = () => new Response(new Uint8Array([1, 2, 3]));
  let res = await get("the-piano");
  assert.equal(res.status, 200);
  assert.deepEqual([...res.body], [1, 2, 3]);
  assert.equal(res.headers["Content-Type"], "audio/mpeg");
  assert.match(calls[0].url, /\/storage\/v1\/object\/dancingline-audio\/the-piano\.mp3$/);

  // Not uploaded yet, then a fault upstream. Neither may be cached.
  for (const [upstream, status] of [[400, 404], [500, 502]]) {
    reply = () => new Response("{}", { status: upstream });
    res = await get("crash");
    assert.deepEqual([res.status, res.headers["Cache-Control"]], [status, "no-store"]);
  }
  delete process.env.SUPABASE_SERVICE_KEY;
  assert.equal((await get("crash")).status, 503);
});

// A minute long path with this many turns
const paced = (turns) => ({ bpm: 60, track: Array(turns + 1).fill(60 / (turns + 1)) });

test("difficulty is 1 to 10 by taps a second, and points count one to two times", () => {
  assert.ok(Math.abs(tapsPerSecond(paced(120)) - 2) < 1e-9);
  for (const [rate, difficulty] of [[0, 1], [0.6, 1], [1.16, 3], [1.99, 6], [3.1, 10], [5, 10]]) assert.equal(difficultyFor(rate), difficulty, `${rate}`);
  assert.equal(multiplier(paced(20)), 1);
  assert.equal(multiplier(paced(200)), 2);
  assert.ok(Math.abs(multiplier(paced(120)) - (1 + 5 / 9)) < 1e-9);
});

test("the quick count of taps agrees with every compiled level", () => {
  for (const def of LEVELS) {
    const level = compileLevel(def);
    const taps = level.turns.length + level.airTaps.length;
    assert.ok(Math.abs(tapsPerSecond(def) - taps / level.length) < 1e-6, def.id);
    if (!def.difficulty) assert.equal(difficultyOf(def), difficultyFor(taps / level.length, pathWidth(def)));
  }
});

test("a narrower path is harder, and the levels are rated and listed in this order", () => {
  assert.ok(difficultyFor(2, 2) > difficultyFor(2, 3) && difficultyFor(2, 3) > difficultyFor(2, 4.5));
  assert.equal(pathWidth({ width: 2, track: [3, { b: 1, w: 6 }] }), 3);
  assert.deepEqual(LEVELS.toSorted(easierFirst).map((def) => [def.id, difficultyOf(def)]), [
    ["first-steps", 1], ["the-piano", 2], ["the-journey", 3], ["the-indian-journey", 7], ["the-racing", 9],
    ["skyline", 10], ["dazzling", 10], ["the-chaos", 10],
  ]);
});
