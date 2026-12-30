// Shared levels with a small stand-in for Supabase. Run with: node --test tests/made-levels.test.mjs

import test from "node:test";
import assert from "node:assert/strict";
import levels from "../main-site/api/levels.js";
import adminLevels from "../main-site/api/admin/levels.js";
import sounds from "../main-site/api/admin/sounds.js";
import submit from "../main-site/api/leaderboard/submit.js";
import { isLevelId } from "../main-site/js/made/shared.js";
import { compileLevel } from "../main-site/js/game/level.js";
import { Run, TICK } from "../main-site/js/game/run.js";
import { clean, toDef } from "../main-site/js/made/format.js";

const KEY = "k".repeat(43);
const OTHER = "o".repeat(43);
const MP3 = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(500)]);
let db, files, limits, submitted;

const level = (songId, changes = {}) => ({
  v: 1, name: "Test level", maker: "Someone", difficulty: 3, song: { id: songId, bpm: 120, from: 0, length: 60 },
  speed: 11, width: 2.7, thick: 1, track: [4, 2, 4, 2, 4, 2, 4], ...changes,
});

const TABLES = { dancingline_songs: "songs", dancingline_levels: "levels", dancingline_reports: "reports", dancingline_sessions: "sessions" };

function filtered(rows, params) {
  return rows.filter((row) => [...params].every(([key, value]) => {
    if (["select", "order", "limit", "open_reports.closed_at"].includes(key)) return true;
    const [op, ...rest] = value.split(".");
    const want = rest.join(".");
    if (op === "eq") return String(row[key]) === want;
    if (op === "gt") return key === "expires_at" || row[key] > Number(want);
    if (op === "is") return want === "null" ? row[key] == null : String(row[key]) === want;
    throw new Error(`filter ${value}`);
  }));
}

const count = () => db.levels.forEach((l) => { l.reports = db.reports.filter((r) => r.level_id === l.id && !r.closed_at).length; });

test.beforeEach((t) => {
  process.env.SUPABASE_URL = "http://db.invalid";
  process.env.SUPABASE_SERVICE_KEY = "test-key";
  db = { songs: [], levels: [], reports: [], sessions: [] };
  files = new Map();
  limits = new Map();
  submitted = [];
  t.mock.method(Math, "random", () => 0.5);
  globalThis.fetch = async (address, init = {}) => {
    const url = new URL(address);
    const body = init.body && JSON.parse(init.body);
    const send = (data, status = 200, headers) => new Response(data === undefined ? null : JSON.stringify(data), { status, headers });
    const path = url.pathname;
    if (path.includes("/storage/")) {
      const name = decodeURIComponent(path.split("/").at(-1));
      if (path.includes("/upload/sign/")) {
        assert.equal(init.headers["x-upsert"], undefined, "a song is never replaced");
        return send({ url: `/object/upload/sign/dancingline-audio/${name}?token=t` });
      }
      if (path.includes("/list/")) return send([...files.keys()].slice(body.offset, body.offset + body.limit).map((n) => ({ name: n, metadata: { size: 1 } })));
      if (init.method === "DELETE") return body.prefixes.forEach((n) => files.delete(n)), send([]);
      return files.has(name) ? new Response(files.get(name), { headers: { etag: "\"e\"" } }) : send({}, 400);
    }
    if (path.includes("/rpc/")) {
      const name = path.split("/").at(-1);
      if (name === "dancingline_hit") {
        const hits = (limits.get(body.p_bucket) ?? 0) + 1;
        limits.set(body.p_bucket, hits);
        return send(hits <= body.p_max);
      }
      if (name === "dancingline_open_level") {
        const row = db.levels.find((l) => l.id === body.p_id);
        if (row) row.opens++;
        return send(row ? [row] : []);
      }
      if (name === "dancingline_tidy_levels") {
        const old = Date.now() - 90 * 86400000;
        db.levels = db.levels.filter((l) => l.official || Date.parse(l.opened_at) >= old);
        return send(db.songs.filter((s) => Date.parse(s.created_at) < Date.now() - 86400000 && !db.levels.some((l) => l.song_id === s.id)).map((s) => ({ song_id: s.id })));
      }
      if (name === "dancingline_submit") return submitted.push(body), send([{ status: "ok", improved: true, best_score: body.p_points, rank: 1, total: body.p_points, levels: 1, total_rank: 1 }]);
    }
    const table = TABLES[path.split("/").at(-1)];
    if (table === "sessions") return send([{ user: { id: "u", username: "boss", is_approved: true, is_admin: true } }]);
    const rows = filtered(db[table], url.searchParams);
    if (init.method === "POST") {
      if (db[table].some((r) => body.id && r.id === body.id)) return send({ code: "23505" }, 409);
      const now = new Date().toISOString();
      const extra = table === "levels" ? { version: 1, opens: 0, official: false, official_at: null, reports: 0, opened_at: now, updated_at: now } : table === "songs" ? { ready: false } : { closed_at: null };
      db[table].push({ ...extra, created_at: now, ...body });
      count();
      return send(undefined, 201);
    }
    if (init.method === "PATCH") {
      rows.forEach((r) => Object.assign(r, body));
      count();
      return init.headers.Prefer ? send(rows) : new Response(null, { status: 204 });
    }
    if (init.method === "DELETE") {
      if (table === "songs" && rows.some((s) => db.levels.some((l) => l.song_id === s.id))) return send({ code: "23503" }, 409);
      db[table] = db[table].filter((r) => !rows.includes(r));
      db.reports = db.reports.filter((r) => db.levels.some((l) => l.id === r.level_id));
      return init.headers.Prefer ? send(rows) : new Response(null, { status: 204 });
    }
    if (url.searchParams.get("select")?.includes("open_reports")) {
      return send(rows.map((l) => ({ ...l, open_reports: db.reports.filter((r) => r.level_id === l.id && !r.closed_at) })));
    }
    return send(rows);
  };
});

