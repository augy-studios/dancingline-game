// Home screen, menus and wiring.

import {
  COLOR_THEMES, applyColorTheme, applyMode, getModePreference, getStoredColorTheme, getStoredMode, initTheme,
} from "./js/theme.js";
import { closeModal, hydrateIcons, openModal, topModal } from "./js/ui.js";
import { clearRecords, recordFor, saveRun, saveSettings, settings } from "./js/store.js";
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
import { pointsFor } from "./js/game/points.js";
import { clearRun, initLeaderboard, resetNameForm, runFinished } from "./js/leaderboard.js";

const $ = (id) => document.getElementById(id);
const audio = new AudioEngine();
const race = new Race(LEVELS);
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

const compiled = LEVELS.map((def) => compileLevel(def));
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

function drawLevels() {
  $("levelList").innerHTML = LEVELS.map((def, i) => {
    const r = recordFor(def.id);
    const l = compiled[i];
    return `<button class="level-card glass" type="button" data-level="${i}">
      <img src="/images/levels/${def.id}.webp" alt="" width="640" height="480">
      <span class="level-body">
        <strong>${def.name}</strong>
        <small>${def.blurb}</small>
        <small>Difficulty ${def.difficulty} of 5, ${def.bpm} BPM, ${clock(l.duration)}</small>
        <span class="level-stats">
          <span>Best ${r.best}%</span>
          <span><i data-icon="gem"></i>${r.gems}/${l.gems.length}</span>
          <span><i data-icon="lantern"></i>${r.lanterns}/${l.lanterns.length}</span>
        </span>
        <span class="meter"><i style="width:${r.best}%"></i></span>
      </span>
    </button>`;
  }).join("");
  hydrateIcons($("levelList"));
}

function drawLines() {
  $("lineList").innerHTML = LINES.map(
    (l) => `<button class="line-option glass" type="button" data-line="${l.id}" aria-pressed="${l.id === settings.line}">
      <span data-icon="${l.id}"></span>${l.name}<small>${l.note}</small></button>`
  ).join("");
  hydrateIcons($("lineList"));
}

/* Settings */

function applySettings() {
  audio.setVolumes(settings.music / 100, settings.sfx / 100);
  if (!game) return;
  Object.assign(game.options, {
    guides: settings.guides,
    offset: settings.offset / 1000,
  });
  if (game.shadows !== settings.shadows) {
    game.shadows = settings.shadows;
    game.world.setShadows(settings.shadows);
  }
}

function drawSettings() {
  document.querySelectorAll("[data-setting]").forEach((el) => {
    const v = settings[el.dataset.setting];
    if (el.type === "checkbox") el.checked = v;
    else {
      el.value = v;
      const text = el.dataset.setting === "offset" ? `${v > 0 ? "+" : ""}${v} ms` : `${v}%`;
      el.closest("label").querySelector("output").textContent = text;
    }
  });
}

/* Game screens */

const later = (fn, ms) => timers.push(setTimeout(fn, ms));
function clearTimers() {
  timers.forEach(clearTimeout);
  timers = [];
  $("count").classList.add("hidden");
}
function closeGameModals() {
  ["pauseModal", "reviveModal", "deathModal", "completeModal", "raceQuitModal"].forEach(closeModal);
}

let hintText = "";
function hint(text = "") {
  if (text === hintText) return;
  hintText = text;
  if (text) $("hint").textContent = text;
  $("hint").classList.toggle("on", Boolean(text));
}

function drawCounts(g) {
  $("hudGems").textContent = `${g.gemsTaken.size}/${g.level.gems.length}`;
  $("hudLanterns").textContent = `${g.lit.size}/${g.level.lanterns.length}`;
}

let shownPercent = -1;
function onFrame(g) {
  const percent = Math.floor(g.progress * 100);
  $("hudFill").style.transform = `scaleX(${g.progress})`;
  if (percent !== shownPercent) {
    shownPercent = percent;
    $("hudPercent").textContent = `${percent}%`;
  }
  if (g.state === "playing") {
    const beat = g.time / g.level.spb;
    hint((g.level.def.hints || []).find((h) => beat >= h.beat && beat < h.until)?.text);
  }
}

// Only a run that replays to the same result is kept.
function keepRun(g) {
  const report = g.report();
  const check = checkRun(g.level, report);
  const beaten = check.ok && saveRun(g.level.def.id, check.score);
  const note = check.ok ? "" : check.reason === "autoplay"
    ? "Autoplay was used in this run, so it doesn't count."
    : "This run couldn't be verified, so it doesn't count.";
  const points = check.ok ? pointsFor(g.level.def, check.score) : 0;
  if (check.ok) runFinished(g.level.def, report, points);
  else clearRun();
  return { ...g.score, beaten, note, points };
}

