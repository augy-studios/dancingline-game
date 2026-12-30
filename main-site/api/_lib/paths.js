// New paths for parts of levels, tapped by an admin (table dancingline_paths).
// Kept here as api/admin/levels.js?paths=1, so no new function is needed.

import { HttpError } from "./http.js";
import { rest } from "./supabase.js";
import { LEVELS } from "../../js/levels/index.js";
import { toDef, clean } from "../../js/made/format.js";
import { isLevelId } from "../../js/made/shared.js";

const TABLE = "dancingline_paths";
const COLUMNS = "id,level,from_beat,to_beat,turns,taps,note,status,by_user,created_at,updated_at";
const STATUS = ["new", "done", "dropped"];
const MOST = 1200;

const bad = (message) => new HttpError(400, "bad_path", message);

// A plain answer while the table isn't there yet
async function ask(path, options) {
  try {
    return await rest(path, options);
  } catch (err) {
    if (/PGRST205|42P01/.test(err.message)) {
      throw new HttpError(503, "not_set_up", "The paths table isn't in the database yet. Run migrations/006 in Supabase.");
    }
    throw err;
  }
}

// The level's first and last beat
async function span(id) {
  let def = LEVELS.find((l) => l.id === id);
  if (!def && isLevelId(id)) {
    const rows = await rest(`dancingline_levels?id=eq.${id}&official=is.true&select=data&limit=1`);
    if (rows?.[0]) def = toDef(clean(rows[0].data), { id });
  }
  if (!def) throw bad("That level isn't one of the official ones.");
  const start = def.start ?? 0;
  return [start, def.track.reduce((sum, s) => sum + (s.b ?? s), start)];
}

function numbers(list, low, high, what) {
  if (!Array.isArray(list) || list.length > MOST) throw bad(`Send up to ${MOST} ${what}.`);
  return list.map((v, i) => {
    if (typeof v !== "number" || !Number.isFinite(v) || v < low || v > high || (i && !(v > list[i - 1]))) {
      throw bad(`The ${what} have to be in order and inside the section.`);
    }
    return Math.round(v * 1000) / 1000;
  });
}

export async function listPaths() {
  return { paths: await ask(`${TABLE}?select=${COLUMNS}&order=created_at.desc,id.desc&limit=300`) };
}

export async function addPath(body, user) {
  const { level, from_beat: from, to_beat: to } = body;
  if (typeof level !== "string") throw bad("Which level is it for?");
  const [start, end] = await span(level);
  if (![from, to].every(Number.isFinite) || from < start - 0.001 || to > end + 0.001 || !(to > from)) throw bad("The section isn't inside the level.");
  const note = typeof body.note === "string" ? body.note.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").trim() : "";
  if (note.length > 500) throw bad("Keep the note to 500 characters.");
  const row = {
    level, from_beat: from, to_beat: to,
    turns: numbers(body.turns, from - 0.001, to + 0.001, "turns"),
    taps: numbers(body.taps, 0, 3600, "taps"),
    note, by_user: user.username,
  };
  await ask(TABLE, { method: "POST", body: row });
  return { ok: true };
}

export async function setStatus({ id, status }) {
  if (!Number.isSafeInteger(id) || id < 1) throw bad("That path isn't there.");
  if (!STATUS.includes(status)) throw bad("That isn't a status.");
  const rows = await ask(`${TABLE}?id=eq.${id}&select=id&limit=1`);
  if (!rows?.[0]) throw new HttpError(404, "gone", "That path is already gone.");
  await ask(`${TABLE}?id=eq.${id}`, { method: "PATCH", body: { status, updated_at: new Date().toISOString() } });
  return { ok: true };
}
