// Player-made levels shared by a short link. Playing and reporting need no account. Sharing a level,
// uploading a song and sending a change need one, taken from the session token, and what is shared
// belongs to it (owner_id). Ones from before accounts go by the device's "x-maker-key" until a
// signed-in save takes them over.
//
// GET    ?id=          -> { id, data, maker, official, version, song_url }
// GET    ?official=1   -> { levels: [{ id, data, maker, version }] }, oldest first: the published ones
// GET    ?song=<id>    -> the MP3, when a level uses it, it is listed or it is yours
// GET    ?songs=1      -> { songs: [{ id, title, artist, seconds, bpm, taps }], tracks: [name], unused: [name] }:
//                         tracks are those with a tap map, unused those no built-in level plays
// GET    ?taps=<id>    -> { taps, source } for a listed song, or one of yours
// GET    ?track=<name> -> { taps, source } for one of the site's tracks
// GET    ?mine=1       -> { user, levels, sent }: your levels and the changes you sent
// GET    ?edit=<id>    -> the level, with its secret in "x-edit-secret"
// GET    ?changes=<id> -> { version, official, changes }, for the maker
// GET    ?change=<n>&level=<id> -> { data, at, song_url }, for the maker
// POST   { action: "song", bytes, agreed: true } -> { id, upload_url }, where the page then PUTs the MP3
// POST   { action: "save", id?, data, version? } -> { id, version, data }
// POST   { action: "publish", id, on }           -> { review: "waiting" | null }, for the maker: an admin checks it
// POST   { action: "report", id, reason, note }  -> { ok }
// POST   { action: "taps", song, taps, source: "player" | "auto", name } -> { ok }, for the uploader
// POST   { action: "open", song, open, agreed, title, artist, seconds, bpm } -> { open, approved }
// POST   { action: "link", id, on }              -> { secret, edit } or { edit: null }, for the maker
// POST   { action: "send", id, data, version, note } -> { status, at }, with "x-edit-secret"
// POST   { action: "accept", id, change, version, at } -> { version, data, previous }, for the maker
// POST   { action: "decline", id, change }       -> { ok }, for the maker
// A signed-in admin may use every uploaded song.
// DELETE ?id=          -> { ok }, for the maker

import { randomInt } from "node:crypto";
import { endpoint, HttpError, limit } from "./_lib/http.js";
import { cleanName } from "./_lib/names.js";
import { BUCKET, dropSong, isListed, isSongId, songFile, songInUse, trackNames } from "./_lib/made.js";
import { checkedTaps, isTrack, mapsFor, needsTaps, replaceMap, songFilter, trackFilter } from "./_lib/taps.js";
import { requireUser } from "./_lib/auth.js";
import { claim, isAdmin, ownSong } from "./_lib/owner.js";
import { checkedLevel, checkSong, noSong } from "./_lib/checked.js";
import {
  acceptChange, declineChange, getChange, gone, levelRow, listChanges, myLevels, officialNow, openForEdit, ownLevel, publish, sendChange, setEditLink,
} from "./_lib/edits.js";
import { readFile, rest, rpc, sendFile, uploadAddress } from "./_lib/supabase.js";
import { MAX_MP3 } from "../js/editor/music.js";
import { clean, toDef } from "../js/made/format.js";
import { isUnused } from "../js/sound-files.js";
import { ID_ALPHABET, ID_LENGTH, isLevelId, MOST_NOTE, REASONS } from "../js/made/shared.js";
import { hasRudeWord } from "../js/word-filter.js";

// The platform can't send a bigger reply than 4.5 MB.
const MAX_LIST = 4_000_000;

const randomText = (alphabet, length) => Array.from({ length }, () => alphabet[randomInt(alphabet.length)]).join("");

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
  await sendFile(res, found.data);
}

async function addSong(req, body) {
  const user = await requireUser(req);
  if (body.agreed !== true) throw new HttpError(400, "not_agreed", "Tick the box to say you may share this song.");
  const { bytes } = body;
  if (!Number.isInteger(bytes) || bytes < 1) throw new HttpError(400, "bad_song", "That song file is empty or broken.");
  if (bytes > MAX_MP3) throw new HttpError(413, "too_big", "The song can be up to 5 MB.");
  const tomorrow = "You've uploaded as many songs as one day allows. Try again tomorrow.";
  await limit(req, "song-user", 86400, 6, user.id, tomorrow);
  await limit(req, "song", 86400, 12, undefined, tomorrow);

  const id = await insert("dancingline_songs", "0123456789abcdefghijklmnopqrstuvwxyz", 10, {
    owner_id: user.id, bytes, agreed_at: new Date().toISOString(),
  });
  // No replacing: what a level was shared with stays.
  return { id, upload_url: await uploadAddress(BUCKET, songFile(id), false) };
}

// The site's tracks that no built-in level plays. None while the bucket can't say.
async function unusedTracks() {
  try {
    return (await trackNames()).filter(isUnused);
  } catch (err) {
    console.error(err.message);
    return [];
  }
}

