// Accounts' levels, edit links and sent changes, with a small stand-in for Supabase.
// Run with: node --test tests/edits.test.mjs

import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import levels from "../main-site/api/levels.js";
import adminLevels from "../main-site/api/admin/levels.js";
import { stable, summary } from "../main-site/api/_lib/diff.js";

const hash = (text) => createHash("sha256").update(text).digest("hex");
const MAKER = "m".repeat(43), HELPER = "h".repeat(43), STRANGER = "s".repeat(43), BOSS = "t".repeat(40);
const user = (id, username, more) => ({ id, username, is_approved: true, is_admin: false, ...more });
const MP3 = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(500)]);
let db, users, files, next, limits;

const level = (changes = {}) => ({
  v: 1, name: "Hill run", maker: "Maker", song: { id: db.songs[0]?.id ?? null, bpm: 120, from: 0, length: 60 },
  speed: 11, width: 2.7, thick: 1, track: [4, 2, 4, 2, 4, 2, 4], things: [{ id: 1, kind: "tree", at: [9, 0, 9] }], ...changes,
});

const TABLES = { dancingline_songs: "songs", dancingline_levels: "levels", dancingline_edits: "edits", dancingline_sessions: "sessions", dancingline_reports: "reports" };

const filtered = (rows, params) => rows.filter((row) => [...params].every(([key, value]) => {
  if (["select", "order", "limit", "open_reports.closed_at"].includes(key)) return true;
  const [op, ...rest] = value.split(".");
  const want = rest.join(".");
  if (op === "is") return want === "null" ? row[key] == null : String(row[key]) === want;
  if (op === "in") return want.slice(1, -1).split(",").includes(String(row[key]));
  return (String(row[key]) === want) === (op !== "neq");
}));

test.beforeEach((t) => {
  process.env.SUPABASE_URL = "http://db.invalid";
  process.env.SUPABASE_SERVICE_KEY = "test-key";
  users = { [hash(MAKER)]: user("u1", "maker"), [hash(HELPER)]: user("u2", "helper"), [hash(STRANGER)]: user("u3", "stranger"), [hash(BOSS)]: user("u0", "boss", { is_admin: true }) };
  db = { songs: [], levels: [], edits: [], sessions: [], reports: [] };
  files = new Map();
  limits = new Map();
  next = 1;
  t.mock.method(Math, "random", () => 0.5);
  globalThis.fetch = async (address, init = {}) => {
    const url = new URL(address);
    const body = init.body && JSON.parse(init.body);
    const send = (data, status = 200) => new Response(data === undefined ? null : JSON.stringify(data), { status });
    const path = url.pathname;
    if (path.includes("/storage/")) {
      const name = decodeURIComponent(path.split("/").at(-1));
      if (path.includes("/upload/sign/")) return send({ url: `/object/upload/sign/dancingline-audio/${name}?token=t` });
      if (path.includes("/list/")) return send([...files.keys()].map((n) => ({ name: n })));
      return files.has(name) ? new Response(files.get(name)) : send({}, 400);
    }
    if (path.includes("/rpc/")) {
      if (path.endsWith("dancingline_hit")) {
        limits.set(body.p_bucket, (limits.get(body.p_bucket) ?? 0) + 1);
        return send(limits.get(body.p_bucket) <= body.p_max);
      }
      if (path.endsWith("dancingline_open_level")) return send(db.levels.filter((l) => l.id === body.p_id));
      return send([]);
    }
    const table = TABLES[path.split("/").at(-1)];
    if (table === "sessions") {
      const found = users[url.searchParams.get("token_hash")?.slice(3)];
      return send(found ? [{ user: found }] : []);
    }
    const rows = filtered(db[table], url.searchParams);
    if (init.method === "POST") {
      const extra = table === "levels" ? { version: 1, official: false, review: null, edit_hash: null, owner_id: null, key_hash: null }
        : table === "edits" ? { id: next++, closed_at: null } : table === "songs" ? { ready: false, owner_id: null } : {};
      db[table].push({ ...extra, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...body });
      return send(undefined, 201);
    }
    if (init.method === "PATCH") return rows.forEach((r) => Object.assign(r, body)), send(rows);
    if (init.method === "DELETE") {
      db[table] = db[table].filter((r) => !rows.includes(r));
      db.edits = db.edits.filter((e) => db.levels.some((l) => l.id === e.level_id));
      return send(rows);
    }
    const select = url.searchParams.get("select") ?? "";
    const names = Object.fromEntries(Object.values(users).map((u) => [u.id, u.username]));
    // Newest first, where asked: rows are kept in the order they were made.
    if (url.searchParams.get("order")?.startsWith("created_at.desc")) rows.reverse();
    return send(rows.map((r) => ({
      ...r,
      ...(select.includes("dancingline_users") && { user: { username: names[r.user_id] } }),
      ...(select.includes("level:dancingline_levels") && { level: db.levels.find((l) => l.id === r.level_id) }),
    })));
  };
});

