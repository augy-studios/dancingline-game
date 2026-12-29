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

  const bar = document.createElement("div");
  bar.className = "update-notice";
  bar.setAttribute("role", "status");
  bar.setAttribute("aria-label", "Update");
  bar.innerHTML = `
    <div class="update-notice-inner">
      <p>A new version of Dancing Line Fan-made is ready.</p>
      <button type="button" class="btn btn-primary btn-small" data-sw-update>Reload</button>
      <button type="button" class="btn btn-small" data-sw-later>Not now</button>
    </div>`;
  bar.querySelector("[data-sw-update]").addEventListener("click", () => {
    waitingWorker?.postMessage("skip-waiting");
  });
  bar.querySelector("[data-sw-later]").addEventListener("click", () => {
    dismissed = true;
    render();
  });
  document.body.prepend(bar);
  sitBelow(bar);
}

function watchForUpdate() {
  if (registration.waiting && navigator.serviceWorker.controller) {
    waitingWorker = registration.waiting;
    render();
  }
  registration.addEventListener("updatefound", () => {
    const installing = registration.installing;
    if (!installing) return;
    installing.addEventListener("statechange", () => {
      // No controller means a first install, which is nothing to announce.
      if (installing.state === "installed" && navigator.serviceWorker.controller) {
        waitingWorker = registration.waiting ?? installing;
        render();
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
