// What the level does with each tap of the song's tap map: turns, is made in the air, or is not used.
// The path and the air taps say it all, so nothing else is kept. Turns a jump takes away wait in data.parked.

import { inFlight } from "../made/air.js";
import { clean, MOST, tryOut } from "../made/format.js";
import { cleanTaps, snapTap } from "../made/taps.js";
import { addTurn, toScore, toTrack } from "./path.js";

const SAME = 0.1; // seconds between a tap and the turn or air tap that is its own
const ROOM = 0.1; // beats a turn needs from the ends of the path
const LONGEST = 64; // beats in one straight
const BESIDE = 40; // how far off the path a thing still belongs to it
const ONE_BY_ONE = 60; // most taps tried singly when they can't all be done

const tidy = (n) => Math.round(n * 1000) / 1000 + 0; // no minus nought
const copyOf = (o) => JSON.parse(JSON.stringify(o));
const scoreOf = (data) => toScore(data.track, data.dir, data.start);
const flights = (score) => score.marks.filter((m) => m.air);
export const airborne = (score, b) => flights(score).some((m) => b > m.b + 1e-6 && b < m.b + m.air - 1e-6);
const takesAirTap = (score, b, spb) => flights(score).some((m) => inFlight(b, m.b, m.air, spb));

export const WHY = {
  air: "The line is in the air here, so this tap can't turn it.",
  ground: "The line is on the ground here. Put a jump over this tap first.",
  outside: "This tap is outside the level.",
  crowded: "There is already a turn right beside this one.",
  long: "That would make one straight too long. Leave a turn in.",
  many: "That is more turns than a level can hold.",
  stuck: "The line couldn't get to the end that way.",
};

// One row for each tap: { beat, turn, air, use: "turn", "air" or "off", canTurn, canAir }
export function tapRows(data, score, taps, info) {
  const spb = 60 / data.song.bpm, near = SAME / spb;
  const beats = cleanTaps(taps ?? []).map((t) => tidy((snapTap(t, data.song.bpm, info?.offset ?? 0) - data.song.from) / spb))
    .filter((b) => b >= score.start && b <= score.end);
  // An air tap with no tap of its own still shows, as in a level copied without its tap map.
  for (const a of data.air ?? []) if (!beats.some((b) => Math.abs(b - a.beat) < near)) beats.push(a.beat);
  beats.sort((a, b) => a - b);
  const rows = beats.map((beat) => ({ beat, turn: null, air: null }));
  // Each turn and air tap goes to the nearest tap, one each.
  const claim = (list, at, key) => {
    const pairs = [];
    for (const item of list) for (const row of rows) if (Math.abs(row.beat - at(item)) < near) pairs.push({ item, row, off: Math.abs(row.beat - at(item)) });
    const used = new Set();
    for (const { item, row } of pairs.sort((a, b) => a.off - b.off)) {
      if (row[key] || used.has(item)) continue;
      row[key] = item;
      used.add(item);
    }
  };
  claim(score.turns, (t) => t.b, "turn");
  claim(data.air ?? [], (a) => a.beat, "air");
  for (const row of rows) {
    row.canTurn = !airborne(score, row.beat) && row.beat >= score.start + ROOM && row.beat <= score.end - ROOM;
    row.canAir = takesAirTap(score, row.beat, spb);
    row.use = row.turn ? "turn" : row.air && row.canAir ? "air" : "off";
  }
  return rows;
}

// Why the line can't finish this level, or null when it can
export function stuck(data) {
  try {
    tryOut(clean(data));
    return null;
  } catch (err) {
    return err;
  }
}

