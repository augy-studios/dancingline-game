// Account and admin APIs with a small stand-in for Supabase. Run with: node --test tests/accounts.test.mjs

import test from "node:test";
import assert from "node:assert/strict";
import auth from "../main-site/api/auth/[action].js";
import sounds from "../main-site/api/admin/sounds.js";
import users from "../main-site/api/admin/users.js";
import { SOUND_FILES } from "../main-site/js/sound-files.js";

const PASS = "a long enough passphrase";
const at = (action) => (req, res) => auth({ ...req, query: { ...req.query, action } }, res);
const [register, login, me, logout] = ["register", "login", "me", "logout"].map(at);
let db, allowed, storage, asked;

test.beforeEach(() => {
  process.env.SUPABASE_URL = "http://db.invalid";
  process.env.SUPABASE_SERVICE_KEY = "test-key";
  db = { users: [], sessions: [], edits: [], levels: [] };
  allowed = true;
  storage = [];
  asked = [];
  globalThis.fetch = async (address, init) => {
    const url = new URL(address);
    asked.push(address);
    const body = init.body && JSON.parse(init.body);
    const send = (data, status = 200) => new Response(data === undefined ? null : JSON.stringify(data), { status });
    const eq = (k) => url.searchParams.get(k)?.replace(/^eq\./, "");
    if (url.pathname.endsWith("/rpc/dancingline_hit")) return send(typeof allowed === "function" ? allowed(body) : allowed);
    if (url.pathname.includes("/storage/")) {
      storage.push({ path: url.pathname, body, upsert: init.headers["x-upsert"] });
      if (url.pathname.includes("/list/")) return send([{ name: "crash.mp3", updated_at: "2026-01-01T00:00:00Z", metadata: { size: 900 } }, { name: "my-song.mp3", metadata: { size: 5 } }]);
      if (init.method === "DELETE") return send([]);
      if (url.pathname.includes("/object/sign/")) return send({ signedURL: "/object/sign/dancingline-audio/my-song.mp3?token=t" });
      return send({ url: "/object/upload/sign/dancingline-audio/crash.mp3?token=t" });
    }
    const table = url.pathname.split("/").at(-1).replace("dancingline_", "");
    const keys = ["id", "username", "token_hash", "user_id", "status"].filter((k) => eq(k));
    const rows = db[table].filter((r) => keys.every((k) => r[k] === eq(k)));
    if (init.method === "POST") {
      if (table === "users" && db.users.some((u) => u.username === body.username)) return send({ code: "23505" }, 409);
      const row = table === "users" ? { id: `00000000-0000-4000-8000-00000000000${db.users.length}`, number: db.users.length + 1, is_approved: false, is_admin: false, ...body } : body;
      db[table].push(row);
      return send(init.headers.Prefer ? [row] : undefined, 201);
    }
    if (init.method === "PATCH") return rows.forEach((r) => Object.assign(r, body)), new Response(null, { status: 204 });
    if (init.method === "DELETE") return (db[table] = db[table].filter((r) => !rows.includes(r))), new Response(null, { status: 204 });
    return send(table === "users" ? rows : rows.map((s) => ({ user: db.users.find((u) => u.id === s.user_id) })));
  };
});

async function call(handler, method, body, token, query = {}) {
  const out = {};
  const res = {
    headersSent: false,
    setHeader() {},
    status(code) { out.status = code; return this; },
    json(data) { out.body = data; this.headersSent = true; },
  };
  const headers = { "x-forwarded-for": "192.0.2.1", ...(token && { authorization: `Bearer ${token}` }) };
  await handler({ method, body, query, headers }, res);
  return out;
}

async function signedIn(username, rights = {}) {
  await call(register, "POST", { username, password: PASS });
  Object.assign(db.users.find((u) => u.username === username), rights);
  return (await call(login, "POST", { username, password: PASS })).body.token;
}

test("a new account works at once, is signed in, and signs out", async () => {
  const made = await call(register, "POST", { username: " Augy_1 ", password: PASS });
  assert.equal(made.status, 200);
  assert.deepEqual(made.body.user, { username: "augy_1", number: 1, is_approved: true, is_admin: false });
  const [user] = db.users;
  assert.match(user.password_hash, /^scrypt\$/);
  assert.equal(JSON.stringify(db.sessions).includes(made.body.token), false, "only a hash is kept");
  assert.equal((await call(me, "GET", undefined, made.body.token)).status, 200);
  await call(logout, "POST", {}, made.body.token);
  assert.equal((await call(me, "GET", undefined, made.body.token)).status, 401);
  const { body } = await call(login, "POST", { username: "augy_1", password: PASS });
  assert.equal((await call(me, "GET", undefined, body.token)).status, 200);
});

test("registering can't grant rights, reuse a name, be rude or take a weak password", async () => {
  await call(register, "POST", { username: "someone", password: PASS, is_admin: true, is_approved: false });
  assert.equal(db.users[0].is_admin, false);
  assert.equal(db.users[0].is_approved, true);
  assert.equal((await call(register, "POST", { username: "someone", password: PASS })).body.error, "taken");
  for (const password of ["short", "password123", "aaaaaaaaaaaaaa", undefined]) {
    assert.equal((await call(register, "POST", { username: "other", password })).body.error, "weak_password");
  }
  assert.equal((await call(register, "POST", { username: "a&b=c", password: PASS })).body.error, "bad_username");
  for (const username of ["fuck_you", "sh1tty", "f_u_c_k"]) assert.equal((await call(register, "POST", { username, password: PASS })).body.error, "rude_name");
  assert.equal(db.users.length, 1);
});

