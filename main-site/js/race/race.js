// One race session, host or guest. No page code in here.
// The host runs the match and sends everyone the full state 20 times a second.
// Each device plays its own run and reports it; the host replays it to score it.

import { checkRun } from "../game/check-run.js";
import { compileLevel, DIRS, EXIT } from "../game/level.js";
import { pointsFor } from "../game/points.js";
import { createChatLimiter, readChatText } from "../chat.js";
import { BOT_NAMES, botRun } from "./bot.js";
import {
  CODE_LENGTH, Guest, Host, RELAY_TIMEOUT_MS, generateCode, getRelayIceServers, isValidCode, normaliseCode,
} from "./p2p.js";

export const MAX_PLAYERS = 8;
export const MAX_BOTS = BOT_NAMES.length;
export const COLOURS = ["#e5484d", "#2f7de1", "#f2a900", "#8e4ec6", "#12a594", "#e2559f", "#7a5230", "#4b5563"];

const TICK_MS = 50;
const STALE_MS = 2000;
const AWAY_MS = 10000;
const LOAD_MS = 20000;
const COUNT_MS = 3500;
// The broker needs 5 to 6 seconds to say a code is wrong, and that must not call /api/turn.
const PREFETCH_AFTER_MS = 8000;

const HOST_KEY = "dancingline.raceHostCode";
const LAST_KEY = "dancingline.raceLastCode";
const RELAY_KEY = "dancingline.raceRelayCode";
const PID_KEY = "uwugames.playerId";

const UNREACHABLE = "Couldn't reach the other device. Try joining the same wifi, or turn on a hotspot on one and join it from the other. Check the code is still the one on screen.";

/* Storage that may be blocked */

function keep(area, key, value) {
  try {
    if (value === undefined) return window[area].getItem(key);
    if (value === null) window[area].removeItem(key);
    else window[area].setItem(key, value);
  } catch {
    // Kept for this page view only, or not at all.
  }
  return null;
}

export const lastCode = () => normaliseCode(keep("localStorage", LAST_KEY));

let pid = null;
function playerId() {
  pid ??= keep("localStorage", PID_KEY);
  if (!/^[A-Za-z0-9-]{8,64}$/.test(pid || "")) {
    pid = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    keep("localStorage", PID_KEY, pid);
  }
  return pid;
}

/* Everything received is checked before use */

const number = (v, lo, hi, other = 0) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : other);
export function cleanText(v, max = 20) {
  const text = typeof v === "string" ? v.normalize("NFKC").replace(/[\p{C}\s]+/gu, " ").trim() : "";
  return Array.from(text).slice(0, max).join("");
}

export function cleanPos(p) {
  if (!p || typeof p !== "object") return null;
  return {
    t: number(p.t, 0, 3600), x: number(p.x, -1e5, 1e5), y: number(p.y, -1e3, 1e3), z: number(p.z, -1e5, 1e5),
    d: p.d === 1 || p.d === EXIT ? p.d : 0,
    s: ["playing", "dead", "done"].includes(p.s) ? p.s : "ready",
    air: p.air === true,
    best: Math.floor(number(p.best, 0, 100)),
  };
}

const PHASES = ["lobby", "loading", "count", "playing", "results"];
export function cleanState(m, levels) {
  if (!PHASES.includes(m.phase) || !Array.isArray(m.players)) return null;
  const level = levels.some((l) => l.id === m.level) ? m.level : null;
  return {
    phase: m.phase, level, unknown: !level,
    race: number(m.race, 0, 1e6), bots: Math.floor(number(m.bots, 0, MAX_BOTS)), startIn: number(m.startIn, 0, 1e4), you: number(m.you, 0, MAX_PLAYERS, -1),
    players: m.players.slice(0, MAX_PLAYERS).filter((p) => p && typeof p === "object").map((p) => ({
      seat: Math.floor(number(p.seat, 0, MAX_PLAYERS - 1)),
      name: cleanText(p.name) || "Player",
      on: p.on === true, bot: p.bot === true, racing: p.racing === true, loaded: p.loaded === true,
      pos: cleanPos(p.pos),
      result: p.result && typeof p.result === "object"
        ? { points: Math.floor(number(p.result.points, 0, 1e6)), best: Math.floor(number(p.result.best, 0, 100)), note: cleanText(p.result.note, 60) }
        : null,
    })),
  };
}

