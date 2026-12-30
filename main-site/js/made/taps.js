// Tap maps: the times someone tapped along to a song, in seconds from the start of its file.
// Plain functions, used by the pages and the server.

export const MOST_TAPS = 3000;
export const LEAST_GAP = 0.08; // seconds between two taps
// Which of ten steps: 0 to 9
const step = (difficulty) => Math.max(0, Math.min(9, Math.round(difficulty) - 1));

export const GAP = [0.85, 0.65, 0.5, 0.42, 0.36, 0.3, 0.25, 0.22, 0.185, 0.18]; // least seconds between turns, by difficulty 1 to 10
const SNAP = 0.06; // a tap this close to the beat grid moves onto it
const SPARE = 1e-6;

const tidy = (v) => Math.round(v * 1000) / 1000;

// Keeps the taps inside the song, rising and apart. Anything that isn't a list gives none.
export function cleanTaps(list, seconds = Infinity) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const t of list.filter((v) => Number.isFinite(v) && v >= 0 && v <= seconds).map(tidy).sort((a, b) => a - b)) {
    if (out.length && t - out.at(-1) < LEAST_GAP - SPARE) continue;
    out.push(t);
    if (out.length === MOST_TAPS) break;
  }
  return out;
}

// A part tapped over: old taps between the first and last new tap make way for the new ones.
export function overdub(old, fresh) {
  if (!fresh.length) return old;
  const from = Math.min(...fresh) - LEAST_GAP, to = Math.max(...fresh) + LEAST_GAP;
  return cleanTaps([...old.filter((t) => t <= from || t >= to), ...fresh]);
}

// The nearest half, third or quarter of a beat when it is very close, or the tapped time.
export function snapTap(time, bpm, offset = 0) {
  const beat = 60 / bpm;
  let best = time, near = SNAP + SPARE;
  for (const n of [2, 3, 4]) {
    const on = offset + (Math.round(((time - offset) * n) / beat) * beat) / n;
    if (Math.abs(on - time) < near) [best, near] = [on, Math.abs(on - time)];
  }
  return best;
}

// The times a level turns, from a tap map. `offset` is the time of one beat of the song.
export function tapTurns(taps, { bpm, offset = 0, difficulty = 5, from = 0, to = Infinity, gap } = {}) {
  const least = gap ?? GAP[step(difficulty)];
  const out = [];
  for (const tap of cleanTaps(taps)) {
    const t = snapTap(tap, bpm, offset);
    if (t < from - SPARE || t > to + SPARE) continue;
    if (out.length && t - out.at(-1) < least - 0.001) continue;
    out.push(t);
  }
  return out;
}

// An automatic tap map from the notes found in a song. Only a guess.
export function autoTaps(song) {
  const taken = [];
  const weight = (o) => o.strength + 0.5 * o.low;
  for (const o of [...(song.onsets ?? [])].sort((a, b) => weight(b) - weight(a))) {
    if (weight(o) < 0.3) break;
    if (taken.every((t) => Math.abs(t - o.time) >= 0.3)) taken.push(o.time);
  }
  return cleanTaps(taken, song.duration);
}
