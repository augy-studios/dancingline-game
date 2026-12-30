// Leaderboard window, the name setting, and sending finished runs.

import { api } from "./api.js";
import { LEVELS } from "./levels/index.js";
import { savedOfficialLevels } from "./made/cloud.js";
import { isLevelId } from "./made/shared.js";
import { openModal, topModal } from "./ui.js";
import {
  dropWaiting, markSent, keepWaiting, setName, settings, waitingRun, waitingRuns,
} from "./store.js";

const OFFLINE_SAVED = "Saved. You can add it when you're back online.";
const RETRY = "That didn't go through. Try again in a moment.";

const $ = (id) => document.getElementById(id);
// 413: the same report would be too large again.
const permanent = (err) => [400, 409, 413].includes(err.status);
const RETIRED = { "lantern-garden": "Lantern Garden" }; // still on the boards
const levelName = (id) => LEVELS.find((l) => l.id === id)?.name || RETIRED[id] || savedOfficialLevels().find((l) => l.id === id)?.data.name || "";
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

const sending = new Map(); // level id -> promise
const outcomes = new WeakMap(); // run -> { res } or { error }
let current = null; // the run on the death and complete screens

/* Sending */

function send(level) {
  if (sending.has(level)) return sending.get(level);
  const run = waitingRun(level);
  const name = settings.name;
  if (!run || !name) return Promise.resolve(null);
  outcomes.delete(run);
  const task = api.submit(name, run.report).then(
    (res) => {
      if (settings.name === name) markSent(level, run.points);
      else dropWaiting(run);
      return { res };
    },
    (error) => {
      if (permanent(error)) {
        dropWaiting(run);
        refused(error.message || "The leaderboard didn't accept this run.");
      }
      return { error };
    },
  ).then((outcome) => {
    outcomes.set(run, outcome);
    sending.delete(level);
    // A better run may have finished while this one was on its way.
    const next = waitingRun(level);
    if (next && next !== run && settings.autoSubmit) send(level);
    render();
    return outcome;
  });
  sending.set(level, task);
  render();
  return task;
}

async function sendAutomatically() {
  if (!settings.autoSubmit) return;
  for (const { level } of waitingRuns()) {
    const outcome = await send(level);
    if (outcome?.error?.code === "offline") break;
  }
}

let toastTimer = null;
function refused(message) {
  $("pendingMsg").textContent = message;
  // With a window open the message is shown inside it.
  if (topModal()) return;
  $("toast").textContent = message;
  $("toast").classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("on"), 4000);
}

// Returns once `name` is the saved one; throws what the check said.
async function useName(name) {
  if (name === settings.name) return;
  const result = await api.checkName(name);
  setName(result.name);
  drawName();
}

const nameError = (err) =>
  err.code === "offline" ? "Checking a name needs a connection." : err.message || RETRY;

/* Death and complete screens */

export function clearRun() {
  current = null;
  render();
}

export function runFinished(level, report, points) {
  const run = keepWaiting(level.id, report, points);
  current = { points, run, note: "", busy: false };
  document.querySelectorAll("[data-run] input").forEach((el) => { el.value = settings.name || ""; });
  render();
  if (run && settings.autoSubmit) send(level.id);
}

function ranks(res) {
  const kept = res.improved ? "" : " A higher score is already saved under this name.";
  return `Added as ${res.name}. Best: rank ${res.rank}. Total: rank ${res.total_rank} with ${res.total} points over ${plural(res.levels, "level")}.${kept}`;
}

function renderRun(panel) {
  const hadFocus = panel.contains(document.activeElement);
  panel.hidden = !current;
  if (!current) return;
  const { run, points } = current;
  panel.querySelector(".run-points").textContent = plural(points, "point");

  const form = panel.querySelector("form");
  const status = panel.querySelector(".run-status");
  const outcome = run && outcomes.get(run);
  let text = "";
  let tone = "";
  let showForm = false;

  if (outcome?.res) {
    text = ranks(outcome.res);
    tone = "ok";
  } else if (outcome?.error && permanent(outcome.error)) {
    text = outcome.error.message || "The leaderboard didn't accept this run.";
    tone = "error";
  } else if (run && waitingRun(run.level) === run) {
    if (!navigator.onLine) text = OFFLINE_SAVED;
    else if (sending.has(run.level)) text = "Adding this run.";
    else {
      showForm = true;
      const failed = outcome?.error;
      text = current.note || (failed ? (failed.code === "offline" ? OFFLINE_SAVED : failed.message || RETRY) : "");
      tone = current.note || (failed && failed.code !== "offline") ? "error" : "";
    }
  }

  form.hidden = !showForm;
  form.querySelector("button").disabled = current.busy;
  if (status.textContent !== text) status.textContent = text;
  status.className = `run-status ${tone}`;
  // Don't leave the keyboard on a control that just went away.
  if (hadFocus && !showForm) {
    panel.closest(".modal").querySelector("[data-autofocus]")?.focus({ preventScroll: true });
  }
}

