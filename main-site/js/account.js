// The account window: sign in, and for admins the sounds and the other accounts.
// Playing never needs this, so nothing here loads until it is opened.

import { ApiError, call } from "./api.js";
import { EFFECT_FILES } from "./sound-files.js";
import { closeModal, hydrateIcons, openModal } from "./ui.js";

const KEY = "dancingline.session";
const REOPEN = "dancingline.reopenAccount";
const MAX_BYTES = 4 * 1024 * 1024;
const LABELS = {
  crash: "Crash", splash: "Splash",
  "crown-1": "Finished with 1 crown", "crown-2": "Finished with 2 crowns", "crown-3": "Finished with 3 crowns",
};
const TEXTS = {
  offline: "You're offline. Try again when you're connected.",
  timeout: "That took too long. Try again.",
  not_configured: "Accounts aren't set up on this site yet.",
  upstream: "The database didn't answer. Has migration 003 been run?",
};

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const button = (text, onclick, kind = "") => el("button", { type: "button", className: `btn btn-small ${kind}`, textContent: text, onclick });
const title = (name) => LABELS[name] ?? name.replace(/(^|-)(\w)/g, (_, dash, c) => (dash ? " " : "") + c.toUpperCase());

let token = null;
let user = null;
let tab = "signin";
let playing = null;

function keep(value) {
  token = value;
  try {
    if (value) localStorage.setItem(KEY, value);
    else localStorage.removeItem(KEY);
  } catch {
    // Signed in for this page view only.
  }
}

const say = (text = "") => { $("accountMsg").textContent = text; };

function explain(err) {
  if (err instanceof ApiError && err.status === 401 && token) {
    keep(null);
    user = null;
    draw();
    return "You were signed out. Sign in again.";
  }
  return err.message || TEXTS[err.code] || "Something went wrong. Try again.";
}

// Runs a request with its button off, and shows what went wrong.
async function during(btn, work) {
  if (btn) btn.disabled = true;
  say();
  try {
    await work();
  } catch (err) {
    say(explain(err));
  }
  if (btn) btn.disabled = false;
}

// Asks the browser to save the login. True when it can't be asked, so a page load has to do it.
async function offerToSave(id, password) {
  if (!("PasswordCredential" in window)) return true;
  try {
    const saving = navigator.credentials.store(new PasswordCredential({ id, name: id, password }));
    await Promise.race([saving, new Promise((done) => setTimeout(done, 800))]);
  } catch {
    // Saving passwords is turned off.
  }
  return false;
}

/* Signed out */

function drawForm() {
  const isNew = tab === "register";
  const tabs = el("div", { className: "mode-toggle" }, ...[["signin", "Sign in"], ["register", "Create account"]].map(([id, text]) => {
    const b = el("button", { type: "button", className: `mode-btn${tab === id ? " active" : ""}`, textContent: text, onclick: () => { tab = id; say(); draw(); } });
    b.setAttribute("aria-pressed", String(tab === id));
    return b;
  }));
  const name = el("input", { className: "field", id: "accountName", name: "username", type: "text", autocomplete: "username", maxLength: 30, required: true, spellcheck: false });
  name.setAttribute("autocapitalize", "none");
  const pass = el("input", { className: "field", id: "accountPassword", type: "password", name: "password", autocomplete: isNew ? "new-password" : "current-password", maxLength: 200, required: true });
  const stay = el("input", { type: "checkbox" });
  const go = el("button", { type: "submit", className: "btn btn-primary", textContent: isNew ? "Create account" : "Sign in" });
  const form = el("form", { className: "account", id: "accountForm", method: "post", action: "/" },
    el("label", { className: "stack" }, el("span", { textContent: "Username" }), name),
    el("label", { className: "stack" }, el("span", { textContent: "Password" }), pass));
  if (isNew) form.append(el("p", { className: "note left", textContent: "At least 10 characters. There's no way to reset it yourself, so keep it somewhere safe." }));
  else form.append(el("label", { className: "switch" }, el("span", { textContent: "Stay signed in for 30 days" }), stay));
  form.append(go);
  form.onsubmit = (e) => {
    e.preventDefault();
    during(go, async () => {
      if (isNew) {
        await call("POST", "/api/auth/register", { username: name.value, password: pass.value });
        tab = "signin";
        draw();
        say("Account created. An admin needs to approve it before you can sign in.");
        return;
      }
      const got = await call("POST", "/api/auth/login", { username: name.value, password: pass.value, remember: stay.checked });
      keep(got.token);
      // Safari and Firefox offer to save a password when a page load follows its form.
      if ((await offerToSave(got.user.username, pass.value)) && localStorage.getItem(KEY)) {
        sessionStorage.setItem(REOPEN, "1");
        location.reload();
        return;
      }
      user = got.user;
      draw();
    });
  };
  $("accountBody").replaceChildren(tabs, form);
}

