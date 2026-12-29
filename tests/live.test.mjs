// The live company (main-site/js/live/) over a pretend Realtime service and a
// pretend clock. It also counts messages, which are what this costs.
// Run: node --test tests/live.test.mjs
import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { GRAVITY } from "../main-site/js/game/level.js";
import { LEVELS } from "../main-site/js/levels/index.js";
import { GONE_MILLISECONDS, SEATS } from "../main-site/js/live/limits.js";
import { createLiveKey } from "../main-site/js/live/live-key.js";
import { createLiveLevel } from "../main-site/js/live/live-level.js";
import { readLineMessage } from "../main-site/js/live/wire.js";

const FRAME = 16;
const [LEVEL, OTHER] = LEVELS;
let now = 0;
const players = [];
const sockets = new Set();
let isServiceUp = true;
let sent = [];
let keyCount = 0;

/* The pretend service */

class FakeSocket {
  constructor(address, owner) {
    assert.match(address, /^wss:/);
    this.readyState = 0;
    this.topic = null;
    this.owner = owner;
    sockets.add(this);
    setTimeout(() => {
      if (this.readyState === 3) return;
      if (!isServiceUp) return this.fail();
      this.readyState = 1;
      this.onopen();
    }, 50);
  }
  fail() {
    this.readyState = 3;
    sockets.delete(this);
    this.onclose?.();
  }
  send(text) {
    const message = JSON.parse(text);
    if (message.event !== "broadcast") {
      if (message.event === "phx_join") this.topic = message.topic;
      this.onmessage({ data: JSON.stringify({ topic: message.topic, event: "phx_reply", ref: message.ref, payload: { status: "ok" } }) });
      return;
    }
    assert.equal(message.payload.event, "line");
    if (this.owner !== null) assert.notEqual(readLineMessage(message.payload.payload), null, `our own messages are fine: ${text}`);
    this.pass(message.payload.payload);
  }
  pass(value) {
    const readers = [...sockets].filter((socket) => socket !== this && socket.topic === this.topic);
    sent.push({ at: now, owner: this.owner, kind: value.t, value, cost: 1 + readers.length });
    const data = JSON.stringify({ topic: this.topic, event: "broadcast", payload: { type: "broadcast", event: "line", payload: value } });
    for (const reader of readers) if (reader.readyState === 1) reader.onmessage({ data });
  }
  close() {
    this.readyState = 3;
    sockets.delete(this);
  }
}

/* A line that plays itself */

// Turns every `every` seconds; jumps for 0.6 s every 4 s. path(t) is the truth.
function makePath(speed, every = 0.7) {
  const flight = 0.6;
  return function path(t) {
    let x = 0, z = 0, d = 0;
    for (let from = 0; from < t; from += every) {
      const step = Math.min(every, t - from) * speed;
      d = Math.round(from / every) % 2;
      if (d === 0) x += step; else z += step;
    }
    const inJump = (t % 4) - 1;
    const air = inJump > 0 && inJump < flight;
    const y = air ? (GRAVITY * flight / 2) * inJump - (GRAVITY * inJump * inJump) / 2 : 0;
    return { x, y, z, d, air };
  };
}

function newPlayer(name) {
  const player = { name, level: LEVEL, said: [], news: [], states: [], changes: 0, run: 0, startedAt: null, state: "ready", t: 0, path: makePath(LEVEL.speed), key: null };
  player.live = createLiveLevel({
    getMe: () => ({ name: player.name }),
    onPeople: () => { player.changes += 1; },
    onArrive: (id, who) => player.news.push(["arrive", who]),
    onLeave: (id, who) => player.news.push(["leave", who]),
    onSay: (id, who, text) => player.said.push([id, who, text]),
    onState: (state) => player.states.push(state),
  }, {
    createSocket: (address) => new FakeSocket(address, player),
    now: () => now,
    makeKey: () => {
      keyCount += 1;
      player.key = createLiveKey(`test ${keyCount}`);
      return player.key;
    },
    repeat: (callback, milliseconds) => {
      const timer = setInterval(callback, milliseconds);
      return () => clearInterval(timer);
    },
  });
  player.position = () => {
    if (player.state === "playing") player.t = (now - player.startedAt) / 1000;
    return { run: player.run, t: player.t, ...player.path(player.t), s: player.state, best: Math.min(100, Math.floor(player.t)) };
  };
  player.start = () => {
    player.run += 1;
    player.t = 0;
    player.startedAt = now;
    player.state = "playing";
  };
  players.push(player);
  return player;
}