async function onRunSubmit(event) {
  event.preventDefault();
  const shown = current;
  const input = event.target.querySelector("input");
  const name = input.value.trim();
  if (!shown?.run || shown.busy) return;
  shown.note = name ? "" : "Enter a name.";
  if (!name) {
    input.focus();
    render();
    return;
  }
  shown.busy = true;
  render();
  try {
    await useName(name);
    await send(shown.run.level);
  } catch (err) {
    shown.note = err.code === "offline" ? OFFLINE_SAVED : nameError(err);
  }
  shown.busy = false;
  render();
}

/* Leaderboard window */

const BOARDS = {
  best: {
    head: ["#", "Name", "Score"],
    cells: (e) => [e.rank, [e.name, levelName(e.level)], e.score],
    about: "Each name's single best run.",
  },
  total: {
    head: ["#", "Name", "Total", "Levels"],
    cells: (e) => [e.rank, e.name, e.total, e.levels],
    about: "Each name's best score on every level, added up.",
  },
};

let board = "best";
let loading = 0;
let adding = false;

const make = (tag, text, className) => {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
};

function boardMessage(text, retry) {
  const wrap = make("div", undefined, "board-empty");
  wrap.append(make("p", text));
  if (retry) {
    const btn = make("button", "Try again", "btn btn-small");
    btn.type = "button";
    btn.addEventListener("click", load);
    wrap.append(btn);
  }
  $("boardBody").replaceChildren(wrap);
}

function boardTable(spec, entries) {
  const table = make("table", undefined, `board-table ${board}`);
  const head = table.createTHead().insertRow();
  for (const h of spec.head) {
    const th = make("th", h);
    th.scope = "col";
    head.append(th);
  }
  const body = table.createTBody();
  for (const entry of entries) {
    const row = body.insertRow();
    for (const value of spec.cells(entry)) {
      const cell = row.insertCell();
      if (Array.isArray(value)) cell.append(make("span", value[0]), make("small", value[1]));
      else cell.textContent = value;
    }
  }
  $("boardBody").replaceChildren(table);
}

async function load() {
  const ticket = ++loading;
  const spec = BOARDS[board];
  const body = $("boardBody");
  $("boardNote").textContent = spec.about;
  body.setAttribute("aria-busy", "true");
  boardMessage("Loading the leaderboard.");
  try {
    const data = await api.leaderboard(board);
    if (ticket !== loading) return;
    const entries = Array.isArray(data.entries) ? data.entries.filter(Boolean) : [];
    if (entries.length) boardTable(spec, entries);
    else boardMessage("No scores yet. Finish a run and add yours.");
  } catch (err) {
    if (ticket !== loading) return;
    boardMessage(err.code === "offline"
      ? "The leaderboard needs a connection."
      : "The leaderboard did not load. Try again in a moment.", true);
  }
  body.removeAttribute("aria-busy");
}

function setTab(next) {
  board = next;
  document.querySelectorAll("#boardTabs [data-board]").forEach((el) => {
    const on = el.dataset.board === board;
    el.classList.toggle("active", on);
    el.setAttribute("aria-selected", String(on));
    el.tabIndex = on ? 0 : -1;
  });
  $("boardBody").setAttribute("aria-labelledby", `tab-${board}`);
}

function renderPending() {
  const count = waitingRuns().length;
  $("boardPending").hidden = !count;
  $("pendingText").textContent = `${plural(count, "run")} not added yet`;
  $("pendingAdd").disabled = adding;
  $("pendingForm").querySelector("button").disabled = adding;
  if (!count || settings.name) $("pendingForm").hidden = true;
}

