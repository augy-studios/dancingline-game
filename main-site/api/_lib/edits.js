// Levels of an account, edit links, and the changes sent through them: what api/levels.js offers
// beyond saving. A sent change waits in dancingline_edits until the maker accepts or declines it.

import { randomInt, timingSafeEqual } from "node:crypto";
import { requireUser, sessionUser } from "./auth.js";
import { checkedLevel, checkOurs, checkSong, noSong } from "./checked.js";
import { stable, summary } from "./diff.js";
import { HttpError, limit } from "./http.js";
import { isSongId } from "./made.js";
import { claim, keyOf, sha256 } from "./owner.js";
import { rest } from "./supabase.js";
import { clean, onSite, toDef } from "../../js/made/format.js";
import { isLevelId, MOST_NOTE } from "../../js/made/shared.js";
import { censorText } from "../../js/word-filter.js";

const MOST_WAITING = 30; // for one level
const SECRET_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export const gone = () => new HttpError(404, "gone", "This level is gone. It may have been taken down, or nobody opened it for 90 days.");
export const officialNow = () => new HttpError(403, "official", "This level is published now, so it can't be changed or taken down.");
export const notYours = () => new HttpError(403, "not_yours", "Only the account that shared this level can do that.");
const linkOff = () => new HttpError(403, "edit_off", "This edit link doesn't work. The maker may have turned it off or replaced it.");
const notWaiting = () => new HttpError(409, "not_waiting", "That change isn't waiting any more.");

const now = () => new Date().toISOString();
const songAddress = (id, data) => (id ? `/api/levels?song=${id}` : toDef(clean(data)).song.src ?? null);

export async function levelRow(id, columns, more = "") {
  if (!isLevelId(id)) return null;
  const rows = await rest(`dancingline_levels?id=eq.${id}${more}&select=${columns}&limit=1`);
  return rows?.[0] ?? null;
}

// The account's own level, or a 4xx.
export async function ownLevel(id, user, columns) {
  const row = await levelRow(id, columns, `&owner_id=eq.${user.id}`);
  if (row) return row;
  throw (await levelRow(id, "id")) ? notYours() : gone();
}

const changeId = (value) => {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) throw notWaiting();
  return n;
};

/* The account's levels */

// Also lists what this device shared before accounts, which the next save takes over.
export async function myLevels(req) {
  const user = await requireUser(req);
  const key = keyOf(req);
  const whose = [`owner_id=eq.${user.id}`, ...(key ? [`owner_id=is.null&key_hash=eq.${key}`] : [])];
  const levels = [], songs = new Set();
  for (const who of whose) {
    levels.push(...(await rest(`dancingline_levels?${who}&select=id,name,version,official,review,review_note,edit_hash,song_id,updated_at&order=updated_at.desc&limit=100`)));
    for (const { id } of await rest(`dancingline_songs?${who}&select=id&limit=500`)) songs.add(id);
  }
  const waiting = new Map();
  if (levels.length) {
    const rows = await rest(`dancingline_edits?status=eq.waiting&level_id=in.(${levels.map((l) => l.id).join(",")})&select=level_id&limit=1000`);
    for (const { level_id } of rows) waiting.set(level_id, (waiting.get(level_id) ?? 0) + 1);
  }
  const sent = await rest(`dancingline_edits?user_id=eq.${user.id}&order=created_at.desc&limit=40&select=level_id,status,created_at,level:dancingline_levels(name)`);
  const seen = new Set();
  return {
    user: user.username,
    levels: levels.map(({ edit_hash, song_id, ...level }) => ({
      ...level, waiting: waiting.get(level.id) ?? 0,
      edit: edit_hash ? edit_hash.slice(0, 12) : null, // tells a remembered link from a replaced one
      song_mine: songs.has(song_id),
    })),
    // The latest one for each level
    sent: sent.filter((e) => !seen.has(e.level_id) && seen.add(e.level_id))
      .map((e) => ({ id: e.level_id, name: e.level?.name ?? "", status: e.status, at: e.created_at })),
  };
}

/* Publishing */

