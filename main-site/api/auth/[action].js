// Signing in, for the people who run the site.
// POST /api/auth/register { username, password } -> { status: "pending" }
//   The account waits for an admin. Nobody is signed in by this.
// POST /api/auth/login { username, password, remember } -> { token, user }
//   "Waiting for approval" is only ever said to someone who knows the password.
// GET  /api/auth/me -> { user }, or 401 when signed out.
// POST /api/auth/logout: ends the session this request was signed in with.

import { endpoint, HttpError, limit } from "../_lib/http.js";
import { checkPassword, createSession, endSession, hashPassword, passwordMatches, publicUser, sessionUser } from "../_lib/auth.js";
import { rest } from "../_lib/supabase.js";

const ACTIONS = {
  register: endpoint("POST", async ({ req, body }) => {
    await limit(req, "register", 3600, 5);
    const username = String(body.username ?? "").trim().toLowerCase();
    if (!/^[a-z0-9_]{3,30}$/.test(username)) {
      throw new HttpError(400, "bad_username", "Usernames need 3 to 30 letters, numbers or underscores.");
    }
    checkPassword(body.password);
    try {
      await rest("dancingline_users", { method: "POST", body: { username, password_hash: await hashPassword(body.password) } });
    } catch (err) {
      if (err.message.startsWith("supabase 409")) throw new HttpError(409, "taken", "Someone already has that username.");
      throw err;
    }
    return { status: "pending" };
  }),

  login: endpoint("POST", async ({ req, body }) => {
    const username = String(body.username ?? "").trim().toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    const wrong = new HttpError(401, "bad_login", "Wrong username or password.");
    if (!/^[a-z0-9_]{3,30}$/.test(username) || !password || password.length > 200) throw wrong;
    await limit(req, "login", 900, 10);
    await limit(req, "login-user", 900, 10, username);

    const rows = await rest(`dancingline_users?username=eq.${username}&select=id,username,password_hash,is_approved,is_admin&limit=1`);
    const user = rows?.[0];
    if (!(await passwordMatches(password, user?.password_hash))) throw wrong;
    if (!user.is_approved) throw new HttpError(403, "pending", "An admin still needs to approve your account.");

    await rest(`dancingline_users?id=eq.${user.id}`, { method: "PATCH", body: { last_login_at: new Date().toISOString() } });
    return { token: await createSession(user.id, body.remember === true), user: publicUser(user) };
  }),

  me: endpoint("GET", async ({ req, res }) => {
    res.setHeader("Cache-Control", "no-store");
    const user = await sessionUser(req);
    if (!user?.is_approved) throw new HttpError(401, "signed_out", "Sign in first.");
    return { user: publicUser(user) };
  }),

  logout: endpoint("POST", async ({ req }) => {
    await endSession(req);
    return { ok: true };
  }),
};

export default function handler(req, res) {
  const action = req.query?.action;
  if (!Object.hasOwn(ACTIONS, action)) return res.status(404).json({ error: "not_found" });
  return ACTIONS[action](req, res);
}