async function call(handler, method, body, { as, query = {}, secret } = {}) {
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
  const headers = { "x-forwarded-for": "192.0.2.1", ...(as && { authorization: `Bearer ${as}` }), ...(secret && { "x-edit-secret": secret }) };
  await handler({ method, body, query, headers }, res);
  return out;
}

const post = (body, as, secret) => call(levels, "POST", body, { as, secret });
const get = (query, as, secret) => call(levels, "GET", undefined, { query, as, secret });
const json = (value) => JSON.parse(JSON.stringify(value));

// A shared level of the maker's, with an edit link.
async function linked() {
  const song = await post({ action: "song", bytes: MP3.length, agreed: true }, MAKER);
  files.set(`made-${song.body.id}.mp3`, MP3);
  const id = (await post({ action: "save", data: level() }, MAKER)).body.id;
  const secret = (await post({ action: "link", id, on: true }, MAKER)).body.secret;
  return { id, secret };
}
const send = (id, secret, changes, as = HELPER, more) => post({ action: "send", id, data: level(changes), version: 1, ...more }, as, secret);
const waitingList = async (id, as = MAKER) => (await get({ changes: id }, as)).body;

test("sharing, uploading and sending need an account that isn't blocked", async () => {
  const { id, secret } = await linked();
  for (const body of [{ action: "save", data: level() }, { action: "song", bytes: 9, agreed: true }, { action: "send", id, data: level() },
    { action: "link", id, on: true }, { action: "accept", id }, { action: "decline", id }, { action: "taps" }, { action: "open" }]) {
    assert.equal((await post(body, undefined, secret)).status, 401, body.action);
  }
  for (const query of [{ mine: "1" }, { changes: id }, { change: "1", level: id }]) assert.equal((await get(query)).status, 401);
  users[hash(HELPER)].is_approved = false;
  assert.equal((await send(id, secret)).body.error, "blocked");
  // Opening, looking by the edit link and reporting need none.
  assert.equal((await get({ id })).status, 200);
  assert.equal((await get({ edit: id }, undefined, secret)).status, 200);
  assert.equal((await post({ action: "report", id, reason: "rude" })).status, 200);
});

test("the edit link's secret is made by the server, kept as a hash, replaced and turned off", async () => {
  const { id, secret } = await linked();
  assert.match(secret, /^[A-Za-z0-9]{32}$/);
  assert.equal(db.levels[0].edit_hash, hash(secret));
  assert.equal(JSON.stringify(db).includes(secret), false);
  assert.equal(JSON.stringify((await get({ id })).body).includes("hash"), false);
  const opened = (await get({ edit: id }, undefined, secret)).body;
  assert.deepEqual([opened.maker, opened.version, opened.yours, opened.sent], ["Maker", 1, false, null]);
  for (const wrong of [undefined, "a".repeat(32), secret.slice(1)]) assert.equal((await get({ edit: id }, HELPER, wrong)).body.error, "edit_off");
  assert.equal((await post({ action: "link", id, on: true }, HELPER)).body.error, "not_yours");
  const second = (await post({ action: "link", id, on: true }, MAKER)).body.secret;
  assert.notEqual(second, secret);
  assert.equal((await send(id, secret, { name: "New" })).body.error, "edit_off");
  assert.equal((await send(id, second, { name: "New" })).status, 200);
  assert.deepEqual((await post({ action: "link", id, on: false }, MAKER)).body, { edit: null });
  assert.equal((await get({ edit: id }, undefined, second)).body.error, "edit_off");
  assert.equal((await get({ mine: "1" }, MAKER)).body.levels[0].edit, null);
});

