// Suggests a path for a prepared song: turns on its strong notes, with gems, crowns and jumps.

import { mulberry32 } from "../game/level.js";
import { GAP, tapTurns } from "../made/taps.js";

const SLOTS = 12; // steps in a beat, so both halves and thirds fit
const BAR = SLOTS * 4;
const LEAD = 2; // seconds before the first turn and after the last
const TAIL = 2.5; // a longer run into the pyramid would pass it
const TAPPED_LEAD = 1; // seconds before the first tapped turn
const MOST_TURNS = 860; // a level holds 900 straights
const LONGEST = 64; // beats in one straight

// Five values spread evenly over difficulty 1 to 10, the ends kept
const tenSteps = (five) => Array.from({ length: 10 }, (_, i) => {
  const at = (i * 4) / 9, low = Math.floor(at);
  return Math.round((five[low] + (five[Math.ceil(at)] - five[low]) * (at - low)) * 1000) / 1000;
});

// By difficulty 1 to 10. PACE aims at the taps a second that show as that difficulty at its WIDTH.
const PACE = [0.75, 0.95, 1.28, 1.5, 1.76, 1.96, 2.22, 2.56, 2.85, 3.2];
const HEARD = tenSteps([0.35, 0.25, 0.15, 0.08, 0.03]); // quietest note that gets a turn
const HALVES = [0, 6], FOURTHS = [0, 3, 6, 9], ALL = [0, 3, 4, 6, 8, 9];
const PLACES = [[0], HALVES, HALVES, FOURTHS, FOURTHS, ALL, ALL, ALL, ALL, ALL];
const SPEED = tenSteps([10, 11, 12, 12, 12.5]);
const WIDTH = tenSteps([3.4, 3, 2.7, 2.5, 2.4]);
const JUMPS = tenSteps([0, 0, 1.5, 3, 4.5]); // a minute
const HARDER = [1, 1.3, 1.7, 2.2, 3, 4]; // tried in turn while a song gives too few turns

const tidy = (v) => Math.round(v * 10000) / 10000;

// Every place a turn could go: a grid step with a note on it.
function candidates(song, period, level, rand) {
  const found = new Map();
  for (const o of song.onsets) {
    const slot = Math.round(((o.time - song.offset) * SLOTS) / period);
    if (Math.abs(song.offset + (slot * period) / SLOTS - o.time) > 0.035) continue;
    const place = ((slot % SLOTS) + SLOTS) % SLOTS;
    if (!PLACES[level].includes(place)) continue;
    const old = found.get(slot);
    if (!old || o.strength > old.strength) found.set(slot, { slot, strength: o.strength, low: o.low, place });
  }
  for (const c of found.values()) c.weight = c.strength + 0.5 * c.low + (c.place === 0 ? 0.35 : c.place === 6 ? 0.15 : 0) + rand() * 0.04;
  return found;
}

// Which beat starts a bar: the one with the most bass.
function barStart(found) {
  const sums = [0, 0, 0, 0];
  for (const c of found.values()) if (c.place === 0) sums[(((c.slot / SLOTS) % 4) + 4) % 4] += c.low * c.low;
  return sums.indexOf(Math.max(...sums)) * SLOTS;
}

function alike(a, b) {
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < BAR; i++) {
    ab += a[i] * b[i];
    aa += a[i] * a[i];
    bb += b[i] * b[i];
  }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}

