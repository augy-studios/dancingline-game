// GET /api/leaderboard?board=best|total
//   best  (default) -> { board, entries: [{ rank, name, score, level }] }
//   total           -> { board, entries: [{ rank, name, total, levels }] }
// Public, no login, one row per name, cached briefly at the edge.

import { endpoint, HttpError } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";

const LIMIT = 100;

// The orders must match the ranking in dancingline_submit.
const BOARDS = {
  best: {
    query: `dancingline_leaderboard_best?select=name,points,level&order=points.desc,created_at.asc,id.asc&limit=${LIMIT}`,
    row: (r) => ({ name: r.name, score: r.points, level: r.level }),
  },
  total: {
    query: `dancingline_leaderboard_total?select=name,total,levels&order=total.desc,last_at.asc,last_id.asc&limit=${LIMIT}`,
    row: (r) => ({ name: r.name, total: Number(r.total), levels: r.levels }),
  },
};

export default endpoint("GET", async ({ req, res }) => {
  const board = req.query?.board ?? "best";
  if (board !== "best" && board !== "total") throw new HttpError(400, "bad_board", "board is best or total.");
  const spec = BOARDS[board];

  const rows = await rest(spec.query);
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=30, stale-while-revalidate=60");
  return { board, entries: (rows ?? []).map((r, i) => ({ rank: i + 1, ...spec.row(r) })) };
});