test("new accounts are limited by address", async () => {
  const hits = new Map();
  allowed = ({ p_bucket, p_max }) => (hits.set(p_bucket, (hits.get(p_bucket) ?? 0) + 1), hits.get(p_bucket) <= p_max);
  for (let i = 0; i < 8; i++) assert.equal((await call(register, "POST", { username: `player_${i}`, password: PASS })).status, 200);
  assert.equal((await call(register, "POST", { username: "one_more", password: PASS })).status, 429);
});

test("an admin blocks an account, which ends its sessions, and unblocks it", async () => {
  const boss = await signedIn("boss", { is_admin: true });
  const helper = await signedIn("helper");
  const id = db.users[1].id;
  db.edits.push({ user_id: id, status: "waiting" });
  assert.equal((await call(users, "PATCH", { id, action: "block" }, boss)).status, 200);
  assert.equal(db.users[1].is_approved, false);
  assert.equal(db.sessions.filter((s) => s.user_id === id).length, 0);
  assert.equal(db.edits[0].status, "declined");
  assert.equal((await call(me, "GET", undefined, helper)).status, 401);
  const refused = await call(login, "POST", { username: "helper", password: PASS });
  assert.deepEqual([refused.status, refused.body.error, refused.body.message], [403, "blocked", "This account is blocked."]);
  assert.equal((await call(login, "POST", { username: "helper", password: "not the right one" })).body.error, "bad_login");
  await call(users, "PATCH", { id, action: "unblock" }, boss);
  assert.equal((await call(login, "POST", { username: "helper", password: PASS })).status, 200);
});

test("a wrong password and an unknown name get the same answer, and tries are limited", async () => {
  await signedIn("someone", { is_approved: true });
  const wrong = await call(login, "POST", { username: "someone", password: "not the right one" });
  const nobody = await call(login, "POST", { username: "nobody", password: "not the right one" });
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong, nobody);
  allowed = false;
  assert.equal((await call(login, "POST", { username: "someone", password: PASS })).status, 429);
});

test("only admins reach the sounds and the accounts", async () => {
  const token = await signedIn("helper", { is_approved: true });
  for (const [handler, method, body] of [[sounds, "GET"], [sounds, "POST", { name: "crash" }], [sounds, "DELETE"], [users, "GET"], [users, "PATCH", {}], [users, "DELETE"]]) {
    assert.equal((await call(handler, method, body)).status, 401);
    assert.equal((await call(handler, method, body, token)).status, 403);
  }
  assert.equal(storage.length, 0);
});

test("an admin can upload any track, and hear and delete the ones the game does not use", async () => {
  const token = await signedIn("boss", { is_approved: true, is_admin: true });
  const list = (await call(sounds, "GET", undefined, token)).body.sounds;
  assert.deepEqual(list.map((s) => s.name), [...SOUND_FILES, "my-song"]);
  assert.equal(list.find((s) => s.name === "crash").bytes, 900);
  assert.equal(list.find((s) => s.name === "the-piano").bytes, null);
  assert.match((await call(sounds, "POST", { name: "crash" }, token)).body.upload_url, /^http:\/\/db\.invalid\/storage\/v1\/object\/upload\/sign\//);
  assert.equal(storage.at(-1).upsert, "true");
  assert.equal((await call(sounds, "POST", { name: "kei-morimoto-dazzling" }, token)).status, 200);
  assert.match(storage.at(-1).path, /kei-morimoto-dazzling\.mp3$/);
  for (const name of ["../secret", "crash.mp3", "", null, "-a", "A b", "a".repeat(61)]) assert.equal((await call(sounds, "POST", { name }, token)).status, 400);
  assert.match((await call(sounds, "GET", undefined, token, { play: "my-song" })).body.url, /^http:\/\/db\.invalid\/storage\/v1\/object\/sign\//);
  assert.equal((await call(sounds, "GET", undefined, token, { play: "../x" })).status, 400);
  assert.equal((await call(sounds, "DELETE", undefined, token, { name: "crash" })).status, 400);
  assert.equal((await call(sounds, "DELETE", undefined, token, { name: "my-song" })).status, 200);
  assert.deepEqual(storage.at(-1).body, { prefixes: ["my-song.mp3"] });
});

test("an admin runs other accounts, never their own", async () => {
  const token = await signedIn("boss", { is_approved: true, is_admin: true });
  await call(register, "POST", { username: "helper", password: PASS });
  const [boss, helper] = db.users;
  await call(users, "GET", undefined, token);
  assert.equal(asked.at(-1).includes("password_hash"), false);
  await call(users, "PATCH", { id: helper.id, action: "approve" }, token);
  assert.equal((await call(users, "PATCH", { id: boss.id, action: "block" }, token)).status, 400);
  assert.deepEqual([helper.is_approved, helper.is_admin], [true, false]);
  await call(users, "PATCH", { id: helper.id, action: "make_admin" }, token);
  assert.equal(helper.is_admin, true);
  assert.equal((await call(users, "PATCH", { id: boss.id, action: "remove_admin" }, token)).status, 400);
  assert.equal((await call(users, "PATCH", { id: helper.id, action: "constructor" }, token)).status, 400);
  assert.equal((await call(users, "DELETE", undefined, token, { id: boss.id })).status, 400);
  await call(users, "DELETE", undefined, token, { id: helper.id });
  assert.equal(db.users.length, 1);
});

test("an unknown account address is not found", async () => {
  assert.equal((await call(at("constructor"), "POST", {})).status, 404);
  assert.equal((await call(at(undefined), "GET")).status, 404);
  assert.equal((await call(me, "POST", {})).status, 405);
});
