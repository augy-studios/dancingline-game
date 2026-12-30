// The level editor page: the levels on this device, the song step, sharing, and links to shared levels.

import { hydrateIcons, closeModal, openModal, topModal } from "../ui.js";
import { settings } from "../store.js";
import { clean, onSite, tryOut } from "../made/format.js";
import { isMine, openLevel, openSongs, publish, report, REASONS, sendTaps, setOpen, shareLevel, songBlob, songTaps, takeDown, trackTaps } from "../made/cloud.js";
import { autoTaps } from "../made/taps.js";
import { hasRudeWord } from "../word-filter.js";
import { openTapper } from "./tapper.js";
import { allLevels, deleteLevel, getLevel, getSong, newKey, saveLevel, saveSong } from "./library.js";
import { MAX_FILE, prepareSong } from "./music.js";
import { btn, el, note, num, row, slide, tick, two, words } from "./parts.js";
import { builtIn, remake, songOf } from "./remake.js";
import { changesSheet, linkSection, lookSheet, openEditLink, sendSheet, setPage as setChanges, stopLooking } from "./changes.js";
import { drawShared, keepCopy, mineRow, openMine, refresh, setPage as setOnline, waiting } from "./online.js";
import { cameBack, sheet, signInBox } from "./sheet.js";
import { explain, signedIn, signOut } from "../session.js";
import { suggestPath } from "./suggest.js";
import { LEVELS } from "../levels/index.js";
import { soundUrl, trackTitle } from "../sound-files.js";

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

// The device's levels, then the account's, then counts of waiting changes on the first.
async function drawMine() {
  await drawDevice();
  await drawShared($("sharedList"));
  // Again, now that the counts are known.
  await drawDevice();
}

async function drawDevice() {
  let levels;
  try {
    levels = await allLevels();
  } catch (err) {
    console.error(err);
    $("homeMsg").textContent = "This browser won't let the site keep levels here. Private windows often do that.";
    return;
  }
  $("mine").replaceChildren(...levels.map((level) => {
    const { data, edit: theirs } = level;
    const row = level.shared ? mineRow(level.shared) : null;
    const seconds = (data.track.reduce((sum, s) => sum + (s.b ?? s), 0) * 60) / data.song.bpm;
    let sure = false;
    const gone = btn("", async () => {
      if (!sure) {
        sure = true;
        gone.replaceChildren("Really delete?");
        setTimeout(() => { sure = false; drawDevice(); }, 3500);
        return;
      }
      await deleteLevel(level.key);
      drawMine();
    }, { ico: "trash", kind: "btn-small", title: `Delete ${data.name}` });
    return el("div", { className: "glass mine-row" },
      el("div", {}, el("strong", { textContent: data.name }),
        el("small", { textContent: `${clock(seconds)}, ${data.things.length} things, changed ${new Date(level.at).toLocaleDateString()}${level.shared ? ", shared" : ""}${row?.waiting ? `, ${waiting(row.waiting)}` : ""}` }),
        ...(theirs ? [el("small", { className: "editing", textContent: `Editing ${data.name} by ${theirs.maker || "a player"}` })] : [])),
      el("div", { className: "row" },
        btn("Edit", () => edit(level.key), { ico: "pencil", kind: "btn-small btn-primary" }),
        ...(row?.waiting ? [btn(`Changes (${row.waiting})`, () => changesSheet(row.id, row.name), { kind: "btn-small" })] : []),
        btn("", async () => { await saveLevel({ ...level, key: newKey(), shared: null, edit: undefined, version: undefined, data: { ...data, name: `${data.name} 2`.slice(0, 40) } }); drawDevice(); }, { ico: "copy", kind: "btn-small", title: `Copy ${data.name}` }),
        gone));
  }), ...(levels.length ? [] : [note("Nothing here yet.")]));
}

/* Into the editor and out of it */

let editor = null;
async function edit(key) {
  try {
    const level = await getLevel(key), song = await getSong(level.song);
    if (!song) return toast("This level's song is missing on this device");
    await openEditor(level, song);
  } catch (err) {
    failedOpen(err);
  }
}

