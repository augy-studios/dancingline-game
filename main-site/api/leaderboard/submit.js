// POST /api/leaderboard/submit  { name, report }
//   -> { name, level, points, improved, best_score, rank, total, levels, total_rank }
// The run is replayed here and the points are worked out from the replay.
// points and improved are about this run and its level; best_score and rank
// are the best-run board; total, levels and total_rank are the total board.

import { createHash } from "node:crypto";
import { endpoint, HttpError } from "../_lib/http.js";
import { cleanName } from "../_lib/names.js";
import { rest, rpc, UpstreamError } from "../_lib/supabase.js";
import { checkRun } from "../../js/game/check-run.js";
import { compileLevel } from "../../js/game/level.js";
import { pointsFor } from "../../js/game/points.js";
import { LEVELS } from "../../js/levels/index.js";
import { toDef } from "../../js/made/format.js";
import { isLevelId } from "../../js/made/shared.js";

const MAX_BYTES = 32 * 1024;
const MAX_LEGS = 60; // each leg can cost a full replay of the level
const SHORT_RUN = 8; // fewer taps than this can honestly match another player's

const COMPILED = new Map(LEVELS.map((def) => [def.id, compileLevel(def)]));

const UNVERIFIED = "This run couldn't be verified, so it can't go on the leaderboard.";

const malformed = () => new HttpError(400, "malformed", UNVERIFIED);

// A player-made level counts once an admin has made it official.
async function officialLevel(id) {
  if (!isLevelId(id)) return null;
  const rows = await rest(`dancingline_levels?id=eq.${id}&official=is.true&select=data&limit=1`);
  return rows?.[0] ? compileLevel(toDef(rows[0].data, { id })) : null;
}

// Replays the report. Returns the level and score, or throws the refusal.
async function verify(report) {
  let level, check;
  try {
    if (!report || typeof report !== "object") throw malformed();
    if (Buffer.byteLength(JSON.stringify(report)) > MAX_BYTES) {
      throw new HttpError(413, "too_big", "This run is too large to submit.");
    }
    level = COMPILED.get(report.level) ?? (await officialLevel(report.level));
    if (!level) throw new HttpError(400, "bad_level", "That level isn't on the leaderboard.");
    if (Array.isArray(report.legs) && report.legs.length > MAX_LEGS) {
      throw new HttpError(409, "too_long", "This run has too many revives to submit.");
    }
    check = checkRun(level, report);
  } catch (err) {
    // A database fault isn't the run's fault: the page keeps it and sends it later.
    throw err instanceof HttpError || err instanceof UpstreamError ? err : malformed();
  }
  if (check.reason === "malformed") throw malformed();
  if (!check.ok) throw new HttpError(409, check.reason, UNVERIFIED);
  return { level, score: check.score };
}

// Identifies the play itself, so a copied run can't go in under a second name.
function runHash(level, legs, name) {
  const parts = [level, legs.map((l) => [l.from, l.taps])];
  if (legs.reduce((n, l) => n + l.taps.length, 0) < SHORT_RUN) parts.push(name.toLowerCase());
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

export default endpoint("POST", async ({ body }) => {
  const name = cleanName(body.name);
  const { level, score } = await verify(body.report);
  const points = pointsFor(level.def, score);
  if (!(points > 0)) throw new HttpError(409, "no_points", "This run has no points yet.");

  // Only the checked fields are stored.
  const id = level.def.id;
  const legs = body.report.legs.map(({ from, taps, ms }) => ({ from, taps, ms }));

  const [row] = (await rpc("dancingline_submit", {
    p_name: name,
    p_level: id,
    p_points: points,
    p_progress: score.best,
    p_gems: score.gems,
    p_lanterns: score.lanterns,
    p_revives: legs.length - 1,
    p_run_hash: runHash(id, legs, name),
    p_report: { level: id, flags: [], legs },
  })) ?? [];

  if (row?.status === "already_submitted") {
    throw new HttpError(409, "already_submitted", "That run is already on the leaderboard under another name.");
  }
  if (row?.status !== "ok") throw new HttpError(500, "server", "Could not submit.");

  return {
    name,
    level: id,
    points,
    improved: row.improved,
    best_score: row.best_score,
    rank: Number(row.rank),
    total: Number(row.total),
    levels: row.levels,
    total_rank: Number(row.total_rank),
  };
});
