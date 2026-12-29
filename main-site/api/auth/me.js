// GET /api/auth/me -> { user }, or 401 when signed out.

import { endpoint, HttpError } from "../_lib/http.js";
import { publicUser, sessionUser } from "../_lib/auth.js";

export default endpoint("GET", async ({ req, res }) => {
  res.setHeader("Cache-Control", "no-store");
  const user = await sessionUser(req);
  if (!user?.is_approved) throw new HttpError(401, "signed_out", "Sign in first.");
  return { user: publicUser(user) };
});
