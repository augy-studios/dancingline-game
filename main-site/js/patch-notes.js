// The Patch notes page: what changed in each version, newest first. It opens
// from its button in the edge tray and from "What's new" in the update bar.
// The words come from /patch-notes.json, which scripts/build-patch-notes.mjs
// makes from PATCHNOTES.md. sw.js fetches that file from the network first, so
// it can know of versions newer than the one running: those stand in a group of
// their own at the top, with a Reload button once one is waiting.

import { openModal } from "./ui.js";
import { acceptUpdate, checkForUpdate, isUpdateWaiting } from "./update-bar.js";

const NOTES_URL = "/patch-notes.json";
const AT_A_TIME = 15;
// How long the service worker gets to say which version it is.
const VERSION_WAIT = 3000;

const modal = document.getElementById("notesModal");
const page = document.getElementById("patchNotes");

// What patch-notes.json holds, once it has loaded.
let notes = null;
// The number of the version running, or null when that isn't known (a first visit).
let running = null;
let shown = AT_A_TIME;
let drawn = "";

function make(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function button(className, text, onClick) {
  const el = make("button", className, text);
  el.type = "button";
  el.addEventListener("click", onClick);
  return el;
}

const runningLine = make("p", "patch-running");
const smallLine = make("p", "patch-line");
const newer = make("section", "patch-newer");
const listTitle = make("h3", "patch-group-title", "What you already have");
const list = make("div", "patch-versions");
const older = button("btn patch-older", "Older versions", showOlder);
const status = make("p", "patch-line patch-status");
status.setAttribute("role", "status");
const retry = button("btn patch-retry", "Try again", () => {
  // The button is about to go.
  modal.querySelector("[data-close-modal]").focus();
  refresh();
});
newer.hidden = listTitle.hidden = older.hidden = retry.hidden = true;
page?.append(make("p", "patch-line", "What's new, newest first."), runningLine, smallLine, newer, listTitle, list, older, status, retry);

function card(version, level) {
  const el = make("article", "patch-version glass");
  el.tabIndex = -1;
  const name = make(level, "patch-name", version.name);
  name.id = `patch-v${version.number}`;
  el.setAttribute("aria-labelledby", name.id);
  const changes = make("ul", "patch-changes");
  for (const change of version.changes) {
    const item = make("li");
    for (const piece of change) item.append(piece.isBold ? make("strong", "", piece.text) : piece.text);
    changes.append(item);
  }
  el.append(name, changes);
  return el;
}

// "v34 and v35 only have small fixes." for versions with no card of their own.
function smallText(numbers) {
  if (!numbers.length) return "";
  const newest = `v${numbers[0]}`;
  const oldest = `v${numbers[numbers.length - 1]}`;
  if (numbers.length === 1) return `${newest} only has small fixes.`;
  return `${oldest} ${numbers.length === 2 ? "and" : "to"} ${newest} only have small fixes.`;
}

function draw() {
  const isNewer = (number) => running !== null && number > running;
  const ahead = notes.versions.filter((v) => isNewer(v.number));
  const aheadSmall = notes.smallVersions.filter(isNewer);
  const rest = notes.versions.slice(ahead.length);
  const waiting = isUpdateWaiting();
  const hasGroup = waiting || ahead.length > 0 || aheadSmall.length > 0;

  runningLine.textContent = running === null ? "" : `You're on v${running}.`;
  smallLine.textContent = hasGroup ? "" : smallText(notes.smallVersions);
  // Drawn again only when something changed, so the focus stays where it is.
  const next = JSON.stringify([ahead, aheadSmall, rest, waiting, shown]);
  if (next === drawn) return;
  drawn = next;

  newer.hidden = !hasGroup;
  listTitle.hidden = !ahead.length;
  newer.replaceChildren();
  if (hasGroup) {
    const head = make("div", "patch-newer-head");
    head.append(make("h3", "patch-group-title", waiting ? "Ready when you reload" : "On its way"));
    if (waiting) {
      const reload = button("btn btn-primary", "Reload", acceptUpdate);
      reload.setAttribute("data-sw-update", "");
      head.append(reload);
    }
    newer.append(head);
    if (!waiting) newer.append(make("p", "patch-line", "This isn't downloaded yet. You'll get a Reload button when it's ready."));
    if (!ahead.length && !aheadSmall.length) newer.append(make("p", "patch-line", "There's a new version, but its notes didn't load."));
    if (aheadSmall.length) newer.append(make("p", "patch-line", smallText(aheadSmall)));
    newer.append(...ahead.map((v) => card(v, "h4")));
  }
  list.replaceChildren(...rest.slice(0, shown).map((v) => card(v, ahead.length ? "h4" : "h3")));
  older.hidden = shown >= rest.length;
}

// Adds older cards and moves the focus to the first of them, without scrolling.
function showOlder() {
  const first = list.children.length;
  shown += AT_A_TIME;
  draw();
  list.children[first]?.focus({ preventScroll: true });
}

// The worker running this page answers by itself, without the network.
function runningVersion() {
  const worker = navigator.serviceWorker?.controller;
  if (!worker) return Promise.resolve(null);
  return new Promise((resolve) => {
    const done = (number) => {
      navigator.serviceWorker.removeEventListener("message", hear);
      clearTimeout(timer);
      resolve(number);
    };
    const hear = ({ data }) => {
      if (data?.type === "version") done(Number(/-v(\d+)$/.exec(data.version)?.[1]) || null);
    };
    const timer = setTimeout(done, VERSION_WAIT, null);
    navigator.serviceWorker.addEventListener("message", hear);
    navigator.serviceWorker.startMessages();
    worker.postMessage("version");
  });
}

async function loadNotes() {
  try {
    const response = await fetch(NOTES_URL, { cache: "no-cache" });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

async function refresh() {
  retry.hidden = true;
  status.textContent = notes ? "" : "Loading the patch notes.";
  const [loaded, number] = await Promise.all([loadNotes(), runningVersion()]);
  notes = loaded ?? notes;
  running = number ?? running;
  status.textContent = notes ? "" : "The patch notes didn't load. Check your connection.";
  retry.hidden = Boolean(notes);
  if (!notes) return;
  draw();
  // The notes may be out before the browser has noticed the new version.
  if (!newer.hidden && !isUpdateWaiting()) checkForUpdate();
}

export function openNotes() {
  if (!modal.classList.contains("hidden")) return;
  // Every visit starts from the top, with the newest versions.
  shown = AT_A_TIME;
  openModal("notesModal");
  modal.querySelector(".modal").scrollTop = 0;
  if (notes) draw();
  refresh();
}

if (modal) {
  document.getElementById("notesBtn").addEventListener("click", openNotes);
  // The update bar is made and removed as it goes, so it is heard from here.
  document.addEventListener("click", (e) => {
    if (e.target.closest?.("[data-whats-new]")) openNotes();
  });
  // A new version finished downloading while the page is open.
  document.addEventListener("dlf:update-ready", () => {
    if (!modal.classList.contains("hidden")) refresh();
  });
}
