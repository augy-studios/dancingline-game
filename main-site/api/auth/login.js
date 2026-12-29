// POST /api/auth/login { username, password, remember } -> { token, user }
// "Waiting for approval" is only ever said to someone who knows the password.

import { endpoint, HttpError, limit } from "../_lib/http.js";
import { createSession, passwordMatches, publicUser } from "../_lib/auth.js";
import { rest } from "../_lib/supabase.js";

export default endpoint("POST", async ({ req, body }) => {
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
});