// Moves the clock on in frames. each() is called after every one.
async function pass(milliseconds, each) {
  for (let done = 0; done < milliseconds; done += FRAME) {
    now += FRAME;
    mock.timers.tick(FRAME);
    for (const player of players) player.live.move(player.position());
    each?.();
  }
}

async function enter(player, level = LEVEL) {
  player.live.join(level.id);
  await pass(1200);
}

const socketOf = (player) => [...sockets].find((socket) => socket.owner === player);
const sentOf = (kind, owner) => sent.filter((m) => (kind === null || m.kind === kind) && (owner === undefined || m.owner === owner));
const costOf = (list) => list.reduce((sum, m) => sum + m.cost, 0);
const names = (player) => player.live.people().map((person) => person.name).sort();

// Somebody with a page of their own making.
async function newVillain() {
  const villain = new FakeSocket("wss://nowhere", null);
  villain.heard = [];
  villain.onopen = () => {};
  villain.onmessage = (event) => villain.heard.push(JSON.parse(event.data).payload.payload);
  await pass(100);
  villain.topic = `realtime:dancingline-level-${LEVEL.id}-1`;
  return villain;
}

function proven(key, value) {
  const { proofNumber, proof } = key.next();
  return { v: 1, ...value, id: key.id, u: proofNumber, k: proof };
}

const HERE = { t: "here", a: 0, r: 0, m: "ready", b: 0, p: [0, 0, 0, 0, 0, 0], q: 0 };

beforeEach(() => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  isServiceUp = true;
  sent = [];
});

afterEach(() => {
  for (const player of players) player.live.dispose();
  players.length = 0;
  // The strangers' own pretend connections go too.
  const left = [...sockets].filter((socket) => socket.owner !== null).length;
  sockets.clear();
  mock.timers.reset();
  assert.equal(left, 0, "no connection stays open");
});

test("alone only the arrival is sent, then two see each other", async () => {
  const ana = newPlayer("Ana");
  await enter(ana);
  assert.equal(ana.live.seat(), 0);
  ana.start();
  await pass(30000);
  assert.deepEqual(sent.map((m) => m.kind), ["want", "here"]);
  assert.equal(ana.live.say("hello?"), 0);

  const bo = newPlayer("Bo");
  await enter(bo);
  assert.equal(bo.live.seat(), 1);
  assert.deepEqual(names(ana), ["Bo"]);
  assert.deepEqual(names(bo), ["Ana"]);
  assert.deepEqual(ana.news, [["arrive", "Bo"]]);
  assert.deepEqual(bo.news, []);
  assert.equal(bo.states.at(-1), "here");
  await pass(5000);
  const [ghost] = bo.live.ghosts();
  assert.equal(ghost.on, true);
  assert.equal(ghost.name, "Ana");
  assert.ok(bo.live.people()[0].t > 30);
  assert.equal(bo.live.people()[0].s, "playing");
});

test("turns and jumps play back on the path, a little behind", async () => {
  const ana = newPlayer("Ana");
  const bo = newPlayer("Bo");
  await enter(ana);
  await enter(bo);
  ana.start();
  await pass(4000);
  let worst = 0, worstY = 0, lag = 0, samples = 0, corners = new Set(), last = -1;
  await pass(20000, () => {
    const [ghost] = bo.live.ghosts();
    assert.equal(ghost.on, true);
    assert.ok(ghost.time >= last, "never backwards");
    last = ghost.time;
    const truth = ana.path(ghost.time);
    worst = Math.max(worst, Math.abs(ghost.x - truth.x), Math.abs(ghost.z - truth.z));
    worstY = Math.max(worstY, Math.abs(ghost.y - truth.y));
    lag = Math.max(lag, ana.t - ghost.time);
    corners.add(Math.floor(ghost.time / 0.7));
    samples += 1;
  });
  console.log(`playback: x,z error ${worst.toFixed(4)}, y error ${worstY.toFixed(3)}, most behind ${lag.toFixed(2)} s`);
  assert.ok(samples > 1000 && corners.size > 25);
  assert.ok(worst < 0.05, String(worst));
  assert.ok(worstY < 0.3, String(worstY));
  assert.ok(lag > 0.8 && lag < 2, String(lag));
});

