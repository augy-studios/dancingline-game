// The saved form of a player-made level: checks it, and turns it into a level file the game can play.
// Has no browser code, so the server runs exactly the same check.
//
// {
//   v: 1, name, maker, seed, start: the beat it begins on, 0 or before,
//   song: { id, base, bpm, from, length },  id of the shared song, or null while it is only on the device;
//                                        base: id of the built-in level whose song it is, or null
//                                        track: left out, or the name of another of the site's tracks
//   speed, width, dir, thick,            thick: how deep the path is, or null for down to the floor
//   track: [...],                        straights, as in a level file
//   rise: [{ from, to, way }],           parts of the path that come in ahead of the line, "up" or "down"
//   ground: y or null, water: y or null,
//   base: id of a built-in level whose scenery stays, or null
//   pieces: left out to keep that scenery as it is, or a list of the pieces changed:
//           [{ key, at: [x, y, z], turn: [x, y, z], size: [x, y, z], colour, gone }], from each one's own place
//   looks: [{ beat, over, sky, ground, path, line, pads, sun, gem }],
//   cameras: [{ beat, over, kind, yaw, pitch, dist, lead }],
//   things: [{ id, kind, at: [x, y, z], turn: [x, y, z], size: [x, y, z], colour }],  turn in degrees
//   moves: [{ who: [thing ids], beat, over, at: [x, y, z], turn: [x, y, z], size, ease, every, back, tap? }],
//                                        tap: id of an air tap the move waits for
//   air: left out, or [{ id, beat, fx: ["sparks", "ring", "flash"] }]: taps made in the air
//   parked: left out, or [{ b, wide, wall }]: turns a jump has taken away, to give back
// }

import { compileLevel } from "../game/level.js";
import { FX } from "./air.js";
import { Run } from "../game/run.js";
import { LEVELS } from "../levels/index.js";
import { isTrackName, soundUrl } from "../sound-files.js";

export const MOST = { bytes: 200_000, track: 900, things: 500, moves: 400, looks: 40, cameras: 80, rise: 40, seconds: 600, pieces: 400, holds: 300, air: 300 };
export const VIEWS = ["3d", "2d", "iso"];
export const EASES = ["smooth", "straight", "bounce", "spring"];

export class LevelError extends Error {
  constructor(message, beat = null) {
    super(message);
    this.code = "bad_level";
    this.beat = beat;
  }
}

const bad = (message, beat) => { throw new LevelError(message, beat); };
const tidy = (n) => Math.round(n * 1000) / 1000;

function number(v, low, high, fallback) {
  if (v == null && fallback !== undefined) return fallback;
  if (typeof v !== "number" || !Number.isFinite(v)) bad("A number in this level is broken.");
  return tidy(Math.max(low, Math.min(high, v)));
}
const maybe = (v, low, high) => (v == null ? null : number(v, low, high));
const text = (v, most) => String(v ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069]/g, "").trim().slice(0, most);
const colour = (v, fallback) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : fallback);
const oneOf = (v, all) => (all.includes(v) ? v : all[0]);
const point = (v, low, high, fallback) => [0, 1, 2].map((i) => number(v?.[i], low, high, fallback));
function list(v, most, what) {
  if (v == null) return [];
  if (!Array.isArray(v)) bad("A part of this level is broken.");
  if (v.length > most) bad(`A level can have up to ${most} ${what}.`);
  return v;
}
const inOrder = (rows) => rows.sort((a, b) => a.beat - b.beat);

