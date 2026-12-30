// Tapped paths: the pure parts and the API, with a small stand-in for Supabase.
// Run with: node --test tests/paths.test.mjs

import test from "node:test";
import assert from "node:assert/strict";
import levels from "../main-site/api/admin/levels.js";
import {
  applyDrafts, clearPart, cover, draftAt, limits, ribbon, scoreOf, snapTurns, tapBeat, turnsOf,
} from "../main-site/js/admin/draft.js";
import { compileLevel } from "../main-site/js/game/level.js";
import { LEVELS } from "../main-site/js/levels/index.js";

const dazzling = LEVELS.find((l) => l.id === "dazzling");
const turnsBetween = (def, a, b) => turnsOf(def).filter((t) => t >= a && t <= b);

test("with no draft every built-in level is as it is, and rebuilt from its score it compiles the same", () => {
  for (const def of LEVELS) {
    assert.equal(applyDrafts(def, []), def);
    const was = compileLevel(def);
    const now = compileLevel(applyDrafts(def, [{ from: 0.0001, to: 0.0002, turns: [], taps: [], snap: "off" }]));
    assert.equal(now.segments.length, was.segments.length, def.id);
    assert.equal(now.gems.length, was.gems.length, def.id);
    assert.equal(now.pads.length, was.pads.length, def.id);
    assert.ok(Math.abs(now.finish.x - was.finish.x) < 0.1 && Math.abs(now.finish.z - was.finish.z) < 0.1, def.id);
  }
});

test("a draft changes only the turns in its section", () => {
  const [from, to] = [40, 60];
  const def = applyDrafts(dazzling, [{ from, to, turns: [41, 44.5, 47, 58], taps: [], snap: "off" }]);
  assert.deepEqual(turnsBetween(def, from, to), [41, 44.5, 47, 58]);
  assert.deepEqual(turnsBetween(def, 0, from - 0.01), turnsBetween(dazzling, 0, from - 0.01));
  assert.deepEqual(turnsBetween(def, to + 0.11, 1e4), turnsBetween(dazzling, to + 0.11, 1e4));
  assert.deepEqual(scoreOf(def).marks, scoreOf(dazzling).marks);
  assert.equal(scoreOf(def).end, scoreOf(dazzling).end);
  assert.deepEqual(dazzling.track, LEVELS.find((l) => l.id === "dazzling").track);
  assert.ok(limits(dazzling).last < turnsOf(dazzling).at(-1));
});

test("taps count at the section's edges, never in the air or twice", () => {
  assert.equal(tapBeat(9.9, 10, 20, []), 10);
  assert.equal(tapBeat(20.2, 10, 20, []), 20);
  assert.equal(tapBeat(9, 10, 20, []), null);
  assert.equal(tapBeat(15.02, 10, 20, [15]), null);
  assert.equal(tapBeat(15, 10, 20, [], [[14, 16]]), null);
  assert.equal(tapBeat(15.3456, 10, 20, [15]), 15.346);
});

test("snapping is off unless asked for", () => {
  assert.deepEqual(snapTurns([1.13, 2.4], "off"), [1.13, 2.4]);
  assert.deepEqual(snapTurns([1.13, 2.4, 2.45], "beat"), [1, 2.5]);
  assert.deepEqual(snapTurns([1.13, 2.4, 5], "melody", [1.25, 2.375, 9]), [1.25, 2.375, 5]);
});

test("drafts that touch become one, keeping the level's turns where neither drafted", () => {
  const present = [1, 3, 5, 7, 9, 11];
  let { drafts } = cover([], 2, 4, present);
  assert.deepEqual(drafts[0].turns, [3]);
  drafts[0].turns = [2.5];
  drafts[0].taps = [2];
  ({ drafts } = cover(drafts, 8, 10, present));
  assert.equal(drafts.length, 2);
  const joined = cover(drafts, 3, 9, present);
  assert.deepEqual([joined.draft.from, joined.draft.to, joined.draft.turns], [2, 10, [2.5, 5, 7, 9]]);
  assert.equal(joined.drafts.length, 1);
  assert.equal(draftAt(joined.drafts, 20, 30), null);
  clearPart(joined.draft, 2, 6, (b) => b);
  assert.deepEqual([joined.draft.turns, joined.draft.taps], [[7, 9], []]);
});

