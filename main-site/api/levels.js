// Player-made levels shared by a short link. Playing them needs no account: whoever saved a
// level keeps a random key on their device, sent as "x-maker-key", and only its hash is stored.
//
// GET    ?id=          -> { id, data, maker, official, version, song_url }
// GET    ?official=1   -> { levels: [{ id, data, maker, version }] }, oldest official first
// GET    ?song=<id>    -> the MP3, when a level uses it, it is listed or the key made it
// GET    ?songs=1      -> { songs: [{ id, title, artist, seconds, bpm, taps }], tracks: [name] with a tap map }
// GET    ?taps=<id>    -> { taps, source } for a listed song, or one the key made
// GET    ?track=<name> -> { taps, source } for one of the site's tracks
// POST   { action: "song", bytes, agreed: true } -> { id, upload_url }, where the page then PUTs the MP3
// POST   { action: "save", id?, data }           -> { id, version, data }
// POST   { action: "report", id, reason, note }  -> { ok }
// POST   { action: "taps", song, taps, source: "player" | "auto", name } -> { ok }, for the uploader
// POST   { action: "open", song, open, agreed, title, artist, seconds, bpm } -> { open, approved }
// A signed-in admin may use every uploaded song.
// DELETE ?id=          -> { ok }, for the maker

import { createHash, randomInt } from "node:crypto";
import { endpoint, HttpError, limit } from "./_lib/http.js";
import { cleanName } from "./_lib/names.js";
import { BUCKET, dropSong, isListed, isSongId, songFile, songInUse } from "./_lib/made.js";
import { checkedTaps, isTrack, mapsFor, needsTaps, replaceMap, songFilter, trackFilter } from "./_lib/taps.js";
import { requireAdmin } from "./_lib/auth.js";
import { readFile, rest, rpc, uploadAddress } from "./_lib/supabase.js";
import { MAX_MP3, sniffType } from "../js/editor/music.js";
import { clean, toDef, tryOut } from "../js/made/format.js";
import { ID_ALPHABET, ID_LENGTH, isLevelId, MOST_NOTE, REASONS } from "../js/made/shared.js";
import { hasRudeWord } from "../js/word-filter.js";

const MAX_DATA = 220 * 1024; // the database's limit
// The platform can't send a bigger reply than 4.5 MB.
const MAX_LIST = 4_000_000;

const gone = () => new HttpError(404, "gone", "This level is gone. It may have been taken down, or nobody opened it for 90 days.");
const noSong = () => new HttpError(400, "song_missing", "The level's song isn't on the server. Upload it again.");
const officialNow = () => new HttpError(403, "official", "This level is official now, so it can't be changed or taken down.");
const notYours = () => new HttpError(403, "not_yours", "Only the device that shared this level can change it.");

const sha256 = (text) => createHash("sha256").update(text).digest("hex");
const randomText = (alphabet, length) => Array.from({ length }, () => alphabet[randomInt(alphabet.length)]).join("");

// The hash of the maker's key, or null without one.
function keyOf(req) {
  const key = String(req.headers?.["x-maker-key"] ?? "");
  return /^[A-Za-z0-9_-]{32,64}$/.test(key) ? sha256(key) : null;
}

function needKey(req) {
  const hash = keyOf(req);
  if (!hash) throw new HttpError(400, "no_key", "This device has no key for sharing. Reload the page and try again.");
  return hash;
}

// A signed-in admin's request.
async function isAdmin(req) {
  try {
    await requireAdmin(req);
    return true;
  } catch (err) {
    if (err instanceof HttpError) return false;
    throw err;
  }
}

async function ownSong(req, songId) {
  const hash = keyOf(req);
  if (!hash) return false;
  const rows = await rest(`dancingline_songs?id=eq.${songId}&key_hash=eq.${hash}&select=id&limit=1`);
  return Boolean(rows?.length);
}

// Adds a row under a new random id and returns the id.
async function insert(table, alphabet, length, row) {
  for (let tries = 0; ; tries++) {
    const id = randomText(alphabet, length);
    try {
      await rest(table, { method: "POST", body: { id, ...row } });
      return id;
    } catch (err) {
      if (tries >= 3 || !err.message.startsWith("supabase 409")) throw err;
    }
  }
}

