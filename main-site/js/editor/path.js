// The path as the editor changes it: turns and marks by beat, rather than straights.
//
// { dir, wide, start, end, turns: [{ b, wide?, wall? }], marks: [{ kind, b, ... }] }
//   wide   path width from the start, or from that turn on, null for the level's own
//   marks  gem, crown, jump { air, dy, high }, flip { air }, drop { down } and glide { air, down }
// `over`, on some built-in levels, makes a straight longer than the line needs.

const tidy = (n) => Math.round(n * 1000) / 1000;
const LEAST = 0.1; // beats between two turns
const byBeat = (a, b) => a.b - b.b;
const rows = (v) => (!v ? [] : Array.isArray(v[0]) ? v : [v]);

export function toScore(track, dir = 0, start = 0) {
  const score = { dir, wide: null, start, end: 0, turns: [], marks: [] };
  let beat = start;
  track.forEach((straight, i) => {
    const s = typeof straight === "number" ? { b: straight } : straight;
    const wide = s.w ?? null;
    const over = s.over && { over: s.over };
    if (i) score.turns.push({ b: tidy(beat), wide, wall: Boolean(track[i - 1].wall), ...over });
    else Object.assign(score, { wide, ...over });
    const at = (b) => tidy(beat + b);
    for (const b of [].concat(s.gem ?? [])) score.marks.push({ kind: "gem", b: at(b) });
    for (const b of [].concat(s.lantern ?? [])) score.marks.push({ kind: "crown", b: at(b) });
    for (const [b, air, dy = 0, high = null] of rows(s.jump)) score.marks.push({ kind: "jump", b: at(b), air, dy, high });
    for (const [b, air] of rows(s.flip)) score.marks.push({ kind: "flip", b: at(b), air });
    for (const [b, down] of rows(s.drop)) score.marks.push({ kind: "drop", b: at(b), down });
    for (const [b, air, down] of rows(s.glide)) score.marks.push({ kind: "glide", b: at(b), air, down });
    beat += s.b;
  });
  score.end = tidy(beat);
  score.marks.sort(byBeat);
  return score;
}

export function toTrack(score) {
  const turns = score.turns.filter((t) => t.b >= score.start + LEAST && t.b <= score.end - LEAST).sort(byBeat)
    .filter((t, i, all) => !i || t.b - all[i - 1].b >= LEAST - 1e-6);
  const track = [];
  let from = score.start;
  for (let i = 0; i <= turns.length; i++) {
    const last = i === turns.length;
    // Rounded against the sum so far, so a long level never drifts off its song.
    const s = { b: tidy((last ? score.end : turns[i].b) - from) }, to = from + s.b;
    const wide = i ? turns[i - 1].wide : score.wide;
    const over = i ? turns[i - 1].over : score.over;
    if (wide) s.w = wide;
    if (over) s.over = over;
    if (!last && turns[i].wall) s.wall = true;
    if (score.marks.length) {
      const here = score.marks.filter((m) => m.b >= from - 1e-6 && (last || m.b < to - 1e-6));
      const list = (kind, row) => here.filter((m) => m.kind === kind).map(row);
      const at = (m) => tidy(Math.max(0, m.b - from));
      const put = (key, all) => { if (all.length) s[key] = all.length > 1 ? all : all[0]; };
      put("gem", list("gem", at));
      put("lantern", list("crown", at));
      put("jump", list("jump", (m) => [at(m), m.air, m.dy ?? 0, ...(m.high ? [m.high] : [])]));
      put("flip", list("flip", (m) => [at(m), m.air]));
      put("drop", list("drop", (m) => [at(m), m.down]));
      put("glide", list("glide", (m) => [at(m), m.air, m.down]));
    }
    track.push(Object.keys(s).length > 1 ? s : s.b);
    from = tidy(to);
  }
  return track;
}

export function addTurn(score, b) {
  if (b < score.start + LEAST || b > score.end - LEAST || score.turns.some((t) => Math.abs(t.b - b) < LEAST)) return null;
  const wide = score.turns.findLast((t) => t.b < b)?.wide ?? score.wide;
  const turn = { b: tidy(b), wide, wall: false };
  score.turns.push(turn);
  score.turns.sort(byBeat);
  return turn;
}

// Moves a turn or a mark, but never past the turns beside it.
export function shift(score, item, b) {
  if (score.turns.includes(item)) {
    const i = score.turns.indexOf(item);
    const low = (score.turns[i - 1]?.b ?? score.start) + LEAST, high = (score.turns[i + 1]?.b ?? score.end) - LEAST;
    item.b = tidy(Math.max(low, Math.min(high, b)));
  } else {
    item.b = tidy(Math.max(score.start, Math.min(score.end - LEAST, b)));
    score.marks.sort(byBeat);
  }
}

export function remove(score, item) {
  score.turns = score.turns.filter((t) => t !== item);
  score.marks = score.marks.filter((m) => m !== item);
}

export function addMark(score, mark) {
  const m = { ...mark, b: tidy(mark.b) };
  if (m.b < score.start || m.b > score.end - LEAST || score.marks.some((o) => o.kind === m.kind && Math.abs(o.b - m.b) < 0.05)) return null;
  score.marks.push(m);
  score.marks.sort(byBeat);
  return m;
}

// Puts what was played between two beats in place of what was there.
export function recordOver(score, from, to, played) {
  const kept = (m) => m.b < from - 1e-6 || m.b > to + 1e-6;
  score.turns = score.turns.filter(kept);
  score.marks = score.marks.filter(kept);
  if (to > score.end - 2) score.end = tidy(to + 2);
  for (const b of played.turns) addTurn(score, b);
  for (const m of played.marks) addMark(score, m);
  return score;
}

// The nearest step of a beat, 0 for none. Notes already in the air are left alone.
export const snapped = (b, step) => (step ? tidy(Math.round(b / step) * step) : tidy(b));
