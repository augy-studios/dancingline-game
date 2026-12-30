// Home screen, menus and wiring.

import {
  COLOR_THEMES, applyColorTheme, applyMode, getModePreference, getStoredColorTheme, getStoredMode, initTheme,
} from "./js/theme.js";
import { closeModal, hydrateIcons, openModal, topModal } from "./js/ui.js";
import { clearRecords, offsetFor, recordFor, saveRun, saveSettings, settings } from "./js/store.js";
import { createSync } from "./js/sync.js";
import { PER_PAGE, pageOf, search } from "./js/level-list.js";
import { hideLoading, isLoading, progress, showLoading } from "./js/loading.js";
import { LEVELS } from "./js/levels/index.js";
import { LINES } from "./js/game/lines.js";
import { compileLevel } from "./js/game/level.js";
import { AudioEngine } from "./js/game/audio.js";
import { checkRun } from "./js/game/check-run.js";
import { Game } from "./js/game/game.js";
import { COLOURS, Race } from "./js/race/race.js";
import { forgetChat, hearChat, initChat, openChat, setChannels } from "./js/chat-box.js";
import { createLiveLevel } from "./js/live/live-level.js";
import { drawOrder, initLobby, openRace } from "./js/race/lobby.js";
import { difficultyOf, pointsFor } from "./js/game/points.js";
import { clearRun, initLeaderboard, resetNameForm, runFinished } from "./js/leaderboard.js";
import { officialLevels, openLevel as fetchLevel, savedOfficialLevels } from "./js/made/cloud.js";
import { cached, pictureFile, pictureOf } from "./js/made/picture.js";
import { initReport, openReport } from "./js/made/report.js";
import { createShelf, onBoard } from "./js/made/shelf.js";

const $ = (id) => document.getElementById(id);
const audio = new AudioEngine();
const race = new Race(LEVELS);
const shelf = createShelf(LEVELS);
const { all, compiled } = shelf;
let game = null;
let current = null;
let timers = [];

/* Theme */

function syncThemeModalState() {
  const activeTheme = getStoredColorTheme();
  const activePreference = getModePreference();
  document.querySelectorAll("#swatchGrid .swatch").forEach((el) => {
    const on = el.dataset.themeId === activeTheme;
    el.classList.toggle("active", on);
    el.setAttribute("aria-pressed", String(on));
  });
  document.querySelectorAll("#modeToggle .mode-btn").forEach((el) => {
    const on = el.dataset.mode === activePreference;
    el.classList.toggle("active", on);
    el.setAttribute("aria-pressed", String(on));
  });
  const note = $("modeNote");
  note.hidden = activePreference !== "time";
  note.textContent = `Following the clock. Currently ${getStoredMode()}.`;
  document.querySelector("#themeBtn [data-icon]").dataset.icon = getStoredMode() === "dark" ? "moon" : "sun";
  hydrateIcons($("themeBtn"));
}

function buildThemeModal() {
  $("swatchGrid").innerHTML = COLOR_THEMES.map(
    (t) => `<button class="swatch" data-theme-id="${t.id}" style="--swatch-color:${t.hex}" type="button">
      <span class="swatch-dot"></span><span class="swatch-label">${t.label}</span></button>`
  ).join("");
  $("swatchGrid").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-theme-id]");
    if (!btn) return;
    applyColorTheme(btn.dataset.themeId);
    syncThemeModalState();
  });
  $("modeToggle").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-mode]");
    if (!btn) return;
    applyMode(btn.dataset.mode);
    syncThemeModalState();
  });
  document.addEventListener("uwu:modechange", syncThemeModalState);
  syncThemeModalState();
}

/* Home */

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const escape = (text) => String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const fileOf = (def) => pictureFile(def) && `/images/levels/${pictureFile(def)}.webp`;

function card(i) {
  const def = all[i], l = compiled[i];
  const r = recordFor(def.id);
  // A made level's picture is drawn after the page is up, over its sky colour.
  const src = fileOf(def) ?? cached(def);
  return `<button class="level-card glass" type="button" data-level="${i}">
      <img ${src ? `src="${src}"` : `data-picture="${i}" style="background:${def.made.looks[0].sky}"`} alt="" width="640" height="480">
      <span class="level-body">
        <strong>${escape(def.name)}</strong>
        <small>${escape(def.blurb)}</small>
        <small>Difficulty ${difficultyOf(def)} of 10, ${Math.round(def.bpm)} BPM, ${clock(l.length)}</small>
        <span class="level-stats">
          <span>Best ${r.best}%</span>
          <span><i data-icon="gem"></i>${r.gems}/${l.gems.length}</span>
          <span><i data-icon="crown"></i>${r.lanterns}/${l.lanterns.length}<b class="visually-hidden"> crowns kept</b></span>
        </span>
        <span class="meter"><i style="width:${r.best}%"></i></span>
      </span>
    </button>`;
}