async function addWaiting() {
  adding = true;
  $("pendingMsg").textContent = "";
  renderPending();
  let added = 0;
  let problem = "";
  for (const { level } of waitingRuns()) {
    const outcome = await send(level);
    if (outcome?.res) added += 1;
    const err = outcome?.error;
    if (!err) continue;
    problem = err.code === "offline" ? "Adding a run needs a connection."
      : err.message || (permanent(err) ? "The leaderboard didn't accept this run." : RETRY);
    if (!permanent(err)) break;
  }
  adding = false;
  renderPending();
  $("pendingMsg").textContent = problem || (added ? `Added ${plural(added, "run")}.` : "");
  if (added) load();
}

async function onPendingName(event) {
  event.preventDefault();
  const input = $("pendingName");
  const name = input.value.trim();
  if (!name) {
    $("pendingMsg").textContent = "Enter a name.";
    input.focus();
    return;
  }
  const button = event.target.querySelector("button");
  button.disabled = true;
  $("pendingMsg").textContent = "";
  try {
    await useName(name);
  } catch (err) {
    $("pendingMsg").textContent = nameError(err);
    button.disabled = false;
    return;
  }
  await addWaiting();
}

export function openLeaderboard() {
  setTab(board);
  $("pendingForm").hidden = true;
  renderPending();
  openModal("boardModal");
  load();
}

/* Name in settings */

export function drawName() {
  $("savedName").textContent = `Now: ${settings.name ?? "Not set"}`;
  $("clearNameBtn").hidden = !settings.name;
  $("autoSubmit").disabled = !settings.name;
  $("autoSubmit").checked = settings.autoSubmit;
  $("autoNote").hidden = Boolean(settings.name);
}

export function resetNameForm() {
  $("nameMsg").textContent = "";
  $("settingsName").value = "";
  drawName();
}

async function onSaveName(event) {
  event.preventDefault();
  const input = $("settingsName");
  const name = input.value.trim();
  if (!name) {
    $("nameMsg").textContent = "Enter a name.";
    input.focus();
    return;
  }
  $("saveNameBtn").disabled = true;
  $("nameMsg").textContent = "";
  try {
    await useName(name);
    input.value = "";
    $("nameMsg").textContent = "Saved.";
    render();
  } catch (err) {
    $("nameMsg").textContent = nameError(err);
  }
  $("saveNameBtn").disabled = false;
}

function render() {
  document.querySelectorAll("[data-run]").forEach(renderRun);
  renderPending();
}

export function initLeaderboard() {
  // A run waiting for a level that is no longer in the game has nowhere to go.
  for (const run of waitingRuns()) if (!LEVELS.some((l) => l.id === run.level) && !isLevelId(run.level)) dropWaiting(run);
  $("boardBtn").addEventListener("click", () => {
    $("pendingMsg").textContent = "";
    openLeaderboard();
  });
  const tabs = $("boardTabs");
  tabs.addEventListener("click", (e) => {
    const tab = e.target.closest("[data-board]");
    if (!tab || tab.dataset.board === board) return;
    setTab(tab.dataset.board);
    load();
  });
  tabs.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    setTab(board === "best" ? "total" : "best");
    $(`tab-${board}`).focus();
    load();
  });
  $("pendingAdd").addEventListener("click", () => {
    if (settings.name) return addWaiting();
    $("pendingForm").hidden = false;
    $("pendingName").focus();
  });
  $("pendingForm").addEventListener("submit", onPendingName);
  document.querySelectorAll("[data-run] form").forEach((form) => form.addEventListener("submit", onRunSubmit));

  $("nameForm").addEventListener("submit", onSaveName);
  $("clearNameBtn").addEventListener("click", () => {
    setName(null);
    drawName();
    render();
    $("nameMsg").textContent = "Name cleared.";
    $("settingsName").focus();
  });
  $("autoSubmit").addEventListener("change", sendAutomatically);

  window.addEventListener("online", () => {
    if (current?.run && outcomes.get(current.run)?.error) outcomes.delete(current.run);
    render();
    sendAutomatically();
    if (topModal() === "boardModal") load();
  });
  window.addEventListener("offline", render);

  drawName();
  render();
  sendAutomatically();
}
