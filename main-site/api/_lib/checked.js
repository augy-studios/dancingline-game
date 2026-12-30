// The checks a level and its song pass before they are stored: a save and a sent change alike.

import { HttpError } from "./http.js";
import { BUCKET, isListed, isSongId, songFile, songInUse, trackNames } from "./made.js";
import { cleanName } from "./names.js";
import { isAdmin } from "./owner.js";
import { readFile, rest } from "./supabase.js";
import { MAX_MP3, sniffType } from "../../js/editor/music.js";
import { clean, onSite, tryOut } from "../../js/made/format.js";
import { hasRudeWord } from "../../js/word-filter.js";

const MAX_DATA = 220 * 1024; // the database's limit

export const noSong = () => new HttpError(400, "song_missing", "The level's song isn't on the server. Upload it again.");

// The level as it will be stored: cleaned, playable and politely named.
export function checkedLevel(value) {
  let data;
  try {
    data = clean(value);
    // Half a surrogate pair can't go into the database.
    data.name = data.name.replace(/\p{Cs}/gu, "").trim() || "My level";
    data.maker = data.maker.replace(/\p{Cs}/gu, "").trim();
    tryOut(data);
  } catch (err) {
    const known = err.code === "bad_level";
    throw new HttpError(400, "bad_level", known ? err.message : "This level is broken and can't be saved.",
      known && err.beat != null ? { beat: err.beat } : undefined);
  }
  if (hasRudeWord(data.name)) throw new HttpError(400, "rude_name", "Pick a different level name.");
  if (data.maker) data.maker = cleanName(data.maker);
  // The database counts the spaces it puts after commas and colons.
  if (Buffer.byteLength(JSON.stringify(data).replace(/[,:]/g, "$& ")) > MAX_DATA) {
    throw new HttpError(400, "bad_level", "This level is too big to save. Take some things out.");
  }
  return data;
}

// A song of the site needs no upload. A built-in level's always counts, another track has to be there still.
export async function checkOurs(song) {
  if (song.track && !(await trackNames()).includes(song.track)) throw new HttpError(400, "song_missing", "That song isn't on the site any more.");
}

// The song is on the site, or it is in the bucket, is an MP3 of allowed size, and is the account's, already shared or listed.
export async function checkSong(req, wanted, user) {
  if (onSite(wanted)) return checkOurs(wanted);
  const songId = wanted.id;
  if (!isSongId(songId)) throw noSong();
  const rows = await rest(`dancingline_songs?id=eq.${songId}&select=owner_id,ready&limit=1`);
  const song = rows?.[0];
  if (!song || (song.owner_id !== user.id && !(await songInUse(songId)) && !(await isListed(songId)) && !(await isAdmin(req)))) throw noSong();
  if (song.ready) return;
  const found = await readFile(BUCKET, songFile(songId));
  if (!found) throw noSong();
  if (found.data.length > MAX_MP3 || sniffType(found.data) !== "mp3") {
    throw new HttpError(400, "bad_song", "The song has to be an MP3 of up to 5 MB.");
  }
  await rest(`dancingline_songs?id=eq.${songId}`, { method: "PATCH", body: { ready: true } });
}