async function levelRow(id, columns) {
  if (!isLevelId(id)) return null;
  const rows = await rest(`dancingline_levels?id=eq.${id}&select=${columns}&limit=1`);
  return rows?.[0] ?? null;
}

async function open(req) {
  const id = req.query.id;
  const rows = isLevelId(id) ? await rpc("dancingline_open_level", { p_id: id }) : null;
  const row = rows?.[0];
  if (!row) throw gone();
  return {
    id, data: row.data, maker: row.maker, official: row.official, version: row.version,
    song_url: row.song_id ? `/api/levels?song=${row.song_id}` : toDef(clean(row.data)).song.src ?? null,
  };
}

async function officialList(res) {
  const rows = await rest("dancingline_levels?official=is.true&select=id,data,maker,version&order=official_at.asc,id.asc&limit=200");
  const levels = [];
  let size = 0;
  for (const { id, data, maker, version } of rows ?? []) {
    const level = { id, data, maker, version };
    size += Buffer.byteLength(JSON.stringify(level));
    if (size > MAX_LIST) {
      console.error(`Official levels past ${levels.length} don't fit in one reply.`);
      break;
    }
    levels.push(level);
  }
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=600");
  return { levels };
}

async function sendSong(req, res) {
  const id = req.query.song;
  const missing = new HttpError(404, "gone", "That song is gone.");
  if (!isSongId(id)) throw missing;
  const used = await songInUse(id);
  if (!used && !(await isListed(id)) && !(await ownSong(req, id)) && !(await isAdmin(req))) throw missing;
  const found = await readFile(BUCKET, songFile(id));
  if (!found) throw missing;
  res.setHeader("Content-Type", "audio/mpeg");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (found.etag) res.setHeader("ETag", found.etag);
  // A song never changes. The edge forgets it within a day, so one that was taken down goes.
  if (used) res.setHeader("Cache-Control", "public, max-age=31536000, s-maxage=86400, immutable");
  res.status(200).send(found.data);
}

async function addSong(req, body) {
  const key = needKey(req);
  if (body.agreed !== true) throw new HttpError(400, "not_agreed", "Tick the box to say you may share this song.");
  const { bytes } = body;
  if (!Number.isInteger(bytes) || bytes < 1) throw new HttpError(400, "bad_song", "That song file is empty or broken.");
  if (bytes > MAX_MP3) throw new HttpError(413, "too_big", "The song can be up to 4 MB.");
  const tomorrow = "You've uploaded as many songs as one day allows. Try again tomorrow.";
  await limit(req, "song-key", 86400, 6, key, tomorrow);
  await limit(req, "song", 86400, 12, undefined, tomorrow);

  const id = await insert("dancingline_songs", "0123456789abcdefghijklmnopqrstuvwxyz", 10, {
    key_hash: key, bytes, agreed_at: new Date().toISOString(),
  });
  // No replacing: what a level was shared with stays.
  return { id, upload_url: await uploadAddress(BUCKET, songFile(id), false) };
}

// The songs a new level can be made from.
async function songList(req) {
  return needsTaps(async () => {
    const all = await isAdmin(req);
    const which = all ? "ready=is.true&order=created_at.desc" : "open=is.true&ready=is.true&approved_at=not.is.null&order=approved_at.desc";
    const rows = await rest(`dancingline_songs?${which}&select=id,title,artist,seconds,bpm,open,approved_at,maps:dancingline_tap_maps(source)&limit=200`);
    const tracks = await rest("dancingline_tap_maps?track=not.is.null&source=eq.admin&select=track");
    return {
      songs: (rows ?? []).map(({ id, title, artist, seconds, bpm, open, approved_at, maps }) => ({
        id, title, artist, seconds, bpm, taps: Boolean(maps?.length), ...(all && { listed: Boolean(open && approved_at) }),
      })),
      tracks: [...new Set((tracks ?? []).map((r) => r.track))],
    };
  });
}