// Sends a level in for an admin to check, or takes it back out of the queue.
export async function publish(req, body) {
  const user = await requireUser(req);
  await limit(req, "publish", 86400, 20, user.id, "That's a lot of publishing for one day. Try again tomorrow.");
  await claim(req, user);
  const row = await ownLevel(body.id, user, "official,review");
  if (row.official) throw officialNow();
  const on = body.on === true;
  if (on ? row.review === "waiting" : row.review !== "waiting") return { review: row.review ?? null };
  const review = on ? "waiting" : null;
  const rows = await rest(`dancingline_levels?id=eq.${body.id}&owner_id=eq.${user.id}&official=is.false`, {
    method: "PATCH", prefer: "return=representation", body: { review, review_at: on ? now() : null, review_note: "" },
  });
  if (!rows?.length) throw officialNow();
  return { review };
}

/* The edit link */

// `on` makes a new secret, in place of any before; without it the link is turned off.
export async function setEditLink(req, body) {
  const user = await requireUser(req);
  await limit(req, "edit-link", 3600, 30, user.id);
  await claim(req, user);
  if ((await ownLevel(body.id, user, "official")).official) throw officialNow();
  const secret = body.on === true ? Array.from({ length: 32 }, () => SECRET_LETTERS[randomInt(SECRET_LETTERS.length)]).join("") : null;
  const hash = secret && sha256(secret);
  const rows = await rest(`dancingline_levels?id=eq.${body.id}&owner_id=eq.${user.id}&official=is.false`, {
    method: "PATCH", prefer: "return=representation", body: { edit_hash: hash },
  });
  if (!rows?.length) throw officialNow();
  return secret ? { secret, edit: hash.slice(0, 12) } : { edit: null };
}

// The level, when the request carries its edit secret.
async function linked(req, id, columns) {
  const row = await levelRow(id, `${columns},official,edit_hash`);
  if (!row) throw gone();
  if (row.official) throw officialNow();
  const secret = String(req.headers?.["x-edit-secret"] ?? "");
  const good = /^[A-Za-z0-9]{32}$/.test(secret) && /^[0-9a-f]{64}$/.test(row.edit_hash ?? "") &&
    timingSafeEqual(Buffer.from(sha256(secret), "hex"), Buffer.from(row.edit_hash, "hex"));
  if (!good) throw linkOff();
  return row;
}

// The level for someone with its edit link. No account is needed to look.
export async function openForEdit(req) {
  const id = req.query.edit;
  await limit(req, "edit-open", 3600, 120);
  const row = await linked(req, id, "data,maker,version,song_id,owner_id");
  const user = await sessionUser(req);
  let sent = null;
  if (user?.is_approved) {
    const [last] = await rest(`dancingline_edits?level_id=eq.${id}&user_id=eq.${user.id}&order=created_at.desc&limit=1&select=status,created_at`);
    if (last) sent = { status: last.status, at: last.created_at };
  }
  return {
    id, data: row.data, maker: row.maker, version: row.version, song_url: songAddress(row.song_id, row.data),
    yours: Boolean(user && row.owner_id === user.id), sent,
  };
}

// The whole changed level, to wait for the maker. One for each person and level.
export async function sendChange(req, body) {
  const user = await requireUser(req);
  const tooMany = "That's a lot of changes to send. Wait a while, then try again.";
  await limit(req, "send", 3600, 20, user.id, tooMany);
  await limit(req, "send-address", 3600, 40, undefined, tooMany);
  const level = await linked(req, body.id, "data,version,owner_id");
  if (level.owner_id === user.id) throw new HttpError(400, "your_own", "This is your own level. Use Share to update it.");
  // The maker's name stays.
  const data = checkedLevel({ ...body.data, maker: level.data.maker });
  await claim(req, user);
  await checkSong(req, data.song, user);
  if (stable(data) === stable(clean(level.data))) throw new HttpError(400, "no_change", "Nothing is different from the shared level yet.");

  const words = String(body.note ?? "").slice(0, 2000).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\p{Cs}]+/gu, " ").trim();
  const row = {
    data, song_id: data.song.id, note: Array.from(censorText(words)).slice(0, MOST_NOTE).join(""), created_at: now(),
    base_version: Number.isInteger(body.version) && body.version >= 1 && body.version <= level.version ? body.version : level.version,
  };
  const mine = `dancingline_edits?level_id=eq.${body.id}&user_id=eq.${user.id}&status=eq.waiting`;
  const replace = () => rest(mine, { method: "PATCH", prefer: "return=representation", body: row });
  if (!(await replace())?.length) {
    const others = await rest(`dancingline_edits?level_id=eq.${body.id}&status=eq.waiting&select=id&limit=${MOST_WAITING}`);
    if (others.length >= MOST_WAITING) throw new HttpError(429, "full", "This level has too many changes waiting. Try again later.");
    try {
      await rest("dancingline_edits", { method: "POST", body: { ...row, level_id: body.id, user_id: user.id, status: "waiting" } });
    } catch (err) {
      // Sent twice at once.
      if (!err.message.startsWith("supabase 409")) throw err;
      await replace();
    }
  }
  return { status: "waiting", at: row.created_at };
}