async function call(handler, method, body, { key, query = {}, ip = "192.0.2.1", admin } = {}) {
  const out = { headers: {} };
  const res = {
    headersSent: false,
    setHeader(name, value) { out.headers[name] = value; },
    status(code) { out.status = code; return this; },
    json(data) { out.body = data; this.headersSent = true; },
    send(data) { out.body = data; this.headersSent = true; },
  };
  const headers = { "x-forwarded-for": ip, ...(key && { "x-maker-key": key }), ...(admin && { authorization: `Bearer ${"t".repeat(40)}` }) };
  await handler({ method, body, query, headers }, res);
  return out;
}

const post = (body, options) => call(levels, "POST", body, { key: KEY, ...options });
const get = (query, options) => call(levels, "GET", undefined, { query, ...options });
const remove = (id, key = KEY) => call(levels, "DELETE", undefined, { key, query: { id } });
const admin = (body) => call(adminLevels, "POST", body, { admin: true });

async function addSong(options, file = MP3) {
  const { body } = await post({ action: "song", bytes: file.length, agreed: true }, options);
  files.set(`made-${body.id}.mp3`, file);
  return body.id;
}
const save = (data, options, id) => post({ action: "save", id, data }, options);
async function shared(changes, options) {
  const song = await addSong(options);
  return (await save(level(song, changes), options)).body.id;
}

test("a song gets an upload address once the box is ticked, within the size and the daily limits", async () => {
  const made = await post({ action: "song", bytes: 4_000_000, agreed: true });
  assert.equal(made.status, 200);
  assert.match(made.body.id, /^[a-z0-9]{10}$/);
  assert.equal(made.body.upload_url, `http://db.invalid/storage/v1/object/upload/sign/dancingline-audio/made-${made.body.id}.mp3?token=t`);
  assert.equal(JSON.stringify(db.songs).includes(KEY), false, "only a hash is kept");
  assert.ok(db.songs[0].agreed_at);
  assert.equal((await post({ action: "song", bytes: 100 })).body.error, "not_agreed");
  assert.equal((await post({ action: "song", bytes: 4_000_001, agreed: true })).body.error, "too_big");
  assert.equal((await post({ action: "song", bytes: 0, agreed: true })).body.error, "bad_song");
  assert.equal((await post({ action: "song", bytes: 9, agreed: true }, { key: "short" })).body.error, "no_key");
  for (let i = 1; i < 6; i++) await addSong();
  assert.equal((await post({ action: "song", bytes: 9, agreed: true })).status, 429, "6 a day for a key");
  for (let i = 0; i < 6; i++) await addSong({ key: OTHER });
  assert.equal((await post({ action: "song", bytes: 9, agreed: true }, { key: "x".repeat(32) })).status, 429, "12 a day for an address");
});

