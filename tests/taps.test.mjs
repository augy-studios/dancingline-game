// Tap maps and shared songs. Run with: node --test tests/taps.test.mjs

import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import levels from "../main-site/api/levels.js";
import adminLevels from "../main-site/api/admin/levels.js";
import sounds from "../main-site/api/admin/sounds.js";
import { autoTaps, cleanTaps, GAP, overdub, snapTap, tapTurns } from "../main-site/js/made/taps.js";
import { suggestPath } from "../main-site/js/editor/suggest.js";
import { clean, tryOut } from "../main-site/js/made/format.js";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-3, `${a} is not ${b}`);

test("a tap map is kept rising, apart, inside the song and no longer than 3000", () => {
  assert.deepEqual(cleanTaps([3, 1, 1.05, -1, 2, NaN, "4", 99], 10), [1, 2, 3]);
  assert.deepEqual(cleanTaps([1, 1.08, 1.16]), [1, 1.08, 1.16]);
  assert.deepEqual(cleanTaps("no"), []);
  assert.equal(cleanTaps(Array.from({ length: 4000 }, (_, i) => i * 0.1)).length, 3000);
});

test("tapping over a part replaces only that part", () => {
  assert.deepEqual(overdub([1, 2, 3, 4, 5], [1.9, 3.1]), [1, 1.9, 3.1, 4, 5]);
  assert.deepEqual(overdub([1, 2], []), [1, 2]);
});

test("taps snap to the grid only when close, and turns keep the difficulty's gap", () => {
  // At 60 a minute the grid is halves, thirds and quarters of a second.
  near(snapTap(1.04, 60, 0), 1);
  near(snapTap(1.37, 60, 0), 1 + 1 / 3);
  near(snapTap(1.13, 60, 0), 1.13);
  near(snapTap(1.62, 60, 0.1), 1.6);
  const turns = tapTurns([1, 1.2, 1.5, 2, 2.9, 3], { bpm: 60, difficulty: 1 });
  assert.deepEqual(turns, [1, 2, 2.9]);
  for (const t of tapTurns([1, 1.26, 1.51, 1.76], { bpm: 60, difficulty: 10 })) assert.ok(t >= 1);
  assert.deepEqual(tapTurns([1, 5, 9], { bpm: 60, from: 2, to: 8 }), [5]);
});

// A made-up prepared song: a note on every beat at 120 a minute.
const song = {
  duration: 60, bpm: 120, offset: 0,
  onsets: Array.from({ length: 118 }, (_, i) => ({ time: (i + 1) * 0.5, strength: i % 4 ? 0.5 : 0.9, low: i % 4 ? 0.1 : 0.8 })),
  sections: [{ from: 0, to: 60, energy: 0.8 }],
};

function levelOf(path) {
  return clean({
    v: 1, name: "Tapped", rank: path.difficulty, seed: path.seed, song: { id: null, bpm: path.bpm, from: path.from, length: 60 },
    speed: path.speed, width: path.width, thick: 1, track: path.track,
  });
}

const turnTimes = (path) => {
  let beat = 0;
  return path.track.slice(0, -1).map((s) => path.from + ((beat += s.b ?? s) * 60) / path.bpm);
};

test("an automatic tap map comes from the song's notes", () => {
  const taps = autoTaps(song);
  assert.ok(taps.length > 50);
  assert.ok(taps.every((t, i) => !i || t - taps[i - 1] >= 0.3 - 1e-6));
});

test("the suggested path turns on the tap map and can be finished at every difficulty", () => {
  const taps = Array.from({ length: 30 }, (_, i) => 2.13 + i * 1.7);
  for (let difficulty = 1; difficulty <= 10; difficulty++) {
    const path = suggestPath(song, { difficulty, taps });
    const times = turnTimes(path);
    // Crowns and jumps clear a few turns, and every turn but the last is a tap.
    assert.ok(times.length >= taps.length - 14);
    for (const t of times.slice(0, -1)) assert.ok(taps.some((k) => Math.abs(k - t) <= 0.061), `${t} was not tapped`);
    assert.ok(tryOut(levelOf(path)).ok);
  }
});