// `entry.look` is a sent change being looked at: none of it is saved.
async function openEditor(level, song) {
  try {
    $("game").classList.remove("hidden");
    $("home").inert = true;
    document.body.classList.add("playing");
    if (!editor) {
      const { Editor } = await import("./edit.js");
      editor = new Editor({ toast, onLeave: home, onShare: share });
      editor.keepMaker = (name) => { try { localStorage.setItem("dancingline.maker", name.trim()); } catch { /* not kept */ } };
      window.levelEditor = editor;
    }
    editor.view.stop();
    editor.savedText = level.look ? "Not saved" : "";
    mark(level);
    await editor.open(level, song);
  } catch (err) {
    failedOpen(err);
  }
}

function failedOpen(err) {
  console.error(err);
  home();
  toast(err.code === "bad_level" ? err.message : "This level couldn't be opened. The editor needs WebGL.");
}

// Says whose level this is, when it isn't simply the player's own.
function mark(entry) {
  const box = $("edMark");
  const sending = Boolean(entry?.edit);
  $("shareBtn").title = sending ? "Send changes" : "Share";
  $("shareBtn").querySelector(".word").textContent = sending ? "Send" : "Share";
  box.hidden = !(entry?.look || entry?.edit);
  if (box.hidden) return;
  const small = (text, work) => btn(text, work, { kind: "btn-small" });
  box.replaceChildren(...(entry.look
    ? [el("span", { textContent: `Looking at ${entry.look.change.by || "someone"}'s change. Nothing is saved.` }),
      el("div", { className: "ed-row" }, small("Accept or decline", () => lookSheet(entry)), small("Back", () => stopLooking(entry)))]
    : [el("span", { textContent: `Editing ${entry.data.name} by ${entry.edit.maker || "a player"}` })]));
}

function home() {
  $("game").classList.add("hidden");
  $("home").inert = false;
  document.body.classList.remove("playing");
  mark(null);
  drawMine();
}

const parts = {
  toast, edit, openEditor, drawMine, builtInSong, trackSong, changes: changesSheet, leave: () => editor.leave(),
  editorNow: () => ($("game").classList.contains("hidden") ? null : editor),
};
setOnline(parts);
setChanges(parts);

/* A new level: the song first */

const STEPS = [["read", "Reading the file"], ["decode", "Opening the song"], ["convert", "Turning it into an MP3"], ["check", "Checking it"], ["beats", "Finding the beats"]];
let working = null;

const head = (id, text) => el("div", { className: "modal-head" }, el("h2", { id, textContent: text }),
  el("button", { type: "button", className: "icon-btn small", innerHTML: '<span data-icon="close"></span>', ariaLabel: "Close", onclick: closeTop }));

