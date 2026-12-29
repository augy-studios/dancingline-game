// Sends one song or sound effect from the private Supabase bucket.
// GET /api/audio?file=<name>, where <name> is listed in js/sound-files.js.
//
// 404 while a file hasn't been uploaded. The game then plays its own version.

import { SOUND_FILES } from "../js/sound-files.js";
import { configured, readFile } from "./_lib/supabase.js";

const BUCKET = "dancingline-audio";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "method" });

  const { file } = req.query;
  if (!SOUND_FILES.includes(file)) return res.status(404).json({ error: "unknown" });
  if (!configured()) return res.status(503).json({ error: "unavailable" });

  try {
    const data = await readFile(BUCKET, `${file}.mp3`);
    if (!data) return res.status(404).json({ error: "missing" });
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=2592000");
    return res.status(200).send(data);
  } catch (err) {
    console.error(err.message);
    return res.status(502).json({ error: "upstream" });
  }
}
