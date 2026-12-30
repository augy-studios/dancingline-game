// Accounts and sessions. Sharing needs one, playing doesn't. Admins are made by hand.
// A session is a random token sent as "Authorization: Bearer <token>".
// The account always comes from that token, never from the request's body.

import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { HttpError } from "./http.js";
import { rest } from "./supabase.js";

const DAY = 24 * 60 * 60 * 1000;
const stretch = promisify(scrypt);
const COST = { N: 16384, r: 8, p: 1 };
const COMMON = ["password", "1234567890", "qwertyuiop", "iloveyou", "letmein", "dancingline", "welcome123"];

const hashToken = (token) => createHash("sha256").update(token).digest("hex");

export const publicUser = ({ username, number, is_approved, is_admin }) => ({ username, number, is_approved, is_admin });

/* Passwords */

export function checkPassword(password) {
  const weak = (message) => new HttpError(400, "weak_password", message);
  if (typeof password !== "string" || password.length < 10) throw weak("Use at least 10 characters.");
  if (password.length > 200) throw weak("Keep it to 200 characters or fewer.");
  if (new Set(password).size < 6 || COMMON.some((word) => password.toLowerCase().startsWith(word) && password.length < 16)) {
    throw weak("That one's too easy to guess. Try a longer mix of words, numbers or symbols.");
  }
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await stretch(password.normalize("NFKC"), salt, 32, COST);
  return `scrypt$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

// With no stored hash it does the same work and says no, so a wrong username takes as long.
export async function passwordMatches(password, stored) {
  const [, salt, hash] = (stored ?? `scrypt$${"A".repeat(22)}$${"A".repeat(43)}`).split("$");
  const wanted = Buffer.from(hash, "base64url");
  const got = await stretch(password.normalize("NFKC"), Buffer.from(salt, "base64url"), wanted.length, COST);
  return timingSafeEqual(got, wanted) && Boolean(stored);
}

/* Sessions */

export async function createSession(userId, remember) {
  const token = randomBytes(32).toString("base64url");
  await rest("dancingline_sessions", {
    method: "POST",
    body: {
      user_id: userId,
      token_hash: hashToken(token),
      expires_at: new Date(Date.now() + (remember ? 30 * DAY : DAY / 2)).toISOString(),
    },
  });
  return token;
}

function bearer(req) {
  const token = String(req.headers?.authorization ?? "").replace(/^Bearer\s+/i, "").trim();
  return /^[A-Za-z0-9_-]{20,100}$/.test(token) ? token : null;
}

export async function sessionUser(req) {
  const token = bearer(req);
  if (!token) return null;
  const now = encodeURIComponent(new Date().toISOString());
  const rows = await rest(
    `dancingline_sessions?token_hash=eq.${hashToken(token)}&expires_at=gt.${now}` +
      "&select=user:dancingline_users(id,username,number,is_approved,is_admin)&limit=1"
  );
  return rows?.[0]?.user ?? null;
}

// A signed-in account that isn't blocked (is_approved is false for a blocked one).
export async function requireUser(req) {
  const user = await sessionUser(req);
  if (!user) throw new HttpError(401, "signed_out", "Sign in first.");
  if (!user.is_approved) throw new HttpError(403, "blocked", "This account is blocked.");
  return user;
}

export async function requireAdmin(req) {
  const user = await sessionUser(req);
  if (!user) throw new HttpError(401, "signed_out", "Sign in first.");
  if (!user.is_approved || !user.is_admin) throw new HttpError(403, "not_admin", "Only admins can do that.");
  return user;
}

export async function endSession(req) {
  const token = bearer(req);
  if (token) await rest(`dancingline_sessions?token_hash=eq.${hashToken(token)}`, { method: "DELETE" });
}
