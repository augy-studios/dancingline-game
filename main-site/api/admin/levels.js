// Admins only. Shared levels: the ones waiting to be published, the reported, the published (official) and the newest.
// GET  ?show=review|reported|official|new -> { levels: [{ id, name, maker, opens, version, official, official_at,
//        review, review_at, created_at, updated_at, opened_at, reports: [{ reason, note, created_at }] }] }
// POST { id, action: "approve", version } -> { ok }, for the version that was looked at
// POST { id, action: "decline", note }    -> { ok }
// POST { id, action: "unofficial" | "keep" | "delete" } -> { ok }
//
// With ?paths=1, new paths for parts of official levels (see _lib/paths.js):
// GET   -> { paths: [{ id, level, from_beat, to_beat, turns, taps, note, status, by_user, created_at }] }
// POST  { level, from_beat, to_beat, turns, taps, note } -> { ok }
// PATCH { id, status: "new" | "done" | "dropped" } -> { ok }

import { endpoint, HttpError } from "../_lib/http.js";
import { requireAdmin } from "../_lib/auth.js";
import { dropSong, songInUse } from "../_lib/made.js";
import { addPath, listPaths, setStatus } from "../_lib/paths.js";
import { rest } from "../_lib/supabase.js";
import { isLevelId, MOST_NOTE } from "../../js/made/shared.js";

const LISTS = {
  review: "review=eq.waiting&order=review_at.asc,id.asc",
  reported: "reports=gt.0&order=reports.desc,created_at.desc",
  official: "official=is.true&order=official_at.asc,id.asc",
  new: "order=created_at.desc",
};
const COLUMNS = "id,name,maker,opens,version,official,official_at,review,review_at,created_at,updated_at,opened_at," +
  "open_reports:dancingline_reports(reason,note,created_at)";

async function closeReports(id) {
  await rest(`dancingline_reports?level_id=eq.${id}&closed_at=is.null`, { method: "PATCH", body: { closed_at: new Date().toISOString() } });
}

// Only a level that is still waiting, and hasn't changed since the admin looked at it.
async function decide(path, change) {
  const rows = await rest(`${path}&review=eq.waiting`, { method: "PATCH", prefer: "return=representation", body: change });
  if (!rows?.length) throw new HttpError(409, "changed", "This level was changed or taken back meanwhile. Look at it again.");
}

const ACTIONS = {
  async approve(path, row, id, { version }) {
    if (!Number.isInteger(version)) throw new HttpError(400, "bad_version");
    await decide(`${path}&version=eq.${version}`, { official: true, official_at: new Date().toISOString(), review: null, review_at: null, review_note: "" });
  },
  decline(path, row, id, { note }) {
    const why = Array.from(String(note ?? "").slice(0, 2000).replace(/[\u0000-\u001f\u007f-\u009f\p{Cs}]+/gu, " ").trim()).slice(0, MOST_NOTE).join("");
    return decide(path, { review: "declined", review_at: new Date().toISOString(), review_note: why });
  },
  async unofficial(path) {
    // The 90 days start again, so it isn't cleared out at once.
    await rest(path, { method: "PATCH", body: { official: false, official_at: null, opened_at: new Date().toISOString() } });
  },
  keep: (path, row, id) => closeReports(id),
  async delete(path, row) {
    await rest(path, { method: "DELETE" });
    if (row.song_id && !(await songInUse(row.song_id))) await dropSong(row.song_id);
  },
};

export default endpoint({
  async GET({ req, res }) {
    await requireAdmin(req);
    res.setHeader("Cache-Control", "no-store");
    if (req.query?.paths) return listPaths();
    const show = req.query?.show ?? "review";
    if (!Object.hasOwn(LISTS, show)) throw new HttpError(400, "bad_list");
    const rows = await rest(`dancingline_levels?select=${COLUMNS}&open_reports.closed_at=is.null&${LISTS[show]}&limit=200`);
    return { levels: rows.map(({ open_reports, ...level }) => ({ ...level, reports: open_reports ?? [] })) };
  },
  async POST({ req, body }) {
    const user = await requireAdmin(req);
    if (req.query?.paths) return addPath(body, user);
    const { id, action } = body;
    if (!isLevelId(id)) throw new HttpError(400, "bad_id");
    if (!Object.hasOwn(ACTIONS, action)) throw new HttpError(400, "bad_action");
    const path = `dancingline_levels?id=eq.${id}`;
    const rows = await rest(`${path}&select=official,song_id&limit=1`);
    if (!rows?.[0]) throw new HttpError(404, "gone", "That level is already gone.");
    await ACTIONS[action](path, rows[0], id, body);
    return { ok: true };
  },
  async PATCH({ req, body }) {
    await requireAdmin(req);
    if (!req.query?.paths) throw new HttpError(400, "bad_action");
    return setStatus(body);
  },
});
