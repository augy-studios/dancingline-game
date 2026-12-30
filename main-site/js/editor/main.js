// The level editor page: the levels on this device, the song step, sharing, and links to shared levels.

import { hydrateIcons, closeModal, openModal, topModal } from "../ui.js";
import { settings } from "../store.js";
import { clean, tryOut } from "../made/format.js";
import { isMine, openLevel, report, REASONS, shareLevel, songUrl, takeDown } from "../made/cloud.js";
import { allLevels, deleteLevel, getLevel, getSong, newKey, saveLevel, saveSong } from "./library.js";
import { MAX_FILE, prepareSong } from "./music.js";
import { btn, el, note, num, row, slide, tick, two, words } from "./parts.js";
import { builtIn, remake, songOf } from "./remake.js";
import { suggestPath } from "./suggest.js";
import { LEVELS } from "../levels/index.js";

const $ = (id) => document.getElementById(id);
hydrateIcons();

let toastTimer = null;
function toast(text) {
  clearTimeout(toastTimer);
  $("toast").classList.toggle("on", Boolean(text));
  if (!text) return;
  $("toast").textContent = text;
  toastTimer = setTimeout(() => $("toast").classList.remove("on"), Math.max(1800, text.length * 55));
}

const linkTo = (id) => `${location.origin}/l/${id}`;
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/* The list */

async function drawMine() {
  let levels;
  try {
    levels = await allLevels();
  } catch (err) {
    console.error(err);
    $("homeMsg").textContent = "This browser won't let the site keep levels here. Private windows often do that.";
    return;
  }
  $("mine").replaceChildren(...levels.map((level) => {
    const { data } = level;
    const seconds = (data.track.reduce((sum, s) => sum + (s.b ?? s), 0) * 60) / data.song.bpm;
    let sure = false;
    const gone = btn("", async () => {
      if (!sure) {
        sure = true;
        gone.replaceChildren("Really delete?");
        setTimeout(() => { sure = false; drawMine(); }, 3500);
        return;
      }
      await deleteLevel(level.key);
      drawMine();
    }, { ico: "trash", kind: "btn-small", title: `Delete ${data.name}` });
    return el("div", { className: "glass mine-row" },
      el("div", {}, el("strong", { textContent: data.name }),
        el("small", { textContent: `${clock(seconds)}, ${data.things.length} things, changed ${new Date(level.at).toLocaleDateString()}${level.shared ? ", shared" : ""}` })),
      el("div", { className: "row" },
        btn("Edit", () => edit(level.key), { ico: "pencil", kind: "btn-small btn-primary" }),
        btn("", async () => { await saveLevel({ ...level, key: newKey(), shared: null, data: { ...data, name: `${data.name} 2`.slice(0, 40) } }); drawMine(); }, { ico: "copy", kind: "btn-small", title: `Copy ${data.name}` }),
        gone));
  }), ...(levels.length ? [] : [note("Nothing here yet.")]));
}

/* Into the editor and out of it */

let editor = null;
async function edit(key) {
  try {
    const level = await getLevel(key), song = await getSong(level.song);
    if (!song) return toast("This level's song is missing on this device");
    $("game").classList.remove("hidden");
    $("home").inert = true;
    document.body.classList.add("playing");
    if (!editor) {
      const { Editor } = await import("./edit.js");
      editor = new Editor({ toast, onLeave: home, onShare: share });
      editor.keepMaker = (name) => { try { localStorage.setItem("dancingline.maker", name.trim()); } catch { /* not kept */ } };
      window.levelEditor = editor;
    }
    await editor.open(level, song);
  } catch (err) {
    console.error(err);
    home();
    toast(err.code === "bad_level" ? err.message : "This level couldn't be opened. The editor needs WebGL.");
  }
}

function home() {
  $("game").classList.add("hidden");
  $("home").inert = false;
  document.body.classList.remove("playing");
  drawMine();
}

/* A new level: the song first */

const STEPS = [["read", "Reading the file"], ["decode", "Opening the song"], ["convert", "Turning it into an MP3"], ["check", "Checking it"], ["beats", "Finding the beats"]];
let working = null;

const head = (id, text) => el("div", { className: "modal-head" }, el("h2", { id, textContent: text }),
  el("button", { type: "button", className: "icon-btn small", innerHTML: '<span data-icon="close"></span>', ariaLabel: "Close", onclick: closeTop }));

function closeTop() {
  working?.abort();
  working = null;
  const id = topModal();
  if (id) closeModal(id);
}

