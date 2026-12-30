// Registers the service worker and offers new versions. Never reloads by itself.

import { sitBelow } from "./tray.js";

const SW_URL = "/sw.js";

let registration = null;
let waitingWorker = null;
let reloading = false;
let dismissed = false;

function render() {
  const existing = document.querySelector(".update-notice");
  if (!waitingWorker || dismissed) {
    existing?.remove();
    sitBelow(null);
    return;
  }
  if (existing) return;
  // Only the home page has the Patch notes page (js/patch-notes.js).
  const whatsNew = document.getElementById("notesModal")
    ? `<button type="button" class="btn btn-small" data-whats-new aria-haspopup="dialog">What's new</button>`
    : "";

  const bar = document.createElement("div");
  bar.className = "update-notice";
  bar.setAttribute("role", "status");
  bar.setAttribute("aria-label", "Update");
  bar.innerHTML = `
    <div class="update-notice-inner">
      <p>A new version of Dancing Line Fan-made is ready.</p>
      ${whatsNew}
      <button type="button" class="btn btn-primary btn-small" data-sw-update>Reload</button>
      <button type="button" class="btn btn-small" data-sw-later>Not now</button>
    </div>`;
  bar.querySelector("[data-sw-update]").addEventListener("click", acceptUpdate);
  bar.querySelector("[data-sw-later]").addEventListener("click", () => {
    dismissed = true;
    render();
  });
  document.body.prepend(bar);
  sitBelow(bar);
}

export function isUpdateWaiting() {
  return waitingWorker !== null;
}

// What pressing Reload means, in the bar or on the Patch notes page.
export function acceptUpdate() {
  if (!waitingWorker) return;
  waitingWorker.postMessage("skip-waiting");
  document.querySelectorAll("[data-sw-update]").forEach((button) => {
    button.textContent = "Reloading...";
    button.disabled = true;
  });
}

export function checkForUpdate() {
  // Offline: the browser looks again on the next visit.
  registration?.update().catch(() => {});
}

function offerUpdate(worker) {
  waitingWorker = worker;
  render();
  document.dispatchEvent(new CustomEvent("dlf:update-ready"));
}

function watchForUpdate() {
  if (registration.waiting && navigator.serviceWorker.controller) {
    offerUpdate(registration.waiting);
  }
  registration.addEventListener("updatefound", () => {
    const installing = registration.installing;
    if (!installing) return;
    installing.addEventListener("statechange", () => {
      // No controller means a first install, which is nothing to announce.
      if (installing.state === "installed" && navigator.serviceWorker.controller) {
        offerUpdate(registration.waiting ?? installing);
      }
    });
  });
}

function registerWorker() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker
    .register(SW_URL)
    .then((reg) => {
      registration = reg;
      watchForUpdate();
    })
    .catch((cause) => console.warn("service worker registration failed:", cause));

  // First installs never claim the page, so this only follows a Reload press.
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });
}

if (document.readyState === "complete") registerWorker();
else window.addEventListener("load", registerWorker, { once: true });