// Best first. Equal points go to whoever lasted longer.
export function ranked(players) {
  const time = (p) => p.pos?.t ?? -999;
  return players
    .filter((p) => p.racing)
    .sort((a, b) => (b.result?.points ?? 0) - (a.result?.points ?? 0) || time(b) - time(a) || a.seat - b.seat);
}

/* The match itself, run by the host */

export class Match {
  constructor(levels) {
    this.levels = levels;
    this.phase = "lobby";
    this.level = levels[0].id;
    this.race = 0;
    this.bots = 0;
    this.players = new Map(); // pid -> player
  }

  join(id, info, now) {
    let p = this.players.get(id);
    if (!p) {
      this.dropBots(this.players.size - MAX_PLAYERS + 1);
      const taken = new Set([...this.players.values()].map((o) => o.seat));
      const seat = [...Array(MAX_PLAYERS).keys()].find((n) => !taken.has(n));
      if (seat === undefined) return null;
      p = { pid: id, seat, racing: false, loaded: false, pos: null, result: null };
      this.players.set(id, p);
    }
    p.name = cleanText(info?.name) || `Player ${p.seat + 1}`;
    p.on = true;
    p.seen = now;
    // A page that reloaded has lost the run it was in.
    if (p.racing && !p.result && info?.race !== this.race && this.phase !== "loading") this.score(p, null, "Left");
    return p;
  }

  leave(id, now, forGood = false) {
    const p = this.players.get(id);
    if (!p) return;
    p.on = false;
    p.seen = now;
    if (!forGood) return;
    if (p.racing && this.phase !== "lobby") {
      if (!p.result) this.score(p, null, "Left");
    } else this.players.delete(id);
  }

  pick(level) {
    if (this.phase === "lobby" && this.levels.some((l) => l.id === level)) this.level = level;
  }

  // Bots take the seats people leave free, so there may be fewer than asked for.
  setBots(n) {
    if (this.phase !== "lobby") return;
    this.bots = Math.floor(number(n, 0, MAX_BOTS));
    this.fillBots();
  }

  // Makes room by taking out up to n bots that aren't in a race.
  dropBots(n) {
    [...this.players.values()].reverse().filter((p) => p.bot && !(p.racing && this.phase !== "results"))
      .slice(0, Math.max(0, n)).forEach((p) => this.players.delete(p.pid));
  }

  fillBots() {
    const people = [...this.players.values()].filter((p) => !p.bot).length;
    const want = Math.min(this.bots, MAX_PLAYERS - people);
    const have = () => [...this.players.values()].filter((p) => p.bot).length;
    this.dropBots(have() - want);
    for (let i = 0; have() < want; i++) {
      const id = `bot-${i}`;
      if (this.players.has(id)) continue;
      this.join(id, { name: `${BOT_NAMES[i]} (bot)` }, 0);
      this.players.get(id).bot = true;
    }
  }

  get here() {
    return [...this.players.values()].filter((p) => p.on);
  }

  start(now) {
    if (!["lobby", "results"].includes(this.phase)) return false;
    for (const p of [...this.players.values()]) if (!p.on) this.players.delete(p.pid);
    this.fillBots();
    if (this.here.length < 2) return false;
    this.race += 1;
    this.phase = "loading";
    this.until = now + LOAD_MS;
    this.compiled = compileLevel(this.levels.find((l) => l.id === this.level));
    for (const p of this.players.values()) {
      Object.assign(p, { racing: p.on, loaded: Boolean(p.bot), pos: null, result: null, run: p.bot ? botRun(this.compiled) : null });
    }
    return true;
  }

  toLobby() {
    this.phase = "lobby";
    for (const p of [...this.players.values()]) {
      Object.assign(p, { racing: false, pos: null, result: null });
      if (!p.on) this.players.delete(p.pid);
    }
    this.fillBots();
  }

  loaded(id, race) {
    const p = this.players.get(id);
    if (p?.racing && race === this.race) p.loaded = true;
  }