function newLevel() {
  const input = el("input", { type: "file", accept: "audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac" });
  const drop = el("label", { className: "drop" }, el("strong", { textContent: "Choose a song" }), el("span", { textContent: `Up to ${MAX_FILE / 1048576} MB. MP3 or M4A, others work in most browsers.` }), input);
  const wrong = el("p", { className: "wrong", role: "alert" });
  const take = (file) => file && prepare(file, wrong);
  input.addEventListener("change", () => take(input.files[0]));
  for (const [name, on] of [["dragover", true], ["dragleave", false], ["drop", false]]) {
    drop.addEventListener(name, (e) => { e.preventDefault(); drop.classList.toggle("over", on); if (name === "drop") take(e.dataTransfer.files[0]); });
  }
  $("songBody").replaceChildren(head("songTitle", "New level"), drop, wrong, note("The song stays on this device until you share the level."),
    el("h3", { textContent: "Or remake one of ours" }),
    el("div", { className: "two" }, ...LEVELS.map((def) => btn(def.name, () => startFrom(def)))));
  hydrateIcons($("songBody"));
  openModal("songModal");
  working = null;
}

async function prepare(file, wrong) {
  working = new AbortController();
  const { signal } = working;
  const meter = el("span", { className: "meter" }, el("span", {})), says = el("p", { className: "note", role: "status" });
  $("songBody").replaceChildren(head("songTitle", "Getting your song ready"), says, meter, note("Editing opens when this is done."));
  hydrateIcons($("songBody"));
  try {
    const song = await prepareSong(file, { signal, onStep(name, done) {
      says.textContent = STEPS.find(([id]) => id === name)?.[1] ?? "Working";
      meter.firstChild.style.width = `${Math.round(done * 100)}%`;
    } });
    if (signal.aborted) return;
    settle(song, file.name.replace(/\.[^.]+$/, "").slice(0, 40));
  } catch (err) {
    if (signal.aborted) return;
    if (!err.code) console.error(err);
    newLevel();
    $("songBody").querySelector(".wrong").textContent = err.message || "Something went wrong with this file.";
  }
}

// Its beats are known already, so what was found in the music follows the level's own.
function onBeat(info, def) {
  const period = 60 / def.bpm;
  return { ...info, bpm: def.bpm, offset: (def.song.from ?? 0) % period };
}

async function builtInSong(def, onStep, signal) {
  const key = `level-${def.id}`;
  const kept = await getSong(key);
  if (kept) return kept;
  const { mp3, ...info } = await prepareSong(await songOf(def), { onStep, signal, maxBytes: MAX_FILE });
  const song = { key, name: def.name, mp3, info: onBeat(info, def) };
  await saveSong(song);
  return song;
}

// A level of the player's own, made from a built-in one
async function startFrom(def) {
  working = new AbortController();
  const { signal } = working;
  const meter = el("span", { className: "meter" }, el("span", {})), says = el("p", { className: "note", role: "status", textContent: "Getting the song" });
  $("songBody").replaceChildren(head("songTitle", `Remaking ${def.name}`), says, meter, note("Editing opens when this is done."));
  hydrateIcons($("songBody"));
  openModal("songModal");
  try {
    const song = await builtInSong(def, (name, done) => {
      says.textContent = STEPS.find(([id]) => id === name)?.[1] ?? "Working";
      meter.firstChild.style.width = `${Math.round(done * 100)}%`;
    }, signal);
    if (signal.aborted) return;
    const key = newKey();
    await saveLevel({ key, data: remake(def, { maker, length: song.info.duration }), song: song.key, shared: null });
    closeModal("songModal");
    working = null;
    await edit(key);
  } catch (err) {
    if (signal.aborted) return;
    if (!err.code) console.error(err);
    newLevel();
    $("songBody").querySelector(".wrong").textContent = err.message || "This level couldn't be opened.";
  }
}

let maker = "";
try { maker = localStorage.getItem("dancingline.maker") ?? settings.name ?? ""; } catch { /* none kept */ }

