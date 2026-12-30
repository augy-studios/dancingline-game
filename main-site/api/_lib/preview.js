// What a shared link shows in a chat: its title, words, picture and colour.

import { LOOKS } from "../../js/game/looks.js";
import { LEVELS } from "../../js/levels/index.js";
import { difficultyOf } from "../../js/game/points.js";
import { compileLevel } from "../../js/game/level.js";
import { clean, toDef } from "../../js/made/format.js";
import { firstLook, pictureFile } from "../../js/made/picture.js";
import { CODE_LENGTH, normaliseCode } from "../../js/race/p2p.js";

const SITE = "https://dlf.uwuapps.org";
const LINE_RED = "#d8503f";

export const siteLevel = (id) => {
  const def = LEVELS.find((l) => l.id === id);
  return def ? { def } : null;
};
export function playerLevel(row) {
  const def = toDef(clean(row.data), { id: row.id });
  return { def, maker: row.maker, version: row.version, official: row.official };
}

// The level's main colour: its sky where the line sets off, as in its picture
export function colourOf(def) {
  const from = firstLook(def) ? def.made.looks : def.scenes;
  const row = from.findLast((l) => l.beat <= 0) ?? from[0];
  return row.sky ?? (LOOKS[row.look] ?? row.look).sky;
}

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const facts = (def) => `Difficulty ${difficultyOf(def)} of 10, ${clock(compileLevel(def).length)} long.`;

function pictureOf({ def, version }) {
  const file = pictureFile(def);
  return file
    ? { image: `${SITE}/images/previews/${file}.jpg`, kind: "image/jpeg" }
    : { image: `${SITE}/api/page?picture=${def.id}&v=${version ?? 1}`, kind: "image/png" };
}

// The preview of a link, or null for the page's own.
export function previewFor(link, { id, level, reached, code }) {
  if (link === "join") {
    const said = normaliseCode(code);
    return {
      url: `${SITE}/join${said ? `?id=${said}` : ""}`, title: "Join my race in UwU Line", colour: LINE_RED,
      text: said.length === CODE_LENGTH ? `The race code is ${said}. Open the link to race me.` : "Open the link to race me.",
    };
  }
  if (!level) return null;
  const { def, maker, official } = level;
  const by = def.made ? (maker ? `A level by ${maker}. ` : "A level made by a player. ") : "";
  const all = { colour: colourOf(def), ...pictureOf(level), alt: def.name, hide: Boolean(def.made) && !official };
  if (link === "level") return { ...all, url: `${SITE}/l/${id}`, title: def.name, text: `${by}${facts(def)} Open it to play, or to make your own version.` };
  if (link === "edit") return { ...all, hide: true, url: `${SITE}/edit/${id}`, title: `Help make ${def.name}`, text: `${maker || "A player"} invites you to change this level and send your changes back.` };
  const far = /^\d{1,3}$/.test(reached ?? "") ? Math.min(100, Number(reached)) : 0;
  return {
    ...all, url: `${SITE}/p/${id}`,
    title: far === 100 ? `I finished ${def.name}` : far ? `I reached ${far}% on ${def.name}` : def.name,
    text: `${by}${facts(def)} ${far === 100 ? "Can you finish it too?" : far ? "Can you get further?" : "Tap and follow the line."}`,
  };
}

const safe = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function headFor({ url, title, text, colour, image, alt, kind, hide }) {
  const tag = (name, value, by = "property") => `    <meta ${by}="${name}" content="${safe(value)}">\n`;
  return `    <title>${safe(title)} | UwU Line</title>\n` +
    tag("description", text, "name") + tag("theme-color", colour, "name") + (hide ? tag("robots", "noindex", "name") : "") +
    `    <link rel="canonical" href="${safe(url)}">\n` +
    tag("og:type", "website") + tag("og:site_name", "UwU Line") + tag("og:url", url) + tag("og:title", title) + tag("og:description", text) +
    tag("og:image", image ?? `${SITE}/DLF-512.png`) +
    (image ? tag("og:image:type", kind) + tag("og:image:width", 1200) + tag("og:image:height", 630) + tag("og:image:alt", alt) : "") +
    tag("twitter:card", image ? "summary_large_image" : "summary", "name") + tag("twitter:title", title, "name") +
    tag("twitter:description", text, "name") + tag("twitter:image", image ?? `${SITE}/DLF-512.png`, "name");
}

// Puts a head in place of the page's own title, description and preview.
const OLD = /[ \t]*(?:<title>[^<]*<\/title>|<link rel="canonical"[^>]*>|<meta (?:property="og:|name="(?:twitter:|description"|theme-color"))[^>]*>)[ \t]*\r?\n?/g;
export const withHead = (html, head) => html.replace(OLD, "").replace(/(<meta charset="utf-8">\s*?\n)/, (all) => all + head);