// A level's own picture, for behind its loading screen
function pictureFor(i) {
  const def = all[i];
  if (fileOf(def)) return fileOf(def);
  try {
    return cached(def) ?? pictureOf(compiled[i]);
  } catch {
    return null;
  }
}

let levelTab = "site", levelPage = 0;
const TAB_NAMES = { site: "UwU Apps", community: "community" };

// `show` is a level the page must hold, unless the search leaves it out.
function drawLevels(show = null) {
  if (show !== null && shelf.order(shelf.tabOf(show)).includes(show)) levelTab = shelf.tabOf(show);
  const text = $("levelSearch").value, order = shelf.order(levelTab), found = search(order, all, text);
  if (found.includes(show)) levelPage = Math.floor(found.indexOf(show) / PER_PAGE);
  const { items, page, pages } = pageOf(found, levelPage);
  levelPage = page;
  $("levelList").innerHTML = items.map(card).join("");
  $("levelNone").textContent = found.length ? "" : nothingFound(text, order.length);
  for (const b of $("levelTabs").children) {
    b.classList.toggle("active", b.dataset.tab === levelTab);
    b.setAttribute("aria-pressed", String(b.dataset.tab === levelTab));
  }
  $("levelPages").hidden = pages < 2;
  $("pageAt").textContent = `Page ${page + 1} of ${pages}`;
  $("pageBack").disabled = page === 0;
  $("pageNext").disabled = page === pages - 1;
  hydrateIcons($("levelList"));
  paintPictures();
}

function nothingFound(text, size) {
  const other = levelTab === "site" ? "community" : "site", there = search(shelf.order(other), all, text).length;
  if (!size && !text.trim()) return "No community levels yet. Make one in the editor and publish it to be the first.";
  return there ? `Nothing here matches your search, but ${there} in the ${TAB_NAMES[other]} tab ${there === 1 ? "does" : "do"}.` : "No level matches your search.";
}

function turnPage(by) {
  levelPage += by;
  drawLevels();
  $("levelsTitle").scrollIntoView({ block: "start" });
  $("levelList").querySelector("[data-level]")?.focus({ preventScroll: true });
}

// One picture at a time, so the page stays quick to the touch.
let painting = false;
function paintPictures() {
  if (painting) return;
  painting = true;
  const step = () => {
    const img = $("levelList").querySelector("img[data-picture]");
    painting = Boolean(img);
    if (!img) return;
    try {
      img.src = pictureOf(compiled[Number(img.dataset.picture)]);
      img.style.background = "";
    } catch (err) {
      console.warn("no picture:", err);
    }
    delete img.dataset.picture;
    setTimeout(step, 0);
  };
  requestAnimationFrame(() => setTimeout(step, 0));
}

/* Official made levels */

function showOfficial(rows) {
  if (!shelf.setOfficial(rows)) return;
  const at = document.activeElement?.closest("#levelList [data-level]")?.dataset.level;
  drawLevels(at === undefined ? null : Number(at));
  if (at !== undefined) document.querySelector(`[data-level="${at}"]`)?.focus({ preventScroll: true });
}

function loadOfficial() {
  officialLevels().then(showOfficial, () => {});
}

/* A level opened by its link, /p/<id>, or /?made=<id> before that */

let asked = 0; // moves on when the player goes somewhere else

const linkedId = () => location.pathname.match(/^\/p\/([^/]+)\/?$/)?.[1] ?? new URLSearchParams(location.search).get("made");
function cleanAddress() {
  if (linkedId() !== null) history.replaceState(null, "", "/");
}
// A link's page arrives with the title of its preview.
if (location.pathname !== "/") document.title = "UwU Line | UwU Apps";

function madeNote(text) {
  $("madeNote").textContent = text;
  $("madeNote").hidden = !text;
}

async function openLinked(id) {
  // What a shared run reached is only for the link's preview.
  if (location.pathname.startsWith("/p/") && location.search) history.replaceState(null, "", location.pathname);
  const own = all.findIndex((def) => !def.made && def.id === id);
  if (own >= 0) return openLevel(own);
  const ticket = ++asked;
  enterGame();
  showLoading({ name: "Shared level" }, null, "fetch");
  let index = -1;
  let problem = "This level can't be opened here. Reload the page to get the latest version.";
  try {
    index = shelf.put(await fetchLevel(id));
  } catch (err) {
    // An official level on the saved list still opens offline.
    const saved = err.status !== 404 && savedOfficialLevels().find((row) => row.id === id);
    if (saved) index = shelf.put(saved, true);
    else problem = err.message;
  }
  if (ticket !== asked) return;
  if (index >= 0) return openLevel(index);
  goHome();
  madeNote(problem);
}