const events = {
  ready(g) {
    drawCounts(g);
    if (g.race) hint("Get ready");
    else if (g.song !== undefined) hint(g.time > 0 ? "Tap to carry on" : "Tap to start");
  },
  start: () => hint(),
  gem: drawCounts,
  lantern: drawCounts,
  frame: onFrame,

  dead(g) {
    hint();
    const run = keepRun(g);
    if (g.race) return finishRace(g, "You're out");
    const best = recordFor(g.level.def.id).best;
    $("deathTitle").textContent = g.cause === "crash" ? "Crashed" : "Off the path";
    $("deathPercent").textContent = $("revivePercent").textContent = `${run.best}%`;
    $("deathFill").style.width = `${run.best}%`;
    $("deathNote").textContent = run.note ? run.note
      : run.beaten ? "That's your best run yet." : `Your best is ${best}%.`;
    if (g.checkpoint) {
      const beat = g.level.lanterns[g.checkpoint.index].beat;
      $("reviveNote").textContent = `Your last lantern is at ${Math.floor((beat / g.level.beats) * 100)}%. Using it means it no longer counts as kept.`;
    }
    later(() => openModal(g.checkpoint ? "reviveModal" : "deathModal"), 750);
  },

  complete(g) {
    hint();
    const run = keepRun(g);
    if (g.race) return finishRace(g, "Finished");
    const l = g.level;
    $("doneGems").textContent = `${run.gems}/${l.gems.length}`;
    $("doneLanterns").textContent = `${run.lanterns}/${l.lanterns.length}`;
    $("completeNote").textContent = run.note ? run.note
      : run.gems === l.gems.length && run.lanterns === l.lanterns.length ? "A perfect run. Every gem, every lantern." : "";
    $("nextBtn").hidden = current + 1 >= LEVELS.length;
    later(() => openModal("completeModal"), 1900);
  },
};

function fit() {
  if (game?.running) game.world.resize(window.innerWidth, window.innerHeight);
}

async function openLevel(index, inRace = false, watch = false) {
  clearTimers();
  closeGameModals();
  current = index;
  document.body.classList.add("playing");
  $("home").inert = true;
  $("game").classList.remove("hidden");
  hint("Loading");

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
  game.setAutoplay(autoplay);
  game.race = inRace ? race : null;
  game.company = inRace ? race : company;
  game.song = undefined;
  const loading = game.load(LEVELS[index], settings.line);
  game.show();
  meetOthers();
  fit();
  $("stage").focus({ preventScroll: true });
  await loading;
  if (current !== index || !game.running) return;
  if (watch) {
    game.out = true;
    hint("Watching. You're in the next race.");
  } else if (inRace) race.loaded();
  else if (game.state === "ready") hint("Tap to start");
}

function goHome() {
  clearTimers();
  closeGameModals();
  hint();
  if (game) game.race = game.company = null;
  game?.hide();
  meetOthers();
  document.body.classList.remove("playing");
  $("game").classList.add("hidden");
  $("home").inert = false;
  drawLevels();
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
}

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
  settings: () => { drawSettings(); resetNameForm(); openModal("settingsModal"); },
  home: goHome,
  next: () => openLevel(current + 1),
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
    ["chatModal", "raceModal", "settingsModal", "boardModal", "themeModal"].forEach(closeModal);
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
    live.join(LEVELS[current].id);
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
      else if (!top) pause();
      return;
    }
    if (!game?.running || topModal() || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "p" || e.key === "P") return pause();
    if ([" ", "Enter", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key) && document.activeElement !== $("pauseBtn")) {
      e.preventDefault();
      tap(e);
    }
  });

  $("levelList").addEventListener("click", (e) => {
    const card = e.target.closest("[data-level]");
    if (!card) return;
    audio.unlock();
    openLevel(Number(card.dataset.level));
  });
  $("lineList").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-line]");
    if (!btn) return;
    settings.line = btn.dataset.line;
    saveSettings();
    $("lineList").querySelectorAll("[data-line]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
  });

  document.querySelectorAll("[data-act]").forEach((btn) => btn.addEventListener("click", () => actions[btn.dataset.act]()));
  document.querySelectorAll("[data-close-modal]").forEach((btn) => btn.addEventListener("click", () => closeModal(btn.dataset.closeModal)));
  document.querySelectorAll(".modal-backdrop:not([data-locked])").forEach((el) => {
    el.addEventListener("click", (e) => { if (e.target === el) closeModal(el.id); });
  });

  $("pauseBtn").addEventListener("click", pause);
  $("themeBtn").addEventListener("click", () => openModal("themeModal"));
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
drawLevels();
drawLines();
drawSettings();
wire();
wireTitle();
initLeaderboard();
wireRace();
wireLive();

// Local testing only; the live site keeps the running game private.
if (location.hostname === "localhost") window.dancingLine = { race, get game() { return game; } };