test("a level is saved, opened, updated by its maker only, and taken down", async () => {
  const song = await addSong();
  const first = await save(level(song));
  assert.equal(first.status, 200);
  const { id } = first.body;
  assert.ok(isLevelId(id));
  assert.equal(first.body.version, 1);
  assert.equal(first.body.data.name, "Test level");
  const opened = await get({ id });
  assert.deepEqual(opened.body, { id, data: first.body.data, maker: "Someone", official: false, version: 1, song_url: `/api/levels?song=${song}` });
  assert.equal(opened.headers["Cache-Control"], "no-store");
  assert.equal((await save(level(song), { key: OTHER }, id)).body.error, "not_yours");
  assert.equal((await save(level(song, { name: "Better" }), undefined, id)).body.version, 2);
  assert.equal(db.levels.length, 1);
  assert.equal(db.levels[0].name, "Better");
  assert.equal((await remove(id, OTHER)).status, 403);
  assert.deepEqual((await remove(id)).body, { ok: true });
  assert.equal((await get({ id })).status, 404);
  assert.equal((await save(level(song), undefined, id)).body.error, "gone");
  for (const bad of ["../x", "ABCDEFG", undefined]) assert.equal((await get({ id: bad })).status, 404);
});

test("a level remade from a built-in one is shared without uploading a song", async () => {
  const { remake, builtIn } = await import("../main-site/js/editor/remake.js");
  const saved = await save(remake(builtIn("the-journey"), { maker: "Someone", length: 120 }));
  assert.equal(saved.status, 200);
  assert.equal(saved.body.data.base, "the-journey");
  assert.equal(db.levels[0].song_id, null);
  assert.equal((await get({ id: saved.body.id })).body.song_url, builtIn("the-journey").song.src);
  // First Steps makes its own music, so there is no address.
  const first = await save(remake(builtIn("first-steps")));
  assert.equal((await get({ id: first.body.id })).body.song_url, null);
  // A song that isn't one of ours still needs an upload.
  const made = remake(builtIn("the-journey"));
  assert.notEqual((await save({ ...made, song: { ...made.song, base: "nope" } })).status, 200);
  assert.equal((await admin({ action: "delete", id: saved.body.id })).status, 200);
  assert.equal(db.levels.length, 1);
});

test("broken levels and rude names are refused", async () => {
  const song = await addSong();
  assert.equal((await save({ v: 2 })).body.error, "bad_level");
  assert.equal((await save(null)).body.error, "bad_level");
  assert.equal((await save(level(song, { name: { toString: 1 } }))).body.error, "bad_level");
  const stuck = await save(level(song, { track: [4, { b: 2, jump: [1.9, 3] }, 1, 1, 4] }));
  assert.equal(stuck.body.error, "bad_level");
  assert.ok(stuck.body.beat > 0);
  assert.equal((await save(level(song, { name: "sh1t level" }))).body.error, "rude_name");
  assert.equal((await save(level(song, { maker: "f u c k" }))).body.error, "rude_name");
  assert.equal((await save(level(song, { maker: "<b>" }))).body.error, "bad_name");
  assert.equal(db.levels.length, 0);
  assert.equal((await save(level(song, { name: "Tom's run! \ud800", maker: "" }))).body.data.name, "Tom's run!");
});

test("30 saves an hour for a key", async () => {
  for (let i = 0; i < 30; i++) await save(null);
  assert.equal((await save(null)).status, 429);
  assert.equal((await save(null, { key: OTHER })).status, 400);
});

test("the song has to be there, be a small MP3, and be the maker's or already shared", async () => {
  assert.equal((await save(level(null))).body.error, "song_missing");
  assert.equal((await save(level("abcdefghij"))).body.error, "song_missing");
  const song = await addSong();
  files.delete(`made-${song}.mp3`);
  assert.equal((await save(level(song))).body.error, "song_missing");
  files.set(`made-${song}.mp3`, Buffer.from("RIFF1234WAVEfmt "));
  assert.equal((await save(level(song))).body.error, "bad_song");
  files.set(`made-${song}.mp3`, Buffer.concat([MP3, Buffer.alloc(4_000_000)]));
  assert.equal((await save(level(song))).body.error, "bad_song");
  files.set(`made-${song}.mp3`, MP3);
  assert.equal((await save(level(song), { key: OTHER })).body.error, "song_missing", "not theirs and not shared");
  assert.equal((await get({ song })).status, 404);
  assert.equal((await get({ song }, { key: OTHER })).status, 404);
  const own = await get({ song }, { key: KEY });
  assert.equal(own.status, 200);
  assert.equal(own.headers["Cache-Control"], "no-store");
  assert.equal((await save(level(song))).status, 200);
  assert.equal(db.songs[0].ready, true);
  assert.equal((await save(level(song), { key: OTHER })).status, 200, "a copy keeps its song");
  const heard = await get({ song });
  assert.deepEqual(heard.body, MP3);
  assert.equal(heard.headers["Content-Type"], "audio/mpeg");
  assert.match(heard.headers["Cache-Control"], /max-age=31536000/);
  assert.equal((await get({ song: "../x" })).status, 404);
});