function drawSkins() {
  $("skinList").innerHTML = LINES.map((l) => {
    const on = l.id === settings.line;
    return `<li class="skin glass${on ? " on" : ""}">
      <img src="/images/lines/${l.id}.webp" alt="" width="112" height="112">
      <strong>${l.name}</strong>
      <button class="btn${on ? " btn-primary" : ""}" type="button" data-line="${l.id}" aria-pressed="${on}" aria-label="${on ? "Equipped" : "Equip"}: ${l.name}"${on ? " data-autofocus" : ""}>${on ? "Equipped" : "Equip"}</button>
    </li>`;
  }).join("");
}

/* Settings */

const GRAPHICS_NOTES = {
  ultra: "Shadows and detailed water.",
  high: "Detailed water, no shadows.",
  low: "Simple water and fewer pixels, for slower devices.",
};
const guidesOn = () => settings.guides ?? Boolean(all[current]?.teaches);

function applySettings() {
  audio.setVolumes(settings.music / 100, settings.effects ? settings.sfx / 100 : 0, settings.sfx / 100);
  if (!game) return;
  Object.assign(game.options, {
    guides: guidesOn(),
    offset: offsetFor(all[current]?.id) / 1000,
  });
  $("fps").hidden = !settings.fps;
  if (game.graphics !== settings.graphics || game.post !== settings.post) {
    game.graphics = settings.graphics;
    game.post = settings.post;
    game.world.setGraphics(settings.graphics, settings.post);
    fit();
  }
}

function drawSettings() {
  // Only from inside a level, and not in a race
  $("remakeBtn").hidden = !game?.running || Boolean(game.race);
  $("guideBtn").setAttribute("aria-pressed", String(guidesOn()));
  $("guideState").textContent = guidesOn() ? "ON" : "OFF";
  document.querySelectorAll("[data-graphics]").forEach((el) => {
    const on = el.dataset.graphics === settings.graphics;
    el.classList.toggle("active", on);
    el.setAttribute("aria-pressed", String(on));
  });
  $("graphicsNote").textContent = GRAPHICS_NOTES[settings.graphics];
  document.querySelectorAll("[data-setting]").forEach((el) => {
    const v = el.dataset.setting === "guides" ? guidesOn() : settings[el.dataset.setting];
    if (el.type === "checkbox") el.checked = v;
    else {
      el.value = v;
      el.closest("label").querySelector("output").textContent = `${v}%`;
    }
  });
}

/* Music sync */

const usualSync = createSync($("syncUsualCard"), { audio, onChange: applySettings });
const levelSync = createSync($("syncLevelCard"), { audio, own: true, onChange: applySettings });

function openLevelSync() {
  if (!game?.running || game.race || game.song === undefined) return;
  levelSync.open({ id: all[current].id, level: game.level, song: game.song });
  openModal("syncModal");
  $("syncModal").querySelector(".modal").scrollTop = 0;
  syncStart();
}

/* Game screens */

const later = (fn, ms) => timers.push(setTimeout(fn, ms));
function clearTimers() {
  timers.forEach(clearTimeout);
  timers = [];
  $("count").classList.add("hidden");
}
function closeGameModals() {
  ["pauseModal", "reviveModal", "deathModal", "completeModal", "raceQuitModal", "reportModal", "syncModal"].forEach(closeModal);
}

let hintText = "";
function hint(text = "") {
  if (text === hintText) return;
  hintText = text;
  if (text) $("hint").textContent = text;
  $("hint").classList.toggle("on", Boolean(text));
}

// The start screen shows while a solo run waits for its first tap.
function syncStart() {
  const on = Boolean(game?.running && !game.race && game.state === "ready" && game.song !== undefined && !topModal());
  if ($("start").hidden === !on) return;
  $("start").hidden = !on;
  $("game").classList.toggle("starting", on);
  // Space should start the run, so don't leave focus nowhere.
  if (on && document.activeElement === document.body) $("stage").focus({ preventScroll: true });
}

