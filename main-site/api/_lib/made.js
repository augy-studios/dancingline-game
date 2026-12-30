// Shared levels and their songs: what api/levels.js and api/admin/levels.js both use.

import { deleteFile, rest } from "./supabase.js";

export const BUCKET = "dancingline-audio";
export const songFile = (songId) => `made-${songId}.mp3`;
export const isSongId = (id) => typeof id === "string" && /^[a-z0-9]{10}$/.test(id);

export async function songInUse(songId) {
  const rows = await rest(`dancingline_levels?song_id=eq.${songId}&select=id&limit=1`);
  return Boolean(rows?.length);
}

// The row goes first: the database keeps it if a level has just taken the song up.
export async function dropSong(songId) {
  try {
    const gone = await rest(`dancingline_songs?id=eq.${songId}`, { method: "DELETE", prefer: "return=representation" });
    if (gone?.length) await deleteFile(BUCKET, songFile(songId));
  } catch (err) {
    console.error(err.message);
  }
}