async function sendTaps(req) {
  const { taps: id, track } = req.query;
  let filter;
  if (track !== undefined) {
    if (!isTrack(track)) throw new HttpError(404, "gone", "That track is gone.");
    filter = trackFilter(track);
  } else {
    if (!isSongId(id) || !((await isListed(id)) || (await ownSong(req, id)) || (await isAdmin(req)))) {
      throw new HttpError(404, "gone", "That song is gone.");
    }
    filter = songFilter(id);
  }
  const [map] = await mapsFor(filter);
  return map ? { taps: map.taps, source: map.source } : { taps: null };
}

// The uploader's own song, or a 4xx.
async function theirSong(req, id, columns) {
  const key = needKey(req);
  if (!isSongId(id)) throw noSong();
  const rows = await needsTaps(() => rest(`dancingline_songs?id=eq.${id}&select=key_hash,ready,${columns}&limit=1`));
  const song = rows?.[0];
  if (!song || !song.ready) throw noSong();
  if (song.key_hash !== key) throw new HttpError(403, "not_yours", "Only the device that uploaded the song can do that.");
  return { key, song };
}

async function saveTaps(req, body) {
  const { key, song } = await theirSong(req, body.song, "seconds");
  const source = body.source === "auto" ? "auto" : "player";
  const taps = checkedTaps(body.taps, song.seconds);
  const tomorrow = "That's a lot of tap maps for one day. Try again tomorrow.";
  await limit(req, "taps-key", 86400, 12, key, tomorrow);
  await limit(req, "taps", 86400, 24, undefined, tomorrow);
  let by = "";
  try {
    if (body.name) by = cleanName(String(body.name));
  } catch {
    // A name that isn't allowed is left out.
  }
  await replaceMap(`${songFilter(body.song)}&key_hash=eq.${key}`, { song_id: body.song, source, taps, by_name: by, key_hash: key });
  return { ok: true };
}

const label = (value) => Array.from(String(value ?? "").slice(0, 400).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\p{Cs}]/gu, "").trim())
  .slice(0, 60).join("").trim();
const within = (v, low, high) => (Number.isFinite(v) && v >= low && v <= high ? v : null);

// Lets others use a song, once an admin approves it, or stops that.
async function setOpen(req, body) {
  const { key, song } = await theirSong(req, body.song, "title,artist,open,approved_at");
  await limit(req, "open-key", 86400, 20, key);
  await limit(req, "open", 86400, 40);
  let row = { open: false, approved_at: null };
  if (body.open === true) {
    if (body.agreed !== true) throw new HttpError(400, "not_agreed", "Tick the box to say others may use this song.");
    const title = label(body.title), artist = label(body.artist);
    if (!title) throw new HttpError(400, "no_title", "Give the song a title.");
    if (hasRudeWord(title) || hasRudeWord(artist)) throw new HttpError(400, "rude_name", "Pick a different title or artist.");
    // Approval stands while the words an admin saw do.
    const same = song.open && song.title === title && song.artist === artist;
    row = { open: true, title, artist, seconds: within(body.seconds, 1, 600.5), bpm: within(body.bpm, 30, 320), approved_at: same ? song.approved_at : null };
  }
  await needsTaps(() => rest(`dancingline_songs?id=eq.${body.song}&key_hash=eq.${key}`, { method: "PATCH", body: row }));
  return { open: row.open, approved: Boolean(row.approved_at) };
}

