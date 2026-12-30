// Difficulty, and leaderboard points for a checked run. Shared by the page and the server.

import { compileLevel } from "./level.js";

// Difficulty is worked out from how often the level asks for a tap, never set by hand.
export function tapsPerSecond(def) {
  const beats = def.track.reduce((sum, s) => sum + (s.b ?? s), 0);
  // Air taps count only when they fall in a flight, which the compiled level knows
  const air = def.made?.air?.length ? compileLevel(def).airTaps.length : 0;
  return (def.track.length - 1 + air) / ((beats * 60) / def.bpm);
}

// 1, the easiest, at 0.6 taps a second or fewer, up to 10, the hardest, at 3.1 or more
export const difficultyFor = (rate) => Math.max(1, Math.min(10, Math.round(1 + (9 * (rate - 0.6)) / 2.5)));
export const difficultyOf = (def) => difficultyFor(tapsPerSecond(def));

// 1 for difficulty 1, up to 2 for difficulty 10
export const multiplier = (def) => 1 + (difficultyOf(def) - 1) / 9;

// `score` comes from checkRun(): { best, gems, lanterns }.
export function pointsFor(def, score) {
  const base = score.best * 10 + score.gems * 50 + score.lanterns * 100 + (score.best === 100 ? 500 : 0);
  return Math.round(base * multiplier(def));
}