test("death shows, a new run starts again, standing still is quiet", async () => {
  const ana = newPlayer("Ana");
  const bo = newPlayer("Bo");
  await enter(ana);
  await enter(bo);
  ana.start();
  await pass(8000);
  ana.state = "dead";
  const diedAt = ana.t;
  await pass(4000);
  let [ghost] = bo.live.ghosts();
  assert.equal(ghost.on, false);
  assert.ok(Math.abs(ghost.time - diedAt) < 0.05);
  assert.ok(Math.abs(ghost.x - ana.path(diedAt).x) < 0.05);
  assert.equal(bo.live.people()[0].s, "dead");

  ana.start();
  await pass(500);
  await pass(3000);
  [ghost] = bo.live.ghosts();
  assert.equal(ghost.run, 2);
  assert.equal(ghost.on, true);
  assert.ok(ghost.time < 3.5);
  assert.ok(Math.abs(ghost.x - ana.path(ghost.time).x) < 0.05);

  ana.state = "ready";
  await pass(5000);
  sent = [];
  await pass(300000);
  assert.equal(sentOf("go").length, 0);
  assert.ok(sentOf("here").length <= 12, String(sentOf("here").length));
  assert.equal(bo.live.ghosts()[0].on, false);
});

test("seats are unique for eight, the ninth takes the next copy, and the cost", async () => {
  const count = async () => {
    sent = [];
    await pass(60000);
    return { sent: sent.length, cost: costOf(sent) };
  };
  const crowd = [newPlayer("P0"), newPlayer("P1")];
  for (const player of crowd) await enter(player);
  for (const player of crowd) player.start();
  await pass(5000);
  const two = await count();
  console.log(`2 playing, per minute: ${two.sent} sent, ${two.cost} counted`);
  assert.ok(two.cost <= 240 && two.cost > 200);
  for (let index = 2; index < SEATS; index += 1) {
    crowd.push(newPlayer(`P${index}`));
    await enter(crowd[index]);
    crowd[index].start();
  }
  assert.deepEqual(crowd.map((p) => p.live.seat()), [0, 1, 2, 3, 4, 5, 6, 7]);
  const ninth = newPlayer("Ninth");
  await enter(ninth);
  await pass(5000);
  assert.equal(socketOf(ninth).topic, `realtime:dancingline-level-${LEVEL.id}-2`);
  assert.equal(ninth.live.people().length, 0);
  assert.equal(crowd[0].live.people().length, SEATS - 1);
  const eight = await count();
  console.log(`8 playing, per minute: ${eight.sent} sent, ${eight.cost} counted`);
  assert.ok(eight.cost <= 1536 && eight.cost > 1300);
  assert.equal(crowd[0].live.ghosts().filter((g) => g.on).length, SEATS - 1);
});

test("eight who come at once all get their own seat", async () => {
  const rush = [];
  for (let index = 0; index < SEATS; index += 1) {
    rush.push(newPlayer(`R${index}`));
    rush[index].live.join(LEVEL.id);
  }
  await pass(20000);
  assert.equal(new Set(rush.map((p) => p.live.seat())).size, SEATS);
  for (const player of rush) assert.equal(player.live.people().length, SEATS - 1);
});

test("bye and silence remove people, a level change leaves the old one", async () => {
  const ana = newPlayer("Ana");
  const bo = newPlayer("Bo");
  await enter(ana);
  await enter(bo);
  bo.live.join(OTHER.id);
  assert.deepEqual(names(ana), []);
  assert.deepEqual(ana.news.at(-1), ["leave", "Bo"]);
  await pass(1200);
  assert.equal(socketOf(bo).topic, `realtime:dancingline-level-${OTHER.id}-1`);
  await enter(bo);
  assert.deepEqual(names(ana), ["Bo"]);
  // Gone without a goodbye.
  const socket = socketOf(bo);
  sockets.delete(socket);
  socket.send = () => {};
  bo.live.dispose();
  await pass(GONE_MILLISECONDS - 10000);
  assert.deepEqual(names(ana), ["Bo"]);
  await pass(20000);
  assert.deepEqual(names(ana), []);
});

