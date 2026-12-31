// Bump VERSION on every deploy that changes a file below.
const VERSION = "dancingline-v84";
const FONTS = "dancingline-fonts";
const SOUNDS = "dancingline-sounds";
const PATCH_NOTES_FILE = "/patch-notes.json";
// How long the network gets before a kept copy of the notes answers instead
const PATCH_NOTES_WAIT = 4000;

const ASSETS = [
  "/",
  "/admin",
  "/editor",
  "/style.css",
  "/script.js",
  "/css/patch-notes.css",
  "/patch-notes.json",
  "/js/patch-notes.js",
  "/css/theme.css",
  "/css/editor.css",
  "/css/taps.css",
  "/js/theme.js",
  "/js/icons.js",
  "/js/ui.js",
  "/js/store.js",
  "/js/loading.js",
  "/js/sync.js",
  "/js/account.js",
  "/js/admin.js",
  "/js/admin-songs.js",
  "/js/admin/draft.js",
  "/js/admin/path-strip.js",
  "/js/admin/path-tool.js",
  "/js/admin/path-view.js",
  "/js/editor/tap-view.js",
  "/js/level-list.js",
  "/css/paths.css",
  "/js/session.js",
  "/js/tray.js",
  "/js/update-bar.js",
  "/js/api.js",
  "/js/leaderboard.js",
  "/js/chat.js",
  "/js/chat-box.js",
  "/js/display-names.js",
  "/js/word-filter.js",
  "/js/sound-files.js",
  "/js/editor/beat-worker.js",
  "/js/editor/beats.js",
  "/js/editor/changes.js",
  "/js/editor/online.js",
  "/js/editor/sheet.js",
  "/js/editor/edit.js",
  "/js/editor/gizmo.js",
  "/js/editor/library.js",
  "/js/editor/main.js",
  "/js/editor/mp3-worker.js",
  "/js/editor/music.js",
  "/js/editor/palettes.js",
  "/js/editor/panels.js",
  "/js/editor/parts.js",
  "/js/editor/path.js",
  "/js/editor/uses.js",
  "/js/editor/tappanel.js",
  "/js/editor/recorder.js",
  "/js/editor/remake.js",
  "/js/editor/suggest.js",
  "/js/editor/tapper.js",
  "/js/editor/timeline.js",
  "/js/editor/view.js",
  "/js/game/audio.js",
  "/js/game/chaos.js",
  "/js/game/circuit.js",
  "/js/game/podium.js",
  "/js/game/check-run.js",
  "/js/game/dazzling.js",
  "/js/game/dazzling/balloon.js",
  "/js/game/dazzling/horse.js",
  "/js/game/first.js",
  "/js/game/dazzling/anim.js",
  "/js/game/dazzling/coaster.js",
  "/js/game/dazzling/fair.js",
  "/js/game/dazzling/gate.js",
  "/js/game/dazzling/gear.js",
  "/js/game/dazzling/kit.js",
  "/js/game/dazzling/lake.js",
  "/js/game/dazzling/after.js",
  "/js/game/dazzling/lively.js",
  "/js/game/dazzling/models.js",
  "/js/game/dazzling/react.js",
  "/js/game/dazzling/show.js",
  "/js/game/dazzling/sky.js",
  "/js/game/dazzling/road.js",
  "/js/game/dazzling/tunnel.js",
  "/js/game/dazzling/wheels.js",
  "/models/dazzling/funfair.json",
  "/js/game/decals.js",
  "/js/game/effects.js",
  "/js/game/game.js",
  "/js/game/ground.js",
  "/js/game/haze.js",
  "/js/game/indian.js",
  "/js/game/indian/caves.js",
  "/js/game/indian/city.js",
  "/js/game/indian/farm.js",
  "/js/game/indian/festival.js",
  "/js/game/indian/festival-plan.js",
  "/js/game/indian/garden.js",
  "/js/game/indian/harbour.js",
  "/js/game/indian/kit.js",
  "/js/game/indian/station.js",
  "/js/game/indian/stepwell.js",
  "/js/game/indian/town.js",
  "/js/game/journey.js",
  "/js/game/journey/canyon.js",
  "/js/game/journey/desert.js",
  "/js/game/journey/ice.js",
  "/js/game/journey/shapes-ice.js",
  "/js/game/journey/kit.js",
  "/js/game/journey/reef.js",
  "/js/game/journey/shapes.js",
  "/js/game/journey/sky.js",
  "/js/game/level.js",
  "/js/game/lines.js",
  "/js/game/light.js",
  "/js/game/slither.js",
  "/js/game/dots.js",
  "/js/game/shapes.js",
  "/js/game/looks.js",
  "/js/game/piano.js",
  "/js/game/props.js",
  "/js/game/racing.js",
  "/js/made/taps.js",
  "/js/made/format.js",
  "/js/made/cloud.js",
  "/js/made/shared.js",
  "/js/made/moves.js",
  "/js/made/air.js",
  "/js/game/airfx.js",
  "/js/made/solid.js",
  "/js/game/made.js",
  "/js/game/pieces.js",
  "/js/game/post.js",
  "/js/game/things.js",
  "/js/made/shelf.js",
  "/js/made/picture.js",
  "/js/made/report.js",
  "/js/game/sculpt.js",
  "/js/game/points.js",
  "/js/game/run.js",
  "/js/game/song.js",
  "/js/game/song-worker.js",
  "/js/game/water.js",
  "/js/game/world.js",
  "/js/live/follow.js",
  "/js/live/limits.js",
  "/js/live/live-key.js",
  "/js/live/live-level.js",
  "/js/live/realtime.js",
  "/js/live/steady-timer.js",
  "/js/live/wire.js",
  "/js/race/bot.js",
  "/js/race/lobby.js",
  "/js/race/p2p.js",
  "/js/race/qr.js",
  "/js/race/race.js",
  "/js/levels/index.js",
  "/js/levels/first-steps.js",
  "/js/levels/first-steps-ground.js",
  "/js/levels/dazzling.js",
  "/js/levels/the-piano.js",
  "/js/levels/the-racing.js",
  "/js/levels/the-chaos.js",
  "/js/game/skyline.js",
  "/js/levels/skyline-ground.js",
  "/js/game/skyline/above.js",
  "/js/game/skyline/blocks.js",
  "/js/game/skyline/harbour.js",
  "/js/game/skyline/high.js",
  "/js/game/skyline/kit.js",
  "/js/game/skyline/live.js",
  "/js/game/skyline/models.js",
  "/js/game/skyline/night.js",
  "/js/game/skyline/roofs.js",
  "/js/game/skyline/sea.js",
  "/js/game/skyline/show.js",
  "/js/game/skyline/street.js",
  "/js/levels/the-journey.js",
  "/js/levels/skyline.js",
  "/models/skyline/kit.bin",
  "/images/levels/skyline.webp",
  "/js/levels/the-indian-journey.js",
  "/js/levels/the-indian-journey-ground.js",
  "/images/levels/first-steps.webp",
  "/images/levels/dazzling.webp",
  "/images/levels/the-piano.webp",
  "/images/levels/the-chaos.webp",
  "/images/levels/the-journey.webp",
  "/images/levels/the-racing.webp",
  "/images/levels/the-indian-journey.webp",
  "/images/lines/cube.webp",
  "/images/lines/stalagmite.webp",
  "/images/lines/slither.webp",
  "/images/lines/ribbon.webp",
  "/images/lines/light.webp",
  "/vendor/three.min.js",
  "/vendor/mp3-encoder/WasmMediaEncoder.min.js",
  "/vendor/mp3-encoder/mp3.wasm",
  "/vendor/mp3-encoder/LICENSE.txt",
  "/vendor/mp3-encoder/LAME.LICENSE.txt",
  "/DLF-192.png",
  "/DLF-512.png",
  "/favicon.ico",
  "/manifest.json"
];

