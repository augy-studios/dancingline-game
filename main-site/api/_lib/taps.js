// Tap maps in the database: what api/levels.js and api/admin/sounds.js both use.

import { HttpError } from "./http.js";
import { notYet } from "./made.js";
import { rest } from "./supabase.js";
import { cleanTaps, MOST_TAPS } from "../../js/made/taps.js";

const TABLE = "dancingline_tap_maps";
const RANK = { admin: 0, player: 1, auto: 2 };

export const isTrack = (name) => typeof name === "string" && /^[a-z0-9][a-z0-9-]{0,59}$/.test(name);
export const trackFilter = (name) => `track=eq.${name}`;
export const songFilter = (id) => `song_id=eq.${id}`;

export const unavailable = () => new HttpError(503, "no_taps", "Tap maps aren't available yet.");

// Runs work that needs migration 006, and says so plainly when it isn't there.
export async function needsTaps(work) {
  try {
    return await work();
  } catch (err) {
    throw notYet(err) ? unavailable() : err;
  }
}

// The tap map as it will be stored, or a 400.
export function checkedTaps(value, seconds) {
  const bad = () => new HttpError(400, "bad_taps", "That tap map is empty or broken.");
  if (!Array.isArray(value) || value.length > MOST_TAPS || !value.every((t) => Number.isFinite(t))) throw bad();
  const taps = cleanTaps(value, Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 600.5) : 600.5);
  if (!taps.length) throw bad();
  return taps;
}

// Every map for one song or track, an admin's first, then a player's, then an automatic one. No key hashes.
export async function mapsFor(filter) {
  const rows = await needsTaps(() => rest(`${TABLE}?${filter}&select=id,source,by_name,taps,created_at&order=created_at.desc&limit=20`));
  return [...(rows ?? [])].sort((a, b) => RANK[a.source] - RANK[b.source]);
}

// Puts a new map in the place of the ones `old` picks out. The new one goes in first.
export async function replaceMap(old, row) {
  await needsTaps(async () => {
    const before = await rest(`${TABLE}?${old}&select=id`);
    await rest(TABLE, { method: "POST", body: { ...row, created_at: new Date().toISOString() } });
    for (const { id } of before ?? []) await rest(`${TABLE}?id=eq.${id}`, { method: "DELETE" });
  });
}
