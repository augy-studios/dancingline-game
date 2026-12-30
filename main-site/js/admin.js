// The admin page: the songs and effects, the shared levels, the accounts and tapped paths.

import { ApiError } from "./api.js";
import { initTheme } from "./theme.js";
import { ask, button, el, explain, signedIn, signInForm, signOut, whoAmI } from "./session.js";
import { EFFECT_FILES, SOUND_FILES } from "./sound-files.js";
import { REASONS } from "./made/shared.js";
import { hydrateIcons } from "./ui.js";
import { askToTap, loadSongs, tapFor } from "./admin-songs.js";

const MAX_BYTES = 4 * 1024 * 1024;
const LABELS = {
  crash: "Crash", splash: "Splash",
  "crown-1": "Finished with 1 crown", "crown-2": "Finished with 2 crowns", "crown-3": "Finished with 3 crowns",
};
const songsTab = (box) => loadSongs(box, { during, say, asksTwice, listen });
const TABS = [["sounds", "Sounds", loadSounds], ["levels", "Levels", loadLevels], ["songs", "Songs", songsTab], ["paths", "Paths", loadPaths], ["accounts", "Accounts", loadUsers]];
const LEVEL_LISTS = [["reported", "Reported", "No level has an open report."], ["official", "Official", "No level is official yet."], ["new", "New", "Nobody has shared a level yet."]];

const $ = (id) => document.getElementById(id);
const title = (name) => LABELS[name] ?? name.replace(/(^|-)(\w)/g, (_, dash, c) => (dash ? " " : "") + c.toUpperCase());
const known = (name) => SOUND_FILES.includes(name);
// "Kei Morimoto - Dazzling.mp3" becomes "kei-morimoto-dazzling".
const trackName = (file) => file.replace(/\.[^.]*$/, "").normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f']/g, "").replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-|-$/g, "");

let playing = null;
let levelList = LEVEL_LISTS[0][0];

const say = (text = "") => { $("adminMsg").textContent = text; };
const signedOut = () => draw(null);

// Runs a request with its button off, and shows what went wrong.
async function during(btn, work) {
  if (btn) btn.disabled = true;
  say();
  try {
    await work();
  } catch (err) {
    say(explain(err, signedOut));
  }
  if (btn) btn.disabled = false;
}

// A button that needs a second press.
function asksTwice(text, act) {
  const first = button(text, () => {
    const sure = button(`Really ${text.toLowerCase()}`, () => act(sure), "btn-primary");
    first.replaceWith(sure);
    sure.focus();
  });
  return first;
}

/* Sounds */

const looksLikeMp3 = (b) => (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0);

async function upload(name, file) {
  if (file.size > MAX_BYTES) throw new ApiError(0, "size", `${file.name} is over 4 MB.`);
  if (!looksLikeMp3(new Uint8Array(await file.slice(0, 3).arrayBuffer()))) throw new ApiError(0, "type", `${file.name} isn't an MP3.`);
  const { upload_url } = await ask("POST", "/api/admin/sounds", { name });
  let res;
  try {
    res = await fetch(upload_url, { method: "PUT", headers: { "Content-Type": "audio/mpeg" }, body: file });
  } catch {
    throw new ApiError(0, "offline");
  }
  if (!res.ok) throw new ApiError(res.status, "storage", `${file.name} didn't upload. Try again.`);
  // This device must not keep playing the old one.
  await forget(name);
}

async function forget(name) {
  if (!("caches" in window)) return;
  const kept = await caches.open("dancingline-sounds");
  await kept.delete(`/api/audio?file=${name}`);
}

function pick(multiple, take) {
  const input = el("input", { type: "file", accept: ".mp3,audio/mpeg", multiple });
  input.onchange = () => input.files.length && take([...input.files]);
  input.click();
}

function listen(name, btn, address = `/api/admin/sounds?play=${name}`) {
  const again = playing?.btn === btn;
  hush();
  if (again) return;
  // Asked for by address, so tracks no level uses yet can be heard too.
  const audio = new Audio();
  ask("GET", address).then(({ url }) => {
    if (playing?.audio !== audio) return;
    audio.src = url;
    audio.play().catch(failed);
  }, (err) => { hush(); say(explain(err, signedOut)); });
  const failed = () => {
    if (playing?.audio !== audio) return;
    hush();
    say("That one wouldn't play.");
  };
  playing = { audio, btn };
  btn.textContent = "Stop";
  audio.onended = hush;
}

