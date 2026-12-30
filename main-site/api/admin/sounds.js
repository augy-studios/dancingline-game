// Admins only. The songs and effects in the private bucket.
// GET         -> { sounds: [{ name, bytes, updated_at }] }: every file there, and null for one the game wants
// GET ?play=  -> { url } that plays one file for ten minutes
// POST { name } -> { upload_url }, where the page then PUTs the MP3.
// DELETE ?name= -> { ok }, for tracks the game doesn't use
// Files go straight to storage: some are too big to pass through a function.

import { endpoint, HttpError } from "../_lib/http.js";
import { requireAdmin } from "../_lib/auth.js";
import { deleteFile, listFiles, playAddress, uploadAddress } from "../_lib/supabase.js";
import { SOUND_FILES } from "../../js/sound-files.js";

const BUCKET = "dancingline-audio";

function checked(name) {
  if (typeof name !== "string" || name.length > 60 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
    throw new HttpError(400, "bad_name", "A track's name is made of small letters, numbers and dashes.");
  }
  // Those are the songs of shared levels, looked after on the Levels tab.
  if (name.startsWith("made-")) throw new HttpError(400, "bad_name", "A track's name can't start with made-.");
  return name;
}

export default endpoint({
  async GET({ req, res }) {
    await requireAdmin(req);
    res.setHeader("Cache-Control", "no-store");
    if (req.query?.play !== undefined) return { url: await playAddress(BUCKET, `${checked(req.query.play)}.mp3`, 600) };
    const files = new Map((await listFiles(BUCKET)).map((f) => [f.name, f]));
    const others = [...files.keys()].filter((n) => n.endsWith(".mp3")).map((n) => n.slice(0, -4)).filter((n) => !SOUND_FILES.includes(n) && !n.startsWith("made-")).sort();
    return {
      sounds: [...SOUND_FILES, ...others].map((name) => {
        const f = files.get(`${name}.mp3`);
        return { name, bytes: f?.metadata?.size ?? null, updated_at: f?.updated_at ?? null };
      }),
    };
  },
  async POST({ req, body }) {
    await requireAdmin(req);
    return { upload_url: await uploadAddress(BUCKET, `${checked(body.name)}.mp3`) };
  },
  async DELETE({ req }) {
    await requireAdmin(req);
    const name = checked(req.query?.name);
    if (SOUND_FILES.includes(name)) throw new HttpError(400, "in_use", "The game uses that one. Replace it instead.");
    await deleteFile(BUCKET, `${name}.mp3`);
    return { ok: true };
  },
});