// The level as it will be stored: cleaned, playable and politely named.
function checkedLevel(value) {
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

// The song is in the bucket, is an MP3 of allowed size, and is this key's, already shared or listed.
async function checkSong(req, songId, key) {
  if (!isSongId(songId)) throw noSong();
  const rows = await rest(`dancingline_songs?id=eq.${songId}&select=key_hash,ready&limit=1`);
  const song = rows?.[0];
  if (!song || (song.key_hash !== key && !(await songInUse(songId)) && !(await isListed(songId)) && !(await isAdmin(req)))) throw noSong();
  if (song.ready) return;
  const found = await readFile(BUCKET, songFile(songId));
  if (!found) throw noSong();
  if (found.data.length > MAX_MP3 || sniffType(found.data) !== "mp3") {
    throw new HttpError(400, "bad_song", "The song has to be an MP3 of up to 4 MB.");
  }
  await rest(`dancingline_songs?id=eq.${songId}`, { method: "PATCH", body: { ready: true } });
}

// One save in ten clears out levels nobody opens, and songs nothing uses.
async function tidyUp() {
  if (Math.random() >= 0.1) return;
  try {
    const rows = await rpc("dancingline_tidy_levels", {});
    for (const { song_id } of rows ?? []) await dropSong(song_id);
  } catch (err) {
    console.error(err.message);
  }
}

async function save(req, body) {
  const key = needKey(req);
  await limit(req, "save", 3600, 30, key, "That's a lot of saves. Wait a while, then try again.");

  let old = null;
  if (body.id != null) {
    old = await levelRow(body.id, "key_hash,version,official");
    if (!old) throw gone();
    if (old.key_hash !== key) throw notYours();
    if (old.official) throw officialNow();
  }

  const data = checkedLevel(body.data);
  // A built-in level's song needs no upload.
  if (!data.song.base) await checkSong(req, data.song.id, key);

  const now = new Date().toISOString();
  const row = { data, name: data.name, maker: data.maker, song_id: data.song.id };
  let id = body.id;
  let version = 1;
  if (old) {
    version = old.version + 1;
    const changed = await rest(`dancingline_levels?id=eq.${id}&key_hash=eq.${key}&official=is.false`, {
      method: "PATCH", prefer: "return=representation", body: { ...row, version, updated_at: now, opened_at: now },
    });
    // Made official or taken away while this was being checked.
    if (!changed?.length) throw (await levelRow(id, "id")) ? officialNow() : gone();
  } else {
    // By address too, so new keys don't get around it.
    await limit(req, "new-level", 86400, 40, undefined, "You've shared as many new levels as one day allows. Try again tomorrow.");
    id = await insert("dancingline_levels", ID_ALPHABET, ID_LENGTH, { ...row, key_hash: key });
  }
  await tidyUp();
  return { id, version, data };
}

async function report(req, body) {
  const { id, reason } = body;
  if (!REASONS.some((r) => r.id === reason)) throw new HttpError(400, "bad_reason", "Pick a reason.");
  const note = Array.from(String(body.note ?? "").slice(0, 2000).replace(/[\u0000-\u001f\u007f-\u009f\p{Cs}]+/gu, " ").trim())
    .slice(0, MOST_NOTE).join("");
  await limit(req, "report", 3600, 10);
  if (!(await levelRow(id, "id"))) throw gone();
  await limit(req, `report-${id}`, 86400, 1, undefined, "You've already reported this level.");
  await rest("dancingline_reports", { method: "POST", body: { level_id: id, reason, note } });
  return { ok: true };
}

async function takeDown(req) {
  const key = needKey(req);
  const id = req.query.id;
  const row = await levelRow(id, "key_hash,official");
  if (!row) throw gone();
  if (row.key_hash !== key) throw notYours();
  if (row.official) throw officialNow();
  await rest(`dancingline_levels?id=eq.${id}&key_hash=eq.${key}&official=is.false`, { method: "DELETE" });
  return { ok: true };
}

export default endpoint({
  async GET({ req, res }) {
    res.setHeader("Cache-Control", "no-store");
    if (req.query?.song !== undefined) return sendSong(req, res);
    if (req.query?.songs !== undefined) return songList(req);
    if (req.query?.taps !== undefined || req.query?.track !== undefined) return sendTaps(req);
    if (req.query?.official !== undefined) return officialList(res);
    return open(req);
  },
  async POST({ req, body }) {
    if (body.action === "song") return addSong(req, body);
    if (body.action === "save") return save(req, body);
    if (body.action === "report") return report(req, body);
    if (body.action === "taps") return saveTaps(req, body);
    if (body.action === "open") return setOpen(req, body);
    throw new HttpError(400, "bad_action");
  },
  DELETE: ({ req }) => takeDown(req),
});