test("the drawn pieces follow the line", () => {
  const level = compileLevel(dazzling);
  const pieces = ribbon(level, 10, 30);
  assert.ok(pieces.length > 3);
  const long = pieces.reduce((sum, p) => sum + Math.max(p.w, p.d), 0);
  assert.ok(long > 20 * level.upb * 0.6);
  assert.ok(pieces.every((p) => Number.isFinite(p.x + p.y + p.z + p.w + p.d)));
});

/* The API */

const user = (admin) => ({ id: "1", username: "boss", is_approved: true, is_admin: admin });
let rows, admin, missing;

test.beforeEach(() => {
  process.env.SUPABASE_URL = "http://db.invalid";
  process.env.SUPABASE_SERVICE_KEY = "test-key";
  rows = [];
  admin = true;
  missing = false;
  globalThis.fetch = async (address, init) => {
    const url = new URL(address);
    const body = init.body && JSON.parse(init.body);
    const send = (data, status = 200) => new Response(data === undefined ? null : JSON.stringify(data), { status });
    if (url.pathname.endsWith("dancingline_sessions")) return send([{ user: user(admin) }]);
    if (url.pathname.endsWith("dancingline_levels")) return send([]);
    if (missing) return send({ code: "PGRST205", message: "Could not find the table" }, 404);
    const id = Number(url.searchParams.get("id")?.slice(3));
    if (init.method === "POST") return rows.push({ id: rows.length + 1, status: "new", ...body }), send(undefined, 201);
    if (init.method === "PATCH") return Object.assign(rows.find((r) => r.id === id), body), new Response(null, { status: 204 });
    return send(id ? rows.filter((r) => r.id === id) : rows);
  };
});

async function call(method, body, query = { paths: "1" }, token = "t".repeat(43)) {
  const out = {};
  const res = { headersSent: false, setHeader() {}, status(code) { out.status = code; return this; }, json(data) { out.body = data; this.headersSent = true; } };
  await levels({ method, body, query, headers: token ? { authorization: `Bearer ${token}` } : {} }, res);
  return out;
}

const good = () => ({ level: "dazzling", from_beat: 40, to_beat: 60, turns: [41, 45.5], taps: [20.1, 22.4], note: " more zigzags\u0000 ", by_user: "someone else" });

test("only admins reach paths", async () => {
  assert.equal((await call("GET", undefined, undefined, null)).status, 401);
  admin = false;
  for (const [method, body] of [["GET"], ["POST", good()], ["PATCH", { id: 1, status: "done" }]]) assert.equal((await call(method, body)).status, 403);
  assert.equal(rows.length, 0);
});

test("a path is checked, stored, listed and marked", async () => {
  assert.equal((await call("POST", good())).status, 200);
  assert.deepEqual([rows[0].by_user, rows[0].note, rows[0].turns], ["boss", "more zigzags", [41, 45.5]]);
  assert.equal((await call("GET")).body.paths.length, 1);
  assert.equal((await call("PATCH", { id: 1, status: "done" })).status, 200);
  assert.equal(rows[0].status, "done");
  assert.equal((await call("PATCH", { id: 1, status: "gone" })).status, 400);
  assert.equal((await call("PATCH", { id: 9, status: "done" })).status, 404);
  assert.equal((await call("PATCH", { id: 1, status: "done" }, {})).status, 400);
});

test("bad paths are refused", async () => {
  const wrong = [
    { level: "nope" }, { level: "abcdefg" }, { level: 4 }, { from_beat: 60, to_beat: 40 }, { from_beat: -100 }, { to_beat: 1e6 }, { to_beat: "60" },
    { turns: [45, 41] }, { turns: [39] }, { turns: [61] }, { turns: "41" }, { turns: Array(1201).fill(41) },
    { taps: [-1] }, { taps: [null] }, { note: "x".repeat(501) },
  ];
  for (const part of wrong) assert.equal((await call("POST", { ...good(), ...part })).status, 400, JSON.stringify(part).slice(0, 60));
  assert.equal(rows.length, 0);
});

test("a missing table is said plainly", async () => {
  missing = true;
  for (const [method, body] of [["GET"], ["POST", good()], ["PATCH", { id: 1, status: "done" }]]) {
    const out = await call(method, body);
    assert.deepEqual([out.status, out.body.error], [503, "not_set_up"]);
    assert.match(out.body.message, /006/);
  }
});
