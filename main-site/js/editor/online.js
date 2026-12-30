// The account's side of the editor page: its shared levels, and copies of levels from the server.

import { clean } from "../made/format.js";
import { myLevels, openLevel, songBlob } from "../made/cloud.js";
import { explain, signedIn, signOut } from "../session.js";
import { closeModal } from "../ui.js";
import { allLevels, getSong, newKey, saveLevel, saveSong } from "./library.js";
import { MAX_FILE, prepareSong } from "./music.js";
import { btn, el, note } from "./parts.js";
import { builtIn } from "./remake.js";
import { sheet, signInBox } from "./sheet.js";

export const named = (name, ending) => `${name.slice(0, 40 - ending.length)}${ending}`;
export const sameSong = (a, b) => a.id === b.id && a.base === b.base && a.track === b.track;

// What the server last said: { user, levels, sent }, or null when signed out or not reached.
export let mine = null;
export const mineRow = (id) => mine?.levels.find((l) => l.id === id) ?? null;

// Asks again. Throws when it can't be asked; an ended session just leaves `mine` empty.
export async function refresh() {
  if (!signedIn()) return (mine = null);
  try {
    return (mine = await myLevels());
  } catch (err) {
    mine = null;
    if (err.status !== 401) throw err;
    explain(err);
    return null;
  }
}

// Where a level is on its way to the site, or ""
export const standing = (level) => (level.official ? "published" : { waiting: "waiting for an admin", declined: "not published" }[level.review] ?? "");

/* Copies. `builtInSong` and `trackSong` come from the page, which keeps those songs. */

let page = null;
export const setPage = (parts) => { page = parts; };

// The song of a level from the server, not yet kept: a row of the songs store.
export async function songRow(data, { copied = false, step } = {}) {
  const from = builtIn(data.song.base);
  if (from) return page.builtInSong(from, step);
  if (data.song.track) return page.trackSong(data.song.track, step);
  const blob = await songBlob(data.song.id);
  const { mp3, ...info } = await prepareSong(new File([blob], "song.mp3", { type: "audio/mpeg" }), { onStep: step, maxBytes: MAX_FILE });
  // Only the account that uploaded a song is offered its sharing choices.
  return { key: newKey(), name: data.name, mp3, info, ...(copied ? { copied: true } : { sent: data.song.id }) };
}

export async function keepSong(data, options) {
  const song = await songRow(data, options);
  await saveSong(song);
  return song.key;
}

// A level from the server, kept on this device. Returns its key.
export async function keepCopy(data, fields, options) {
  const key = newKey();
  await saveLevel({ shared: null, ...fields, key, data: clean(data), song: await keepSong(data, options) });
  return key;
}

// This device's copy of one of the account's levels.
export const localCopy = async (id) => (await allLevels()).find((l) => l.shared === id && !l.edit) ?? null;

// Puts the shared version into this device's copy, keeping what was there under another name.
export async function takeVersion(local, data, version, ending) {
  await saveLevel({ ...local, key: newKey(), shared: null, version: undefined, edit: undefined, data: { ...local.data, name: named(local.data.name, ending) } });
  if (!sameSong(local.data.song, data.song)) local.song = await keepSong(data, { copied: true });
  local.data = clean(data);
  local.version = version;
  await saveLevel(local);
}

/* Opening one of the account's levels */

export async function openMine(row, says) {
  try {
    const local = await localCopy(row.id);
    if (local && !(local.version < row.version)) return page.edit(local.key);
    if (local) return newer(local, row);
    says("Getting the level");
    const found = await openLevel(row.id);
    const key = await keepCopy(found.data, { shared: row.id, version: found.version }, { copied: !row.song_mine });
    says("");
    await page.edit(key);
  } catch (err) {
    says(err.message || "This level couldn't be opened.");
  }
}

// The level was changed somewhere else since this device's copy was made.
function newer(local, row) {
  const wrong = el("p", { className: "wrong", role: "alert" });
  const get = btn("Get the newer version", async () => {
    get.disabled = true;
    try {
      const found = await openLevel(row.id);
      await takeVersion(local, found.data, found.version, " (earlier copy)");
      closeModal("shareModal");
      await page.edit(local.key);
    } catch (err) {
      wrong.textContent = err.message || "That didn't work. Try again.";
      get.disabled = false;
    }
  }, { kind: "btn-primary" });
  sheet("A newer version",
    note("This level was changed on another device, or by accepting a change. Getting it keeps this device's copy too."),
    wrong, get,
    btn("Open this device's copy", () => { closeModal("shareModal"); page.edit(local.key); }));
}

/* The list under the device's own levels */

function accountSheet() {
  sheet("Your account", ...signInBox("Sign in, or make an account, to see the levels you've shared.", () => { closeModal("shareModal"); page.drawMine(); }));
}

export async function drawShared(box) {
  const title = el("h2", { textContent: "My shared levels" });
  if (!signedIn()) {
    mine = null;
    return box.replaceChildren(title, note("Sharing needs an account. Sign in to see your shared levels on any device."),
      btn("Sign in", accountSheet, { ico: "user", kind: "btn-small" }));
  }
  if (!mine) box.replaceChildren(title, note("Loading"));
  try {
    if (!(await refresh())) return drawShared(box);
  } catch (err) {
    return box.replaceChildren(title, note(err.message || "Your shared levels couldn't be loaded."), btn("Try again", () => drawShared(box), { kind: "btn-small" }));
  }
  const rows = mine.levels.map((level) => {
    const says = el("small", { role: "status" });
    const about = [`version ${level.version}`, standing(level), level.waiting && waiting(level.waiting)].filter(Boolean).join(", ");
    return el("div", { className: "glass mine-row" },
      el("div", {}, el("strong", { textContent: level.name }), el("small", { textContent: about }), says),
      el("div", { className: "row" }, ...[
        btn("Open", () => openMine(level, (text) => { says.textContent = text; }), { ico: "pencil", kind: "btn-small" }),
        level.waiting > 0 && btn(`Changes (${level.waiting})`, () => page.changes(level.id, level.name), { kind: "btn-small btn-primary" }),
        el("a", { className: "btn btn-small", href: `/?made=${level.id}`, textContent: "Play" })].filter(Boolean)));
  });
  const sent = mine.sent.map((s) => el("p", { className: "note left sent" }, el("a", { href: `/l/${s.id}`, textContent: s.name }), `: ${STATUS[s.status] ?? s.status}`));
  const out = btn("Sign out", async () => {
    out.disabled = true;
    const done = signOut().catch(() => {});
    mine = null;
    page.drawMine();
    await done;
  }, { kind: "btn-small" });
  box.replaceChildren(title, ...(rows.length ? rows : [note("Nothing shared yet.")]),
    ...(sent.length ? [el("h2", { textContent: "Changes you sent" }), ...sent] : []),
    el("div", { className: "account-who" }, el("p", { textContent: `Signed in as ${mine.user}` }), out));
}

export const waiting = (n) => `${n} ${n === 1 ? "change" : "changes"} waiting`;
export const STATUS = { waiting: "waiting for the maker", accepted: "accepted", declined: "declined" };
