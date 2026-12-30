// The loading screen of a level: its picture, its name, a bar that never goes back and a line that says
// what is being done. It lies over the game until everything the level needs is ready.

const SLOW_MS = 12000; // the bar hasn't moved for this long: say that it takes a while
const STEPS = {
  fetch: () => "Fetching the level",
  build: (name) => `Building ${name}`,
  shine: () => "Making it shine",
  music: () => "Getting the music ready",
};
const $ = (id) => document.getElementById(id);

let name = "", share = 0, slow = 0;

const say = (text) => { if ($("loadingStep").textContent !== text) $("loadingStep").textContent = text; };

function moveBar(to) {
  share = Math.min(1, to);
  $("loadingBar").firstElementChild.style.transform = `scaleX(${share})`;
  $("loadingBar").setAttribute("aria-valuenow", String(Math.round(share * 100)));
}

function watch() {
  clearTimeout(slow);
  slow = setTimeout(() => say("This one's taking its time"), SLOW_MS);
}

export const isLoading = () => !$("loading").classList.contains("hidden");

export function showLoading(def, picture, step = "build") {
  ({ name } = def);
  $("loadingName").textContent = name;
  $("loadingBlurb").textContent = def.blurb ?? "";
  const img = $("loadingPicture");
  img.hidden = !picture;
  if (picture) img.src = picture;
  moveBar(0);
  say(STEPS[step](name));
  $("loading").classList.remove("hidden");
  $("loadingName").focus({ preventScroll: true });
  watch();
}

export function progress(to, step) {
  if (!isLoading() || to <= share) return;
  moveBar(to);
  say(STEPS[step](name));
  watch();
}

export function hideLoading() {
  clearTimeout(slow);
  $("loading").classList.add("hidden");
}
