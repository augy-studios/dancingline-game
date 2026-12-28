// The race window: hosting, joining, the lobby and the results.

import { closeModal, hydrateIcons, openModal } from "../ui.js";
import { settings } from "../store.js";
import { cleanText, COLOURS, lastCode, MAX_BOTS, MAX_PLAYERS, ranked } from "./race.js";
import { qrToSvg } from "./qr.js";
import { normaliseCode } from "./p2p.js";

const $ = (id) => document.getElementById(id);
let race = null;
let levels = [];
let hooks = {};
let shownCode = "";

const link = () => `${location.origin}/join?id=${race.code}`;
const text = (id, value) => { if ($(id).textContent !== value) $(id).textContent = value; };
const show = (id, on) => $(id).classList.toggle("gone", !on);

function statusText() {
  const s = race.status;
  if (s === "connecting") return race.relay ? "Trying another route..." : race.role === "host" ? "Getting a code..." : "Connecting...";
  if (race.message) return race.message;
  if (race.stale) return "The connection looks slow.";
  if (race.role === "host") {
    const n = race.state?.players.filter((p) => p.on).length ?? 1;
    return n < 2 ? "Waiting for someone to join. Add bots to start without them." : `${n} of ${MAX_PLAYERS} seats taken.`;
  }
  if (s !== "connected") return "";
  if (race.state && race.state.phase !== "lobby" && !race.me?.racing) return "A race is on. You're in the next one.";
  return race.relay ? "Connected through a relay. Waiting for the host." : "Connected. Waiting for the host.";
}

// Rebuilt only when something in it changed; the state arrives 20 times a second.
let listKey = "";
function drawPlayers() {
  const state = race.state;
  if (!state) return;
  const done = state.phase === "results";
  const rows = done ? ranked(state.players) : state.players;
  const key = JSON.stringify([state.phase, state.you, rows.map((p) => [p.seat, p.name, p.on, done && p.result])]);
  if (key === listKey) return;
  listKey = key;
  $("racePlayers").replaceChildren(...rows.map((p, i) => {
    const li = document.createElement("li");
    const dot = document.createElement("i");
    dot.style.background = COLOURS[p.seat];
    const name = document.createElement("span");
    name.textContent = `${done ? `${i + 1}. ` : ""}${p.name}${p.seat === state.you ? " (you)" : ""}`;
    const info = document.createElement("small");
    info.textContent = done ? p.result?.note || `${p.result?.points ?? 0} points, ${p.result?.best ?? 0}%`
      : !p.on ? "Reconnecting" : p.bot ? "Bot" : p.seat === 0 ? "Host" : "Ready";
    li.append(dot, name, info);
    return li;
  }));
}

function draw() {
  const state = race.state;
  const host = race.role === "host";
  const done = state?.phase === "results";
  const lobby = race.active && !done;
  show("raceStart", !race.active);
  show("raceSession", race.active);
  show("raceInvite", host && lobby && Boolean(race.code) && ["waiting", "connected"].includes(race.status));
  show("raceLevelRow", lobby && Boolean(state));
  show("raceClose", !race.active);
  text("raceTitle", done ? "Race results" : race.active ? "Race lobby" : "Race friends");
  text("raceStatus", done ? (host ? "" : "Waiting for the host.") : race.active ? statusText() : "");
  text("raceError", race.active ? "" : race.message);

  if (host && race.code !== shownCode) {
    shownCode = race.code;
    text("raceCode", race.code);
    $("raceQr").innerHTML = qrToSvg(link(), { label: "QR code to join this race" });
  }
  if (state) {
    const def = levels.find((l) => l.id === state.level);
    $("raceLevels").querySelectorAll("button").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.raceLevel === state.level));
    });
    show("raceLevels", host);
    show("raceBotsRow", host);
    if (document.activeElement !== $("raceBots")) $("raceBots").value = String(state.bots);
    text("raceLevelName", host ? "Level" : `Level: ${def?.name ?? ""}`);
  }
  const enough = (state?.players.filter((p) => p.on).length ?? 0) >= 2;
  show("raceGo", host);
  $("raceGo").disabled = !enough;
  text("raceGoText", done ? "Race again" : "Start race");
  show("raceBack", host && done);
  text("raceLeaveText", host ? "End session" : "Leave");
  drawPlayers();
}