// The song is ready: which part of it, how hard, and whose path
function settle(song, name) {
  const plan = { name, difficulty: 3, from: 0, to: Math.min(song.duration, 180), mine: false };
  const wrong = el("p", { className: "wrong", role: "alert" });
  const start = btn("Start editing", async () => {
    start.disabled = true;
    try {
      const path = suggestPath(song, { difficulty: plan.difficulty, from: plan.from, to: plan.to });
      const { mp3, ...info } = song;
      const data = clean({
        v: 1, name: plan.name, maker, difficulty: path.difficulty, seed: path.seed,
        song: { id: null, bpm: path.bpm, from: path.start, length: song.duration },
        speed: path.speed, width: path.width, dir: 0, thick: 1.2, track: path.track, ground: -7, water: null,
        rise: [], looks: [], cameras: [{ beat: 0, over: 0, kind: "3d", yaw: 45, pitch: 48, dist: 42, lead: 7 }], things: [], moves: [],
      });
      const songKey = newKey(), key = newKey();
      await saveSong({ key: songKey, name, mp3, info });
      await saveLevel({ key, data, song: songKey, shared: null });
      working = null;
      closeModal("songModal");
      await edit(key);
      if (plan.mine && editor) { editor.playing.on = true; editor.drawPanel(); }
    } catch (err) {
      if (!err.code) console.error(err);
      wrong.textContent = err.message || "This didn't work. Is this device's storage full?";
      start.disabled = false;
    }
  }, { ico: "pencil", kind: "btn-primary" });
  $("songBody").replaceChildren(head("songTitle", "Your song is ready"),
    note(`${clock(song.duration)} long, about ${Math.round(song.bpm)} beats a minute.`),
    words("Level name", name, 40, (v) => { plan.name = v; }),
    two(num("From (seconds)", plan.from, (v) => { plan.from = v; }, { low: 0, high: song.duration - 8 }), num("To (seconds)", plan.to, (v) => { plan.to = v; }, { low: 8, high: song.duration })),
    slide("Difficulty of the suggested path", 3, 1, 5, 1, (v) => { plan.difficulty = v; }),
    tick("Make the path by playing", false, (on) => { plan.mine = on; }, "You'll still get a suggested path to play over"),
    wrong, start);
  hydrateIcons($("songBody"));
}

/* Sharing */

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Link copied");
  } catch {
    toast("Couldn't copy. Hold the link to copy it yourself");
  }
}

function share(ed) {
  const { entry } = ed;
  let agreed = Boolean(entry.data.song.id || entry.data.song.base);
  const wrong = el("p", { className: "wrong", role: "alert" });
  const meter = el("span", { className: "meter", hidden: true }, el("span", {}));
  const mine = entry.shared && isMine(entry.shared);
  const go = btn(mine ? "Update my link" : "Make a link", async () => {
    wrong.textContent = "";
    try {
      tryOut(clean(ed.data));
    } catch (err) {
      wrong.textContent = `${err.message}${err.beat != null ? ` It stops at beat ${Math.round(err.beat * 10) / 10}.` : ""}`;
      return;
    }
    if (!agreed) { wrong.textContent = "Tick the box about the song first."; return; }
    go.disabled = true;
    meter.hidden = false;
    try {
      await ed.save();
      const song = await getSong(entry.song);
      const saved = await shareLevel({ id: entry.shared, data: ed.data, mp3: song.mp3, agreed, onProgress: (k) => { meter.firstChild.style.width = `${Math.round(k * 100)}%`; } });
      entry.shared = saved.id;
      // Only the song's id: the level may have been changed since.
      ed.data.song.id = saved.data.song.id;
      ed.past = ed.past.map((text) => { const d = JSON.parse(text); d.song.id = saved.data.song.id; return JSON.stringify(d); });
      await ed.save();
      share(ed);
      toast(mine ? "Your link shows the new version" : "Your level is shared");
    } catch (err) {
      if (!err.code) console.error(err);
      wrong.textContent = err.message || "Sharing didn't work. Try again.";
      go.disabled = false;
      meter.hidden = true;
    }
  }, { ico: "share", kind: "btn-primary" });
  let sure = false;
  const down = mine && btn("Take the link down", async () => {
    if (!sure) { sure = true; down.replaceChildren("Really take it down?"); return; }
    try {
      await takeDown(entry.shared);
      entry.shared = null;
      await ed.save();
      share(ed);
    } catch (err) {
      wrong.textContent = err.message;
    }
  }, { ico: "trash" });
  $("shareBody").replaceChildren(...[head("shareTitle", "Share your level"),
    mine && el("p", { className: "link", textContent: linkTo(entry.shared) }),
    mine && row(btn("Copy the link", () => copyText(linkTo(entry.shared)), { ico: "copy" }), btn("Play it", () => window.open(`/?made=${entry.shared}`, "_blank", "noopener"), { ico: "play" })),
    !entry.data.song.id && !entry.data.song.base && tick("I may share this song", agreed, (on) => { agreed = on; }, "It is mine, or its owner lets me"),
    wrong, meter, go, down || null,
    note("Anyone with the link can play it and make their own copy. Only this device can change it. Links nobody opens for 90 days are deleted."),
  ].filter(Boolean));
  hydrateIcons($("shareBody"));
  openModal("shareModal");
}