test("reports are limited, listed for admins and closed by keeping", async () => {
  const id = await shared();
  assert.deepEqual((await post({ action: "report", id, reason: "rude", note: ` bad\u0000${"x".repeat(400)}` })).body, { ok: true });
  assert.equal(db.reports[0].note.length, 300);
  assert.equal((await post({ action: "report", id, reason: "rude" })).status, 429, "once a day for a level");
  assert.equal((await post({ action: "report", id, reason: "nonsense" })).body.error, "bad_reason");
  assert.equal((await post({ action: "report", id: "2222222", reason: "other" })).status, 404);
  assert.equal((await post({ action: "report", id, reason: "song" }, { ip: "192.0.2.2" })).status, 200);
  for (let i = 0; i < 10; i++) await post({ action: "report", id: "2222222", reason: "other" }, { ip: "192.0.2.3" });
  assert.equal((await post({ action: "report", id, reason: "other" }, { ip: "192.0.2.3" })).status, 429, "10 an hour");
  const list = async (show) => (await call(adminLevels, "GET", undefined, { admin: true, query: { show } })).body.levels;
  const [row] = await list("reported");
  assert.deepEqual([row.id, row.name, row.maker, row.reports.map((r) => r.reason)], [id, "Test level", "Someone", ["rude", "song"]]);
  assert.deepEqual((await admin({ id, action: "keep" })).body, { ok: true });
  assert.deepEqual(await list("reported"), []);
  assert.equal((await list("new")).length, 1);
});

test("only admins run shared levels", async () => {
  for (const method of ["GET", "POST"]) assert.equal((await call(adminLevels, method, {})).status, 401);
});

test("an official level is listed, stays as it is, and counts on the leaderboard", async () => {
  const id = await shared();
  const run = playThrough(compileLevel(toDef(clean(level(db.songs[0].id)), { id })));
  const send = () => call(submit, "POST", { name: "Player", report: run });
  assert.equal((await send()).body.error, "bad_level", "not official yet");
  assert.equal((await admin({ id, action: "official" })).status, 200);
  const listed = await get({ official: "1" });
  assert.deepEqual(listed.body.levels.map((l) => Object.keys(l)), [["id", "data", "maker", "version"]]);
  assert.match(listed.headers["Cache-Control"], /s-maxage=300/);
  assert.equal((await save(level(db.songs[0].id), undefined, id)).body.error, "official");
  assert.equal((await remove(id)).body.error, "official");
  const sent = await send();
  assert.equal(sent.status, 200, JSON.stringify(sent.body));
  assert.equal(sent.body.level, id);
  assert.ok(sent.body.points > 0);
  assert.equal(submitted[0].p_level, id);
  await admin({ id, action: "unofficial" });
  assert.equal((await get({ official: "1" })).body.levels.length, 0);
  assert.equal((await save(level(db.songs[0].id), undefined, id)).status, 200);
});

test("deleting takes the song too, unless another level uses it", async () => {
  const id = await shared();
  const song = db.songs[0].id;
  const copy = (await save(level(song), { key: OTHER })).body.id;
  await admin({ id, action: "delete" });
  assert.equal(files.size, 1);
  await admin({ id: copy, action: "delete" });
  assert.deepEqual([db.levels.length, db.songs.length, files.size], [0, 0, 0]);
  assert.equal((await admin({ id, action: "delete" })).status, 404);
  assert.equal((await admin({ id, action: "constructor" })).status, 400);
});