// The songs a new level can be made from.
async function songList(req) {
  const unused = await unusedTracks();
  return needsTaps(async () => {
    const all = await isAdmin(req);
    const which = all ? "ready=is.true&order=created_at.desc" : "open=is.true&ready=is.true&approved_at=not.is.null&order=approved_at.desc";
    const rows = await rest(`dancingline_songs?${which}&select=id,title,artist,seconds,bpm,open,approved_at,maps:dancingline_tap_maps(source)&limit=200`);
    const tracks = await rest("dancingline_tap_maps?track=not.is.null&source=eq.admin&select=track");
    return {
      songs: (rows ?? []).map(({ id, title, artist, seconds, bpm, open, approved_at, maps }) => ({
        id, title, artist, seconds, bpm, taps: Boolean(maps?.length), ...(all && { listed: Boolean(open && approved_at) }),
      })),
      tracks: [...new Set((tracks ?? []).map((r) => r.track))], unused,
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

// The account's own uploaded song, or a 4xx.
async function theirSong(req, id, columns) {
  const user = await requireUser(req);
  await claim(req, user);
  if (!isSongId(id)) throw noSong();
  const rows = await needsTaps(() => rest(`dancingline_songs?id=eq.${id}&select=owner_id,ready,${columns}&limit=1`));
  const song = rows?.[0];
  if (!song || !song.ready) throw noSong();
  if (song.owner_id !== user.id) throw new HttpError(403, "not_yours", "Only the account that uploaded the song can do that.");
  return { user, song };
}

async function saveTaps(req, body) {
  const { user, song } = await theirSong(req, body.song, "seconds");
  const source = body.source === "auto" ? "auto" : "player";
  const taps = checkedTaps(body.taps, song.seconds);
  const tomorrow = "That's a lot of tap maps for one day. Try again tomorrow.";
  await limit(req, "taps-user", 86400, 12, user.id, tomorrow);
  await limit(req, "taps", 86400, 24, undefined, tomorrow);
  let by = "";
  try {
    if (body.name) by = cleanName(String(body.name));
  } catch {
    // A name that isn't allowed is left out.
  }
  // The admin's own map stays.
  await replaceMap(`${songFilter(body.song)}&source=in.(player,auto)`, { song_id: body.song, source, taps, by_name: by });
  return { ok: true };
}

const label = (value) => Array.from(String(value ?? "").slice(0, 400).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\p{Cs}]/gu, "").trim())
  .slice(0, 60).join("").trim();
const within = (v, low, high) => (Number.isFinite(v) && v >= low && v <= high ? v : null);

// Lets others use a song, once an admin approves it, or stops that.
async function setOpen(req, body) {
  const { user, song } = await theirSong(req, body.song, "title,artist,open,approved_at");
  await limit(req, "open-user", 86400, 20, user.id);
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
  await needsTaps(() => rest(`dancingline_songs?id=eq.${body.song}&owner_id=eq.${user.id}`, { method: "PATCH", body: row }));
  return { open: row.open, approved: Boolean(row.approved_at) };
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
  const user = await requireUser(req);
  await limit(req, "save", 3600, 30, user.id, "That's a lot of saves. Wait a while, then try again.");
  await claim(req, user);

  let old = null;
  if (body.id != null) {
    old = await ownLevel(body.id, user, "version,official");
    if (old.official) throw officialNow();
  }

  const data = checkedLevel(body.data);
  await checkSong(req, data.song, user);

  const now = new Date().toISOString();
  const row = { data, name: data.name, maker: data.maker, song_id: data.song.id };
  let id = body.id;
  let version = 1;
  if (old) {
    version = old.version + 1;
    const changed = await rest(`dancingline_levels?id=eq.${id}&owner_id=eq.${user.id}&official=is.false`, {
      method: "PATCH", prefer: "return=representation", body: { ...row, version, updated_at: now, opened_at: now },
    });
    // Made official or taken away while this was being checked.
    if (!changed?.length) throw (await levelRow(id, "id")) ? officialNow() : gone();
  } else {
    // By address too, so new accounts don't get around it.
    const enough = "You've shared as many new levels as one day allows. Try again tomorrow.";
    await limit(req, "new-level-user", 86400, 40, user.id, enough);
    await limit(req, "new-level", 86400, 40, undefined, enough);
    id = await insert("dancingline_levels", ID_ALPHABET, ID_LENGTH, { ...row, owner_id: user.id });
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
  const user = await requireUser(req);
  await claim(req, user);
  const id = req.query.id;
  if ((await ownLevel(id, user, "official")).official) throw officialNow();
  await rest(`dancingline_levels?id=eq.${id}&owner_id=eq.${user.id}&official=is.false`, { method: "DELETE" });
  return { ok: true };
}

const POSTS = {
  song: addSong, save, publish, report, taps: saveTaps, open: setOpen,
  link: setEditLink, send: sendChange, accept: acceptChange, decline: declineChange,
};

export default endpoint({
  async GET({ req, res }) {
    res.setHeader("Cache-Control", "no-store");
    if (req.query?.song !== undefined) return sendSong(req, res);
    if (req.query?.songs !== undefined) return songList(req);
    if (req.query?.taps !== undefined || req.query?.track !== undefined) return sendTaps(req);
    if (req.query?.official !== undefined) return officialList(res);
    if (req.query?.mine !== undefined) return myLevels(req);
    if (req.query?.edit !== undefined) return openForEdit(req);
    if (req.query?.changes !== undefined) return listChanges(req);
    if (req.query?.change !== undefined) return getChange(req);
    return open(req);
  },
  async POST({ req, body }) {
    if (Object.hasOwn(POSTS, body.action)) return POSTS[body.action](req, body);
    throw new HttpError(400, "bad_action");
  },
  DELETE: ({ req }) => takeDown(req),
});