  move(id, race, pos) {
    const p = this.players.get(id);
    if (p?.racing && race === this.race && !p.result) p.pos = cleanPos(pos) ?? p.pos;
  }

  finish(id, race, report) {
    const p = this.players.get(id);
    if (!p?.racing || p.result || race !== this.race || !["count", "playing"].includes(this.phase)) return;
    let check = { ok: false };
    try {
      if (report?.legs?.length === 1) check = checkRun(this.compiled, report);
    } catch {
      // Not a report at all.
    }
    this.score(p, check.ok ? check.score : null, check.ok ? "" : "Couldn't be verified");
  }

  score(p, score, note) {
    p.result = { points: score ? pointsFor(this.compiled.def, score) : 0, best: score?.best ?? 0, note };
  }

  tick(now) {
    const racers = [...this.players.values()].filter((p) => p.racing);
    for (const p of racers) {
      if (!p.on && !p.result && now - p.seen > AWAY_MS) this.score(p, null, "Lost connection");
    }
    if (this.phase === "lobby") {
      for (const p of [...this.players.values()]) if (!p.on && now - p.seen > AWAY_MS) this.players.delete(p.pid);
    } else if (this.phase === "loading") {
      const waiting = racers.filter((p) => !p.loaded && !p.result);
      if (waiting.length && now < this.until) return;
      waiting.forEach((p) => this.score(p, null, "Didn't load in time"));
      this.phase = "count";
      this.until = now + COUNT_MS;
    } else if (this.phase === "count") {
      if (now < this.until) return;
      this.phase = "playing";
      this.began = now;
      this.until = now + this.compiled.length * 1000 + 15000;
    } else if (this.phase === "playing") {
      for (const p of racers.filter((r) => r.bot && !r.result)) {
        const t = (now - this.began) / 1000 + this.compiled.begin;
        p.pos = p.run.at(t);
        if (t >= p.run.seconds) this.score(p, p.run.score, "");
      }
      if (now > this.until) racers.filter((p) => !p.result).forEach((p) => this.score(p, null, "Ran out of time"));
      if (racers.every((p) => p.result)) this.phase = "results";
    }
  }

  snapshot(now) {
    return {
      type: "state", phase: this.phase, race: this.race, level: this.level, bots: this.bots,
      startIn: this.phase === "count" ? Math.max(0, this.until - now) : 0,
      players: [...this.players.values()].map(({ seat, name, on, bot, racing, loaded, pos, result }) => ({ seat, name, on, bot, racing, loaded, pos, result })),
    };
  }
}

/* The session: pairing plus the match, the same surface for both roles */

export class Race extends EventTarget {
  constructor(levels) {
    super();
    this.levels = levels;
    this.reset();
    document.addEventListener("visibilitychange", () => this.onVisible());
  }

  reset() {
    clearInterval(this.timer);
    clearTimeout(this.goTimer);
    clearTimeout(this.prefetchTimer);
    this.lock?.release().catch(() => {});
    Object.assign(this, {
      role: null, status: "idle", message: "", code: "", relay: false, stale: false, state: null, match: null, net: null,
      raceNo: 0, startAt: 0, gone: false, watching: false, report: null, shownResults: 0, tracks: new Map(), lock: null, prefetch: null,
    });
    this.run = null;
  }

  emit(name, detail) {
    this.dispatchEvent(new CustomEvent(name, { detail }));
  }

  setStatus(status, message = "") {
    this.status = status;
    this.message = message;
    if (status === "connected") this.holdScreen();
    this.emit("change");
  }

  get active() {
    return this.role !== null;
  }

  // True from the moment a level loads until the results are in.
  get racing() {
    return this.active && this.raceNo > 0 && this.raceNo === this.state?.race && ["loading", "count", "playing"].includes(this.state.phase);
  }

  get me() {
    return this.state?.players.find((p) => p.seat === this.state.you) ?? null;
  }

  get others() {
    return this.state?.players.filter((p) => p.racing && p.seat !== this.state.you) ?? [];
  }

  /* Host */

  async host(name, fresh = false) {
    this.end();
    this.role = "host";
    this.name = name;
    if (fresh) keep("localStorage", HOST_KEY, null);
    const stored = keep("localStorage", HOST_KEY);
    this.match = new Match(this.levels);
    this.match.join(playerId(), { name }, performance.now());
    await this.openHost(isValidCode(stored) ? stored : generateCode());
  }