test("very many or very far apart taps still make a level", () => {
  const long = { ...song, duration: 590, sections: [{ from: 0, to: 590, energy: 1 }] };
  const many = suggestPath(long, { difficulty: 10, taps: Array.from({ length: 2500 }, (_, i) => 1 + i * 0.23) });
  assert.ok(many.track.length <= 900);
  levelOf(many);
  const few = levelOf(suggestPath(long, { difficulty: 5, taps: [2, 4] }));
  assert.ok(few.track.every((s) => (s.b ?? s) <= 64));
  near(few.track.reduce((sum, s) => sum + (s.b ?? s), 0), 1180);
  assert.equal(GAP.length, 10);
  assert.deepEqual([GAP[0], GAP[9]], [0.85, 0.18]);
  assert.ok(GAP.every((g, i) => !i || g < GAP[i - 1]));
});

/* The server */

const KEY = "k".repeat(43);
const OTHER = "o".repeat(43);
// Each token is someone signed in; the admin only after signIn().
const ADMIN = "t".repeat(40);
const hash = (text) => createHash("sha256").update(text).digest("hex");
const user = (id, username, is_admin = false) => ({ id, username, is_approved: true, is_admin });
const USERS = { [hash(KEY)]: user("u1", "maker"), [hash(OTHER)]: user("u2", "other") };
const MP3 = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(500)]);
const TABLES = { dancingline_songs: "songs", dancingline_levels: "levels", dancingline_tap_maps: "maps", dancingline_sessions: "sessions", dancingline_edits: "edits" };
const NEW = /\b(open|approved_at|title|artist|seconds|bpm)\b|dancingline_tap_maps/;
let db, files, limits, ready, next;

function filtered(rows, params) {
  return rows.filter((row) => [...params].every(([key, value]) => {
    if (["select", "order", "limit"].includes(key)) return true;
    const not = value.startsWith("not.");
    const [op, ...rest] = value.slice(not ? 4 : 0).split(".");
    const want = rest.join(".");
    const yes = op === "eq" ? String(row[key]) === want : op === "in" ? want.slice(1, -1).split(",").includes(String(row[key])) : want === "null" ? row[key] == null : String(row[key]) === want;
    return yes !== not;
  }));
}

test.beforeEach(() => {
  process.env.SUPABASE_URL = "http://db.invalid";
  process.env.SUPABASE_SERVICE_KEY = "test-key";
  db = { songs: [], levels: [], maps: [], sessions: [], edits: [] };
  files = new Map();
  limits = new Map();
  ready = true;
  next = 1;
  globalThis.fetch = async (address, init = {}) => {
    const url = new URL(address);
    const body = init.body && JSON.parse(init.body);
    const send = (data, status = 200) => new Response(data === undefined ? null : JSON.stringify(data), { status });
    const path = url.pathname;
    if (path.includes("/storage/")) {
      const name = decodeURIComponent(path.split("/").at(-1));
      if (path.includes("/upload/sign/")) return send({ url: `/object/upload/sign/dancingline-audio/${name}?token=t` });
      if (path.includes("/object/sign/")) return send({ signedURL: `/object/sign/dancingline-audio/${name}?token=t` });
      if (path.includes("/list/")) return send([...files.keys()].map((n) => ({ name: n })));
      if (init.method === "DELETE") return body.prefixes.forEach((n) => files.delete(n)), send([]);
      return files.has(name) ? new Response(files.get(name)) : send({}, 400);
    }
    if (path.includes("/rpc/")) {
      if (path.endsWith("dancingline_hit")) {
        const hits = (limits.get(body.p_bucket) ?? 0) + 1;
        limits.set(body.p_bucket, hits);
        return send(hits <= body.p_max);
      }
      return send([]);
    }
    const table = TABLES[path.split("/").at(-1)];
    // Before migration 006
    if (!ready && (NEW.test(address) || (body && Object.keys(body).some((k) => NEW.test(k))))) {
      return table === "maps" ? send({ code: "PGRST205" }, 404) : send({ code: "42703" }, 400);
    }
    if (table === "sessions") {
      const asked = url.searchParams.get("token_hash")?.slice(3);
      const found = asked === hash(ADMIN) ? db.sessions[0] : USERS[asked];
      return send(found ? [{ user: found }] : []);
    }
    const rows = filtered(db[table], url.searchParams);
    if (init.method === "POST") {
      const extra = table === "songs" ? { ready: false, open: false, approved_at: null, title: "", artist: "" } : table === "maps" ? { id: next++ } : { official: false };
      db[table].push({ ...extra, created_at: new Date().toISOString(), ...body });
      return send(undefined, 201);
    }
    if (init.method === "PATCH") return rows.forEach((r) => Object.assign(r, body)), send([]);
    if (init.method === "DELETE") {
      db[table] = db[table].filter((r) => !rows.includes(r));
      db.maps = db.maps.filter((m) => !m.song_id || db.songs.some((s) => s.id === m.song_id));
      return send(rows);
    }
    const select = url.searchParams.get("select") ?? "";
    return send(rows.map((r) => ({
      ...r,
      ...(select.includes("dancingline_tap_maps") && { maps: db.maps.filter((m) => m.song_id === r.id) }),
      ...(select.includes("dancingline_levels") && { used: db.levels.filter((l) => l.song_id === r.id) }),
    })));
  };
});

