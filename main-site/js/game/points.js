// Difficulty, and leaderboard points for a checked run. Shared by the page and the server.

import { compileLevel } from "./level.js";

// Difficulty is worked out from how often the level asks for a tap and how wide its path is.
export function tapsPerSecond(def) {
  const beats = def.track.reduce((sum, s) => sum + (s.b ?? s), 0);
  // Air taps count only when they fall in a flight, which the compiled level knows
  const air = def.made?.air?.length ? compileLevel(def).airTaps.length : 0;
  return (def.track.length - 1 + air) / ((beats * 60) / def.bpm);
}

// The usual width of the path, each straight counted by how long it lasts
export function pathWidth(def) {
  let wide = 0, beats = 0;
  for (const s of def.track) {
    const b = s.b ?? s;
    wide += b * (s.w || def.width || NORMAL);
    beats += b;
  }
  return wide / beats;
}

const NORMAL = 3; // the width at which only the taps count
// 1, the easiest, at 0.6 taps a second or fewer, up to 10, the hardest, at 3.15 or more.
// A path four times as narrow counts as twice the taps.
export const difficultyFor = (rate, width = NORMAL) => Math.max(1, Math.min(10, Math.round(1 + (9 * (rate * Math.sqrt(NORMAL / width) - 0.6)) / 2.55)));
// A built-in level can set its own with `difficulty`, where the count gets it wrong.
export const difficultyOf = (def) => (!def.made && def.difficulty) || difficultyFor(tapsPerSecond(def), pathWidth(def));
// Easiest first, and of two as hard the one with the wider path
export const easierFirst = (a, b) => difficultyOf(a) - difficultyOf(b) || pathWidth(b) - pathWidth(a) || tapsPerSecond(a) - tapsPerSecond(b);

// 1 for difficulty 1, up to 2 for difficulty 10
export const multiplier = (def) => 1 + (difficultyOf(def) - 1) / 9;

// `score` comes from checkRun(): { best, gems, lanterns }.
export function pointsFor(def, score) {
  const base = score.best * 10 + score.gems * 50 + score.lanterns * 100 + (score.best === 100 ? 500 : 0);
  return Math.round(base * multiplier(def));
}