test("one save in ten clears out old levels and unused songs, never official ones", async (t) => {
  const old = await shared();
  const kept = await shared();
  await admin({ id: kept, action: "official" });
  await addSong(); // uploaded and never used
  const long = new Date(Date.now() - 91 * 86400000).toISOString();
  db.levels.forEach((l) => { l.opened_at = long; });
  db.songs.forEach((s) => { s.created_at = long; });
  t.mock.method(Math, "random", () => 0.05);
  const fresh = await shared(undefined, { key: OTHER });
  assert.deepEqual(db.levels.map((l) => l.id), [kept, fresh]);
  assert.equal(db.levels.some((l) => l.id === old), false);
  assert.equal(db.songs.length, 2);
  assert.equal(files.size, 2);
});

test("the sound files leave out the songs of shared levels", async () => {
  await shared();
  for (let i = 0; i < 1500; i++) files.set(`made-x${i}.mp3`, MP3);
  files.set("zebra.mp3", MP3);
  const names = (await call(sounds, "GET", undefined, { admin: true })).body.sounds.map((s) => s.name);
  assert.ok(names.includes("zebra"));
  assert.equal(names.some((n) => n.startsWith("made-")), false);
  assert.equal((await call(sounds, "POST", { name: "made-abc" }, { admin: true })).status, 400);
});

// A finished run, tapping each corner on time.
function playThrough(compiled) {
  const run = new Run(compiled);
  run.setAutoplay(true);
  run.state = "playing";
  const taps = [];
  const turn = run.turn.bind(run);
  run.turn = (...args) => { taps.push(run.tick); return turn(...args); };
  while (run.state === "playing") run.step();
  assert.equal(run.state, "done");
  return { level: compiled.def.id, flags: [], legs: [{ from: -1, taps, ms: Math.round(run.tick * TICK * 1000) }] };
}

test("the page's side shares, updates, keeps the official list and takes down", async () => {
  const kept = new Map();
  globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)) };
  globalThis.location = { origin: "https://game.test" };
  globalThis.XMLHttpRequest = class {
    upload = {};
    open(method, address) { this.name = decodeURIComponent(new URL(address).pathname.split("/").at(-1)); }
    setRequestHeader() {}
    send() { files.set(this.name, MP3); this.status = 200; this.onload(); }
  };
  const storage = globalThis.fetch;
  let offline = false;
  globalThis.fetch = async (address, init) => {
    if (!address.startsWith("/api/")) return storage(address, init);
    if (offline) throw new TypeError("no network");
    const url = new URL(address, "https://game.test");
    const got = await call(levels, init.method, init.body && JSON.parse(init.body), { key: init.headers["x-maker-key"], query: Object.fromEntries(url.searchParams) });
    return new Response(JSON.stringify(got.body), { status: got.status });
  };
  const cloud = await import("../main-site/js/made/cloud.js");
  const mp3 = new Blob([MP3]);
  const steps = [];
  await assert.rejects(cloud.shareLevel({ data: level(null), mp3 }), { code: "not_agreed", message: /Tick the box/ });
  const first = await cloud.shareLevel({ data: level(null), mp3, agreed: true, onProgress: (p) => steps.push(p) });
  assert.equal(first.link, `https://game.test/l/${first.id}`);
  assert.equal(first.data.song.id, db.songs[0].id);
  assert.equal(steps.at(-1), 1);
  assert.ok(cloud.isMine(first.id));
  assert.equal((await cloud.shareLevel({ id: first.id, data: first.data })).id, first.id);
  assert.equal(db.levels[0].version, 2);
  assert.notEqual((await cloud.shareLevel({ id: "2222222", data: first.data })).id, "2222222", "someone else's link gives a copy");
  db.levels = [];
  db.songs = [];
  const again = await cloud.shareLevel({ id: first.id, data: first.data, mp3: new Blob([MP3]), agreed: true });
  assert.notEqual(again.id, first.id, "a link that ran out gets a new one");
  assert.equal(db.levels.length, 1);
  await assert.rejects(cloud.shareLevel({ data: { ...level(null), track: [4] }, mp3, agreed: true }), { code: "bad_level" });
  await admin({ id: again.id, action: "official" });
  assert.equal((await cloud.officialLevels())[0].id, again.id);
  offline = true;
  assert.equal((await cloud.officialLevels())[0].id, again.id);
  await assert.rejects(cloud.openLevel(again.id), { code: "offline", message: /offline/ });
  offline = false;
  await admin({ id: again.id, action: "unofficial" });
  await cloud.report(again.id, cloud.REASONS[0].id, "note");
  await cloud.takeDown(again.id);
  assert.equal(cloud.isMine(again.id), false);
  await assert.rejects(cloud.openLevel(again.id), { code: "gone" });
});