/* Sounds */

const looksLikeMp3 = (b) => (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0);

async function upload(name, file) {
  if (file.size > MAX_BYTES) throw new ApiError(0, "size", `${file.name} is over 4 MB.`);
  if (!looksLikeMp3(new Uint8Array(await file.slice(0, 3).arrayBuffer()))) throw new ApiError(0, "type", `${file.name} isn't an MP3.`);
  const { upload_url } = await call("POST", "/api/admin/sounds", { name }, token);
  let res;
  try {
    res = await fetch(upload_url, { method: "PUT", headers: { "Content-Type": "audio/mpeg" }, body: file });
  } catch {
    throw new ApiError(0, "offline");
  }
  if (!res.ok) throw new ApiError(res.status, "storage", `${file.name} didn't upload. Try again.`);
  // This device must not keep playing the old one.
  if ("caches" in window) {
    const kept = await caches.open("dancingline-sounds");
    await kept.delete(`/api/audio?file=${name}`);
  }
}

function pick(multiple, take) {
  const input = el("input", { type: "file", accept: ".mp3,audio/mpeg", multiple });
  input.onchange = () => input.files.length && take([...input.files]);
  input.click();
}

function listen(name, stamp, btn) {
  const again = playing?.btn === btn;
  hush();
  if (again) return;
  const audio = new Audio(`/api/audio?file=${name}&at=${encodeURIComponent(stamp)}`);
  playing = { audio, btn };
  btn.textContent = "Stop";
  audio.onended = hush;
  audio.play().catch(() => { hush(); say("That one wouldn't play."); });
}

function hush() {
  if (!playing) return;
  playing.audio.pause();
  playing.btn.textContent = "Play";
  playing = null;
}

function drawSounds(box, sounds) {
  hush();
  const names = sounds.map((s) => s.name);
  const send = (btn, jobs, left = "") => during(btn, async () => {
    for (const [i, [name, file]] of jobs.entries()) {
      say(`Uploading ${title(name)}, ${i + 1} of ${jobs.length}`);
      await upload(name, file);
    }
    await loadSounds(box);
    say(`${jobs.length} uploaded.${left}`);
  });
  const all = button("Upload several", () => pick(true, (files) => {
    const jobs = files.map((f) => [f.name.replace(/\.mp3$/i, "").toLowerCase(), f]);
    const lost = jobs.filter(([name]) => !names.includes(name));
    const left = lost.length ? ` Not on the list, so left out: ${lost.map(([, f]) => f.name).join(", ")}.` : "";
    const good = jobs.filter(([name]) => names.includes(name));
    if (good.length) send(all, good, left);
    else say(left.trim());
  }), "btn-primary");
  const row = (s) => {
    const about = s.updated_at
      ? `${(s.bytes / 1048576).toFixed(s.bytes < 104858 ? 2 : 1)} MB, added ${new Date(s.updated_at).toLocaleDateString()}`
      : `Not uploaded. File name: ${s.name}.mp3`;
    const put = button(s.updated_at ? "Replace" : "Upload", () => pick(false, ([file]) => send(put, [[s.name, file]])));
    const play = button("Play", () => listen(s.name, s.updated_at, play));
    play.hidden = !s.updated_at;
    return el("li", {}, el("span", {}, title(s.name), el("small", { textContent: about })), play, put);
  };
  const list = (label, want) => [
    el("p", { className: "modal-section-label", textContent: label }),
    el("ul", { className: "account-list" }, ...sounds.filter((s) => EFFECT_FILES.includes(s.name) === want).map(row)),
  ];
  box.replaceChildren(
    ...list("Songs", false), ...list("Effects", true), all,
    el("p", { className: "note left", textContent: "MP3, up to 4 MB each. A new file reaches players within a few hours." })
  );
}

