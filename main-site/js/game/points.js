// Leaderboard points for a checked run. Shared by the page and the server.

export const multiplier = (def) => 1 + (def.difficulty - 1) * 0.25;

// `score` comes from checkRun(): { best, gems, lanterns }.
export function pointsFor(def, score) {
  const base = score.best * 10 + score.gems * 50 + score.lanterns * 100 + (score.best === 100 ? 500 : 0);
  return Math.round(base * multiplier(def));
}