function closeTop() {
  hush();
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
    btn("Pick a song", pickSong, { kind: "wide" }),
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
    askTaps(song, file.name.replace(/\.[^.]+$/, "").slice(0, 40));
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

// A track no built-in level plays, as a row of the songs store. It is kept once a level is made from it.
async function trackSong(name, onStep, signal) {
  const key = `track-${name}`;
  const kept = await getSong(key);
  if (kept) return kept;
  const { mp3, ...info } = await prepareSong(await songOf({ song: { src: soundUrl(name) } }), { onStep, signal, maxBytes: MAX_FILE });
  return { key, name: trackTitle(name), mp3, info };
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

/* Tap maps and songs others let you use */

// The song is ready, and has no tap map yet
function askTaps(song, name, more = {}) {
  working = null;
  const wrong = el("p", { className: "wrong", role: "alert" });
  const onwards = (made) => settle(song, name, made?.taps.length ? { ...more, taps: made.taps, tapSource: made.source } : more);
  const now = btn("Tap it now", async () => {
    now.disabled = true;
    try {
      const made = await openTapper({ mp3: song.mp3, info: song });
      if (made) return onwards(made);
    } catch (err) {
      console.error(err);
      wrong.textContent = err.message || "This didn't work.";
    }
    now.disabled = false;
  }, { ico: "pencil", kind: "btn-primary" });
  $("songBody").replaceChildren(head("songTitle", "Do you want to add a tap map?"),
    note("A tap map is your taps to the melody or rhythm of the song. The suggested path turns on them, and you can change it later."),
    el("div", { className: "stack" }, now,
      btn("Make it for me", () => onwards({ taps: autoTaps(song), source: "auto" })),
      btn("Skip", () => onwards(null))),
    note("An automatic one is only a guess."), wrong);
  hydrateIcons($("songBody"));
}

let playing = null; // the short listen in the song list
function hush() {
  if (!playing) return;
  clearTimeout(playing.timer);
  playing.audio.pause();
  if (playing.url?.startsWith("blob:")) URL.revokeObjectURL(playing.url);
  playing.button.lastChild.textContent = "Listen";
  playing = null;
}

async function listen(button, source, from = 0) {
  const again = playing?.button === button;
  hush();
  if (again) return;
  const audio = new Audio(), one = (playing = { audio, button });
  audio.volume = (settings.music ?? 100) / 100;
  button.lastChild.textContent = "Stop";
  try {
    one.url = await source();
    if (playing !== one) return;
    audio.src = from ? `${one.url}#t=${from}` : one.url;
    await audio.play();
    one.timer = setTimeout(hush, 15000);
  } catch (err) {
    if (playing !== one) return;
    hush();
    toast(err.code ? err.message : "That one wouldn't play");
  }
}

const trackOf = (def) => def.song.src && new URL(def.song.src, location.href).searchParams.get("file");

async function pickSong() {
  const list = el("div", { className: "song-list" }, note("Loading"));
  $("songBody").replaceChildren(head("songTitle", "Pick a song"), list);
  hydrateIcons($("songBody"));
  let found = { songs: [], tracks: [], unused: [] }, wrong = "";
  try {
    found = await openSongs();
  } catch (err) {
    wrong = err.message;
  }
  // Closed or gone elsewhere while it loaded
  if (!list.isConnected) return;
  const item = (title, about, source, from, use) => {
    const play = btn("Listen", () => listen(play, source, from), { kind: "btn-small" });
    return el("div", { className: "song" }, el("span", {}, title, el("small", { textContent: about })), play, btn("Use", use, { kind: "btn-small btn-primary" }));
  };
  const theirs = found.songs.map((s) => {
    const title = s.title || "Song with no title";
    const about = [s.artist, s.seconds && clock(s.seconds), s.taps ? "has a tap map" : "no tap map", s.listed === false && "not shared"].filter(Boolean).join(", ");
    return item(title, about, async () => URL.createObjectURL(await songBlob(s.id)), 0, () => startPicked(s, title));
  });
  const tapped = (track) => (found.tracks.includes(track) ? "has a tap map" : "no tap map");
  const ours = LEVELS.filter(trackOf).map((def) => item(def.name, tapped(trackOf(def)),
    async () => def.song.src, def.song.from, () => startOurs(def.name, (...how) => builtInSong(def, ...how), trackOf(def), { base: def.id, from: def.song.from ?? 0 })));
  const unused = (found.unused ?? []).map((track) => [trackTitle(track), track]).sort(([a], [b]) => a.localeCompare(b))
    .map(([title, track]) => item(title, tapped(track), async () => soundUrl(track), 0, () => startOurs(title, (...how) => trackSong(track, ...how), track, { track })));
  list.replaceChildren(...[el("h3", { textContent: "From players" }),
    ...(theirs.length ? theirs : [note(wrong || "No songs have been shared yet.")]),
    el("h3", { textContent: "From our levels" }), ...ours,
    ...(unused.length ? [el("h3", { textContent: "Not in a level yet" }), ...unused] : [])]);
}

// A progress view, and the signal that closing it sends
function getting(title) {
  hush();
  working = new AbortController();
  const meter = el("span", { className: "meter" }, el("span", {})), says = el("p", { className: "note", role: "status", textContent: "Getting the song" });
  $("songBody").replaceChildren(head("songTitle", title), says, meter, note("Editing opens when this is done."));
  hydrateIcons($("songBody"));
  return { signal: working.signal, step(name, done) {
    says.textContent = STEPS.find(([id]) => id === name)?.[1] ?? "Working";
    meter.firstChild.style.width = `${Math.round(done * 100)}%`;
  } };
}

function failed(err) {
  if (!err.code) console.error(err);
  newLevel();
  $("songBody").querySelector(".wrong").textContent = err.message || "This song couldn't be opened.";
}

// A new level with a song another player shared, and its tap map. Nothing is uploaded again.
async function startPicked(found, title) {
  const { signal, step } = getting(title);
  try {
    const blob = await songBlob(found.id);
    const map = found.taps ? await songTaps(found.id).catch(() => null) : null;
    const song = await prepareSong(new File([blob], "song.mp3", { type: "audio/mpeg" }), { onStep: step, signal, maxBytes: MAX_FILE });
    if (signal.aborted) return;
    const more = { id: found.id, picked: true };
    if (map?.taps) settle(song, title.slice(0, 40), { ...more, taps: map.taps, tapSource: map.source });
    else askTaps(song, title.slice(0, 40), more);
  } catch (err) {
    if (!signal.aborted) failed(err);
  }
}

// A new level with one of the site's songs, and no scenery. `load` gets the song, `more` says whose it is.
async function startOurs(title, load, track, more) {
  const { signal, step } = getting(title);
  try {
    const [kept, map] = await Promise.all([load(step, signal), trackTaps(track).catch(() => null)]);
    if (signal.aborted) return;
    const song = { ...kept.info, mp3: kept.mp3 }, taps = map?.taps ?? kept.taps;
    more = { ...more, row: kept };
    if (taps) settle(song, title, { ...more, taps, tapSource: map?.taps ? map.source : kept.tapSource });
    else askTaps(song, title, more);
  } catch (err) {
    if (!signal.aborted) failed(err);
  }
}

// The song is ready: which part of it, how hard, and whose path
// more: taps and tapSource, id and picked for a shared song, base or track, from and row for one of the site's
function settle(song, name, more = {}) {
  working = null;
  const from = Math.min(more.from ?? 0, Math.max(0, song.duration - 8));
  const plan = { name, difficulty: 5, from, to: Math.min(song.duration, from + 180), mine: false };
  const wrong = el("p", { className: "wrong", role: "alert" });
  const start = btn("Start editing", async () => {
    start.disabled = true;
    try {
      const path = suggestPath(song, { difficulty: plan.difficulty, from: plan.from, to: plan.to, taps: more.taps });
      const { mp3, ...info } = song;
      const data = clean({
        v: 1, name: plan.name, maker, seed: path.seed,
        song: { id: more.id ?? null, base: more.base ?? null, track: more.track, bpm: path.bpm, from: path.from, length: song.duration },
        speed: path.speed, width: path.width, dir: 0, thick: 1.2, track: path.track, ground: -7, water: null,
        rise: [], looks: [], cameras: [{ beat: 0, over: 0, kind: "3d", yaw: 45, pitch: 48, dist: 42, lead: 7 }], things: [], moves: [],
      });
      const songKey = more.row?.key ?? newKey(), key = newKey();
      await saveSong({
        ...(more.row ?? { key: songKey, name, mp3, info }),
        ...(more.taps && { taps: more.taps, tapSource: more.tapSource }),
        ...(more.picked && { picked: true }),
      });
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
  $("songBody").replaceChildren(...[head("songTitle", "Your song is ready"),
    note(`${clock(song.duration)} long, about ${Math.round(song.bpm)} beats a minute.`),
    more.taps && note(`Tap map: ${more.taps.length} taps. The path turns on them, and difficulty sets how close together they can be.`),
    words("Level name", name, 40, (v) => { plan.name = v; }),
    two(num("From (seconds)", plan.from, (v) => { plan.from = v; }, { low: 0, high: song.duration - 8 }), num("To (seconds)", plan.to, (v) => { plan.to = v; }, { low: 8, high: song.duration })),
    slide("Difficulty of the suggested path", 5, 1, 10, 1, (v) => { plan.difficulty = v; }),
    note("How close together the turns are: 1 is the easiest and 10 the hardest."),
    tick("Make the path by playing", false, (on) => { plan.mine = on; }, "You'll still get a suggested path to play over"),
    wrong, start].filter(Boolean));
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

// What the server has of a tap map, to tell when it needs sending again
const signature = (id, taps) => `${id}:${JSON.stringify(taps)}`;

// Sharing needs an account: the form stands in the window, and the level waits.
function askSignIn(ed) {
  sheet("Share your level", ...signInBox("Sharing needs an account. Your level stays on this device, and is still here after you sign in.",
    () => share(ed), { share: ed.entry.key }));
}

async function share(ed, problem = "") {
  const { entry } = ed;
  if (entry.look) return lookSheet(entry);
  await ed.save();
  if (entry.edit) return sendSheet(ed, () => share(ed));
  if (!signedIn()) return askSignIn(ed);
  const still = sheet("Share your level", note("Loading"));
  let account;
  try {
    account = await refresh();
  } catch (err) {
    if (still()) sheet("Share your level", note(err.message || "This didn't load."), btn("Try again", () => share(ed, problem)));
    return;
  }
  if (!still()) return;
  if (!account) return askSignIn(ed);
  const kept = await getSong(entry.song);
  // Only the device that uploads a song can share it or send its tap map
  const uploader = kept && !onSite(entry.data.song) && !kept.picked && !kept.copied && (!kept.sent || !entry.data.song.id || kept.sent === entry.data.song.id);
  const open = { on: false, title: (kept?.name ?? "").slice(0, 60), artist: "" };
  let agreed = Boolean(entry.data.song.id) || onSite(entry.data.song);
  const wrong = el("p", { className: "wrong", role: "alert", textContent: problem });
  const meter = el("span", { className: "meter", hidden: true }, el("span", {}));
  const level = entry.shared ? mineRow(entry.shared) : null;
  const send = async (publishing) => {
    wrong.textContent = "";
    try {
      tryOut(clean(ed.data));
    } catch (err) {
      wrong.textContent = `${err.message}${err.beat != null ? ` It stops at beat ${Math.round(err.beat * 10) / 10}.` : ""}`;
      return;
    }
    if (!agreed) { wrong.textContent = "Tick the box about the song first."; return; }
    if (open.on && !open.title.trim()) { wrong.textContent = "Give the song a title, so others can find it."; return; }
    if (open.on && (hasRudeWord(open.title) || hasRudeWord(open.artist))) { wrong.textContent = "Pick a different title or artist."; return; }
    go.disabled = out.disabled = true;
    if (publishing) publishing.disabled = true;
    meter.hidden = false;
    try {
      await ed.save();
      const song = await getSong(entry.song);
      // Another player's song is never uploaded again.
      const saved = await shareLevel({ id: level?.id, data: ed.data, mp3: song.picked ? null : song.mp3, agreed, onProgress: (k) => { meter.firstChild.style.width = `${Math.round(k * 100)}%`; } })
        .catch((err) => { throw song.picked && err.code === "song_missing" ? Object.assign(err, { message: "That song isn't open to others any more." }) : err; });
      entry.shared = saved.id;
      entry.version = saved.version;
      // Only the song's id: the level may have been changed since.
      ed.data.song.id = saved.data.song.id;
      ed.past = ed.past.map((text) => { const d = JSON.parse(text); d.song.id = saved.data.song.id; return JSON.stringify(d); });
      await ed.save();
      const missed = uploader ? await sendExtras(song, saved.data, open) : "";
      if (publishing) await publish(saved.id, true);
      await share(ed, missed);
      toast(publishing ? "Sent in. An admin looks at it next" : level ? "Your link shows the new version" : "Your level is shared");
    } catch (err) {
      if (!err.code) console.error(err);
      // Signed out meanwhile: the form again.
      if (err.status === 401) { explain(err); return share(ed); }
      wrong.textContent = err.message || "Sharing didn't work. Try again.";
      go.disabled = out.disabled = false;
      if (publishing) publishing.disabled = false;
      meter.hidden = true;
    }
  };
  const go = btn(level ? "Update my link" : "Make a private link", () => send(null), { ico: "share", kind: "btn-primary" });
  let sure = false;
  const down = level && !level.official && btn("Take the link down", async () => {
    if (!sure) { sure = true; down.replaceChildren("Really take it down?"); return; }
    try {
      await takeDown(entry.shared);
      entry.shared = null;
      entry.version = undefined;
      await ed.save();
      share(ed);
    } catch (err) {
      wrong.textContent = err.message;
    }
  }, { ico: "trash" });
  const out = btn("Sign out", async () => {
    signOut().catch(() => {});
    share(ed);
  }, { kind: "btn-small" });
  // Changed on another device, or by accepting a change, since this copy was made
  const behind = level && entry.version < level.version;
  sheet("Share your level",
    level && el("p", { className: "link", textContent: linkTo(level.id) }),
    level && row(btn("Copy the link", () => copyText(linkTo(level.id)), { ico: "copy" }), btn("Play it", () => window.open(`/?made=${level.id}`, "_blank", "noopener"), { ico: "play" })),
    level?.waiting > 0 && btn(`${waiting(level.waiting)}: see them`, () => changesSheet(level.id, level.name), { kind: "btn-primary" }),
    level?.official && note("Published. It's in the community tab on the home page, so it can't be changed or taken down."),
    entry.shared && !level && note("The earlier link isn't one of your account's shared levels, so this makes a new one."),
    behind && el("p", { className: "note left warn", textContent: "The shared level has changed since this copy was made. Updating replaces it with this one." }),
    behind && btn("Get the newer version", () => openMine(level, (text) => { wrong.textContent = text; })),
    ...(level?.official ? [wrong] : [
      !entry.data.song.id && !onSite(entry.data.song) && tick("I may share this song", agreed, (on) => { agreed = on; }, "It is mine, or its owner lets me"),
      ...(uploader ? songChoices(ed, kept, open) : []),
      wrong, meter, go,
    ]),
    down,
    !level?.official && !behind && publishSection(level, send, () => share(ed), wrong),
    level && !level.official && linkSection(level, () => share(ed), copyText),
    note("A link is private: only people you give it to can find the level, play it and add a copy to their device. Only your account can change it. Links nobody opens for 90 days are deleted."),
    el("div", { className: "account-who" }, el("p", { textContent: `Signed in as ${account.user}` }), out),
  );
}

// Putting the level on the home page for everyone, once an admin approves it
function publishSection(level, send, again, wrong) {
  const box = (...parts) => el("div", { className: "stack publish" }, el("h3", { textContent: "Publish it" }), ...parts.filter(Boolean));
  if (level?.review === "waiting") {
    const back = btn("Take it back", async () => {
      back.disabled = true;
      try {
        await publish(level.id, false);
        await again();
        toast("Taken back. Your link still works");
      } catch (err) {
        wrong.textContent = err.message;
        back.disabled = false;
      }
    });
    return box(note("Waiting for an admin to look at it. You can still update it until it's approved."), back);
  }
  const go = btn(level?.review === "declined" ? "Publish again" : "Publish", () => send(go), { ico: "users" });
  return box(
    level?.review === "declined" && el("p", { className: "note left warn", textContent: `An admin didn't approve this level${level.review_note ? `: "${level.review_note}"` : ""}. You can change it and publish it again.` }),
    note("Puts your level in the community tab on the home page, for everyone. An admin looks at it first. Once it's approved, it can't be changed or taken down."), go);
}

// The tap map and the box that lets others use the song
function songChoices(ed, kept, open) {
  const taps = kept.taps && note(`Your tap map (${kept.taps.length} taps) goes up with the song.`);
  if (kept.share?.open) {
    const stop = btn("Stop letting others use it", async () => {
      stop.disabled = true;
      try {
        await setOpen(kept.sent, { open: false });
        kept.share = { ...kept.share, open: false };
        await saveSong(kept);
        await share(ed);
        toast("Others can no longer pick this song");
      } catch (err) {
        stop.disabled = false;
        await share(ed, err.message);
      }
    });
    return [taps, note(`Others can use this song and tap map as "${kept.share.title}" once an admin approves it.`), stop];
  }
  const names = el("div", { className: "stack", hidden: true },
    words("Song title", open.title, 60, (v) => { open.title = v; }), words("Artist", "", 60, (v) => { open.artist = v; }, "If you know it"));
  return [taps, tick("Let others use this song and tap map", false, (on) => { open.on = on; names.hidden = !on; },
    "Only if it is yours, or its owner lets anyone use it. An admin checks it first."), names];
}

// Sends what goes with an uploaded song. Returns what didn't work, without undoing the share.
async function sendExtras(song, data, open) {
  const id = data.song.id, missed = [];
  song.sent = id;
  if (song.taps && song.sentTaps !== signature(id, song.taps)) {
    try {
      await sendTaps(id, { taps: song.taps, source: song.tapSource === "auto" ? "auto" : "player", name: data.maker });
      song.sentTaps = signature(id, song.taps);
    } catch (err) {
      missed.push(`The tap map didn't go up. ${err.message}`);
    }
  }
  if (open.on) {
    const title = open.title.trim(), artist = open.artist.trim();
    try {
      await setOpen(id, { open: true, title, artist, seconds: song.info.duration, bpm: song.info.bpm });
      song.share = { open: true, title, artist };
    } catch (err) {
      missed.push(`The song isn't shared with others. ${err.message}`);
    }
  }
  await saveSong(song).catch(console.error);
  return missed.join(" ");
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
  if (signedIn()) await refresh().catch(() => {});
  const own = () => mineRow(id) ?? (isMine(id) ? { id } : null);
  const copy = btn("Make my own copy", async () => {
    copy.disabled = true;
    const step = (name) => { says.textContent = STEPS.find(([s]) => s === name)?.[1] ?? ""; };
    try {
      const done = () => { history.replaceState(null, "", "/editor"); card.remove(); };
      if (mineRow(id)) {
        done();
        return openMine(mineRow(id), (text) => { $("homeMsg").textContent = text; });
      }
      const had = own() && (await allLevels()).find((l) => l.shared === id);
      if (had) return edit(had.key);
      says.textContent = "Getting the song";
      const key = await keepCopy(data, own() ? { shared: id, version: found.version } : {}, { copied: !own(), step });
      done();
      await edit(key);
    } catch (err) {
      says.textContent = err.message || "That didn't work. Try again.";
      copy.disabled = false;
    }
  }, { ico: "pencil" });
  if (own()) copy.lastChild.textContent = "Edit it";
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
  sheet("Report this level", el("div", { className: "stack" }, ...picks), words("Anything to add?", "", 300, (v) => { text = v; }), wrong, send);
}

/* Start */

$("newBtn").onclick = newLevel;
for (const id of ["songModal", "shareModal"]) $(id).addEventListener("pointerdown", (e) => { if (e.target.id === id && !working) closeTop(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && topModal()) { e.stopPropagation(); closeTop(); } }, true);
drawMine();
// A link's page arrives with the title of its preview.
document.title = "Level editor | UwU Line";
const shared = location.pathname.match(/^\/l\/([^/]+)\/?$/)?.[1];
if (shared) openShared(shared);
// An edit link: the secret is after the #, so it is in no server's log. Out of the address bar at once.
const editId = location.pathname.match(/^\/edit\/([^/]+)\/?$/)?.[1] ?? new URLSearchParams(location.search).get("edit");
if (editId) {
  const secret = location.hash.slice(1);
  history.replaceState(null, "", "/editor");
  openEditLink(editId, secret, (text) => { $("homeMsg").textContent = text; });
}
// Back from the page load that signing in caused
const after = cameBack();
if (after?.share) edit(after.share).then(() => { if (parts.editorNow()) share(editor); });
const wanted = builtIn(new URLSearchParams(location.search).get("from"));
if (wanted) {
  history.replaceState(null, "", "/editor");
  startFrom(wanted);
}