// The phone's status bar takes the colour of the sky while a level is open
const bar = document.querySelector('meta[name="theme-color"]');
let barFrames = 0;
function paintBar(g) {
  if (barFrames++ % 20) return;
  const sky = `#${g.world.scene.background.getHexString()}`;
  if (bar.content !== sky) bar.content = sky;
}

// The screen stays on while the line is moving: a level can go a minute without a tap.
let awake = null;
function keepAwake(on) {
  if (Boolean(awake) === on) return;
  if (!on) {
    awake.then((lock) => lock?.release()).catch(() => {});
    awake = null;
    return;
  }
  // Not supported, or the battery is low: nothing to hold.
  const mine = (awake = Promise.resolve(navigator.wakeLock?.request("screen")).catch(() => null));
  // The browser lets go by itself when the page is hidden.
  mine.then((lock) => lock?.addEventListener("release", () => { if (awake === mine) awake = null; }));
}

// The number of frames drawn each second, taken every half second
let frames = 0, fpsSince = 0;
function countFrames() {
  const now = performance.now(), took = now - fpsSince;
  frames++;
  if (took < 500) return;
  // After a pause in drawing there is nothing to go by.
  if (took < 2000) $("fps").textContent = `${Math.round((frames * 1000) / took)} FPS`;
  fpsSince = now;
  frames = 0;
}

function onFrame(g) {
  if (settings.fps) countFrames();
  keepAwake(g.state === "playing");
  syncStart();
  paintBar(g);
  if (g.state === "playing") {
    const beat = g.time / g.level.spb;
    hint((g.level.def.hints || []).find((h) => beat >= h.beat && beat < h.until)?.text);
  }
}

/* Result screens */

// `kept` holds the indexes of the crowns to draw in gold.
function drawResult(id, g, percent, kept, gems) {
  const l = g.level;
  const part = (name) => $(id).querySelector(`[data-r="${name}"]`);
  part("name").textContent = l.def.name;
  part("by").textContent = l.def.maker ? `by ${l.def.maker}` : "";
  part("crowns").innerHTML = l.lanterns.map((_, i) => `<i data-icon="crown"${kept.has(i) ? ' class="kept"' : ""}></i>`).join("");
  part("crowns").setAttribute("aria-label", `${kept.size} of ${l.lanterns.length} crowns kept`);
  part("percent").textContent = `${percent}%`;
  part("bar").innerHTML = `<i style="width:${percent}%"></i>` +
    l.lanterns.map((c) => `<b style="left:${(c.beat / l.beats) * 100}%"></b>`).join("");
  if (part("gems")) part("gems").textContent = `${gems}/${l.gems.length}`;
  hydrateIcons($(id));
  $(id).querySelector(".modal").scrollTop = 0;
}