test("forged, malformed and flooding messages do nothing", async () => {
  const ana = newPlayer("Ana");
  const bo = newPlayer("Bo");
  await enter(ana);
  await enter(bo);
  await pass(3000);
  const villain = await newVillain();
  bo.live.say("it is me");
  await pass(1000);
  const heard = villain.heard.filter((v) => v.t === "say").at(-1);
  const id = heard.id;
  const before = () => JSON.stringify([ana.live.people(), ana.said]);
  const kept = before();
  const other = createLiveKey("other");
  for (const proof of [{}, { u: heard.u, k: heard.k }, { u: heard.u + 1, k: heard.k }, { u: heard.u + 1, k: other.next().proof }, { u: 1500, k: heard.k }]) {
    villain.pass({ v: 1, t: "say", id, m: "I am not Bo", ...proof });
    villain.pass({ ...HERE, v: 1, id, s: 1, n: "Villain", ...proof });
    villain.pass({ v: 1, t: "bye", id, ...proof });
  }
  assert.equal(before(), kept);

  const raw = socketOf(ana);
  for (const text of ["", "{", "null", "7", "[]", '{"topic":null}', JSON.stringify({ topic: raw.topic, event: "broadcast", payload: null }), "x".repeat(100000)]) {
    raw.onmessage({ data: text });
  }
  raw.onmessage({ data: new Uint8Array(4) });
  const good = { v: 1, t: "go", id, q: 900, r: 1, m: "playing", b: 5, w: [[1, 0, 0, 0, 0, 0]] };
  const bad = [
    { w: [] }, { w: [[1, 0, 0, 0, 0]] }, { w: [[2, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0]] }, { w: [[1, 1e9, 0, 0, 0, 0]] },
    { w: [[1, "1", 0, 0, 0, 0]] }, { w: [[-1, 0, 0, 0, 0, 0]] }, { w: [[1, 0, 0, 0, 3, 0]] }, { w: Array.from({ length: 25 }, (_, i) => [i, 0, 0, 0, 0, 0]) },
    { m: "flying" }, { r: -1 }, { r: 1.5 }, { b: 101 }, { q: -1 }, { v: 2 },
  ];
  for (const part of bad) assert.equal(readLineMessage({ ...good, ...part }), null, JSON.stringify(part));
  assert.notEqual(readLineMessage(good), null);
  assert.notEqual(readLineMessage({ ...good, w: [[1, 0, 0, 0, 2, 0]] }), null, "on the way into the pyramid");
  villain.pass({ ...good, m: "flying" });
  assert.equal(before(), kept);

  // More made-up people than seats don't fit, and go when they fall silent.
  for (let index = 0; index < 60; index += 1) {
    villain.pass(proven(createLiveKey(`spam ${index}`), { ...HERE, s: index % SEATS, n: "Spam" }));
  }
  assert.ok(ana.live.people().length <= SEATS - 1);
  await pass(GONE_MILLISECONDS + 60000);
  assert.deepEqual(names(ana), ["Bo"]);

  // Asking again and again is answered a few times only.
  sent = [];
  for (let index = 0; index < 600; index += 1) {
    villain.pass({ v: 1, t: "want", id: `x${String(index).padStart(11, "0")}` });
    await pass(96);
  }
  assert.ok(sentOf("here", ana).length <= 13, String(sentOf("here", ana).length));

  // Much chat from one stranger: only some gets through.
  ana.said.length = 0;
  const spammer = createLiveKey("spammer");
  villain.pass(proven(spammer, { ...HERE, s: 5, n: "Loud" }));
  for (let index = 0; index < 100; index += 1) villain.pass(proven(spammer, { t: "say", m: `n ${index}` }));
  assert.ok(ana.said.length > 0 && ana.said.length <= 5, String(ana.said.length));
});

test("names and chat arrive cleaned, a new name too", async () => {
  const ana = newPlayer("Ana");
  const bo = newPlayer("<b>");
  await enter(ana);
  await enter(bo);
  assert.deepEqual(names(ana), ["Player"]);
  assert.equal(ana.live.say("  nice   shit \u202e "), 1);
  assert.equal(bo.said.length, 1);
  assert.equal(bo.said[0][1], "Ana");
  assert.equal(bo.said[0][2], "nice s***");
  bo.name = "Bo";
  bo.live.refresh();
  await pass(1500);
  assert.deepEqual(names(ana), ["Bo"]);
});

test("a dropped connection comes back to the same seat", async () => {
  const ana = newPlayer("Ana");
  const bo = newPlayer("Bo");
  await enter(ana);
  await enter(bo);
  isServiceUp = false;
  socketOf(bo).fail();
  assert.equal(bo.states.at(-1), "offline");
  assert.equal(bo.live.say("hello"), null);
  assert.deepEqual(names(bo), []);
  await pass(8000);
  isServiceUp = true;
  await pass(40000);
  assert.equal(bo.live.seat(), 1);
  assert.deepEqual(names(bo), ["Ana"]);
  assert.deepEqual(names(ana), ["Bo"]);
  // wake() reconnects at once.
  socketOf(bo).fail();
  bo.live.wake();
  await pass(1200);
  assert.equal(bo.live.seat(), 1);
});

test("without a WebSocket the game goes on alone", async () => {
  const live = createLiveLevel({ getMe: () => ({ name: null }) }, { createSocket: () => { throw new Error("none"); } });
  live.join(LEVEL.id);
  live.move({ run: 1, t: 0, x: 0, y: 0, z: 0, d: 0, s: "playing", air: false, best: 0 });
  live.move(undefined);
  live.wake();
  live.refresh();
  assert.equal(live.say("x"), null);
  assert.equal(live.seat(), null);
  assert.deepEqual(live.ghosts(), []);
  await pass(120000);
  live.dispose();
});