async function call(handler, method, body, { key, query = {}, admin } = {}) {
  const out = {};
  const res = {
    headersSent: false,
    setHeader() {},
    status(code) { out.status = code; return this; },
    json(data) { out.body = data; this.headersSent = true; },
    send(data) { out.body = data; this.headersSent = true; },
    write(data) { out.body = Buffer.concat([out.body ?? Buffer.alloc(0), data]); this.headersSent = true; return true; },
    end() {},
  };
  const token = admin ? ADMIN : key;
  const headers = { "x-forwarded-for": "192.0.2.1", ...(token && { authorization: `Bearer ${token}` }) };
  await handler({ method, body, query, headers }, res);
  return out;
}

const post = (body, key = KEY) => call(levels, "POST", body, { key });
const get = (query, key, admin) => call(levels, "GET", undefined, { query, key, admin });
const boss = (method, body, query) => call(sounds, method, body, { query, admin: true });
const signIn = () => db.sessions.push({ id: "u", username: "boss", is_approved: true, is_admin: true });
const level = (id) => ({ v: 1, name: "Test", song: { id, bpm: 120, from: 0, length: 60 }, speed: 11, width: 2.7, thick: 1, track: [4, 2, 4, 2, 4, 2, 4] });

// A song that has been uploaded and used by a level once, so it is ready.
async function uploaded() {
  const { body } = await post({ action: "song", bytes: MP3.length, agreed: true });
  files.set(`made-${body.id}.mp3`, MP3);
  await post({ action: "save", data: level(body.id) });
  db.levels = [];
  return body.id;
}
const share = (song, changes) => post({ action: "open", song, open: true, agreed: true, title: "A song", artist: "Someone", seconds: 60, bpm: 120, ...changes });

test("only the uploader sends a tap map, and it is checked", async () => {
  const id = await uploaded();
  const send = (changes, key) => post({ action: "taps", song: id, taps: [2, 1, 1.01, 500], source: "player", name: "Me", ...changes }, key);
  assert.equal((await send({}, OTHER)).status, 403);
  assert.equal((await send({ taps: [] })).status, 400);
  assert.equal((await send({ taps: ["1"] })).status, 400);
  assert.equal((await send({ taps: Array(3001).fill(1) })).status, 400);
  assert.equal((await send({})).status, 200);
  assert.equal((await send({ source: "admin", taps: [3, 4] })).status, 200);
  assert.equal(db.maps.length, 1);
  assert.equal(db.maps[0].source, "player");
  assert.deepEqual((await get({ taps: id }, KEY)).body, { taps: [3, 4], source: "player" });
  assert.equal((await get({ taps: id }, OTHER)).status, 404);
});