function hush() {
  if (!playing) return;
  playing.audio.pause();
  playing.btn.textContent = "Play";
  playing = null;
}

function drawSounds(box, sounds, tapped = []) {
  hush();
  const tap = (btn, name) => during(btn, async () => {
    hush();
    if (await tapFor({ track: name }, title(name), say)) {
      await loadSounds(box);
      say("Tap map saved.");
    }
  });
  const send = (btn, jobs, left = "") => during(btn, async () => {
    for (const [i, [name, file]] of jobs.entries()) {
      say(`Uploading ${title(name)}, ${i + 1} of ${jobs.length}`);
      await upload(name, file);
    }
    await loadSounds(box);
    say(`${jobs.length} uploaded.${left}`);
    askToTap(box, jobs.map(([name]) => name).filter((name) => !EFFECT_FILES.includes(name)), title, tap);
  });
  const all = button("Upload tracks", () => pick(true, (files) => {
    const jobs = files.map((f) => [trackName(f.name), f]);
    const lost = jobs.filter(([name]) => !name);
    const left = lost.length ? ` These need a name with letters or numbers: ${lost.map(([, f]) => f.name).join(", ")}.` : "";
    const good = jobs.filter(([name]) => name);
    if (good.length) send(all, good, left);
    else say(left.trim());
  }), "btn-primary");
  const row = (s) => {
    const about = s.updated_at
      ? `${(s.bytes / 1048576).toFixed(s.bytes < 104858 ? 2 : 1)} MB, added ${new Date(s.updated_at).toLocaleDateString()}`
      : `Not uploaded. File name: ${s.name}.mp3`;
    const put = button(s.updated_at ? "Replace" : "Upload", () => pick(false, ([file]) => send(put, [[s.name, file]])));
    const play = button("Play", () => listen(s.name, play));
    play.hidden = !s.updated_at;
    const item = el("li", {}, el("span", {}, title(s.name), el("small", { textContent: tapped.includes(s.name) ? `${about}, has a tap map` : about })), play, put);
    if (s.updated_at && !EFFECT_FILES.includes(s.name)) {
      const taps = button("Tap map", () => tap(taps, s.name));
      item.append(taps);
    }
    if (!known(s.name)) item.append(asksTwice("Delete", (b) => during(b, async () => {
      await ask("DELETE", `/api/admin/sounds?name=${s.name}`);
      await forget(s.name);
      await loadSounds(box);
    })));
    return item;
  };
  const list = (label, want) => {
    const some = sounds.filter(want);
    return some.length ? [el("h2", { textContent: label }), el("ul", { className: "account-list" }, ...some.map(row))] : [];
  };
  box.replaceChildren(
    el("p", { className: "note left", textContent: "Upload any MP3, up to 4 MB each. The file's name becomes the track's name, and a file with the same name replaces the old one. A new file reaches players within a few hours." }), all,
    ...list("Songs the levels use", (s) => known(s.name) && !EFFECT_FILES.includes(s.name)),
    ...list("Effects", (s) => EFFECT_FILES.includes(s.name)),
    ...list("Other tracks", (s) => !known(s.name))
  );
}

async function loadSounds(box) {
  const { sounds, tapped } = await ask("GET", "/api/admin/sounds");
  drawSounds(box, sounds, tapped);
}

/* Shared levels */

const day = (time) => new Date(time).toLocaleDateString();
const reasonText = (id) => REASONS.find((r) => r.id === id)?.text ?? id;

