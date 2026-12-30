// Sends one song or sound effect from the private Supabase bucket.
// GET /api/audio?file=<name>, where <name> is listed in js/sound-files.js or is another
// track of the bucket. Players' uploaded songs (made-<id>) are never sent from here.
//
// 404 while a file hasn't been uploaded. The game is then silent for it.
// Browsers and the CDN check back every hour, so a replaced file reaches everyone.

import { isTrackName, SOUND_FILES } from "../js/sound-files.js";
import { configured, readFile, sendFile } from "./_lib/supabase.js";

const BUCKET = "dancingline-audio";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "method" });

  const { file } = req.query;
  if (!SOUND_FILES.includes(file) && !isTrackName(file)) return res.status(404).json({ error: "unknown" });
  if (!configured()) return res.status(503).json({ error: "unavailable" });

  try {
    const found = await readFile(BUCKET, `${file}.mp3`);
    if (!found) return res.status(404).json({ error: "missing" });
    res.setHeader("Content-Type", "audio/mpeg");
    if (found.etag) res.setHeader("ETag", found.etag);
    res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400");
    return await sendFile(res, found.data);
  } catch (err) {
    console.error(err.message);
    return res.status(502).json({ error: "upstream" });
  }
}
