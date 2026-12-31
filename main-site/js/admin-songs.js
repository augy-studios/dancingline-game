// The admin page's tap maps: players' shared songs, and tapping one for any song or track.

import { ApiError } from "./api.js";
import { ask, button, el } from "./session.js";
import { icon } from "./icons.js";
import { MAX_FILE, prepareSong } from "./editor/music.js";
import { openTapper } from "./editor/tapper.js";
import { LEVELS } from "./levels/index.js";
import { soundUrl } from "./sound-files.js";

const SOURCES = { admin: "admin", player: "player", auto: "automatic" };
const clock = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "length not known");

// A song's name with a button beside it that copies the name.
export function songName(name, say) {
  let timer = null;
  const copy = el("button", { type: "button", className: "icon-btn small", title: "Copy the name", innerHTML: icon("copy"), onclick: async () => {
    try {
      await navigator.clipboard.writeText(name);
    } catch {
      say("Couldn't copy. Select the name to copy it yourself.");
      return;
    }
    say(`Copied "${name}".`);
    copy.innerHTML = icon("done");
    clearTimeout(timer);
    timer = setTimeout(() => { copy.innerHTML = icon("copy"); }, 1800);
  } });
  copy.setAttribute("aria-label", `Copy the name ${name}`);
  return el("span", { className: "song-name" }, el("span", { textContent: name }), copy);
}

// Fetches a song, opens the tapping screen with the best map there is, and saves what was made as the admin's.
export async function tapFor({ track, song }, heading, say) {
  const query = track ? `track=${encodeURIComponent(track)}` : `taps=${song}`;
  say("Getting the song");
  const { maps } = await ask("GET", `/api/admin/sounds?${query}`);
  const { url } = await ask("GET", `/api/admin/sounds?${track ? `play=${encodeURIComponent(track)}` : `songs=1&play=${song}`}`);
  const res = await fetch(url).catch(() => null);
  if (!res?.ok) throw new ApiError(res?.status ?? 0, "storage", "The song couldn't be loaded. Try again.");
  const { mp3, ...info } = await prepareSong(new File([await res.blob()], "song.mp3", { type: "audio/mpeg" }), { maxBytes: MAX_FILE });
  say();
  // A track with a level of its own is tapped in that level.
  const def = track && LEVELS.find((l) => l.song?.src === soundUrl(track));
  const made = await openTapper({ mp3, info, def, taps: maps[0]?.taps, source: maps[0]?.source, heading: `Tap map: ${heading}` });
  if (!made) return false;
  await ask("POST", "/api/admin/sounds", { action: "taps", ...(track ? { track } : { song }), taps: made.taps });
  say("Tap map saved.");
  return true;
}

// After an upload: would the admin like to tap one now?
export function askToTap(box, names, title, tap) {
  if (!names.length) return;
  const card = el("div", { className: "tap-ask" }, el("p", { textContent: "Add a tap map now?" }),
    ...names.map((name) => button(`Tap ${title(name)}`, function () { tap(this, name); })),
    button("Not now", () => card.remove()));
  box.prepend(card);
}

export async function loadSongs(box, page) {
  const { during, say, asksTwice, listen } = page;
  const { songs } = await ask("GET", "/api/admin/sounds?songs=1");
  const row = (s) => {
    const name = s.title || s.id;
    const maps = s.maps.length ? s.maps.map((m) => `${SOURCES[m.source]}${m.by_name ? ` by ${m.by_name}` : ""}`).join(", ") : "none";
    const about = [
      `${s.artist ? `by ${s.artist}, ` : ""}${clock(s.seconds)}, ${(s.bytes / 1048576).toFixed(1)} MB`,
      `Shared ${new Date(s.created_at).toLocaleDateString()}, used by ${s.levels} ${s.levels === 1 ? "level" : "levels"}`,
      `Tap map: ${maps}`,
    ];
    const again = () => loadSongs(box, page);
    const play = button("Play", () => listen(s.id, play, `/api/admin/sounds?songs=1&play=${s.id}`));
    const taps = button("Tap map", () => during(taps, async () => { if (await tapFor({ song: s.id }, name, say)) await again(); }));
    const decide = button(s.approved_at ? "Take back" : "Approve", () => during(decide, async () => {
      await ask("POST", "/api/admin/sounds", { action: s.approved_at ? "takeback" : "approve", id: s.id });
      await again();
    }), s.approved_at ? "" : "btn-primary");
    const remove = asksTwice("Delete", (b) => during(b, async () => {
      await ask("DELETE", `/api/admin/sounds?song=${s.id}`);
      await again();
    }));
    return el("li", {}, el("span", {}, songName(name, say), ...about.map((textContent) => el("small", { textContent }))), play, taps, decide, remove);
  };
  const list = (label, some, empty) => [el("h2", { textContent: label }),
    some.length ? el("ul", { className: "account-list level-list" }, ...some.map(row)) : el("p", { className: "note left", textContent: empty })];
  box.replaceChildren(
    el("p", { className: "note left", textContent: "Songs players let others use. Only approved ones are listed in the editor. Listen to one before you approve it." }),
    ...list("Waiting for approval", songs.filter((s) => !s.approved_at), "Nothing is waiting."),
    ...list("Approved", songs.filter((s) => s.approved_at), "No song is approved yet."));
}
