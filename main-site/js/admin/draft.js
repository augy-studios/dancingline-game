// Drafts of a new path for part of a level, with no browser code.
// A draft: { from, to, turns: [beats of the level], taps: [seconds of the song file], note, snap }

import { addTurn, toScore, toTrack } from "../editor/path.js";

export const LEAST = 0.1; // beats between two turns
const SLACK = 0.25; // a tap this far outside the section still counts at its edge
const tidy = (n) => Math.round(n * 1000) / 1000;
const inside = (b, from, to) => b >= from - 1e-6 && b <= to + 1e-6;
const up = (a, b) => a - b;

export const scoreOf = (def) => toScore(def.track, def.dir ?? 0, def.start ?? 0);
export const turnsOf = (def) => scoreOf(def).turns.map((t) => t.b);

// Where a section may reach: the last corner into the pyramid stays where it is.
export function limits(def) {
  const score = scoreOf(def);
  const last = score.turns.at(-1)?.b ?? score.end;
  return { start: score.start, end: score.end, last: tidy(last - LEAST) };
}

export const percent = (def, beat) => {
  const { start, end } = limits(def);
  return ((beat - start) / (end - start)) * 100;
};
export const beatAt = (def, part) => {
  const { start, end } = limits(def);
  return tidy(start + ((end - start) * part) / 100);
};

// Beats where the line is in the air, so a tap can't turn it.
export const airOf = (def) => scoreOf(def).marks.filter((m) => m.air).map((m) => [m.b, m.b + m.air]);
export const airborne = (air, beat) => air.some(([a, b]) => beat > a + 1e-6 && beat < b - 1e-6);

// The beat a tap lands on, or null when it can't turn the line there.
export function tapBeat(beat, from, to, turns, air = []) {
  if (beat < from - SLACK || beat > to + SLACK) return null;
  const b = tidy(Math.max(from, Math.min(to, beat)));
  return airborne(air, b) || turns.some((t) => Math.abs(t - b) < LEAST - 1e-6) ? null : b;
}

// The turns as they will be sent. `mode` is "off", "beat" or "melody"; onsets are beats of the level.
export function snapTurns(turns, mode, onsets = [], near = 0.3, from = -Infinity, to = Infinity) {
  const moved = turns.map((b) => {
    let to_ = b;
    if (mode === "beat") to_ = Math.round(b * 2) / 2;
    else if (mode === "melody") {
      let best = near;
      for (const o of onsets) {
        if (Math.abs(o - b) <= best) [best, to_] = [Math.abs(o - b), o];
      }
    }
    return tidy(Math.max(from, Math.min(to, to_)));
  }).sort(up);
  return moved.filter((b, i) => !i || b - moved[i - 1] >= LEAST - 1e-6);
}

export const turnsSent = (draft, onsets, spb) => snapTurns(draft.turns, draft.snap, onsets, 0.15 / spb, draft.from, draft.to);

const overlaps = (d, from, to) => d.from <= to + 1e-6 && d.to >= from - 1e-6;
export const draftAt = (drafts, from, to) => drafts.find((d) => overlaps(d, from, to)) ?? null;

// One draft over `from` to `to`, grown to take in any it touches. Parts not drafted yet keep the level's turns.
export function cover(drafts, from, to, present) {
  const touched = drafts.filter((d) => overlaps(d, from, to)).sort((a, b) => a.from - b.from);
  const lo = tidy(Math.min(from, ...touched.map((d) => d.from))), hi = tidy(Math.max(to, ...touched.map((d) => d.to)));
  const draft = {
    from: lo, to: hi,
    turns: [
      ...present.filter((b) => inside(b, lo, hi) && !touched.some((d) => inside(b, d.from, d.to))),
      ...touched.flatMap((d) => d.turns),
    ].sort(up),
    taps: touched.flatMap((d) => d.taps).sort(up),
    note: [...new Set(touched.map((d) => d.note).filter(Boolean))].join("\n").slice(0, 500),
    snap: touched[0]?.snap ?? "off",
  };
  return { draft, drafts: [...drafts.filter((d) => !touched.includes(d)), draft].sort((a, b) => a.from - b.from) };
}

// Empties a stretch of a draft before it is tapped again. `secs` turns a beat into song seconds.
export function clearPart(draft, from, to, secs) {
  draft.turns = draft.turns.filter((b) => !inside(b, from, to));
  draft.taps = draft.taps.filter((t) => t < secs(from - SLACK) || t > secs(to + SLACK));
}

// The level with the drafts' turns in place of its own. Nothing else of it changes.
export function applyDrafts(def, drafts, onsets = []) {
  if (!drafts.length) return def;
  const score = scoreOf(def), spb = 60 / def.bpm;
  for (const d of drafts) {
    score.turns = score.turns.filter((t) => !inside(t.b, d.from, d.to));
    for (const b of turnsSent(d, onsets, spb)) addTurn(score, b);
  }
  return { ...def, track: toTrack(score) };
}

// Flat pieces along a compiled level's line between two beats: { x, y, z, w, d }, y at the top.
export function ribbon(level, from, to) {
  const out = [];
  const lastIndex = level.segments.length - 1;
  for (const s of level.segments) {
    const lo = Math.max(from, s.beat), hi = Math.min(to, s.beat + s.beats);
    if (hi - lo < 1e-6) continue;
    const dx = s.dir === 1 ? 0 : 1, dz = s.dir === 0 ? 0 : 1;
    if (s.index === lastIndex) continue; // the slant into the pyramid never changes
    const a0 = (lo - s.beat) * level.upb, a1 = (hi - s.beat) * level.upb;
    // Cut at gaps, then in short steps for heights that change
    const marks = [a0, a1, ...s.gaps.flat().filter((a) => a > a0 && a < a1)];
    for (let a = Math.ceil(a0); a < a1; a++) if (a > a0) marks.push(a);
    marks.sort(up);
    let run = null;
    const push = () => {
      if (!run) return;
      // Like the path's tiles, a piece owns its starting corner and stops short of the next one.
      const start = run.a - (run.a < 1e-6 ? s.h : 0);
      const end = run.b - (run.b >= s.len - 1e-6 ? s.h : 0);
      if (end - start > 0.01) {
        const mid = (start + end) / 2, long = end - start;
        out.push({
          x: s.x + dx * mid, y: run.y, z: s.z + dz * mid,
          w: dx ? long : s.h * 2, d: dz ? long : s.h * 2,
        });
      }
      run = null;
    };
    for (let i = 0; i + 1 < marks.length; i++) {
      const a = marks[i], b = marks[i + 1], mid = (a + b) / 2;
      if (b - a < 1e-6) continue;
      if (s.gaps.some(([g0, g1]) => mid > g0 && mid < g1)) {
        push();
        continue;
      }
      const y = s.heightAt(mid);
      if (run && Math.abs(run.y - y) < 0.01) run.b = b;
      else {
        push();
        run = { a, b, y };
      }
    }
    push();
  }
  return out;
}
