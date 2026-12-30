// Who a shared level or song belongs to. Ones shared before accounts have no owner,
// only the hash of a key their device sends as "x-maker-key".

import { createHash } from "node:crypto";
import { requireAdmin, sessionUser } from "./auth.js";
import { HttpError } from "./http.js";
import { songWaiting } from "./made.js";
import { rest } from "./supabase.js";

export const sha256 = (text) => createHash("sha256").update(text).digest("hex");

// The hash of the device's old key, or null without one.
export function keyOf(req) {
  const key = String(req.headers?.["x-maker-key"] ?? "");
  return /^[A-Za-z0-9_-]{32,64}$/.test(key) ? sha256(key) : null;
}

// Makes what this device shared before accounts belong to the signed-in one.
export async function claim(req, user) {
  const key = keyOf(req);
  if (!key) return;
  for (const table of ["dancingline_songs", "dancingline_levels"]) {
    await rest(`${table}?owner_id=is.null&key_hash=eq.${key}`, { method: "PATCH", body: { owner_id: user.id, key_hash: null } });
  }
}

// A signed-in admin's request.
export async function isAdmin(req) {
  try {
    await requireAdmin(req);
    return true;
  } catch (err) {
    if (err instanceof HttpError) return false;
    throw err;
  }
}

// The song is the account's or the device's, or a change waiting for one of the account's levels plays it.
export async function ownSong(req, songId) {
  const user = await sessionUser(req);
  const account = user?.is_approved ? user : null;
  if (account) {
    const rows = await rest(`dancingline_songs?id=eq.${songId}&owner_id=eq.${account.id}&select=id&limit=1`);
    if (rows?.length) return true;
  }
  const key = keyOf(req);
  if (key) {
    const rows = await rest(`dancingline_songs?id=eq.${songId}&owner_id=is.null&key_hash=eq.${key}&select=id&limit=1`);
    if (rows?.length) return true;
  }
  if (!account) return false;
  const levels = await songWaiting(songId);
  if (!levels.length) return false;
  const rows = await rest(`dancingline_levels?id=in.(${levels.join(",")})&owner_id=eq.${account.id}&select=id&limit=1`);
  return Boolean(rows?.length);
}