let shareText = "", shareGot = 0;
async function share() {
  const def = all[current];
  const url = `https://dlf.uwuapps.org/${def ? `p/${def.id}?reached=${shareGot}` : ""}`;
  if (navigator.share) {
    try {
      return await navigator.share({ text: shareText, url });
    } catch (err) {
      if (err.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(`${shareText} ${url}`);
    toast("Copied");
  } catch {
    toast("Couldn't copy");
  }
}

// The finish screen: crowns drop in one by one, the gems count up, confetti falls.
function celebrate(crowns, gems) {
  const box = $("completeModal");
  box.querySelector(".confetti")?.remove();
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  audio.crowns(crowns);
  box.querySelectorAll('[data-r="crowns"] .kept').forEach((icon, i) => {
    if (!still) icon.style.animation = `crown-in .45s ${i * 0.28}s backwards`;
  });
  const start = 300 + crowns * 280;
  if (gems) {
    const out = box.querySelector('[data-r="gems"]');
    const total = out.textContent.split("/")[1];
    if (!still) out.textContent = `0/${total}`;
    for (let i = 1; i <= gems && !still; i++) later(() => { out.textContent = `${i}/${total}`; }, start + (i / gems) * 700);
  }
  if (still) return;
  const bits = document.createElement("div");
  bits.className = "confetti";
  bits.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 60; i++) {
    const bit = document.createElement("i");
    bit.style.cssText = `left:${(i % 2 ? 0 : 62) + Math.random() * 38}%;background:hsl(${Math.random() * 360} 85% 55%);animation-duration:${2.4 + Math.random() * 2}s;animation-delay:${Math.random() * 0.7}s;--drift:${(Math.random() - 0.5) * 160}px`;
    bits.append(bit);
  }
  box.append(bits);
  later(() => bits.remove(), 5400);
}

function setShare(g, percent) {
  shareGot = percent;
  shareText = `I reached ${percent}% on ${g.level.def.name} in UwU Line`;
}

// Only a run that replays to the same result is kept.
function keepRun(g) {
  const report = g.report();
  const check = checkRun(g.level, report);
  const beaten = check.ok && saveRun(g.level.def.id, check.score, report);
  const quiet = check.reason === "autoplay";
  const note = check.ok || quiet ? "" : "This run couldn't be verified, so it doesn't count.";
  const points = check.ok ? pointsFor(g.level.def, check.score) : 0;
  if (check.ok && onBoard(g.level.def)) runFinished(g.level.def, report, points);
  else clearRun();
  return { ...g.score, beaten, note, quiet, points };
}

const events = {
  ready(g) {
    if (g.race) hint("Get ready");
    else if (g.song !== undefined) hint();
    syncStart();
  },
  start() {
    hint();
    syncStart();
  },
  frame: onFrame,

  dead(g) {
    hint();
    const run = keepRun(g);
    if (g.race) return finishRace(g, "You're out");
    const best = recordFor(g.level.def.id).best;
    const kept = new Set([...g.lit].filter((i) => !g.used.has(i)));
    $("deathCause").textContent = { crash: "Crashed", water: "In the water" }[g.cause] || "Off the path";
    $("reviveCause").textContent = "Carry on?";
    drawResult("deathModal", g, run.best, kept, run.gems);
    drawResult("reviveModal", g, run.best, kept);
    setShare(g, run.best);
    $("deathNote").textContent = run.note || run.quiet ? run.note
      : run.beaten ? "That's your best run yet." : `Your best is ${best}%.`;
    if (g.checkpoint) {
      const beat = g.level.lanterns[g.checkpoint.index].beat;
      $("reviveNote").textContent = `Your last crown is at ${Math.floor((beat / g.level.beats) * 100)}%. Going back to it uses it up, along with the gems before it. You can go back as often as you like.`;
    }
    later(() => openModal(g.checkpoint ? "reviveModal" : "deathModal"), 750);
  },

  complete(g) {
    hint();
    const run = keepRun(g);
    if (g.race) return finishRace(g, "Finished");
    const l = g.level;
    const kept = new Set([...g.lit].filter((i) => !g.used.has(i)));
    $("completeCause").textContent = "Level complete";
    drawResult("completeModal", g, 100, kept, run.gems);
    setShare(g, 100);
    $("completeNote").textContent = run.note || run.quiet ? run.note
      : run.gems === l.gems.length && run.lanterns === l.lanterns.length ? "A perfect run."
      : run.beaten ? "That's your best run yet." : "";
    // With no next level, replay takes the wide spot.
    const last = shelf.next(current) === null;
    $("nextBtn").hidden = last;
    $("replayBtn").classList.toggle("wide", last);
    later(() => { openModal("completeModal"); celebrate(kept.size, run.gems); }, 1900);
  },
};

function fit() {
  if (game?.running) game.world.resize(window.innerWidth, window.innerHeight);
}

function enterGame() {
  document.body.classList.add("playing");
  $("home").inert = true;
  $("game").classList.remove("hidden");
}

// The parts only a made level has
function drawMade(def) {
  const made = Boolean(def.made);
  $("startMade").hidden = !made;
  $("startMade").querySelector("strong").textContent = made ? def.name : "";
  $("startMade").querySelector("span").textContent = made && def.maker ? `by ${def.maker}` : "";
  document.querySelectorAll("[data-made]").forEach((el) => { el.hidden = !made; });
  // Any level can be the start of the player's own.
  const remake = made ? `/l/${def.id}` : `/editor?from=${def.id}`;
  document.querySelectorAll("[data-remake]").forEach((el) => { el.href = remake; });
}

async function openLevel(index, inRace = false, watch = false) {
  asked += 1;
  clearTimers();
  closeGameModals();
  current = index;
  if (linkedId() !== all[index].id) cleanAddress();
  madeNote("");
  drawMade(all[index]);
  enterGame();
  hint();
  showLoading(all[index], pictureFor(index));

  if (!game) {
    try {
      game = new Game($("stage"), audio, (name, g) => events[name]?.(g));
    } catch (err) {
      console.error(err);
      goHome();
      window.alert("This game needs WebGL, which this browser has turned off or doesn't support.");
      return;
    }
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    game.world.calm = calm.matches;
    calm.addEventListener("change", () => { game.world.calm = calm.matches; });
  }
  applySettings();
  drawSettings();
  game.setAutoplay(autoplay);
  game.race = inRace ? race : null;
  game.company = inRace ? race : company;
  game.song = undefined;
  $("fps").textContent = "";
  import("./js/session.js").then((m) => m.showName((name) => { $("playerName").textContent = name; }), () => {});
  game.show();
  const loading = game.getReady(all[index], settings.line, progress);
  meetOthers();
  fit();
  try {
    if (!(await loading)) return;
  } catch (err) {
    console.error(err);
    if (current !== index || !game.running) return;
    goHome();
    toast("The level didn't load. Try again.");
    return;
  }
  hideLoading();
  $("stage").focus({ preventScroll: true });
  $("songNote").hidden = game.song !== null;
  if (inRace && game.song === null) toast("The song didn't load");
  syncStart();
  if (watch) {
    game.out = true;
    hint("Watching. You're in the next race.");
  } else if (inRace) race.loaded();
  else hint();
}

function goHome() {
  asked += 1;
  hideLoading();
  cleanAddress();
  clearTimers();
  closeGameModals();
  hint();
  if (game) game.race = game.company = null;
  game?.hide();
  keepAwake(false);
  syncStart();
  meetOthers();
  document.body.classList.remove("playing");
  bar.content = getComputedStyle(document.documentElement).getPropertyValue("--brand").trim();
  barFrames = 0;
  $("game").classList.add("hidden");
  $("home").inert = false;
  drawLevels(current);
  document.querySelector(`[data-level="${current}"]`)?.focus({ preventScroll: true });
}

function resumeWithCount() {
  clearTimers();
  closeModal("pauseModal");
  audio.unlock();
  const el = $("count");
  el.classList.remove("hidden");
  [3, 2, 1].forEach((n, i) => later(() => { el.textContent = n; audio.tick(); }, i * 500));
  later(() => { el.classList.add("hidden"); game.resume(); }, 1500);
  $("stage").focus({ preventScroll: true });
}

// Escape: out of the loading screen, or a pause
const leave = () => (isLoading() && !game?.race ? goHome() : pause());

function pause() {
  if (!game?.running) return;
  if (game.race) return openModal("raceQuitModal");
  if (game.state === "playing") game.pause();
  if (game.state !== "paused") return;
  clearTimers();
  hint();
  openModal("pauseModal");
}

const actions = {
  resume: resumeWithCount,
  settings() {
    drawSettings();
    usualSync.open();
    resetNameForm();
    openModal("settingsModal");
    $("settingsModal").querySelector(".modal").scrollTop = 0;
    syncStart();
  },
  share,
  sync: openLevelSync,
  home: goHome,
  next: () => openLevel(shelf.next(current)),
  report: () => openReport(all[current].id),
  restart() {
    clearTimers();
    closeGameModals();
    game.toStart();
    $("stage").focus({ preventScroll: true });
  },
  revive() {
    clearTimers();
    closeGameModals();
    game.toLantern();
    $("stage").focus({ preventScroll: true });
  },
  chat() {
    if (game?.running && !topModal() && !game.race) pause();
    openChat();
    syncStart();
  },
  raceStay: () => closeModal("raceQuitModal"),
  raceQuit() {
    closeModal("raceQuitModal");
    race.end();
    goHome();
  },
  giveup() {
    closeModal("reviveModal");
    openModal("deathModal");
  },
};

/* Racing friends */

function finishRace(g, text) {
  closeModal("raceQuitModal");
  race.finished(g.report());
  later(() => {
    if (!race.racing) return;
    g.out = true;
    hint(`${text}. Waiting for the others.`);
  }, 1200);
}

let counted = 0;
function drawRaceCount() {
  const left = race.racing && !race.gone ? Math.ceil((race.startAt - performance.now()) / 1000) : 0;
  const n = left > 0 && left <= 3 ? left : 0;
  if (n === counted) return;
  counted = n;
  $("count").classList.toggle("hidden", !n);
  if (n) { $("count").textContent = n; audio.tick(); }
}

function wireRace() {
  race.addEventListener("load", ({ detail }) => {
    ["chatModal", "raceModal", "settingsModal", "syncModal", "boardModal", "themeModal", "skinsModal", "notesModal"].forEach(closeModal);
    autoplay = false;
    race.run = () => game.position();
    openLevel(LEVELS.findIndex((l) => l.id === detail.level), true, detail.watch);
  });
  race.addEventListener("go", () => { if (game?.race) game.start(); });
  race.addEventListener("state", () => {
    drawRaceCount();
    drawOrder();
    // Nobody can type while their line is moving.
    document.body.classList.toggle("racing-now", race.racing && !race.watching && !race.me?.result);
  });
  race.addEventListener("chat", ({ detail }) => hearChat("party", `party:${detail.seat}:${detail.name}`, detail.name, detail.text));
  race.addEventListener("change", drawChannels);
  race.addEventListener("results", () => {
    drawOrder();
    hint();
    closeModal("raceQuitModal");
    openRace();
  });
  race.addEventListener("lobby", () => { goHome(); openRace(); });
  race.addEventListener("ended", () => {
    document.body.classList.remove("racing-now");
    drawRaceCount();
    drawOrder();
    if (game?.race && game.running) goHome();
    openRace();
  });
  initLobby(race, LEVELS, { unlock: () => audio.unlock(), home: () => { if (game?.running) goHome(); } });
}

/* Whoever else is playing the same level */

const IDLE_MS = 10 * 60000;
const HIDDEN_MS = 5 * 60000;
let lastTap = 0;
let hiddenTimer = null;

const live = createLiveLevel({
  getMe: () => ({ name: settings.name }),
  onPeople: drawLive,
  onSay: (id, name, text) => hearChat("local", id, name, text),
  onState: drawLive,
});

const company = {
  move: (position) => live.move(position),
  ghosts: () => live.ghosts().map((g) => ({ ...g, colour: COLOURS[g.seat] })),
};

// Joins or leaves to match what is on screen and in Settings.
function meetOthers() {
  const here = settings.live && game?.running && !game.race && !document.hidden;
  if (here) {
    lastTap = performance.now();
    live.join(all[current].id, all[current]);
  } else {
    live.leave();
    forgetChat("local");
  }
  drawLive();
}

function drawLive() {
  drawChannels();
  if (race.racing) return;
  const people = live.people();
  drawOrder(people.length ? people.map((p) => ({ ...p, alive: p.s !== "dead" })) : []);
}

function drawChannels() {
  if (!race.active) forgetChat("party");
  setChannels([...(race.active && race.state ? ["party"] : []), ...(live.people().length ? ["local"] : [])]);
}

function wireLive() {
  initChat((channel, text) => {
    if (channel === "party") return race.say(text);
    const n = live.say(text);
    return n === null ? "offline" : n ? "sent" : "alone";
  });
  // Someone who walked away frees their place.
  setInterval(() => {
    if (game?.running && !game.race && performance.now() - lastTap > IDLE_MS) live.leave();
  }, 30000);
  document.addEventListener("visibilitychange", () => {
    clearTimeout(hiddenTimer);
    if (document.hidden) hiddenTimer = setTimeout(() => live.leave(), HIDDEN_MS);
    else if (game?.running && !game.race && settings.live) { meetOthers(); live.wake(); }
  });
}

/* Autoplay */

let autoplay = false;
let toastTimer = null;

function toast(text) {
  $("toast").textContent = text;
  $("toast").classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("on"), 1600);
}