async function loadLevels(box, show = levelList) {
  levelList = show;
  const { levels } = await ask("GET", `/api/admin/levels?show=${show}`);
  // Another list was picked while this one loaded.
  if (show !== levelList) return;
  const picks = el("div", { className: "mode-toggle" }, ...LEVEL_LISTS.map(([id, text]) => {
    const b = el("button", { type: "button", className: `mode-btn${id === show ? " active" : ""}`, textContent: text, onclick: () => during(b, () => loadLevels(box, id)) });
    b.setAttribute("aria-pressed", String(id === show));
    return b;
  }));
  const row = (level) => {
    const send = (btn, action) => during(btn, async () => {
      await ask("POST", "/api/admin/levels", { id: level.id, action });
      await loadLevels(box);
    });
    const about = [
      `${level.maker ? `by ${level.maker}` : "No maker name"}, ${level.id}, opened ${level.opens} ${level.opens === 1 ? "time" : "times"}`,
      `Shared ${day(level.created_at)}, changed ${day(level.updated_at)}, last opened ${day(level.opened_at)}${level.official ? `, official since ${day(level.official_at)}` : ""}`,
      ...level.reports.map((r) => `Report, ${day(r.created_at)}: ${reasonText(r.reason)}${r.note ? `. "${r.note}"` : ""}`),
    ];
    const tryIt = el("a", { className: "btn btn-small", href: `/l/${level.id}`, target: "_blank", rel: "noopener", textContent: "Try" });
    const official = level.official
      ? button("Make unofficial", () => send(official, "unofficial"))
      : asksTwice("Make official", (b) => send(b, "official"));
    const keep = button("Keep", () => send(keep, "keep"));
    return el("li", {}, el("span", {}, level.name, ...about.map((textContent) => el("small", { textContent }))),
      tryIt, ...(level.reports.length ? [keep] : []), official, asksTwice("Delete", (b) => send(b, "delete")));
  };
  box.replaceChildren(picks, levels.length
    ? el("ul", { className: "account-list level-list" }, ...levels.map(row))
    : el("p", { className: "note left", textContent: LEVEL_LISTS.find(([id]) => id === show)[2] }));
}

/* Accounts */

async function loadUsers(box) {
  const { users } = await ask("GET", "/api/admin/users");
  const act = (text, method, path, body, kind) => {
    const b = button(text, () => during(b, async () => {
      await ask(method, path, body);
      await loadUsers(box);
    }), kind);
    return b;
  };
  box.replaceChildren(
    el("ul", { className: "account-list" }, ...users.map((u) => {
      const change = (text, action, kind) => act(text, "PATCH", "/api/admin/users", { id: u.id, action }, kind);
      const remove = asksTwice("Remove", (b) => during(b, async () => {
        await ask("DELETE", `/api/admin/users?id=${u.id}`);
        await loadUsers(box);
      }));
      const role = [u.is_admin ? "Admin" : "Account", !u.is_approved && "blocked"].filter(Boolean).join(", ");
      return el("li", {}, el("span", {}, u.username, el("small", { textContent: u.you ? `${role}, you` : role })), ...(u.you ? [] : [
        u.is_approved ? asksTwice("Block", (b) => during(b, async () => {
          await ask("PATCH", "/api/admin/users", { id: u.id, action: "block" });
          await loadUsers(box);
        })) : change("Unblock", "unblock", "btn-primary"),
        u.is_admin ? change("Remove admin", "remove_admin") : change("Make admin", "make_admin"),
        remove,
      ]));
    }))
  );
}

/* Paths: the tool is only loaded when it is asked for */

async function loadPaths(box) {
  const { drawPaths } = await import("./admin/path-tool.js");
  await drawPaths(box, { during, say, signedOut });
}

/* The page */

function show(id) {
  hush();
  say();
  for (const b of document.querySelectorAll("#adminTabs button")) {
    const on = b.dataset.tab === id;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", String(on));
  }
  const box = el("section", { className: "account" }, el("p", { className: "note left", textContent: "Loading" }));
  $("adminBody").replaceChildren(box);
  during(null, () => TABS.find(([tab]) => tab === id)[2](box));
}

function draw(user) {
  hush();
  const admin = Boolean(user?.is_admin);
  $("adminTabs").hidden = !admin;
  $("adminWho").replaceChildren();
  if (!user) return signInForm($("adminBody"), { during, say, onUser: draw });
  const out = button("Sign out", () => during(out, async () => {
    const done = signOut();
    draw(null);
    await done;
  }));
  $("adminWho").replaceChildren(el("p", { textContent: `Signed in as ${user.username}` }), out);
  if (!admin) return $("adminBody").replaceChildren(el("p", { className: "note left", textContent: "This page is for admins. Another admin can make your account one." }));
  const from = location.hash.slice(1);
  show(TABS.some(([id]) => id === from) ? from : TABS[0][0]);
}

async function start() {
  if (!signedIn()) return draw(null);
  try {
    draw(await whoAmI());
  } catch (err) {
    $("adminBody").replaceChildren(button("Try again", () => { say(); start(); }));
    say(explain(err, signedOut));
  }
}

initTheme();
hydrateIcons();
$("adminTabs").append(...TABS.map(([id, text]) => {
  const b = el("button", { type: "button", className: "mode-btn", textContent: text, onclick: () => { history.replaceState(null, "", `#${id}`); show(id); } });
  b.dataset.tab = id;
  return b;
}));
start();