  async openHost(code, retried = false) {
    this.code = code;
    keep("localStorage", HOST_KEY, code);
    const net = (this.net = new Host({ maxGuests: MAX_PLAYERS - 1 }));
    const ids = new Map(); // peer id -> pid
    const limiter = createChatLimiter();
    this.ids = ids;
    const now = () => performance.now();

    net.addEventListener("status", ({ detail }) => {
      if (net !== this.net) return;
      if (detail.taken && !retried) {
        net.close();
        this.openHost(generateCode(), true);
        return;
      }
      this.setStatus(detail.status, detail.message);
    });
    net.addEventListener("join", ({ detail }) => {
      const id = detail.metadata?.pid;
      if (typeof id !== "string" || !/^[A-Za-z0-9-]{8,64}$/.test(id) || id === playerId()) return net.dropId(detail.id);
      ids.set(detail.id, { pid: id, name: detail.metadata.name });
    });
    net.addEventListener("leave", ({ detail }) => {
      const g = ids.get(detail.id);
      ids.delete(detail.id);
      if (g && ![...ids.values()].some((o) => o.pid === g.pid)) this.match.leave(g.pid, now());
    });
    net.addEventListener("message", ({ detail: { message: m, from } }) => {
      const g = ids.get(from);
      if (!g) return;
      g.seen = now();
      if (m.type === "hello") {
        if (!this.match.join(g.pid, { name: g.name, race: m.race }, now())) net.dismiss(from, { type: "full" });
      } else if (m.type === "loaded") this.match.loaded(g.pid, m.race);
      else if (m.type === "pos") this.match.move(g.pid, m.race, m.pos);
      else if (m.type === "finish") this.match.finish(g.pid, m.race, m.report);
      else if (m.type === "chat") {
        const p = this.match.players.get(g.pid);
        const text = readChatText(m.text);
        if (p && text && limiter.allow(g.pid, g.seen)) this.passChat(p, text, from);
      } else if (m.type === "bye") {
        ids.delete(from);
        this.match.leave(g.pid, now(), true);
      }
    });

    clearInterval(this.timer);
    this.timer = setInterval(() => {
      const t = now();
      // A device that vanished can take a long time to report it.
      for (const [id, g] of ids) if (g.seen && t - g.seen > AWAY_MS) { ids.delete(id); this.match.leave(g.pid, t); net.dropId(id); }
      if (this.run && this.racing && !this.watching) this.match.move(playerId(), this.raceNo, this.run());
      this.match.tick(t);
      const snap = this.match.snapshot(t);
      for (const [id, g] of ids) {
        const p = this.match.players.get(g.pid);
        if (p) net.send({ ...snap, you: p.seat }, id);
      }
      this.apply({ ...snap, you: this.match.players.get(playerId()).seat });
    }, TICK_MS);

    try {
      await net.start(code);
    } catch {
      if (net === this.net) this.fail("Couldn't load pairing. Check your connection.");
    }
  }

  pick(level) { this.match?.pick(level); }
  setBots(n) { this.match?.setBots(n); }
  begin() { return this.match?.start(performance.now()); }
  toLobby() { this.match?.toLobby(); }

  /* Guest: direct first, then one try through the relay */

  async join(input, name, { forceRelay = false } = {}) {
    const code = normaliseCode(input);
    if (!isValidCode(code)) {
      this.setStatus("error", `A code is ${CODE_LENGTH} characters.`);
      return;
    }
    if (this.role === "host") this.end();
    this.role = "guest";
    this.name = name;
    this.code = code;
    await this.attempt(forceRelay || keep("sessionStorage", RELAY_KEY) === code);
  }

