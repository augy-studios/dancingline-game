// The chat window: what was said, and a line to write in with a menu for the
// channel. Tab switches channels too. chat.js has the rules.

import { closeModal, openModal } from "./ui.js";
import { createChatLimiter, LONGEST_MESSAGE, MOST_LOCAL_MESSAGES, readChatText } from "./chat.js";

const MOST_LINES = 60;
const NEWS_MS = 6000;
const CHANNELS = {
  party: { label: "Party", placeholder: "Message your race lobby" },
  local: { label: "Level", placeholder: "Message everyone on this level" },
};

const $ = (id) => document.getElementById(id);
const limiter = createChatLimiter();
const localLimiter = createChatLimiter(MOST_LOCAL_MESSAGES);
const ownLimiter = createChatLimiter();
const muted = new Set();
let channels = [];
let picked = false; // the player chose a channel themselves
let send = () => "offline";

const isOpen = () => !$("chatModal").classList.contains("hidden");
const setDot = (on) => document.body.classList.toggle("chat-new", on);

function addLine(line) {
  const log = $("chatLog");
  const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
  log.append(line);
  // The oldest go, but not a line with a mute to undo.
  const old = [...log.children].filter((l) => l.dataset.mutes === undefined);
  old.slice(0, Math.max(0, old.length - MOST_LINES)).forEach((l) => l.remove());
  if (atEnd) log.scrollTop = log.scrollHeight;
}

// A line from the game rather than from a person.
function addNote(text, error = false) {
  const last = $("chatLog").lastElementChild;
  if (last?.classList.contains("chat-note") && last.textContent === text) return last;
  const line = document.createElement("p");
  line.className = error ? "chat-note error" : "chat-note";
  line.textContent = text;
  addLine(line);
  return line;
}

function unmute(id) {
  muted.delete(id);
  [...$("chatLog").children].filter((l) => l.dataset.mutes === id).forEach((l) => l.remove());
}

function mute(id, name) {
  if (muted.has(id)) return;
  muted.add(id);
  [...$("chatLog").children].filter((l) => l.dataset.from === id).forEach((l) => l.remove());
  const note = addNote(`You've muted ${name}. `);
  note.dataset.mutes = id;
  const undo = document.createElement("button");
  undo.type = "button";
  undo.className = "chat-name";
  undo.textContent = "Undo";
  undo.addEventListener("click", () => { unmute(id); $("chatLog").focus(); });
  note.append(undo);
}

// id is null for the player's own messages.
function addMessage(channel, id, name, text) {
  const line = document.createElement("p");
  line.className = "chat-line";
  line.dataset.channel = channel;
  const tag = document.createElement("small");
  tag.textContent = CHANNELS[channel].label;
  const who = document.createElement(id === null ? "span" : "button");
  who.className = "chat-name";
  who.textContent = name;
  if (id !== null) {
    line.dataset.from = id;
    who.type = "button";
    who.title = `Mute ${name}`;
    who.addEventListener("click", () => { mute(id, name); $("chatLog").focus(); });
  }
  line.append(tag, " ", who, `: ${text}`);
  addLine(line);
}

// Over the game, while the window is closed.
function addNews(name, text) {
  const line = document.createElement("p");
  line.textContent = `${name}: ${text}`;
  $("chatNews").append(line);
  while ($("chatNews").children.length > 2) $("chatNews").firstChild.remove();
  setTimeout(() => line.remove(), NEWS_MS);
}

function showChannel(channel) {
  $("chatChannel").value = channel;
  $("chatInput").placeholder = CHANNELS[channel].placeholder;
}

// Which channels there are right now. Buttons to the chat hide without any.
export function setChannels(next) {
  if (next.join() === channels.join()) return;
  const before = $("chatChannel").value;
  channels = next;
  $("chatChannel").replaceChildren(...channels.map((c) => new Option(CHANNELS[c].label, c)));
  document.body.classList.toggle("has-chat", channels.length > 0);
  $("chatChannel").hidden = channels.length < 2;
  $("chatHint").hidden = channels.length < 2 || !matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!channels.length) return closeModal("chatModal");
  showChannel(channels.includes(before) && (picked || $("chatInput").value) ? before : channels[0]);
}

export function openChat() {
  if (!channels.length) return;
  setDot(false);
  $("chatNews").replaceChildren();
  if (!$("chatLog").children.length) addNote("Say hi! Tap somebody's name to mute them.");
  openModal("chatModal");
  $("chatLog").scrollTop = $("chatLog").scrollHeight;
  // On a phone this would bring up the keyboard before anything is read.
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) $("chatInput").focus();
}

// Somebody else said something.
export function hearChat(channel, id, name, text) {
  if (!channels.includes(channel) || muted.has(id) || !limiter.allow(id, performance.now())) return;
  if (channel === "local" && !localLimiter.allow("everybody", performance.now())) return;
  addMessage(channel, id, name, text);
  if (isOpen()) return;
  setDot(true);
  addNews(name, text);
}

// What was said on a channel stays behind when the player leaves it.
export function forgetChat(channel) {
  [...$("chatLog").children].filter((l) => l.dataset.channel === channel).forEach((l) => l.remove());
  $("chatNews").replaceChildren();
  if (!$("chatLog").querySelector(".chat-line")) setDot(false);
}

function submit(e) {
  e.preventDefault();
  const input = $("chatInput");
  const channel = $("chatChannel").value;
  const text = readChatText(input.value);
  if (!text) { input.value = ""; return; }
  if (!ownLimiter.allow("me", performance.now())) addNote("Slow down a little! Try again in a few seconds.", true);
  else {
    const result = send(channel, text);
    if (result === "offline") addNote("That didn't send. Check your connection and try again.", true);
    else {
      input.value = "";
      addMessage(channel, null, "You", text);
      if (result === "alone") addNote("Nobody else is here right now, so nobody saw that.");
    }
  }
  $("chatLog").scrollTop = $("chatLog").scrollHeight;
}

// onSend(channel, text) returns "sent", "alone" or "offline".
export function initChat(onSend) {
  send = onSend;
  $("chatInput").maxLength = LONGEST_MESSAGE;
  $("chatForm").addEventListener("submit", submit);
  $("chatChannel").addEventListener("change", () => {
    picked = true;
    showChannel($("chatChannel").value);
    $("chatInput").focus();
  });
  $("chatInput").addEventListener("keydown", (e) => {
    if (e.isComposing || e.key !== "Tab" || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || channels.length < 2) return;
    e.preventDefault();
    picked = true;
    showChannel(channels[(channels.indexOf($("chatChannel").value) + 1) % channels.length]);
    $("chatNow").textContent = `${CHANNELS[$("chatChannel").value].label} chat`;
  });
}
