// Turns a short level definition into tiles, items and turn times.

import { airTapsOf } from "../made/air.js";
import { groundsNow, solidsNow } from "../made/solid.js";
import { groundsOf, solidsOf } from "./ground.js";

export const GRAVITY = 48;
// Two headings the player switches between, then the slant into the pyramid.
export const DIRS = [[1, 0], [0, 1], [Math.SQRT1_2, Math.SQRT1_2]];
export const EXIT = 2;

const LEAD_IN = 7;
const PYRAMID_GAP = 1.4; // clear ground between the last corner and the pyramid
const PAD_LIP = 0.7;
const LANDING_LIP = 1;
const THIN = 0.5; // how thick the path is where the line hangs under it
const KEY_TOP = 1.8;
const KEY_LENGTH = 60;
const KEY_WIDTH = 4.5;
const RAIL = 1;
const RAIL_TOP = 1.2;

// One [beat, ...] or a list of them
const rows = (v) => (!v ? [] : Array.isArray(v[0]) ? v : [v]);
const asSegment = (s) => (typeof s === "number" ? { b: s } : s);

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function compileLevel(def) {
  const spb = 60 / def.bpm;
  const upb = def.speed * spb;
  const [PYRAMID, peak] = def.peak ?? [40, 46];
  const raw = def.track.map(asSegment);
  const half = (i) => (raw[Math.max(0, Math.min(i, raw.length - 1))].w || def.width) / 2;

  const out = {
    def, spb, upb,
    segments: [], tiles: [], walls: [], pads: [], gems: [], lanterns: [], turns: [], keys: [],
  };

  let x = 0, y = 0, z = 0, beat = def.start ?? 0, dir = def.dir ?? 0;
  let up = 1; // -1 while the line hangs under the path
  // Whatever its opening, beat 0 is at the middle of the world.
  for (let i = 0, b = beat, d = dir; b < 0 && i < raw.length; b += raw[i++].b, d ^= 1) {
    const len = Math.min(raw[i].b, -b) * upb;
    x -= DIRS[d][0] * len;
    z -= DIRS[d][1] * len;
  }

  raw.forEach((s, i) => {
    const len = s.b * upb;
    const h = half(i);
    const last = i === raw.length - 1;
    if (last) dir = EXIT;
    const [dx, dz] = DIRS[dir];
    const at = (a) => ({ x: x + dx * a, z: z + dz * a });

    const seg = { index: i, dir, beat, beats: s.b, x, y, z, h, len, up, gaps: [] };
    out.segments.push(seg);
    if (i > 0) out.turns.push({ beat, x, y, z, up });

    // Every segment owns its starting corner, so tiles never overlap.
    // `over` lengthens a straight past its corners, for bars the line only uses part of.
    const over = s.over ?? [0, 0];
    let from = i === 0 ? -LEAD_IN : -half(i - 1) - over[0] * upb;
    const to = last ? len : len - half(i + 1) + over[1] * upb;
    const startY = y;
    let topY = y;
    const heights = [];

    let stepped = false; // the next tile starts a small step up
    const addTile = (a, b) => {
      const p = at(a), q = at(b);
      out.tiles.push({
        x0: Math.min(p.x, q.x) - dz * h, x1: Math.max(p.x, q.x) + dz * h,
        z0: Math.min(p.z, q.z) - dx * h, z1: Math.max(p.z, q.z) + dx * h,
        top: up > 0 ? topY : topY + THIN, beat: beat + Math.max(0, a) / upb, dir,
        ...(up < 0 && { under: true, bottom: topY }),
        ...(stepped && { step: true }),
      });
      stepped = false;
    };

    const features = [];
    for (const [a, air, dy, high] of rows(s.jump)) features.push({ kind: "jump", at: a, air, dy: dy || 0, high });
    for (const [a, down] of rows(s.drop)) features.push({ kind: "drop", at: a, dy: -down });
    for (const [a, air, down] of rows(s.glide)) features.push({ kind: "glide", at: a, air, dy: -down });
    for (const [a, air] of rows(s.flip)) features.push({ kind: "flip", at: a, air });
    features.sort((a, b) => a.at - b.at);

    for (const f of features) {
      const a = f.at * upb;
      // Down is away from the path, so under it a step goes the other way.
      if (f.dy) f.dy *= up;
      if (f.kind === "jump") {
        const land = (f.at + f.air) * upb;
        const T = f.air * spb;
        // A set height gives the jump its own gravity.
        const g = (f.high ? (8 * f.high) / (T * T) : GRAVITY) * up;
        const vy = f.dy / T + (g * T) / 2;
        addTile(from, a + PAD_LIP);
        out.pads.push({ ...at(a), y: topY, dir, h, vy, g, up, beat: beat + f.at });
        heights.push({ a, land, y: topY, vy, dy: f.dy, g });
        from = land - LANDING_LIP;
        seg.gaps.push([a, land]);
      } else if (f.kind === "flip") {
        // Through a gap to the other side of the path, where gravity pulls the other way.
        const land = (f.at + f.air) * upb;
        const T = f.air * spb, dy = -THIN * up, g = -GRAVITY * up;
        const vy = dy / T + (g * T) / 2;
        addTile(from, a);
        out.pads.push({ ...at(a), y: topY, dir, h, vy, g, up, flip: true, beat: beat + f.at });
        heights.push({ a, land, y: topY, vy, dy, g });
        from = land - LANDING_LIP;
        seg.gaps.push([a, land]);
        up = -up;
        f.dy = dy;
      } else if (f.kind === "glide") {
        // Off an edge and gently down to the next one, with no pad.
        const land = (f.at + f.air) * upb;
        const T = f.air * spb;
        const g = (-2 * f.dy) / (T * T);
        addTile(from, a);
        out.pads.push({ ...at(a), y: topY, dir, h, vy: 0, g, edge: true, beat: beat + f.at });
        heights.push({ a, land, y: topY, vy: 0, dy: f.dy, g });
        seg.gaps.push([a, land]);
        from = land - LANDING_LIP;
      } else {
        addTile(from, a);
        heights.push({ a, land: a, y: topY, vy: 0, dy: f.dy });
        from = a;
        stepped = f.dy * up > 0;
      }
      topY += f.dy;
    }
    if (last) {
      // The corner, then the ground under the pyramid. Missing the turn runs off the edge.
      const near = h + PYRAMID_GAP;
      out.tiles.push({ x0: x - h, x1: x + near, z0: z - h, z1: z + near, top: y, beat });
      if (def.apron !== false) out.tiles.push({ x0: x + near - 1, x1: x + near + PYRAMID, z0: z + near - 1, z1: z + near + PYRAMID, top: y, beat });
      out.pyramid = { x: x + near, y, z: z + near, size: PYRAMID, tall: peak, slit: h + 0.3, beat };
    } else addTile(from, to);

    // Height of the ideal line, including the arc of a jump.
    const heightAt = (a) => {
      let hy = startY;
      for (const f of heights) {
        if (a >= f.land) hy = f.y + f.dy;
        else if (a > f.a) {
          const t = (a - f.a) / def.speed;
          return f.y + f.vy * t - ((f.g ?? GRAVITY) * t * t) / 2;
        }
      }
      return hy;
    };

    seg.heightAt = heightAt;
    // Which side of the path the line is on
    const first = seg.up, flips = features.filter((f) => f.kind === "flip").map((f) => f.at * upb);
    seg.upAt = (a) => (flips.filter((f) => f < a).length % 2 ? -first : first);

    for (const g of [].concat(s.gem ?? [])) {
      out.gems.push({ ...at(g * upb), y: heightAt(g * upb), up: seg.upAt(g * upb), beat: beat + g, flying: heights.some((f) => g * upb > f.a && g * upb < f.land) });
    }
    for (const b of [].concat(s.lantern ?? [])) {
      const a = b * upb;
      out.lanterns.push({ ...at(a), y: heightAt(a), up: seg.upAt(a), dir, h, beat: beat + b, segment: i });
    }
    if (s.wall && !last) {
      const inner = len + half(i + 1);
      const p = at(inner), q = at(inner + 1.1);
      out.walls.push({
        x0: Math.min(p.x, q.x) - dz * h, x1: Math.max(p.x, q.x) + dz * h,
        z0: Math.min(p.z, q.z) - dx * h, z1: Math.max(p.z, q.z) + dx * h,
        bottom: topY, top: topY + 1.3, beat: beat + s.b,
      });
    }

    // Low walls along both sides, meeting at the corners.
    if (!last && (def.rails || []).some(([a, b]) => beat >= a && beat < b)) {
      const early = [h, len + h + RAIL], late = [-h - RAIL, len - h];
      for (const [side, [a, b]] of [[-1, early], [1, late]]) {
        const p = at(a), q = at(b);
        const start = h + (def.railGap ?? 0);
        const near = side * start, far = side * (start + RAIL);
        out.walls.push({
          x0: dx ? p.x : x + Math.min(near, far), x1: dx ? q.x : x + Math.max(near, far),
          z0: dz ? p.z : z + Math.min(near, far), z1: dz ? q.z : z + Math.max(near, far),
          bottom: topY - 0.5, top: topY + RAIL_TOP, beat, rail: true, unseen: true,
        });
      }
    }

    // Piano keys fill the outer side of each straight, so they fence the path in.
    const keyed = (at) => (def.keys || []).some(([a, b]) => at >= a && at < b);
    if (!last && keyed(beat)) {
      // A new keyboard starts past a wide landing.
      const wide = def.landing ?? h, before = (n) => keyed(out.segments[i - n].beat);
      const start = i === 0 ? -LEAD_IN : !before(1) ? wide : i > 1 && !before(2) ? -wide : -h;
      if (i && !before(1)) out.tiles.push({ x0: x - wide, x1: x + wide, z0: z - wide, z1: z + wide, top: topY, beat: beat - 0.01, dir });
      const end = len - h;
      const n = end - start < 1 ? 0 : Math.max(1, Math.round((end - start) / KEY_WIDTH));
      for (let k = 0; k < n; k++) {
        const p = at(start + ((end - start) * k) / n), q = at(start + ((end - start) * (k + 1)) / n);
        const key = {
          x0: dir === 0 ? p.x : x + h, x1: dir === 0 ? q.x : x + h + KEY_LENGTH,
          z0: dir === 0 ? z + h : p.z, z1: dir === 0 ? z + h + KEY_LENGTH : q.z,
          bottom: topY, top: topY + KEY_TOP, beat, dir,
        };
        out.keys.push(key);
        out.walls.push({ ...key, unseen: true });
      }
      // One more across the end of the last straight, for a missed final turn.
      if (i === raw.length - 2) {
        const p = at(len + h + 1.1);
        const key = {
          x0: dir === 0 ? p.x : x - h - 4, x1: dir === 0 ? p.x + KEY_LENGTH : x + 0.6,
          z0: dir === 0 ? z - h - 4 : p.z, z1: dir === 0 ? z + 0.6 : p.z + KEY_LENGTH,
          bottom: topY, top: topY + KEY_TOP, beat, dir: 1 - dir,
        };
        out.keys.push(key);
        out.walls.push({ ...key, unseen: true });
      }
    }

    x += dx * len;
    z += dz * len;
    y = topY;
    beat += s.b;
    seg.end = { x, y, z };
    dir = 1 - dir;
  });

  // Air taps a player-made level asks for, and their state at the start and, for previews, all made on time
  out.airTaps = airTapsOf(def.made?.air, out);
  out.airStart = new Map(out.airTaps.map((t) => [t.id, null]));
  out.airShown = new Map(out.airTaps.map((t) => [t.id, 0]));

  // The water around a beat, if there is any.
  const seas = [].concat((typeof def.water === "function" ? def.water(out) : def.water) ?? []);
  out.waterAt = (b) => seas.find((w) => b >= (w.from ?? -Infinity) && b < (w.to ?? Infinity));
  // Ground the line can drive on beside the path. Only solid things stop it there.
  out.openAt = (b) => (def.open ?? []).some(([from, to]) => b >= from && b < to);
  let solids = null;
  Object.defineProperty(out, "solids", { get: () => (solids ??= solidsOf(out)) });
  // Flat tops of scenery that hold the line up: { pts: [[x, z], ...], top, bottom, from, to }, or a function that makes them.
  let grounds = null;
  Object.defineProperty(out, "grounds", { get: () => (grounds ??= groundsOf(def, out)) });
  // The same two for the rules, with what a player moved or took away in a remake.
  let barriers = null, tops = null;
  Object.defineProperty(out, "barriers", { get: () => (barriers ??= solidsNow(def, out.solids)) });
  Object.defineProperty(out, "tops", { get: () => (tops ??= groundsNow(def, out.grounds)) });
  out.refit = () => { barriers = tops = null; };
  // How low a piece of path reaches, and the beat it is in place by.
  for (const t of out.tiles) {
    const depth = def.slabs?.findLast(([from]) => t.beat >= from)?.[1];
    const rise = def.rise?.find((q) => t.beat >= q.from && t.beat < q.to);
    if (!t.under) t.bottom = depth == null ? -Infinity : t.top - depth;
    t.ready = rise ? t.beat - rise.ahead + (rise.over ?? 1) * 0.7 : -Infinity;
  }
  // Solid ground below the path, which ends a fall with a crash.
  out.bedAt = (b) => (def.bed ?? []).find((w) => b >= w.from && b < w.to);
  // A level may start before its beat 0: `start` is that beat, `begin` its time and `length` how long it all takes.
  out.start = def.start ?? 0;
  out.begin = out.start * spb;
  out.beats = beat;
  out.duration = beat * spb;
  out.length = out.duration - out.begin;
  // The beat at a fraction of the way through
  out.part = (k) => out.start + (beat - out.start) * k;
  out.finish = { x, y, z, dir: EXIT, h: half(raw.length - 1) };
  return out;
}

// Where two straights meet: one heading `da` through a, one heading `db` through b.
export function crossing(a, da, b, db) {
  const [ax, az] = DIRS[da], [bx, bz] = DIRS[db];
  const det = az * bx - ax * bz;
  if (Math.abs(det) < 1e-6) return { x: b.x, z: b.z };
  const along = ((b.z - a.z) * bx - (b.x - a.x) * bz) / det;
  return { x: a.x + ax * along, z: a.z + az * along };
}

// Ideal position at a beat, used by scenery and previews.
export function pointAt(level, beat) {
  const segs = level.segments;
  let s = segs[0];
  for (const c of segs) {
    if (c.beat > beat) break;
    s = c;
  }
  const a = (beat - s.beat) * level.upb;
  const [dx, dz] = DIRS[s.dir];
  return { x: s.x + dx * a, y: s.y, z: s.z + dz * a, dir: s.dir };
}