test("a shared song is listed and usable only once an admin approves it", async () => {
  const id = await uploaded();
  assert.equal((await share(id, { agreed: false })).status, 400);
  assert.equal((await share(id, { title: "" })).status, 400);
  assert.equal((await share(id, { title: "fuck" })).status, 400);
  assert.equal((await post({ action: "open", song: id, open: true, agreed: true, title: "A" }, OTHER)).status, 403);
  assert.deepEqual((await share(id)).body, { open: true, approved: false });
  await post({ action: "taps", song: id, taps: [1, 2], source: "auto" });
  assert.deepEqual((await get({ songs: "1" })).body.songs, []);
  assert.equal((await get({ song: id }, OTHER)).status, 404);
  assert.equal((await post({ action: "save", data: level(id) }, OTHER)).status, 400);

  signIn();
  assert.equal((await boss("GET", undefined, { songs: "1" })).body.songs.length, 1);
  assert.match((await boss("GET", undefined, { songs: "1", play: id })).body.url, /made-/);
  assert.equal((await boss("POST", { action: "approve", id })).status, 200);
  db.sessions = [];
  const listed = (await get({ songs: "1" })).body.songs;
  assert.deepEqual(listed, [{ id, title: "A song", artist: "Someone", seconds: 60, bpm: 120, taps: true }]);
  assert.ok(!JSON.stringify(listed).includes("hash"));
  assert.deepEqual((await get({ taps: id }, OTHER)).body, { taps: [1, 2], source: "auto" });
  assert.equal((await get({ song: id }, OTHER)).status, 200);
  assert.equal((await post({ action: "save", data: level(id) }, OTHER)).status, 200);

  // Sharing the same words again keeps the approval, and new words need a new one.
  assert.equal((await share(id)).body.approved, true);
  assert.equal((await share(id, { title: "Another" })).body.approved, false);
  assert.equal((await post({ action: "open", song: id, open: false })).status, 200);
  assert.equal(db.songs[0].open, false);
});

test("a shared song outlives the levels that used it, and one in use can't be deleted", async () => {
  const id = await uploaded();
  await share(id);
  const saved = await post({ action: "save", data: level(id) });
  signIn();
  assert.equal((await boss("DELETE", undefined, { song: id })).status, 409);
  await call(adminLevels, "POST", { id: saved.body.id, action: "delete" }, { admin: true });
  assert.equal(db.songs.length, 1);
  assert.equal((await boss("DELETE", undefined, { song: id })).status, 200);
  assert.equal(db.songs.length, 0);
  assert.equal(files.size, 0);
});

test("a signed-in admin can use every song", async () => {
  const id = await uploaded();
  assert.equal((await get({ song: id }, OTHER, true)).status, 404);
  signIn();
  assert.equal((await get({ songs: "1" }, OTHER, true)).body.songs[0].listed, false);
  assert.equal((await get({ song: id }, OTHER, true)).status, 200);
});

test("an admin's tap map for a track comes first and goes with the track", async () => {
  assert.equal((await boss("POST", { action: "taps", track: "my-track", taps: [1] })).status, 401);
  signIn();
  assert.equal((await boss("POST", { action: "taps", track: "made-x", taps: [1] })).status, 400);
  assert.equal((await boss("POST", { action: "taps", track: "my-track", taps: [1, 2] })).status, 200);
  await boss("POST", { action: "taps", track: "my-track", taps: [3] });
  assert.equal(db.maps.length, 1);
  assert.deepEqual((await get({ track: "my-track" })).body, { taps: [3], source: "admin" });
  assert.deepEqual((await get({ songs: "1" })).body.tracks, ["my-track"]);
  assert.equal((await boss("GET", undefined, { track: "my-track" })).body.maps.length, 1);
  await boss("DELETE", undefined, { name: "my-track" });
  assert.equal(db.maps.length, 0);
});

test("before migration 006 it says so, and sharing levels works as before", async () => {
  ready = false;
  const id = await uploaded();
  assert.equal((await post({ action: "save", data: level(id) })).status, 200);
  for (const res of [await get({ songs: "1" }), await get({ track: "my-track" }), await share(id), await post({ action: "taps", song: id, taps: [1] })]) {
    assert.equal(res.status, 503);
    assert.equal(res.body.message, "Tap maps aren't available yet.");
  }
  assert.equal((await post({ action: "save", data: level(id) }, OTHER)).status, 200);
  assert.equal((await get({ song: id }, OTHER)).status, 200);
  db.levels = [];
  assert.equal((await post({ action: "save", data: level(id) }, OTHER)).status, 400);
  signIn();
  assert.equal((await boss("GET")).status, 200);
  assert.equal((await boss("GET", undefined, { songs: "1" })).status, 503);
});
