// Shared levels, for the pages: open, save, take down and report. The server does the checking.

import { ApiError, call } from "../api.js";
import { authHeader } from "../session.js";
import { onSite } from "./format.js";
import { isLevelId, REASONS } from "./shared.js";

export { REASONS };

const KEY = "dancingline";
const SLOW = 30000; // saving reads the song and plays the level through
const TEXTS = {
  offline: "You're offline. Try again when you're connected.",
  timeout: "That took too long. Try again.",
  not_configured: "Sharing levels isn't set up on this site yet.",
  upload: "The song didn't upload. Try again.",
  no_song: "Add a song before sharing.",
};

function read(name, fallback) {
  try {
    return JSON.parse(localStorage.getItem(`${KEY}.${name}`)) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(name, value) {
  try {
    localStorage.setItem(`${KEY}.${name}`, JSON.stringify(value));
  } catch {
    // Storage is full or blocked.
  }
}

// The key this device shared with before accounts. A signed-in save takes those over.
function oldKey() {
  const key = read("makerKey", null);
  return typeof key === "string" ? { "x-maker-key": key } : {};
}

const mine = () => {
  const ids = read("shared", []);
  return Array.isArray(ids) ? ids : [];
};
export const isMine = (id) => mine().includes(id);
const forget = (id) => write("shared", mine().filter((one) => one !== id));

// Every failure leaves as an ApiError that says what happened.
function readable(err) {
  const error = err instanceof ApiError ? err : new ApiError(0, "server");
  error.message ||= TEXTS[error.code] || "Something went wrong. Try again.";
  return error;
}

async function send(method, path, body, timeout, headers) {
  try {
    return await call(method, path, body, null, { headers: { ...authHeader(), ...oldKey(), ...headers }, timeout });
  } catch (err) {
    throw readable(err);
  }
}

export async function openLevel(id) {
  if (!isLevelId(id)) throw new ApiError(404, "gone", "That link isn't a level.");
  return send("GET", `/api/levels?id=${id}`);
}

// The last list this device got, for the leaderboard and for being offline.
export function savedOfficialLevels() {
  const levels = read("official", []);
  return Array.isArray(levels) ? levels : [];
}

export async function officialLevels() {
  try {
    const { levels } = await send("GET", "/api/levels?official=1");
    if (!Array.isArray(levels)) throw new Error("no list");
    write("official", levels);
    return levels;
  } catch (err) {
    const saved = read("official", null);
    if (Array.isArray(saved)) return saved;
    throw err;
  }
}

export const songUrl = (songId) => `/api/levels?song=${encodeURIComponent(songId)}`;

// PUTs the file straight into storage, telling how far it is from 0 to 1.
export function put(address, file, onProgress) {
  return new Promise((resolve, reject) => {
    const failed = () => reject(readable(new ApiError(0, navigator.onLine === false ? "offline" : "upload")));
    const request = new XMLHttpRequest();
    request.open("PUT", address);
    request.setRequestHeader("Content-Type", "audio/mpeg");
    request.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : failed());
    request.onerror = request.onabort = failed;
    request.send(file);
  });
}

// Songs already sent from this page, so trying again doesn't use up another upload.
const uploaded = new WeakMap();

async function upload(mp3, agreed, onProgress) {
  if (!uploaded.has(mp3)) {
    const { id, upload_url } = await send("POST", "/api/levels", { action: "song", bytes: mp3.size, agreed: agreed === true });
    await put(upload_url, mp3, onProgress);
    uploaded.set(mp3, id);
  }
  return uploaded.get(mp3);
}

/*
 * id          the account's earlier link for the level, to update it
 * data        the level. The song is uploaded first when it has no id and is not one of the site's.
 * mp3         a Blob, needed for that upload
 * agreed      true when the box saying the song may be shared is ticked
 * onProgress  from 0 to 1
 *
 * Returns { id, version, data, link }. Keep the returned data: it has the song's id.
 */
export async function shareLevel({ id, data, mp3, agreed, onProgress = () => {} }) {
  let target = id || undefined;
  let songId = data.song.id;
  let sent = false;
  const sendSong = async () => {
    if (!mp3) throw readable(new ApiError(0, "no_song"));
    songId = await upload(mp3, agreed, (done) => onProgress(done * 0.8));
    sent = true;
  };
  onProgress(0);
  const ours = onSite(data.song);
  if (!songId && !ours) await sendSong();

  for (;;) {
    onProgress(0.85);
    try {
      const saved = await send("POST", "/api/levels", { action: "save", id: target, data: { ...data, song: { ...data.song, id: songId } } }, SLOW);
      write("shared", [...mine().filter((one) => one !== saved.id), saved.id]);
      onProgress(1);
      return { id: saved.id, version: saved.version, data: saved.data, link: `${location.origin}/l/${saved.id}` };
    } catch (err) {
      if ((err.code === "gone" || err.code === "not_yours") && target) {
        // The old link ran out, or is another account's: make a new one.
        forget(target);
        target = undefined;
      } else if (err.code === "song_missing" && mp3 && !sent && !ours) {
        uploaded.delete(mp3);
        await sendSong();
      } else {
        throw err;
      }
    }
  }
}

/* Songs others may use, and tap maps */

// { songs, tracks }: listed songs, and the site's tracks that have a tap map
export const openSongs = () => send("GET", "/api/levels?songs=1");

// The best tap map for a song or a track, or { taps: null }
export const songTaps = (id) => send("GET", `/api/levels?taps=${encodeURIComponent(id)}`);
export const trackTaps = (name) => send("GET", `/api/levels?track=${encodeURIComponent(name)}`);

// The uploader's tap map goes up with their song.
export const sendTaps = (song, { taps, source, name }) => send("POST", "/api/levels", { action: "taps", song, taps, source, name });

// `open` true lets others use the song, once an admin approves it.
export const setOpen = (song, { open, title, artist, seconds, bpm }) =>
  send("POST", "/api/levels", { action: "open", song, open, agreed: open, title, artist, seconds, bpm });

export async function songBlob(id) {
  const res = await fetch(songUrl(id), { headers: { ...authHeader(), ...oldKey() } }).catch(() => null);
  if (!res?.ok) throw readable(new ApiError(res?.status ?? 0, res ? "gone" : "offline", res ? "That song is gone." : ""));
  return res.blob();
}

export async function takeDown(id) {
  try {
    await send("DELETE", `/api/levels?id=${encodeURIComponent(id)}`);
  } catch (err) {
    if (err.code !== "gone") throw err;
  }
  forget(id);
}

// Sends a level in for an admin to check, or takes it back.
export const publish = (id, on) => send("POST", "/api/levels", { action: "publish", id, on });

export async function report(id, reason, note = "") {
  await send("POST", "/api/levels", { action: "report", id, reason, note });
}

/* The account's levels, edit links and the changes sent through them. These need signing in,
   except looking at a level by its edit link. */

export const myLevels = () => send("GET", "/api/levels?mine=1");

export const editLink = (id, secret) => `${location.origin}/edit/${id}#${secret}`;

// The secret of a link this device made, as long as it hasn't been replaced elsewhere.
export function keptLink(id, edit) {
  const kept = read("editLinks", {})?.[id];
  return edit && kept?.edit === edit ? editLink(id, kept.secret) : null;
}

export async function setEditLink(id, on) {
  const made = await send("POST", "/api/levels", { action: "link", id, on });
  const links = { ...read("editLinks", {}) };
  if (made.secret) links[id] = { secret: made.secret, edit: made.edit };
  else delete links[id];
  write("editLinks", links);
  return made.secret ? editLink(id, made.secret) : null;
}

export const openForEdit = (id, secret) => send("GET", `/api/levels?edit=${encodeURIComponent(id)}`, undefined, undefined, { "x-edit-secret": secret });
export const sendChange = ({ id, secret, data, version, note }) =>
  send("POST", "/api/levels", { action: "send", id, data, version, note }, SLOW, { "x-edit-secret": secret });
export const listChanges = (id) => send("GET", `/api/levels?changes=${encodeURIComponent(id)}`);
export const getChange = (id, change) => send("GET", `/api/levels?change=${change}&level=${encodeURIComponent(id)}`);
export const acceptChange = (id, change, version, at) => send("POST", "/api/levels", { action: "accept", id, change, version, at }, SLOW);
export const declineChange = (id, change) => send("POST", "/api/levels", { action: "decline", id, change });
