// The pages behind links people share, with a preview of their own for chats and social sites. The page
// itself is index.html or editor.html, only its head is changed, so it works the same with no preview.
// vercel.json sends the links here:
//
// /p/<level>        ?link=play   play a level, with ?reached=<percent> for a shared run
// /l/<level>        ?link=level  a player's level in the editor, private or not
// /edit/<level>     ?link=edit   an edit link. Its secret is after the #, so it never gets here
// /join?id=<code>   ?link=join   a race
//
// GET ?picture=<level> -> the picture of a player's level, as a PNG
//
// Looking at a preview doesn't count as opening the level.

import { readFile } from "node:fs/promises";
import { configured } from "./_lib/supabase.js";
import { levelRow } from "./_lib/edits.js";
import { headFor, playerLevel, previewFor, siteLevel, withHead } from "./_lib/preview.js";
import { drawLevel } from "./_lib/drawing.js";

const PAGES = { play: "index", join: "index", level: "editor", edit: "editor" };
const one = (v) => (Array.isArray(v) ? v[0] : v);

async function find(id) {
  const own = siteLevel(id);
  if (own || !configured()) return own;
  const row = await levelRow(id, "id,data,maker,version,official");
  return row && playerLevel(row);
}

const quietly = async (what) => {
  try {
    return await what();
  } catch (err) {
    console.error(err);
    return null;
  }
};

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  const { link, level: id, picture } = Object.fromEntries(Object.entries(req.query).map(([k, v]) => [k, one(v)]));

  if (picture !== undefined) {
    const png = await quietly(async () => {
      const level = await find(picture);
      return level?.def.made ? drawLevel(level.def) : null;
    });
    if (!png) return res.status(404).json({ error: "gone" });
    res.setHeader("Content-Type", "image/png");
    // The address changes with the level's version.
    res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=86400");
    return res.status(200).send(png);
  }

  const page = Object.hasOwn(PAGES, link ?? "") ? PAGES[link] : "index";
  const html = await readFile(new URL(`../${page}.html`, import.meta.url), "utf8");
  const level = link === "join" || !id ? null : await quietly(() => find(id));
  const preview = previewFor(link, { id, level, reached: one(req.query.reached), code: one(req.query.id) });
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60, stale-while-revalidate=600");
  return res.status(200).send(preview ? withHead(html, headFor(preview)) : html);
}