const playerName = () => cleanText($("raceName").value);

function connect(fn) {
  hooks.unlock();
  listKey = "";
  fn();
  draw();
}

export function openRace(code = "") {
  if (!race.active) {
    if (!$("raceName").value) $("raceName").value = settings.name || "";
    $("raceInput").value = normaliseCode(code) || $("raceInput").value || lastCode();
  }
  draw();
  openModal("raceModal");
}

export function initLobby(session, list, given) {
  race = session;
  levels = list;
  hooks = given;

  $("raceLevels").replaceChildren(...levels.map((l) => {
    const b = document.createElement("button");
    b.className = "mode-btn";
    b.type = "button";
    b.dataset.raceLevel = l.id;
    b.textContent = l.name;
    return b;
  }));
  $("raceLevels").addEventListener("click", (e) => {
    const b = e.target.closest("[data-race-level]");
    if (b) race.pick(b.dataset.raceLevel);
  });

  $("raceBots").replaceChildren(...Array.from({ length: MAX_BOTS + 1 }, (_, n) => new Option(n ? String(n) : "None", String(n))));
  $("raceBots").addEventListener("change", () => race.setBots(Number($("raceBots").value)));

  $("raceBtn").addEventListener("click", () => openRace());
  $("raceClose").addEventListener("click", () => closeModal("raceModal"));
  $("raceHost").addEventListener("click", () => connect(() => race.host(playerName())));
  $("raceJoinForm").addEventListener("submit", (e) => {
    e.preventDefault();
    connect(() => race.join($("raceInput").value, playerName()));
  });
  $("raceGo").addEventListener("click", () => { hooks.unlock(); race.begin(); });
  $("raceBack").addEventListener("click", () => race.toLobby());
  $("raceFresh").addEventListener("click", () => connect(() => race.host(race.name, true)));
  $("raceLeave").addEventListener("click", () => { hooks.home(); race.end(); });
  // Any tap in the window lets a phone start the music later.
  $("raceModal").addEventListener("pointerdown", () => hooks.unlock());
  $("raceCopy").addEventListener("click", async () => {
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: "Dancing Line Fan-made race", url: link() });
      else {
        await navigator.clipboard.writeText(link());
        text("raceCopyText", "Link copied");
        setTimeout(() => text("raceCopyText", "Share link"), 1600);
      }
    } catch {
      // Closed the share sheet; the code is still on screen.
    }
  });

  race.addEventListener("change", draw);
  race.addEventListener("state", () => {
    if (!$("raceModal").classList.contains("hidden")) draw();
  });
  hydrateIcons($("raceModal"));

  // Opened from a link or QR code
  if (location.pathname === "/join") {
    const code = normaliseCode(new URLSearchParams(location.search).get("id"));
    history.replaceState(null, "", "/");
    openRace(code);
  }
}

/* The running order, over the game */

let orderKey = "";
export function drawOrder(people = []) {
  const racers = race.racing ? race.state.players.filter((p) => p.racing).map((p) => ({
    seat: p.seat, name: p.name, best: p.result ? p.result.best : p.pos?.best ?? 0, alive: !p.result && p.pos?.s !== "dead",
  })) : people;
  $("raceOrder").classList.toggle("gone", !racers.length);
  if (!racers.length) { orderKey = ""; return; }
  const rows = [...racers].sort((a, b) => b.alive - a.alive || b.best - a.best || a.seat - b.seat);
  const key = rows.map((p) => `${p.seat}${p.name}${p.alive}${p.best}`).join();
  if (key === orderKey) return;
  orderKey = key;
  $("raceOrder").replaceChildren(...rows.map((p) => {
    const li = document.createElement("li");
    li.classList.toggle("out", !p.alive && p.best < 100);
    const dot = document.createElement("i");
    dot.style.background = COLOURS[p.seat];
    const name = document.createElement("span");
    name.textContent = p.name;
    const pc = document.createElement("b");
    pc.textContent = `${p.best}%`;
    li.append(dot, name, pc);
    return li;
  }));
}
