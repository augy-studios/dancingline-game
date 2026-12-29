// POST /api/auth/register { username, password } -> { status: "pending" }
// The account waits for an admin. Nobody is signed in by this.

import { endpoint, HttpError, limit } from "../_lib/http.js";
import { checkPassword, hashPassword } from "../_lib/auth.js";
import { rest } from "../_lib/supabase.js";

export default endpoint("POST", async ({ req, body }) => {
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
});