  async attempt(relay) {
    const turn = (this.turn = (this.turn ?? 0) + 1);
    clearTimeout(this.prefetchTimer);
    this.net?.close();
    this.net = null;
    this.relay = relay;
    this.setStatus("connecting");

    let iceServers;
    if (relay) {
      iceServers = await (this.prefetch || getRelayIceServers());
      if (turn !== this.turn || this.role !== "guest") return;
      this.prefetch = null;
      if (!iceServers) return this.fail(UNREACHABLE, "unreachable");
    }

    const net = (this.net = new Guest());
    net.addEventListener("status", ({ detail }) => {
      if (net === this.net) this.onGuestStatus(detail);
    });
    net.addEventListener("message", ({ detail: { message: m } }) => {
      if (net !== this.net) return;
      if (m.type === "state") {
        const state = cleanState(m, this.levels);
        this.heard = performance.now();
        if (state) this.apply(state);
      } else if (m.type === "chat") {
        const text = readChatText(m.text);
        if (text) this.emit("chat", { seat: Math.floor(number(m.seat, 0, MAX_PLAYERS - 1)), name: cleanText(m.name) || "Player", text });
      } else if (m.type === "full") this.fail("This race is full.");
      else if (m.type === "old") this.fail("One of you has an older version. Reload the page on both devices.");
      else if (m.type === "closed") this.fail("The host ended the race.");
    });

    clearInterval(this.timer);
    this.timer = setInterval(() => this.guestTick(), TICK_MS);
    try {
      await net.connect(this.code, { pid: playerId(), name: this.name }, {
        iceServers, timeoutMs: relay ? RELAY_TIMEOUT_MS : undefined, hello: { race: this.raceNo },
      });
    } catch {
      if (net === this.net) this.fail("Couldn't load pairing. Check your connection.");
    }
  }

  onGuestStatus({ status, message }) {
    if (status === "connecting" && !this.relay) {
      // Warm the relay while a slow direct attempt is still running.
      this.prefetchTimer = setTimeout(() => {
        if (!this.relay && this.net?.status === "connecting") this.prefetch = getRelayIceServers();
      }, PREFETCH_AFTER_MS);
      return;
    }
    clearTimeout(this.prefetchTimer);
    if (status === "unreachable") {
      if (!this.relay) this.attempt(true);
      else this.fail(UNREACHABLE, "unreachable");
    } else if (status === "connected") {
      this.heard = performance.now();
      keep("localStorage", LAST_KEY, this.code);
      keep("sessionStorage", RELAY_KEY, this.relay ? this.code : null);
      this.setStatus("connected");
    } else if (status === "error") this.fail(message);
    else if (status === "dropped") this.setStatus("dropped", "The connection dropped.");
  }

  guestTick() {
    if (this.status !== "connected") return;
    const now = performance.now();
    const stale = now - this.heard > STALE_MS;
    if (stale !== this.stale) {
      this.stale = stale;
      this.emit("change");
    }
    if (this.racing && !this.watching && !this.me?.result) {
      if (this.report && now - (this.sentAt ?? 0) > 1000) {
        // Repeated until the host shows a result, in case the link dropped.
        this.sentAt = now;
        this.net.send({ type: "finish", race: this.raceNo, report: this.report });
      } else if (this.run) this.net.send({ type: "pos", race: this.raceNo, pos: this.run() });
    } else if (now - (this.pinged ?? 0) > 500) {
      this.pinged = now;
      this.net.send({ type: "ping" });
    }
  }

  /* Both */

  apply(state) {
    const before = this.state;
    this.state = state;
    const now = performance.now();
    if (state.unknown) return this.fail("The host has a level this device doesn't. Reload the page to update.");

    for (const p of this.others) {
      if (!p.pos) continue;
      const t = this.tracks.get(p.seat);
      if (t && t.pos.t === p.pos.t && t.pos.s === p.pos.s) continue;
      // The smallest gap seen is the least delayed message, so motion stays even.
      const gap = now - p.pos.t * 1000;
      this.tracks.set(p.seat, { pos: p.pos, gap: t && t.race === state.race ? Math.min(t.gap + 1, gap) : gap, race: state.race });
    }

    const me = this.me;
    if (state.phase === "loading" && me?.racing && this.raceNo !== state.race) {
      Object.assign(this, { raceNo: state.race, startAt: Infinity, gone: false, watching: false, report: null, tracks: new Map() });
      this.emit("load", { level: state.level });
    } else if (["loading", "count", "playing"].includes(state.phase) && me && this.raceNo !== state.race) {
      // Came in halfway, so watch this one.
      Object.assign(this, { raceNo: state.race, startAt: Infinity, gone: true, watching: true, report: null, tracks: new Map() });
      this.emit("load", { level: state.level, watch: true });
    }
    if (this.raceNo === state.race && !this.gone && me?.racing && !me.result) {
      if (state.phase === "count") {
        this.startAt = Math.min(this.startAt, now + state.startIn);
        clearTimeout(this.goTimer);
        this.goTimer = setTimeout(() => this.go(), Math.max(0, this.startAt - now));
      } else if (state.phase === "playing") this.go();
    }
    if (state.phase === "results" && this.shownResults !== state.race) {
      this.shownResults = state.race;
      this.emit("results");
    }
    if (state.phase === "lobby" && before && before.phase !== "lobby") this.emit("lobby");
    this.emit("state");
  }

