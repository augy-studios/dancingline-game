import { icon } from "./icons.js";

// Safe to call repeatedly; re-renders when data-icon changes.
export function hydrateIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach((el) => {
    const name = el.dataset.icon;
    if (el.dataset.iconRendered === name) return;
    el.innerHTML = icon(name);
    el.dataset.iconRendered = name;
  });
}

const returnTo = new Map();

// The page behind an open modal can't be focused or clicked.
function syncInert() {
  const open = [...document.querySelectorAll(".modal-backdrop:not(.hidden)")];
  const top = open[open.length - 1];
  document.querySelectorAll("#home, #game, .hud-right, .modal-backdrop").forEach((el) => {
    el.inert = Boolean(top) && el !== top;
  });
  document.body.classList.toggle("modal-open", open.length > 0);
}

export function openModal(id) {
  const el = document.getElementById(id);
  if (!el.classList.contains("hidden")) return;
  returnTo.set(id, document.activeElement);
  el.classList.remove("hidden");
  syncInert();
  const first = el.querySelector("[data-autofocus]") || el.querySelector("button");
  first?.focus({ preventScroll: true });
}

export function closeModal(id) {
  const el = document.getElementById(id);
  if (el.classList.contains("hidden")) return;
  el.classList.add("hidden");
  syncInert();
  const back = returnTo.get(id);
  returnTo.delete(id);
  if (back?.isConnected) back.focus({ preventScroll: true });
}

export function topModal() {
  const open = document.querySelectorAll(".modal-backdrop:not(.hidden)");
  return open.length ? open[open.length - 1].id : null;
}