// Where the path is at a beat, and which of its two ways it runs. A step is one beat of path.
function spot(score, beat) {
  let x = 0, z = 0, way = score.dir;
  const walk = (from, to, dir) => { if (dir) z += to - from; else x += to - from; };
  const turns = score.turns.map((t) => t.b);
  if (beat >= 0) {
    let at = 0;
    way ^= turns.filter((b) => b <= 0).length & 1;
    for (const b of turns) if (b > 0 && b <= beat) { walk(at, b, way); at = b; way ^= 1; }
    walk(at, beat, way);
  } else {
    way ^= turns.filter((b) => b <= beat).length & 1;
    let at = beat;
    for (const b of turns) if (b > beat && b < 0) { walk(b, at, way); at = b; way ^= 1; }
    walk(0, at, way);
    way = score.dir ^ (turns.filter((b) => b <= beat).length & 1);
  }
  return { x, z, way };
}

/*
 * Takes the added things along when turns come or go. Both ways of the path run towards x + z,
 * so a thing stays beside the same beat. Where the path now runs the other way, it is mirrored across it.
 */
export function carry(was, data) {
  const old = scoreOf(was), now = scoreOf(data), upb = (data.speed * 60) / data.song.bpm;
  const flipped = new Set();
  for (const t of data.things) {
    const beat = (t.at[0] + t.at[2]) / upb;
    const a = spot(old, beat), b = spot(now, beat);
    let dx = t.at[0] - a.x * upb, dz = t.at[2] - a.z * upb;
    if (Math.abs(dx - dz) / Math.SQRT2 > BESIDE) continue;
    if (a.way !== b.way) {
      [dx, dz] = [dz, dx];
      t.turn = [t.turn[0], tidy(90 - t.turn[1]), tidy(-t.turn[2])];
      flipped.add(t.id);
    }
    t.at = [tidy(b.x * upb + dx), t.at[1], tidy(b.z * upb + dz)];
  }
  // Their moves are mirrored with them.
  data.moves = data.moves.flatMap((m) => {
    const who = m.who.filter((id) => flipped.has(id));
    if (!who.length) return [m];
    const other = { ...m, who, at: [m.at[2], m.at[1], m.at[0]], turn: [m.turn[0], tidy(-m.turn[1]), tidy(-m.turn[2])] };
    const rest = m.who.filter((id) => !flipped.has(id));
    return rest.length ? [{ ...m, who: rest }, other] : [other];
  });
}

/*
 * After the path changed from `was` (the level before) to `score`: turns under a new or longer jump
 * are put away, and put-away ones whose jump has gone come back. Returns true when a turn came or went.
 */
export function settle(was, score, data) {
  const old = scoreOf(was), spb = 60 / data.song.bpm;
  const key = (m) => `${m.kind} ${m.b} ${m.air}`;
  const before = new Set(flights(old).map(key));
  const fresh = flights(score).filter((m) => !before.has(key(m)));
  let parked = [...(data.parked ?? [])], changed = false;
  if (!fresh.length && !parked.length) return false;
  const built = () => ({ ...data, track: toTrack(score), parked });
  const park = (test) => {
    const gone = score.turns.filter((t) => old.turns.some((o) => Math.abs(o.b - t.b) < 1e-3) && test(t.b));
    if (!gone.length) return false;
    score.turns = score.turns.filter((t) => !gone.includes(t));
    parked.push(...gone.map((t) => ({ b: t.b, wide: t.wide ?? null, wall: Boolean(t.wall) })));
    return true;
  };

  // Back first, so a jump that only moved gives and takes in one step.
  const back = (p) => {
    const turn = addTurn(score, p.b);
    if (!turn) return false;
    Object.assign(turn, { wide: p.wide, wall: p.wall });
    return true;
  };
  const free = parked.filter((p) => !airborne(score, p.b));
  if (free.length) {
    const fine = !stuck(built());
    const turns = [...score.turns], all = [...parked];
    for (const p of free) back(p);
    parked = parked.filter((p) => !free.includes(p));
    changed = true;
    // One that sat close by a jump stays away while that jump needs the room.
    if (fine && stuck(built())) {
      score.turns = turns;
      parked = all;
      changed = false;
      for (const p of free) {
        const kept = [...score.turns], held = parked;
        if (!back(p)) continue;
        parked = parked.filter((o) => o !== p);
        if (stuck(built())) [score.turns, parked] = [kept, held];
        else changed = true;
      }
    }
  }

  if (park((b) => fresh.some((m) => b > m.b + 1e-6 && b < m.b + m.air - 1e-6))) changed = true;
  if (fresh.length && stuck(built())) {
    // Corners need room before a take-off and after a landing.
    const half = data.width / 2;
    const run = Math.max(0.25, (half + 0.8) / data.speed) / spb, land = Math.max(0.3, (half + 1.6) / data.speed) / spb;
    const turns = [...score.turns], held = [...parked];
    if (park((b) => fresh.some((m) => b > m.b - run && b < m.b + m.air + land))) {
      if (stuck(built())) [score.turns, parked] = [turns, held];
      else changed = true;
    }
  }
  data.parked = parked;
  return changed;
}

