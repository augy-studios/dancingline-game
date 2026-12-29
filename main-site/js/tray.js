// The menu tray at the right edge, and the tab that slides it away.

const KEY = "dancingline.trayOpen";
const root = document.documentElement;
const tray = document.getElementById("tray");
const tab = document.getElementById("trayTab");
const buttons = document.getElementById("trayButtons");

function setTray(open) {
  tray.classList.toggle("collapsed", !open);
  tab.setAttribute("aria-expanded", String(open));
  tab.setAttribute("aria-label", open ? "Hide menu" : "Show menu");
  // Off-screen buttons must not take focus or clicks.
  buttons.inert = !open;
  document.body.classList.toggle("tray-open", open);
}

let open = true;
try {
  open = localStorage.getItem(KEY) !== "0";
} catch {
  // Open, the default.
}
// The admin page has no tray.
if (tray) setTray(open);
requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("tray-start-collapsed")));

tab?.addEventListener("click", () => {
  const next = tray.classList.contains("collapsed");
  setTray(next);
  try {
    localStorage.setItem(KEY, next ? "1" : "0");
  } catch {
    // Remembered for this page view only.
  }
});

// Keeps the tray below a bar at the top of the page.
const sizer = new ResizeObserver(([entry]) => setBar(entry.target.offsetHeight));
const setBar = (height) => root.style.setProperty("--banner-h", `${height}px`);

export function sitBelow(bar) {
  sizer.disconnect();
  if (bar) sizer.observe(bar);
  else setBar(0);
}
