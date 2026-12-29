// Admins only. Approve, make or unmake admins, and remove accounts.
// GET -> { users }, PATCH { id, action } -> { ok }, DELETE ?id= -> { ok }

import { endpoint, HttpError } from "../_lib/http.js";
import { requireAdmin } from "../_lib/auth.js";
import { rest } from "../_lib/supabase.js";

const ACTIONS = {
  approve: { is_approved: true },
  make_admin: { is_admin: true, is_approved: true },
  remove_admin: { is_admin: false },
};

// Admins can't change their own account here, so there is always one left.
function target(id, admin) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(String(id))) throw new HttpError(400, "bad_id");
  if (id === admin.id) throw new HttpError(400, "not_yourself", "Ask another admin to change your own account.");
  return `dancingline_users?id=eq.${id}`;
}

export default endpoint({
  async GET({ req, res }) {
    const admin = await requireAdmin(req);
    res.setHeader("Cache-Control", "no-store");
    const users = await rest("dancingline_users?select=id,username,is_approved,is_admin,created_at&order=is_approved.asc,created_at.desc&limit=200");
    return { users: users.map((u) => ({ ...u, you: u.id === admin.id })) };
  },
  async PATCH({ req, body }) {
    const admin = await requireAdmin(req);
    const path = target(body.id, admin);
    if (!Object.hasOwn(ACTIONS, body.action)) throw new HttpError(400, "bad_action");
    await rest(path, { method: "PATCH", body: ACTIONS[body.action] });
    return { ok: true };
  },
  async DELETE({ req }) {
    const admin = await requireAdmin(req);
    await rest(target(req.query?.id, admin), { method: "DELETE" });
    return { ok: true };
  },
});
