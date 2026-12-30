// Admins only. The songs and effects in the private bucket.
// GET         -> { sounds: [{ name, bytes, updated_at }] }: every file there, and null for one the game wants
// GET ?play=  -> { url } that plays one file for ten minutes
// POST { name } -> { upload_url }, where the page then PUTs the MP3.
// DELETE ?name= -> { ok }, for tracks that neither the game nor a shared level uses
// Songs players let others use, and tap maps:
// GET ?songs=1            -> { songs: [{ id, title, artist, seconds, bytes, created_at, approved_at, levels, maps }] }
// GET ?songs=1&play=<id>  -> { url }
// GET ?taps=<song id> or ?track=<name> -> { maps: [{ id, source, by_name, taps, created_at }] }
// POST { action: "taps", song or track, taps } -> { ok }, saved as the admin's
// POST { action: "approve" | "takeback", id }  -> { ok }
// DELETE ?song=<id>       -> { ok }, when no level uses it
// Files go straight to storage: some are too big to pass through a function.

import { endpoint, HttpError } from "../_lib/http.js";
import { requireAdmin } from "../_lib/auth.js";
import { dropSong, isSongId, notYet, songFile } from "../_lib/made.js";
import { checkedTaps, isTrack, mapsFor, needsTaps, replaceMap, songFilter, trackFilter } from "../_lib/taps.js";
import { deleteFile, listFiles, playAddress, rest, uploadAddress } from "../_lib/supabase.js";
import { SOUND_FILES } from "../../js/sound-files.js";

const BUCKET = "dancingline-audio";

function checked(name) {
  if (typeof name !== "string" || name.length > 60 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
    throw new HttpError(400, "bad_name", "A track's name is made of small letters, numbers and dashes.");
  }
  // Those are the songs of shared levels, looked after on the Levels tab.
  if (name.startsWith("made-")) throw new HttpError(400, "bad_name", "A track's name can't start with made-.");
  return name;
}

function songId(id) {
  if (!isSongId(id)) throw new HttpError(400, "bad_id");
  return id;
}

async function songRow(id) {
  const rows = await needsTaps(() => rest(`dancingline_songs?id=eq.${songId(id)}&select=id,open,seconds&limit=1`));
  if (!rows?.[0]) throw new HttpError(404, "gone", "That song is already gone.");
  return rows[0];
}

async function openSongs() {
  const rows = await needsTaps(() => rest("dancingline_songs?open=is.true&ready=is.true&order=created_at.desc&limit=200" +
    "&select=id,title,artist,seconds,bytes,created_at,approved_at,used:dancingline_levels(id),maps:dancingline_tap_maps(source,by_name)"));
  return { songs: (rows ?? []).map(({ used, maps, ...song }) => ({ ...song, levels: used?.length ?? 0, maps: maps ?? [] })) };
}

async function mapsOf({ taps, track }) {
  if (track !== undefined) return { maps: await mapsFor(trackFilter(checked(track))) };
  return { maps: await mapsFor(songFilter(songId(taps))) };
}

async function act(body) {
  if (body.action === "taps") {
    let filter, row, seconds;
    if (body.track !== undefined) {
      const track = checked(body.track);
      if (!isTrack(track)) throw new HttpError(400, "bad_name");
      [filter, row] = [trackFilter(track), { track }];
    } else {
      seconds = (await songRow(body.song)).seconds;
      [filter, row] = [songFilter(body.song), { song_id: body.song }];
    }
    await replaceMap(`${filter}&source=eq.admin`, { ...row, source: "admin", taps: checkedTaps(body.taps, seconds) });
    return { ok: true };
  }
  if (body.action !== "approve" && body.action !== "takeback") throw new HttpError(400, "bad_action");
  const song = await songRow(body.id);
  const approve = body.action === "approve";
  if (approve && !song.open) throw new HttpError(409, "not_open", "Its uploader has stopped sharing that song.");
  await needsTaps(() => rest(`dancingline_songs?id=eq.${song.id}`, {
    method: "PATCH", body: approve ? { approved_at: new Date().toISOString() } : { approved_at: null },
  }));
  return { ok: true };
}

// Players' levels may play any track.
async function unplayed(track) {
  let used;
  try {
    used = await rest(`dancingline_levels?data->song->>track=eq.${track}&select=id&limit=50`);
  } catch (err) {
    if (!notYet(err)) throw err;
  }
  if (used?.length) throw stillPlayed(used.length, "Delete them first.");
}

const stillPlayed = (n, then) => new HttpError(409, "in_use", `${n} shared ${n === 1 ? "level uses" : "levels use"} that song. ${then}`);

async function deleteSong(id) {
  await songRow(id);
  const used = await rest(`dancingline_levels?song_id=eq.${id}&select=id&limit=50`);
  if (used?.length) throw stillPlayed(used.length, "Delete them first, or take the song back.");
  await dropSong(id, { always: true });
  return { ok: true };
}

export default endpoint({
  async GET({ req, res }) {
    await requireAdmin(req);
    res.setHeader("Cache-Control", "no-store");
    if (req.query?.songs !== undefined) {
      if (req.query.play === undefined) return openSongs();
      return { url: await playAddress(BUCKET, songFile(songId(req.query.play)), 600) };
    }
    if (req.query?.taps !== undefined || req.query?.track !== undefined) return mapsOf(req.query);
    if (req.query?.play !== undefined) return { url: await playAddress(BUCKET, `${checked(req.query.play)}.mp3`, 600) };
    const files = new Map((await listFiles(BUCKET)).map((f) => [f.name, f]));
    const others = [...files.keys()].filter((n) => n.endsWith(".mp3")).map((n) => n.slice(0, -4)).filter((n) => !SOUND_FILES.includes(n) && !n.startsWith("made-")).sort();
    // Which tracks have a tap map. Left out while the database can't say.
    let tapped = [];
    try {
      tapped = [...new Set((await rest("dancingline_tap_maps?track=not.is.null&select=track")).map((r) => r.track))];
    } catch (err) {
      console.error(err.message);
    }
    return {
      tapped,
      sounds: [...SOUND_FILES, ...others].map((name) => {
        const f = files.get(`${name}.mp3`);
        return { name, bytes: f?.metadata?.size ?? null, updated_at: f?.updated_at ?? null };
      }),
    };
  },
  async POST({ req, body }) {
    await requireAdmin(req);
    if (body.action !== undefined) return act(body);
    return { upload_url: await uploadAddress(BUCKET, `${checked(body.name)}.mp3`) };
  },
  async DELETE({ req }) {
    await requireAdmin(req);
    if (req.query?.song !== undefined) return deleteSong(req.query.song);
    const name = checked(req.query?.name);
    if (SOUND_FILES.includes(name)) throw new HttpError(400, "in_use", "The game uses that one. Replace it instead.");
    await unplayed(name);
    await deleteFile(BUCKET, `${name}.mp3`);
    try {
      await rest(`dancingline_tap_maps?${trackFilter(name)}`, { method: "DELETE" });
    } catch (err) {
      console.error(err.message);
    }
    return { ok: true };
  },
});