function straight(s) {
  if (typeof s === "number") return number(s, 0.1, 64);
  const b = number(s?.b, 0.1, 64);
  const at = (v) => number(v, 0, b);
  const out = { b };
  if (s.w != null) out.w = number(s.w, 1.2, 9);
  // One, or a list of up to 20
  const some = (v, one) => (Array.isArray(v) ? v.slice(0, 20).map(one) : one(v));
  const rows = (v, one) => (Array.isArray(v[0]) ? v.slice(0, 20).map(one) : one(v));
  if (s.gem != null) out.gem = some(s.gem, at);
  if (s.lantern != null) out.lantern = some(s.lantern, at);
  if (s.jump) {
    out.jump = rows(s.jump, ([a, air, dy, high]) => [at(a), number(air, 0.2, 8), number(dy, -12, 12, 0), ...(high ? [number(high, 0.3, 14)] : [])]);
  }
  if (s.drop) out.drop = rows(s.drop, ([a, down]) => [at(a), number(down, -0.25, 3)]);
  if (s.flip) out.flip = rows(s.flip, ([a, air]) => [at(a), number(air, 0.2, 8)]);
  if (s.glide) out.glide = rows(s.glide, ([a, air, down]) => [at(a), number(air, 0.2, 16), number(down, -12, 12)]);
  if (s.over) out.over = [0, 1].map((i) => number(s.over[i], 0, 8, 0));
  if (s.wall) out.wall = true;
  return Object.keys(out).length > 1 ? out : b;
}

export const PLAIN_LOOK = {
  sky: "#c4e8f4", ground: "#86cdb4", path: "#fffdf2", line: "#d8503f", pads: "#ffd166", sun: "#fff4d8", gem: "#f7f02a",
};

// Changed scenery pieces. One that is as it was isn't kept, unless a move names it.
function changed(v, moves) {
  const keys = new Set(), named = new Set((Array.isArray(moves) ? moves : []).flatMap((m) => (Array.isArray(m?.who) ? m.who : [])));
  return list(v, MOST.pieces, "changed scenery pieces").map((c) => {
    const key = c?.key;
    if (typeof key !== "string" || !/^[a-z0-9]{1,16}(\.[a-z0-9]{1,16}){1,2}$/.test(key) || keys.has(key)) bad("A part of this level is broken.");
    keys.add(key);
    // The solid parts that go with it, and where it rests
    const holds = Array.isArray(c.home) && c.home.length === 4 ? list(c.holds, MOST.holds, "solid parts in a piece").filter((n) => /^[gsc][a-z0-9]{1,8}$/.test(n)) : [];
    return {
      key, at: point(c.at, -500, 500, 0), turn: point(c.turn, -3600, 3600, 0), size: point(c.size, 0.05, 40, 1), colour: colour(c.colour, null),
      ...(c.gone && { gone: true }), ...(holds.length && { home: c.home.map((n) => number(n, -5000, 5000, 0)), holds }),
    };
  }).filter((c) => c.gone || c.colour || named.has(c.key) || c.at.some(Boolean) || c.turn.some(Boolean) || c.size.some((n) => n !== 1));
}

const builtIn = (id) => LEVELS.find((l) => l.id === id) ?? null;