test("a change waits, one for each person, and the level stays as it is", async () => {
  const { id, secret } = await linked();
  const before = stable(db.levels[0].data);
  assert.equal((await send(id, secret, {})).body.error, "no_change");
  assert.equal((await send(id, secret, { name: "sh1t" })).body.error, "rude_name");
  assert.equal((await send(id, secret, { track: [4, { b: 2, jump: [1.9, 3] }, 1, 1, 4] })).body.error, "bad_level");
  assert.equal((await send(id, secret, { song: { id: "abcdefghij", bpm: 120, from: 0, length: 60 } })).body.error, "song_missing");
  assert.equal((await send(id, secret, { name: "New" }, MAKER)).body.error, "your_own");
  assert.equal((await send(id, secret, { name: "First" }, HELPER, { note: "a fuck note" })).status, 200);
  assert.equal((await send(id, secret, { name: "Second", maker: "Me now", track: [4, 2, 4, 2, 4, 2, 4, 2, 4] }, HELPER, { note: "n".repeat(400), user_id: "u1" })).status, 200);
  assert.equal(db.edits.length, 1);
  assert.deepEqual([db.edits[0].user_id, db.edits[0].data.name, db.edits[0].data.maker, db.edits[0].note.length], ["u2", "Second", "Maker", 300]);
  assert.equal(stable(db.levels[0].data), before);
  assert.equal(db.levels[0].version, 1);
  const list = await waitingList(id);
  assert.deepEqual([list.version, list.changes.length, list.changes[0].by, list.changes[0].base_version], [1, 1, "helper", 1]);
  assert.deepEqual(list.changes[0].summary, ['Name: "Hill run" becomes "Second"', "Path turns: 2 added"]);
  assert.equal((await get({ mine: "1" }, MAKER)).body.levels[0].waiting, 1);
  const sender = (await get({ mine: "1" }, HELPER)).body;
  assert.deepEqual([sender.levels, sender.sent.map((s) => [s.id, s.name, s.status])], [[], [[id, "Hill run", "waiting"]]]);
});

test("only the maker sees, accepts or declines, and a sender can't touch the level", async () => {
  const { id, secret } = await linked();
  await send(id, secret, { name: "Better" });
  const change = db.edits[0].id;
  for (const as of [HELPER, STRANGER, BOSS]) {
    assert.equal((await get({ changes: id }, as)).body.error, "not_yours");
    assert.equal((await get({ change: String(change), level: id }, as)).body.error, "not_yours");
    for (const action of ["accept", "decline"]) assert.equal((await post({ action, id, change, version: 1 }, as)).body.error, "not_yours");
    assert.equal((await post({ action: "save", id, data: level() }, as)).body.error, "not_yours");
    assert.equal((await call(levels, "DELETE", undefined, { as, query: { id } })).body.error, "not_yours");
  }
  assert.equal(db.levels[0].version, 1);
});

test("accepting stores the change as the new version, under the maker's name", async () => {
  const { id, secret } = await linked();
  await send(id, secret, { name: "Better" });
  const [change] = (await waitingList(id)).changes;
  const look = (await get({ change: String(change.id), level: id }, MAKER)).body;
  assert.deepEqual([look.data.name, look.song_url], ["Better", `/api/levels?song=${db.songs[0].id}`]);
  const body = { action: "accept", id, change: change.id, version: 1, at: change.at };
  assert.equal((await post({ ...body, at: "2020-01-01" }, MAKER)).body.error, "newer");
  assert.equal((await post({ ...body, version: 7 }, MAKER)).body.error, "changed");
  const got = await post(body, MAKER);
  assert.equal(got.status, 200, JSON.stringify(got.body));
  assert.deepEqual([got.body.version, got.body.data.name, got.body.data.maker, got.body.previous.name], [2, "Better", "Maker", "Hill run"]);
  assert.deepEqual([db.levels[0].version, db.levels[0].name, db.levels[0].maker, db.levels[0].owner_id], [2, "Better", "Maker", "u1"]);
  assert.equal(db.edits[0].status, "accepted");
  assert.equal((await post(body, MAKER)).body.error, "not_waiting");
  assert.equal((await get({ edit: id }, HELPER, secret)).body.sent.status, "accepted");
});