async function loadSounds(box) {
  drawSounds(box, (await call("GET", "/api/admin/sounds", undefined, token)).sounds);
}

/* Accounts */

async function loadUsers(box) {
  const { users } = await call("GET", "/api/admin/users", undefined, token);
  const act = (text, method, path, body, kind) => {
    const b = button(text, () => during(b, async () => {
      await call(method, path, body, token);
      await loadUsers(box);
    }), kind);
    return b;
  };
  box.replaceChildren(
    el("p", { className: "modal-section-label", textContent: "Accounts" }),
    el("ul", { className: "account-list" }, ...users.map((u) => {
      const change = (text, action, kind) => act(text, "PATCH", "/api/admin/users", { id: u.id, action }, kind);
      const remove = button("Remove", () => {
        // Asks once more on the same button.
        remove.replaceWith(act("Really remove", "DELETE", `/api/admin/users?id=${u.id}`));
      });
      const role = u.is_admin ? "Admin" : u.is_approved ? "Approved" : "Waiting for approval";
      return el("li", {}, el("span", {}, u.username, el("small", { textContent: u.you ? `${role}, you` : role })), ...(u.you ? [] : [
        ...(u.is_approved ? [] : [change("Approve", "approve", "btn-primary")]),
        u.is_admin ? change("Remove admin", "remove_admin") : change("Make admin", "make_admin"),
        remove,
      ]));
    }))
  );
}

/* Signed in */

function draw() {
  hush();
  if (!user) return drawForm();
  const sounds = el("div", { className: "account" }), people = el("div", { className: "account" });
  const out = button("Sign out", () => during(out, async () => {
    const old = token;
    keep(null);
    user = null;
    draw();
    await call("POST", "/api/auth/logout", {}, old);
  }));
  const body = $("accountBody");
  body.replaceChildren(el("div", { className: "account-who" }, el("p", { textContent: `Signed in as ${user.username}` }), out));
  if (!user.is_admin) {
    body.append(el("p", { className: "note left", textContent: "Your account is approved. An admin can give it more to do." }));
    return;
  }
  body.append(sounds, people);
  during(null, () => Promise.all([loadSounds(sounds), loadUsers(people)]));
}

export async function openAccount() {
  say();
  openModal("accountModal");
  try {
    token ??= localStorage.getItem(KEY);
  } catch {
    // Storage is blocked: signed out.
  }
  if (!token) return draw();
  $("accountBody").replaceChildren(el("p", { className: "note left", textContent: "Loading" }));
  try {
    user = (await call("GET", "/api/auth/me", undefined, token)).user;
    draw();
  } catch (err) {
    $("accountBody").replaceChildren(button("Try again", () => { closeModal("accountModal"); openAccount(); }));
    say(explain(err));
  }
}

// Closing the window stops whatever was playing.
new MutationObserver(() => $("accountModal").classList.contains("hidden") && hush())
  .observe($("accountModal"), { attributeFilter: ["class"] });
hydrateIcons($("accountModal"));