// The grid steps that turn, bar by bar. A bar that sounds like an earlier one gets the same rhythm.
function chooseTurns(song, found, level, first, last, timeOf, more) {
  const period = 60 / song.bpm, step = period / SLOTS;
  const start = barStart(found) - BAR;
  const chosen = [], known = [];
  const free = (slot, gap) => chosen.every((other) => Math.abs(other - slot) * step >= gap - 0.001);

  for (let from = start + Math.floor((first - start) / BAR) * BAR; from <= last; from += BAR) {
    const middle = timeOf(from + BAR / 2);
    const energy = song.sections.find((s) => middle >= s.from && middle < s.to)?.energy ?? 1;
    const quiet = energy < 0.45;
    const gap = GAP[level] * (quiet ? 1.8 : 1);
    const heard = (HEARD[level] + (quiet ? 0.15 : 0)) / more;
    const shape = Array.from({ length: BAR }, (_, i) => found.get(from + i)?.strength ?? 0);
    const usable = (slot) => slot >= first && slot <= last && free(slot, gap);

    const same = known.find((k) => k.quiet === quiet && alike(k.shape, shape) > 0.82);
    if (same) {
      for (const i of same.rhythm) if (usable(from + i)) chosen.push(from + i);
      continue;
    }
    let most = Math.max(1, Math.round(PACE[level] * more * period * 4 * (quiet ? 0.5 : 0.6 + 0.4 * energy)));
    const rhythm = [];
    const notes = shape.map((_, i) => found.get(from + i)).filter((c) => c && c.strength + 0.5 * c.low >= heard);
    for (const c of notes.sort((a, b) => b.weight - a.weight)) {
      if (!most || !usable(c.slot)) continue;
      chosen.push(c.slot);
      rhythm.push(c.slot - from);
      most -= 1;
    }
    if (from >= first && from + BAR <= last) known.push({ shape, rhythm, quiet });
  }
  // The last corner always falls on a beat, a set run before the end.
  chosen.sort((a, b) => a - b);
  while (chosen.length && (last - chosen.at(-1)) * step < GAP[level]) chosen.pop();
  chosen.push(last);

  // No straight runs on much past two bars.
  const out = [];
  let before = first;
  if (chosen[0] - first > BAR * 2) chosen.unshift(start + Math.ceil((first - start) / SLOTS) * SLOTS);
  for (const slot of chosen) {
    while (slot - before > BAR * 2.5) {
      before += BAR * 2;
      const beat = before - ((((before - start) % SLOTS) + SLOTS) % SLOTS);
      if (slot - beat >= SLOTS * 2) out.push(beat);
    }
    out.push(slot);
    before = slot;
  }
  return out;
}

// Where the notes run out, the widest straights are halved on the beat grid until there are enough turns.
function fillIn(turns, want, gap, song) {
  const quarter = 15 / song.bpm, out = [...turns];
  while (out.length < want) {
    let at = -1, widest = 2 * Math.max(gap, quarter) - 0.001, time = 0;
    for (let i = 1; i < out.length; i++) {
      const wide = out[i] - out[i - 1];
      if (wide <= widest) continue;
      const mid = song.offset + Math.round(((out[i] + out[i - 1]) / 2 - song.offset) / quarter) * quarter;
      if (Math.min(mid - out[i - 1], out[i] - mid) >= gap - 0.001) [at, widest, time] = [i, wide, mid];
    }
    if (at < 0) break;
    out.splice(at, 0, time);
  }
  return out;
}

// A turn on each tap, spread thinner only when there are more than a level can hold.
// The run into the pyramid has a set length, so the last corner falls on the beat `close`.
function tappedTurns(taps, song, level, start, close) {
  const how = { bpm: song.bpm, offset: song.offset, from: start + TAPPED_LEAD, to: close };
  let gap = GAP[level], turns = tapTurns(taps, { ...how, gap });
  while (turns.length > MOST_TURNS) turns = tapTurns(taps, { ...how, gap: (gap += 0.05) });
  if (!turns.length) return turns;
  while (turns.length && close - turns.at(-1) < GAP[level]) turns.pop();
  return [...turns, close];
}

/*
 * song        what prepareSong() returned
 * difficulty  1 to 10
 * from, to    seconds of the song the level covers
 * taps        a tap map to turn on, in seconds of the song
 *
 * Gives { bpm, speed, width, seed, difficulty, from, track }, the level file fields.
 * Beat 0 of the track is `from` seconds into the song.
 */