test("a change made from an older version says so, and can be declined", async () => {
  const { id, secret } = await linked();
  await send(id, secret, { name: "Theirs" });
  await post({ action: "save", id, data: level({ name: "Mine" }) }, MAKER);
  const list = await waitingList(id);
  assert.deepEqual([list.version, list.changes[0].base_version], [2, 1]);
  assert.equal((await post({ action: "decline", id, change: list.changes[0].id }, MAKER)).status, 200);
  assert.equal((await post({ action: "decline", id, change: list.changes[0].id }, MAKER)).body.error, "not_waiting");
  assert.equal(db.levels[0].name, "Mine");
  assert.equal((await get({ mine: "1" }, HELPER)).body.sent[0].status, "declined");
  // Sending again after that makes a new one.
  await send(id, secret, { name: "Again" });
  assert.deepEqual(db.edits.map((e) => e.status), ["declined", "waiting"]);
  assert.equal((await get({ edit: id }, HELPER, secret)).body.sent.status, "waiting");
  assert.deepEqual((await get({ mine: "1" }, HELPER)).body.sent.map((s) => s.status), ["waiting"]);
});

test("an official level has no edit link and takes no changes", async () => {
  const { id, secret } = await linked();
  await send(id, secret, { name: "Better" });
  await post({ action: "publish", id, on: true }, MAKER);
  await call(adminLevels, "POST", { id, action: "approve", version: 1 }, { as: BOSS });
  assert.equal((await post({ action: "link", id, on: true }, MAKER)).body.error, "official");
  assert.equal((await get({ edit: id }, HELPER, secret)).body.error, "official");
  assert.equal((await send(id, secret, { name: "New" })).body.error, "official");
  assert.equal((await post({ action: "accept", id, change: db.edits[0].id, version: 1 }, MAKER)).body.error, "official");
});

test("sending is limited", async () => {
  const { id, secret } = await linked();
  for (let i = 0; i < 20; i++) await send(id, secret, { name: `Try ${i}` });
  assert.equal((await send(id, secret, { name: "One more" })).status, 429);
});

test("the summary names what differs, whatever order the database gives the keys in", () => {
  const old = json({ v: 1, name: "A", difficulty: 3, track: [4, 2, 4], looks: [{ sky: "#000000" }], things: [{ id: 1, kind: "tree" }, { id: 2, kind: "rock" }], song: { id: "a", bpm: 120 }, moves: [] });
  assert.deepEqual(summary(old, json(old)), []);
  assert.equal(stable({ a: 1, b: { d: 2, c: 3 } }), stable({ b: { c: 3, d: 2 }, a: 1 }));
  const changed = {
    ...old, difficulty: 4, track: [4, 3, { b: 4, gem: 1 }, 2], looks: [{ sky: "#ffffff" }], song: { id: "b", bpm: 120 },
    things: [{ id: 1, kind: "tree", colour: "#ff0000" }, { id: 3, kind: "bush" }], moves: [{ who: [1] }], airs: [1],
  };
  assert.deepEqual(summary(old, changed), [
    "Path turns: 1 changed, 1 added", "On the path: gems changed", "Things: 1 changed, 1 added, 1 removed", "Animations: 1 added",
    "Colours changed", "The song changed", "Other settings changed",
  ]);
});

test("a change to another track of the site is accepted only while that track is there", async () => {
  const { id, secret } = await linked();
  const song = { id: null, track: "dl-the-alley", bpm: 120, from: 0, length: 60 };
  assert.equal((await send(id, secret, { song })).body.error, "song_missing");
  files.set("dl-the-alley.mp3", MP3);
  assert.equal((await send(id, secret, { song })).status, 200);
  assert.ok(summary(db.levels[0].data, db.edits[0].data).includes("The song changed"));
  const accept = () => post({ action: "accept", id, change: db.edits[0].id, version: 1, at: db.edits[0].created_at }, MAKER);
  files.delete("dl-the-alley.mp3");
  assert.equal((await accept()).body.error, "song_missing");
  files.set("dl-the-alley.mp3", MP3);
  assert.equal((await accept()).status, 200);
  assert.deepEqual([db.levels[0].song_id, db.levels[0].data.song.track], [null, "dl-the-alley"]);
});
