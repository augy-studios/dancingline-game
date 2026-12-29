// Admins only. The songs and effects in the private bucket.
// GET  -> { sounds: [{ name, bytes, updated_at }] }, null for one not uploaded
// POST { name } -> { upload_url }, where the page then PUTs the MP3.
// Files go straight to storage: some are too big to pass through a function.

import { endpoint, HttpError } from "../_lib/http.js";
import { requireAdmin } from "../_lib/auth.js";
import { listFiles, uploadAddress } from "../_lib/supabase.js";
import { SOUND_FILES } from "../../js/sound-files.js";

const BUCKET = "dancingline-audio";

export default endpoint({
  async GET({ req, res }) {
    await requireAdmin(req);
    res.setHeader("Cache-Control", "no-store");
    const files = new Map((await listFiles(BUCKET)).map((f) => [f.name, f]));
    return {
      sounds: SOUND_FILES.map((name) => {
        const f = files.get(`${name}.mp3`);
        return { name, bytes: f?.metadata?.size ?? null, updated_at: f?.updated_at ?? null };
      }),
    };
  },
  async POST({ req, body }) {
    await requireAdmin(req);
    if (!SOUND_FILES.includes(body.name)) throw new HttpError(400, "bad_name", "The game has no sound by that name.");
    return { upload_url: await uploadAddress(BUCKET, `${body.name}.mp3`) };
  },
});