  go() {
    if (this.gone) return;
    this.gone = true;
    clearTimeout(this.goTimer);
    this.emit("go");
  }

  loaded() {
    if (this.role === "host") this.match.loaded(playerId(), this.raceNo);
    else this.net?.send({ type: "loaded", race: this.raceNo });
  }

  finished(report) {
    this.report = report;
    if (this.role === "host") {
      this.match.move(playerId(), this.raceNo, this.run?.());
      this.match.finish(playerId(), this.raceNo, report);
    } else {
      if (this.run) this.net?.send({ type: "pos", race: this.raceNo, pos: this.run() });
      this.sentAt = 0;
    }
  }

  // The host passes everything on, so messages come in one order.
  passChat({ seat, name }, text, from) {
    for (const id of this.ids.keys()) if (id !== from) this.net.send({ type: "chat", seat, name, text }, id);
    if (from) this.emit("chat", { seat, name, text });
  }

  // Returns "sent", "alone" or "offline".
  say(text) {
    if (this.role === "host") {
      if (!this.net || !this.me) return "offline";
      this.passChat(this.me, text);
      return this.ids.size ? "sent" : "alone";
    }
    if (this.status !== "connected") return "offline";
    this.net.send({ type: "chat", text });
    return "sent";
  }

  // Where the other lines are right now.
  ghosts(speed) {
    const now = performance.now();
    return this.others.flatMap((p) => {
      const t = this.tracks.get(p.seat);
      if (!t) return [];
      const on = t.pos.s === "playing";
      const ahead = on ? number((now - t.gap) / 1000 - t.pos.t, 0, 0.3) : 0;
      const [dx, dz] = DIRS[t.pos.d];
      return [{
        id: p.seat, seat: p.seat, colour: COLOURS[p.seat], run: this.raceNo, name: p.name, on, over: ["dead", "done"].includes(t.pos.s), dir: t.pos.d, air: t.pos.air,
        time: t.pos.t + ahead, x: t.pos.x + dx * speed * ahead, y: t.pos.y, z: t.pos.z + dz * speed * ahead,
      }];
    });
  }

  fail(message, status = "error") {
    const { role, code } = this;
    this.net?.close();
    this.reset();
    this.role = null;
    this.code = role === "guest" ? code : "";
    this.setStatus(status, message);
    this.emit("ended");
  }

  // Leaving on purpose. A host's code stops working.
  end() {
    if (!this.active) return;
    const { role, net } = this;
    if (role === "host") {
      keep("localStorage", HOST_KEY, null);
      for (const id of [...net.links.keys()]) net.dismiss(id, { type: "closed" });
      this.net = null;
      setTimeout(() => net.close(), 500);
    } else {
      keep("localStorage", LAST_KEY, null);
      keep("sessionStorage", RELAY_KEY, null);
      this.net = null;
      net?.leave();
    }
    this.reset();
    this.emit("change");
  }

  async holdScreen() {
    try {
      this.lock ??= await navigator.wakeLock?.request("screen");
      this.lock?.addEventListener("release", () => { this.lock = null; }, { once: true });
    } catch {
      // Not supported, or the battery is low.
    }
  }

  onVisible() {
    if (document.hidden || !this.active) return;
    if (this.role === "guest" && this.status === "dropped") this.attempt(keep("sessionStorage", RELAY_KEY) === this.code);
    else if (["connected", "waiting"].includes(this.status)) this.holdScreen();
  }
}