const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

/* Install: cache the whole game, then wait for the update bar */
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) =>
      cache.addAll(ASSETS.map((url) => new Request(url, { cache: "reload" })))
    )
  );
});

/* Activate: drop older versions of this app's cache */
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith("dancingline-") && k !== VERSION && k !== FONTS && k !== SOUNDS)
          .map((k) => caches.delete(k))
      )
    )
  );
});

/* The only place a new version takes over */
self.addEventListener("message", (event) => {
  // The Patch notes page asks which version is running.
  if (event.data === "version") event.source.postMessage({ type: "version", version: VERSION });
  if (event.data === "skip-waiting") {
    event.waitUntil(self.skipWaiting().then(() => self.clients.claim()));
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(cacheFirst(request, FONTS));
    return;
  }

  // Recorded songs are kept once played, so those levels work offline too. Playing one checks for a newer file.
  if (url.origin === self.location.origin && url.pathname === "/api/audio") {
    event.respondWith(keptSound(event));
    return;
  }

  // The songs of shared levels are kept the same way.
  if (url.origin === self.location.origin && url.pathname === "/api/levels" && url.searchParams.has("song")) {
    event.respondWith(keptSound(event));
    return;
  }

  // The notes of a version this worker doesn't have yet must get through.
  if (url.origin === self.location.origin && url.pathname === PATCH_NOTES_FILE) {
    event.respondWith(patchNotes(event));
    return;
  }

  // Ads, analytics and the API always go to the network.
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  // Links to a race or to play a level open the same page as the home screen, the others open the editor.
  let page = request;
  if (request.mode === "navigate" && (url.pathname === "/join" || url.pathname.startsWith("/p/"))) page = new Request("/");
  if (request.mode === "navigate" && /^\/(l|edit)\//.test(url.pathname)) page = new Request("/editor");
  event.respondWith(cacheFirst(page, VERSION));
});

// Network first, keeping the copy for offline. Cache first would show the old notes
// while the update bar offers the new version.
async function patchNotes(event) {
  const cache = await caches.open(VERSION);
  const fromNetwork = fetch(event.request, { cache: "no-cache" }).then(async (res) => {
    if (!res.ok) return null;
    await cache.put(PATCH_NOTES_FILE, res.clone());
    return res;
  }).catch(() => null);
  event.waitUntil(fromNetwork); // a slow answer is still kept for next time
  const slow = new Promise((resolve) => setTimeout(resolve, PATCH_NOTES_WAIT, null));
  return (await Promise.race([fromNetwork, slow]))
    ?? (await cache.match(PATCH_NOTES_FILE))
    ?? (await fromNetwork)
    ?? new Response("Offline", { status: 503 });
}

async function keptSound(event) {
  const cache = await caches.open(SOUNDS);
  const cached = await cache.match(event.request);
  if (!cached) return cacheFirst(event.request, SOUNDS);
  event.waitUntil(
    fetch(event.request, { cache: "no-cache" }).then((res) => res.ok && cache.put(event.request, res), () => {})
  );
  return cached;
}

async function cacheFirst(request, name) {
  const cache = await caches.open(name);
  const cached = await cache.match(request, { ignoreSearch: request.mode === "navigate" });
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok && !response.redirected) cache.put(request, response.clone());
    return response;
  } catch {
    if (request.mode === "navigate") {
      const home = await cache.match("/");
      if (home) return home;
    }
    return new Response("Offline", { status: 503 });
  }
}