function toggleAutoplay() {
  if (race.racing) return;
  autoplay = !autoplay;
  game?.setAutoplay(autoplay);
  toast(autoplay ? "Autoplay on" : "Autoplay off");
  if (autoplay && game?.running && game.state === "ready" && game.song !== undefined && !topModal()) game.start();
}

function wireTitle() {
  let taps = [];
  $("gameTitle").addEventListener("pointerup", (e) => {
    if (e.pointerType === "mouse") return;
    taps = [...taps.filter((t) => e.timeStamp - t < 700), e.timeStamp];
    if (taps.length < 3) return;
    taps = [];
    toggleAutoplay();
  });
}

/* Input */

function tap(e) {
  if (!game?.running || topModal() || game.song === undefined) return;
  if (game.race && game.state === "ready") return audio.unlock();
  // Back after a long rest
  if (!game.race && performance.now() - lastTap > IDLE_MS) meetOthers();
  lastTap = performance.now();
  game.tap(e.timeStamp, e.isTrusted);
}

function wire() {
  $("stage").addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    e.preventDefault();
    tap(e);
  });
  $("stage").addEventListener("contextmenu", (e) => e.preventDefault());

  window.addEventListener("keydown", (e) => {
    if (e.key === "F2") {
      e.preventDefault();
      if (!e.repeat) toggleAutoplay();
      return;
    }
    if (e.key === "Escape") {
      const top = topModal();
      if (top && !$(top).hasAttribute("data-locked")) closeModal(top);
      else if (top === "pauseModal") resumeWithCount();
      else if (top === "raceQuitModal" || (top === "raceModal" && !race.active)) closeModal(top);
      else if (!top) leave();
      return;
    }
    if (!game?.running || topModal() || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "p" || e.key === "P") return pause();
    if ([" ", "Enter", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key) &&
        !document.activeElement?.closest("#pauseBtn, #gearBtn, #backBtn, #start button")) {
      e.preventDefault();
      tap(e);
    }
  });

  $("levelTabs").addEventListener("click", (e) => {
    const tab = e.target.closest("[data-tab]")?.dataset.tab;
    if (!tab || tab === levelTab) return;
    levelTab = tab;
    levelPage = 0;
    drawLevels();
  });
  $("levelSearch").addEventListener("input", () => {
    levelPage = 0;
    drawLevels();
  });
  $("pageBack").addEventListener("click", () => turnPage(-1));
  $("pageNext").addEventListener("click", () => turnPage(1));
  $("levelList").addEventListener("click", (e) => {
    const card = e.target.closest("[data-level]");
    if (!card) return;
    audio.unlock();
    openLevel(Number(card.dataset.level));
  });
  $("skinsBtn").addEventListener("click", () => {
    drawSkins();
    openModal("skinsModal");
  });
  $("skinList").addEventListener("click", (e) => {
    const line = e.target.closest("[data-line]")?.dataset.line;
    if (!line) return;
    settings.line = line;
    saveSettings();
    drawSkins();
    $("skinList").querySelector("[data-autofocus]").focus({ preventScroll: true });
  });

  document.querySelectorAll("[data-act]").forEach((btn) => btn.addEventListener("click", () => actions[btn.dataset.act]()));
  document.querySelectorAll("[data-close-modal]").forEach((btn) => btn.addEventListener("click", () => closeModal(btn.dataset.closeModal)));
  document.querySelectorAll(".modal-backdrop:not([data-locked])").forEach((el) => {
    el.addEventListener("click", (e) => { if (e.target === el) closeModal(el.id); });
  });

  $("pauseBtn").addEventListener("click", pause);
  for (const id of ["backBtn", "loadingBack"]) $(id).addEventListener("click", () => (game?.race ? pause() : goHome()));
  const flip = (id, turn) => $(id).addEventListener("click", (e) => {
    turn();
    saveSettings();
    drawSettings();
    applySettings();
    // After a mouse or touch press, Space goes back to starting the run.
    if (e.detail) $("stage").focus({ preventScroll: true });
  });
  flip("guideBtn", () => { settings.guides = !guidesOn(); });
  $("themeBtn").addEventListener("click", () => openModal("themeModal"));
  const openAccount = () => {
    import("./js/account.js").then((m) => m.openAccount(), () => toast("Couldn't load that. Check your connection."));
  };
  $("accountBtn").addEventListener("click", openAccount);
  // Signing in can load the page again, so the browser offers to save the password.
  try {
    if (sessionStorage.getItem("dancingline.reopenAccount")) {
      sessionStorage.removeItem("dancingline.reopenAccount");
      openAccount();
    }
  } catch {
    // Storage is blocked.
  }
  $("settingsBtn").addEventListener("click", actions.settings);

  $("settingsModal").addEventListener("input", (e) => {
    const key = e.target.dataset.setting;
    if (!key) return;
    settings[key] = e.target.type === "checkbox" ? e.target.checked : Number(e.target.value);
    saveSettings();
    drawSettings();
    applySettings();
    if (key === "live") meetOthers();
  });
  $("graphics").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-graphics]");
    if (!btn) return;
    settings.graphics = btn.dataset.graphics;
    saveSettings();
    drawSettings();
    applySettings();
  });
  let sure = false;
  $("clearBtn").addEventListener("click", (e) => {
    if (!sure) {
      sure = true;
      e.target.textContent = "Press again to clear every record";
      setTimeout(() => { sure = false; e.target.textContent = "Clear records"; }, 3000);
      return;
    }
    clearRecords();
    drawLevels();
    e.target.textContent = "Records cleared";
  });

  window.addEventListener("resize", fit);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return;
    if (game?.race) game.abandon();
    else pause();
  });
  window.addEventListener("blur", () => { if (!game?.race) pause(); });
}

initTheme();
hydrateIcons();
buildThemeModal();
// The last official list this device got, so the page doesn't move when the new one comes.
shelf.setOfficial(savedOfficialLevels());
drawLevels();
drawSettings();
wire();
wireTitle();
initLeaderboard();
wireRace();
wireLive();
initReport();
// The official list is asked for once the page is drawn.
requestAnimationFrame(() => setTimeout(loadOfficial, 0));
window.addEventListener("online", loadOfficial);
if (linkedId() !== null) openLinked(linkedId());

// Local testing only; the live site keeps the running game private.
if (location.hostname === "localhost") window.dancingLine = { race, get game() { return game; } };
