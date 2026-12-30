// Shared levels and their songs: what api/levels.js and api/admin/levels.js both use.

import { deleteFile, listFiles, rest } from "./supabase.js";
import { isTrackName } from "../../js/sound-files.js";

export const BUCKET = "dancingline-audio";
export const songFile = (songId) => `made-${songId}.mp3`;
export const isSongId = (id) => typeof id === "string" && /^[a-z0-9]{10}$/.test(id);

// True for an answer that says a table or column from migration 006 isn't there.
export const notYet = (err) => /PGRST20[045]|42703|42P01/.test(err?.message ?? "");

// Songs with these filters, or none while the database can't say.
async function marked(songId, filter) {
  try {
    const rows = await rest(`dancingline_songs?id=eq.${songId}&${filter}&select=id&limit=1`);
    return Boolean(rows?.length);
  } catch (err) {
    if (notYet(err)) return false;
    throw err;
  }
}

// A song its uploader lets others use, and an admin has approved.
export const isListed = (songId) => marked(songId, "open=is.true&approved_at=not.is.null");

export async function songInUse(songId) {
  const rows = await rest(`dancingline_levels?song_id=eq.${songId}&select=id&limit=1`);
  return Boolean(rows?.length);
}

// The names of the tracks in the bucket, without what players uploaded.
export async function trackNames() {
  return (await listFiles(BUCKET)).map((f) => f.name).filter((n) => n.endsWith(".mp3")).map((n) => n.slice(0, -4)).filter(isTrackName);
}

// The levels with a waiting change that plays this song.
export async function songWaiting(songId) {
  try {
    const rows = await rest(`dancingline_edits?song_id=eq.${songId}&status=eq.waiting&select=level_id&limit=30`);
    return (rows ?? []).map((r) => r.level_id);
  } catch (err) {
    if (notYet(err)) return [];
    throw err;
  }
}

// The row goes first: the database keeps it if a level has just taken the song up.
// A song others may use stays, unless `always`.
export async function dropSong(songId, { always = false } = {}) {
  try {
    if (!always && ((await marked(songId, "open=is.true&ready=is.true")) || (await songWaiting(songId)).length)) return;
    const gone = await rest(`dancingline_songs?id=eq.${songId}`, { method: "DELETE", prefer: "return=representation" });
    if (gone?.length) await deleteFile(BUCKET, songFile(songId));
  } catch (err) {
    console.error(err.message);
  }
}