// Keeps only what a level may hold, with every number in range. Throws a LevelError.
export function clean(data) {
  if (!data || typeof data !== "object" || data.v !== 1) bad("This isn't a level this version can read.");
  const track = list(data.track, MOST.track, "straights").map(straight);
  if (track.length < 2) bad("The path needs at least one turn.");
  const ids = new Set();
  const things = list(data.things, MOST.things, "things").map((t) => {
    const id = number(t?.id, 1, 1e9);
    if (!Number.isInteger(id) || ids.has(id)) bad("Two things in this level share a number.");
    ids.add(id);
    if (typeof t.kind !== "string" || !/^[a-z][a-z0-9-]{0,29}$/.test(t.kind)) bad("This level has a thing the game doesn't know.");
    return {
      id, kind: t.kind, at: point(t.at, -5000, 5000, 0), turn: point(t.turn, -3600, 3600, 0), size: point(t.size, 0.05, 40, 1), colour: colour(t.colour, null),
    };
  });
  const start = number(data.start, -64, 0, 0);
  const looks = inOrder(list(data.looks, MOST.looks, "looks").map((l) => ({
    beat: number(l?.beat, start, 5000, start), over: number(l?.over, 0, 64, 0),
    ...Object.fromEntries(Object.entries(PLAIN_LOOK).map(([k, plain]) => [k, colour(l?.[k], plain)])),
  })));
  // Without its own, a level made from a built-in one keeps that one's colours and camera.
  const base = builtIn(data.base)?.id ?? null, songBase = builtIn(data.song?.base)?.id ?? null;
  const songTrack = !songBase && isTrackName(data.song?.track) ? data.song.track : null;
  if (!looks.length && !base) looks.push({ beat: start, over: 0, ...PLAIN_LOOK });
  const cameras = inOrder(list(data.cameras, MOST.cameras, "camera points").map((c) => ({
    beat: number(c?.beat, start, 5000, start), over: number(c?.over, 0, 64, 0), kind: oneOf(c?.kind, VIEWS),
    yaw: number(c?.yaw, -720, 720, 45), pitch: number(c?.pitch, 5, 90, 48), dist: number(c?.dist, 8, 90, 34), lead: number(c?.lead, -10, 30, 5.5),
  })));
  if (!cameras.length && !base) cameras.push({ beat: start, over: 0, kind: "3d", yaw: 45, pitch: 48, dist: 34, lead: 5.5 });
  if (looks.length) looks[0].beat = start;
  if (cameras.length) cameras[0].beat = start;
  const airIds = new Set();
  const air = inOrder(list(data.air, MOST.air, "air taps").map((a) => {
    const id = number(a?.id, 1, 1e9);
    if (!Number.isInteger(id) || airIds.has(id)) bad("A part of this level is broken.");
    airIds.add(id);
    return { id, beat: number(a.beat, start, 5000), fx: FX.filter((k) => Array.isArray(a.fx) && a.fx.includes(k)) };
  }));
  const parked = list(data.parked, MOST.track, "turns under jumps")
    .map((t) => ({ b: number(t?.b, start, 5000), wide: maybe(t?.wide, 1.2, 9), wall: Boolean(t?.wall) })).sort((a, b) => a.b - b.b);
  const pieces = base && data.pieces != null ? changed(data.pieces, data.moves) : null;
  for (const c of pieces ?? []) if (!c.gone) ids.add(c.key);
  const out = {
    v: 1,
    name: text(data.name, 40) || "My level",
    maker: text(data.maker, 20),
    seed: Math.round(number(data.seed, 0, 2 ** 31, 1)), start,
    song: {
      id: !songBase && !songTrack && typeof data.song?.id === "string" && /^[a-z0-9]{6,20}$/.test(data.song.id) ? data.song.id : null,
      base: songBase, ...(songTrack && { track: songTrack }),
      bpm: number(data.song?.bpm, 30, 320), from: number(data.song?.from, 0, 600, 0), length: number(data.song?.length, 0, 3600, 0),
    },
    speed: number(data.speed, 5, 22, 12), width: number(data.width, 1.2, 9, 2.7), dir: data.dir ? 1 : 0, thick: maybe(data.thick, 0.3, 30),
    track,
    rise: list(data.rise, MOST.rise, "parts that come in").map((r) => ({ from: number(r?.from, start, 5000), to: number(r?.to, start, 5000), way: oneOf(r?.way, ["up", "down"]) })).filter((r) => r.to > r.from),
    ground: maybe(data.ground, -60, -0.6), water: maybe(data.water, -60, -0.6),
    base, ...(pieces && { pieces }), looks, cameras, things, ...(air.length && { air }), ...(parked.length && { parked }),
    moves: inOrder(list(data.moves, MOST.moves, "moves").map((m) => ({
      who: [...new Set(list(m?.who, MOST.things + MOST.pieces, "things in a move"))].filter((id) => ids.has(id)),
      beat: number(m?.beat, -16, 5000, 0), over: number(m?.over, 0, 256, 1),
      at: point(m?.at, -500, 500, 0), turn: point(m?.turn, -7200, 7200, 0), size: number(m?.size, 0.01, 100, 1),
      ease: oneOf(m?.ease, EASES), every: number(m?.every, 0, 256, 0), back: Boolean(m?.back), ...(m?.tap != null && { tap: m.tap }),
    }))).filter((m) => m.who.length && (m.tap === undefined || airIds.has(m.tap))),
  };
  const beats = track.reduce((sum, s) => sum + (s.b ?? s), 0);
  if ((beats * 60) / out.song.bpm > MOST.seconds) bad("A level can last up to 10 minutes.");
  if (JSON.stringify(out).length > MOST.bytes) bad("This level is too big to save. Take some things out.");
  return out;
}