// Gives the taps at `rows` a use. Returns the new level, or the old one, with the reasons for any left as they were.
function apply(data, info, taps, beats, use) {
  const next = copyOf(data), score = scoreOf(next), spb = 60 / next.song.bpm;
  const rows = tapRows(next, score, taps, info).filter((r) => beats.some((b) => Math.abs(b - r.beat) < 1e-3));
  const refused = [];
  let ids = (next.air ?? []).reduce((most, a) => Math.max(most, a.id), 0);
  let changed = false;
  for (const row of rows) {
    const no = (why) => refused.push({ beat: row.beat, why });
    if (use === "turn" && !row.turn) {
      if (airborne(score, row.beat)) { no(WHY.air); continue; }
      if (!row.canTurn) { no(WHY.outside); continue; }
      if (!addTurn(score, row.beat)) { no(WHY.crowded); continue; }
    } else if (use === "air" && !row.canAir) {
      no(WHY.ground);
      continue;
    }
    if (use !== "turn") score.turns = score.turns.filter((t) => t !== row.turn);
    if (use !== "air" && row.air) {
      next.air = next.air.filter((a) => a !== row.air);
      next.moves = next.moves.filter((m) => m.tap !== row.air.id);
    }
    if (use === "air" && !row.air) (next.air ??= []).push({ id: ++ids, beat: row.beat, fx: ["sparks"] });
    // What the maker chose beats what a jump had put away.
    if (next.parked) next.parked = next.parked.filter((p) => Math.abs(p.b - row.beat) * spb >= SAME);
    changed = true;
  }
  if (!changed) return { data, refused };
  next.track = toTrack(score);
  const all = (why) => ({ data, failed: true, refused: rows.map((r) => ({ beat: r.beat, why })) });
  if (next.track.length > MOST.track) return all(WHY.many);
  if (next.track.some((s) => (s.b ?? s) > LONGEST)) return all(WHY.long);
  carry(data, next);
  try {
    return { data: clean(next), refused };
  } catch (err) {
    return all(err.message);
  }
}

// The same, and never leaves a level that could be finished as one that can't.
export function setUses(data, info, taps, beats, use) {
  const out = apply(data, info, taps, beats, use);
  if (!out.failed && (out.data === data || stuck(data) || !stuck(out.data))) return out;
  // Not all together, so each that works on its own
  if (beats.length > 1 && beats.length <= ONE_BY_ONE) {
    let now = data;
    const refused = [];
    for (const beat of beats) {
      const one = apply(now, info, taps, [beat], use);
      if (one.data !== now && !stuck(now) && stuck(one.data)) refused.push({ beat, why: WHY.stuck });
      else {
        now = one.data;
        refused.push(...one.refused);
      }
    }
    return { data: now, refused };
  }
  return { data, refused: beats.map((beat) => ({ beat, why: out.failed ? out.refused[0].why : WHY.stuck })) };
}