/* The maker's side */

export async function listChanges(req) {
  const user = await requireUser(req);
  const id = req.query.changes;
  const level = await ownLevel(id, user, "data,version,official");
  const rows = await rest(`dancingline_edits?level_id=eq.${id}&status=eq.waiting&order=created_at.asc&limit=${MOST_WAITING}` +
    "&select=id,data,note,base_version,created_at,user:dancingline_users(username)");
  return {
    version: level.version, official: level.official,
    changes: rows.map((e) => ({ id: e.id, by: e.user?.username ?? "", at: e.created_at, note: e.note, base_version: e.base_version, summary: summary(level.data, e.data) })),
  };
}

async function waitingChange(levelId, change, columns) {
  const rows = await rest(`dancingline_edits?id=eq.${changeId(change)}&level_id=eq.${levelId}&status=eq.waiting&select=${columns}&limit=1`);
  if (!rows?.[0]) throw notWaiting();
  return rows[0];
}

// One change whole, to look at.
export async function getChange(req) {
  const user = await requireUser(req);
  const id = req.query.level;
  await ownLevel(id, user, "id");
  const change = await waitingChange(id, req.query.change, "data,created_at,song_id");
  return { data: change.data, at: change.created_at, song_url: songAddress(change.song_id, change.data) };
}

const close = (levelId, change, status) =>
  rest(`dancingline_edits?id=eq.${changeId(change)}&level_id=eq.${levelId}&status=eq.waiting`, {
    method: "PATCH", prefer: "return=representation", body: { status, closed_at: now() },
  });

// Makes a change the new version. `version` and `at` are what the maker saw.
export async function acceptChange(req, body) {
  const user = await requireUser(req);
  const level = await ownLevel(body.id, user, "data,version,official");
  if (level.official) throw officialNow();
  const change = await waitingChange(body.id, body.change, "data,created_at");
  if (change.created_at !== body.at) throw new HttpError(409, "newer", "They have sent a newer change. Look at it first.");
  const moved = () => new HttpError(409, "changed", "The level changed in the meantime. Look at the change again.");
  if (level.version !== body.version) throw moved();
  const data = checkedLevel({ ...change.data, maker: level.data.maker });
  if (onSite(data.song)) await checkOurs(data.song);
  else {
    // Checked when it was sent: it only has to be there still.
    const rows = isSongId(data.song.id) ? await rest(`dancingline_songs?id=eq.${data.song.id}&ready=is.true&select=id&limit=1`) : [];
    if (!rows.length) throw noSong();
  }
  const version = level.version + 1;
  const rows = await rest(`dancingline_levels?id=eq.${body.id}&owner_id=eq.${user.id}&official=is.false&version=eq.${level.version}`, {
    method: "PATCH", prefer: "return=representation",
    body: { data, name: data.name, maker: data.maker, song_id: data.song.id, version, updated_at: now(), opened_at: now() },
  });
  if (!rows?.length) throw moved();
  await close(body.id, body.change, "accepted");
  return { version, data, previous: level.data };
}

export async function declineChange(req, body) {
  const user = await requireUser(req);
  await ownLevel(body.id, user, "id");
  if (!(await close(body.id, body.change, "declined"))?.length) throw notWaiting();
  return { ok: true };
}