// A song that is on the site already: a built-in level's, or another track. It needs no upload.
export const onSite = (song) => Boolean(song.base || song.track);

const LOW = -4.5;

// A level file, from a cleaned level. `src` is the address of its song.
export function toDef(data, { id = "made", src = null } = {}) {
  const { song, looks, ground, water, thick } = data;
  const first = builtIn(data.base), tune = builtIn(song.base)?.song;
  const said = {
    id, name: data.name, maker: data.maker,
    blurb: data.maker ? `by ${data.maker}` : "A level made by a player.",
    bpm: song.bpm, speed: data.speed, width: data.width, seed: data.seed, start: data.start ?? 0, dir: data.dir, made: data, hints: [],
    song: tune ? { ...tune, from: song.from, fade: tune.fade ?? 3 } : { src: song.track ? soundUrl(song.track) : src, from: song.from, fade: 3 },
    track: data.track,
  };
  const colours = looks.length && {
    gem: looks[0].gem,
    scenes: looks.map(({ beat, over, ...l }) => ({
      beat, over,
      look: { sky: l.sky, ground: l.ground, path: l.path, line: l.line, a: l.ground, b: l.pads, c: l.path, sun: l.sun, light: 2.4, sky2: 1.6 },
    })),
  };
  const camera = data.cameras.length && {
    camera: data.cameras.map(({ kind, ...c }) => (kind === "2d" ? { ...c, kind, pitch: 90 } : kind === "iso" ? { ...c, kind } : c)),
  };
  const rise = data.rise.map((r) => ({ from: r.from, to: r.to, ahead: 6, over: 1.5, depth: r.way === "down" ? -24 : 24 }));
  if (first) {
    // The built-in level with its scenery, changed only where the player changed it
    return {
      ...first, teaches: undefined, ...said, rise: rise.length ? [...rise, ...(first.rise ?? [])] : first.rise,
      ...(colours && { ...colours, tint: undefined }), ...(camera && { ...camera, flight: undefined, road: undefined }),
    };
  }
  return {
    ...said, stage: "made",
    ...(thick !== null && { slabs: [[0, thick]] }),
    ...(ground !== null && { ground }),
    ...(water !== null && { water: { y: water, from: -99, to: 99999 } }),
    floor: ground ?? water ?? LOW * 4,
    rise, ...colours, ...camera,
  };
}

// Plays the level by itself. Returns { ok, level } or throws a LevelError that names the beat it fails at.
export function tryOut(data) {
  let level;
  try {
    level = compileLevel(toDef(data));
  } catch {
    bad("The path has a part the game can't build.");
  }
  if (level.length < 5) bad("Make the path at least 5 seconds long.");
  if (level.segments.at(-1).up < 0) bad("The line is under the path at the end. Add another reverse gravity before the pyramid.", tidy(level.beats));
  const run = new Run(level);
  run.setAutoplay(true);
  run.state = "playing";
  const most = (level.length + 5) * 240;
  while (run.state === "playing" && run.tick < most) run.step();
  if (run.state !== "done") bad("The line can't get past this part of the path.", tidy(run.beat));
  return { ok: true, level };
}