/* Someone's link */

async function openShared(id) {
  const msg = $("homeMsg");
  msg.textContent = "Opening the level";
  let found;
  try {
    found = await openLevel(id);
  } catch (err) {
    msg.textContent = err.message || "This level couldn't be opened.";
    return;
  }
  msg.textContent = "";
  const { data, maker: by } = found;
  const says = el("p", { className: "note left", role: "status" });
  const copy = btn("Make my own copy", async () => {
    copy.disabled = true;
    const had = isMine(id) && (await allLevels()).find((l) => l.shared === id);
    if (had) return edit(had.key);
    try {
      says.textContent = "Getting the song";
      const step = (name) => { says.textContent = STEPS.find(([s]) => s === name)?.[1] ?? ""; };
      const from = builtIn(data.song.base);
      if (from) {
        const song = await builtInSong(from, step), key = newKey();
        await saveLevel({ key, data: clean(data), song: song.key, shared: isMine(id) ? id : null });
        history.replaceState(null, "", "/editor");
        card.remove();
        await edit(key);
        return;
      }
      const res = await fetch(found.song_url ?? songUrl(data.song.id));
      if (!res.ok) throw new Error("The song couldn't be loaded. Try again.");
      const song = await prepareSong(new File([await res.blob()], "song.mp3", { type: "audio/mpeg" }), { onStep: step });
      const { mp3, ...info } = song;
      const songKey = newKey(), key = newKey();
      await saveSong({ key: songKey, name: data.name, mp3, info });
      await saveLevel({ key, data: clean(data), song: songKey, shared: isMine(id) ? id : null });
      history.replaceState(null, "", "/editor");
      card.remove();
      await edit(key);
    } catch (err) {
      says.textContent = err.message || "That didn't work. Try again.";
      copy.disabled = false;
    }
  }, { ico: "pencil" });
  if (isMine(id)) copy.lastChild.textContent = "Edit it";
  const card = el("section", { className: "glass mine-row shared" },
    el("div", {}, el("strong", { textContent: data.name }), el("small", { textContent: by ? `by ${by}` : "Made by a player" }), says),
    el("div", { className: "row" }, el("a", { className: "btn btn-small btn-primary", href: `/?made=${id}`, textContent: "Play" }), copy, btn("Report", () => reportBox(id), { ico: "flag" })));
  card.querySelectorAll(".btn").forEach((b) => b.classList.add("btn-small"));
  $("newBtn").before(card);
}

function reportBox(id) {
  let reason = null, text = "";
  const wrong = el("p", { className: "wrong", role: "alert" });
  const picks = REASONS.map((r) => btn(r.text, () => { reason = r.id; picks.forEach((b, i) => b.setAttribute("aria-pressed", String(REASONS[i].id === reason))); }, { press: false }));
  const send = btn("Send", async () => {
    if (!reason) { wrong.textContent = "Pick a reason first."; return; }
    send.disabled = true;
    try {
      await report(id, reason, text);
      closeModal("shareModal");
      toast("Thank you. Someone will look at it");
    } catch (err) {
      wrong.textContent = err.message;
      send.disabled = false;
    }
  }, { ico: "send", kind: "btn-primary" });
  $("shareBody").replaceChildren(head("shareTitle", "Report this level"), el("div", { className: "stack" }, ...picks), words("Anything to add?", "", 300, (v) => { text = v; }), wrong, send);
  hydrateIcons($("shareBody"));
  openModal("shareModal");
}

/* Start */

$("newBtn").onclick = newLevel;
for (const id of ["songModal", "shareModal"]) $(id).addEventListener("pointerdown", (e) => { if (e.target.id === id && !working) closeTop(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && topModal()) { e.stopPropagation(); closeTop(); } }, true);
drawMine();
const shared = location.pathname.match(/^\/l\/([^/]+)\/?$/)?.[1];
if (shared) openShared(shared);
const wanted = builtIn(new URLSearchParams(location.search).get("from"));
if (wanted) {
  history.replaceState(null, "", "/editor");
  startFrom(wanted);
}