export function suggestPath(song, { difficulty = 5, from = 0, to = song.duration, seed = 1, taps = null } = {}) {
  const level = Math.max(0, Math.min(9, Math.round(difficulty) - 1));
  const rand = mulberry32(seed);
  const period = 60 / song.bpm, step = period / SLOTS;
  const start = Math.max(0, from), end = Math.min(song.duration, to);
  if (!(end - start >= LEAD + TAIL + 2)) throw { code: "too-short", message: "That part of the song is too short for a path." };
  const timeOf = (slot) => song.offset + slot * step;
  const speed = SPEED[level], width = WIDTH[level], half = width / 2;

  const found = candidates(song, period, level, rand);
  const first = Math.ceil((start + LEAD - song.offset) / step);
  const last = Math.floor((end - TAIL - song.offset) / period) * SLOTS;
  const tapped = taps?.length ? tappedTurns(taps, song, level, start, timeOf(last)) : [];
  let turns = tapped;
  if (tapped.length <= 1) {
    for (const more of HARDER) {
      turns = chooseTurns(song, found, level, first, last, timeOf, more).map(timeOf);
      if (turns.length >= Math.min(MOST_TURNS, PACE[level] * (end - start))) break;
    }
    turns = fillIn(turns, Math.min(MOST_TURNS, PACE[level] * (end - start)), GAP[level], song);
  }
  const close = turns.at(-1);
  const opening = turns[0], span = close - opening;

  // Crowns, spread out, each with room around it.
  const crowns = [];
  for (const share of [0.25, 0.5, 0.75]) {
    const beat = Math.round((opening + span * share - song.offset) / period);
    const time = song.offset + beat * period;
    crowns.push(time);
    turns = turns.filter((t, i) => i === 0 || t === close || t < time - 0.35 || t > time + 0.7);
  }

  // Jumps off the biggest hits, clearing the turns around each.
  const air = Math.max(1, Math.round(0.5 / step / (SLOTS / 2))) * (period / 2);
  const run = Math.max(0.25, (half + 0.8) / speed), land = Math.max(0.3, (half + 1.6) / speed);
  const hits = [...found.values()]
    .filter((c) => c.place === 0 && c.strength > 0.55 && c.low > 0.45)
    .sort((a, b) => b.strength + b.low - a.strength - a.low)
    .map((c) => timeOf(c.slot));
  const jumps = [];
  let wanted = Math.round((JUMPS[level] * (end - start)) / 60);
  for (const time of hits) {
    if (!wanted) break;
    if (time < opening + run || time + air + land > close) continue;
    if (jumps.some((j) => Math.abs(j - time) < 8) || crowns.some((c) => c > time - 2 && c < time + air + 2)) continue;
    turns = turns.filter((t, i) => i === 0 || t === close || t <= time - run || t >= time + air + land);
    jumps.push(time);
    wanted -= 1;
  }

  // A straight has a longest length, so a long quiet stretch gets a turn or two.
  const marks = [start, ...turns, end];
  const extra = [];
  for (let i = 1; i < marks.length; i++) {
    const parts = Math.ceil((marks[i] - marks[i - 1]) / period / LONGEST);
    for (let k = 1; k < parts; k++) extra.push(marks[i - 1] + ((marks[i] - marks[i - 1]) * k) / parts);
  }
  turns = [...turns, ...extra].sort((a, b) => a - b).slice(0, MOST_TURNS);

  // Straights, in beats from `start`.
  const beatOf = (time) => tidy((time - start) / period);
  const corners = [0, ...turns.map(beatOf), beatOf(end)];
  const track = corners.slice(1).map((b, i) => ({ b: tidy(b - corners[i]) }));
  const place = (time) => {
    const beat = beatOf(time);
    let i = 0;
    while (i < track.length - 1 && corners[i + 1] <= beat) i++;
    return [track[i], tidy(beat - corners[i])];
  };
  for (const time of jumps) {
    const [segment, at] = place(time);
    segment.jump = [at, tidy(air / period)];
  }
  for (const time of crowns) {
    const [segment, at] = place(time);
    segment.lantern = at;
  }
  // Ten gems at even steps, moved off the corners.
  for (let k = 0; k < 10; k++) {
    const [segment, at] = place(opening + span * ((k + 0.5) / 10));
    const edge = Math.min(0.15 / period, segment.b / 2);
    const gem = tidy(Math.max(edge, Math.min(segment.b - edge, at)));
    segment.gem = segment.gem == null ? gem : [].concat(segment.gem, gem);
  }

  return {
    bpm: song.bpm, speed, width, seed, difficulty: level + 1, from: start,
    track: track.map((s) => (s.gem == null && s.jump == null && s.lantern == null ? s.b : s)),
  };
}
